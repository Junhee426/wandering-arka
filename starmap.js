// A scale model of the planetary system. Geology is generated once per planet.
// Each moving vessel and each open lane follows the expedition simulation.
import * as T from './three.js';
import {craft} from './shipyard.js';

const {sin,cos,PI,abs,max,min,floor}=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const basic=(color,opacity=1)=>new T.MeshBasicMaterial({
  color,opacity,transparent:opacity<1,depthWrite:opacity===1,side:T.DoubleSide,toneMapped:false
});
function mesh(parent,geometry,material){
  const m=new T.Mesh(geometry,material);
  parent.add(m);return m
}
const mix=(a,b,p)=>a+(b-a)*p;
const fade=q=>q*q*(3-2*q);
const clamp=q=>max(0,min(q,1));
let seed=83729;
const field=Float32Array.from({length:8192},()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/2147483648-1);
function noise(x,y,z){
  const X=floor(x),Y=floor(y),Z=floor(z);
  const a=fade(x-X),b=fade(y-Y),c=fade(z-Z);
  const i=X+113*Y+2197*Z;
  const row=j=>mix(field[j&8191],field[(j+1)&8191],a);
  return mix(mix(row(i),row(i+113),b),mix(row(i+2197),row(i+2310),b),c)
}
function bands(t,colors){
  let i=0;
  while(i<colors.length-2&&t>colors[i+1][0])i++;
  const [l,a]=colors[i],[h,b]=colors[i+1];
  return new T.Color(a).lerp(new T.Color(b),clamp((t-l)/(h-l)))
}
const palettes=[
  [[-.76,0x0e2255],[-.25,0x1159b7],[-.04,0x129dd5],[.008,0x4de9e1],[.026,0xf7e195],[.045,0x239470],[.22,0x18ac64],[.49,0x9bdb54],[.68,0x948055],[.81,0xfffadc]],
  [[-.95,0x351637],[-.33,0x853442],[-.10,0xae3630],[.05,0xe05b33],[.14,0xa93729],[.39,0xff7737],[.66,0xffb65e],[.99,0xffeb9c]],
  [[-.88,0x172654],[-.38,0x125688],[-.15,0x00acba],[-.1,0x6ef8e0],[.09,0x22beb9],[.31,0x8cecc1],[.48,0xdbff86],[.69,0xf5ffff]]
];
const air=[0x52caff,0xff7640,0x57ffda];
function terrain(id,radius){
  const g=new T.IcosahedronGeometry(radius,id?21:28);
  const p=g.attributes.position,n=g.attributes.normal,colors=[];
  function sample(x,y,z){
    const f=k=>noise(k*x+id*21.75,k*y,k*z+4.34);
    const rough=f(11)*.19+f(23)*.1+f(46)*.063;
    const h=f(2.28)*.85+f(5.3)*.38+rough;
    const latitude=abs(y)+rough*.43;
    let c=bands(h,palettes[id]),elevation;
    if(id===0){
      elevation=max(0,h)*.056;
      if(latitude>.79)c.lerp(new T.Color(0xe1ffff),clamp((latitude-.79)*10));
      const cloud=noise(x*4.4,y*11+h*.9,z*4.4)+rough*1.65;
      if(cloud>.34)c.lerp(new T.Color(0xfaFFFF),clamp((cloud-.34)*1.85)*.89)
    }else if(id===1){
      const gorge=abs(noise(x*2.7,3*y+h*.65,2.7*z)+rough*.75);
      c.multiplyScalar(.83+.18*sin(72*y+13*h+rough*3));
      if(gorge<.103)c.lerp(new T.Color(gorge<.021?0x52c7ff:0x181852),clamp((.103-gorge)*18));
      if(latitude>.90)c.lerp(new T.Color(0xffc1a1),.82);
      elevation=h*.043-clamp((.12-gorge)*11)*.033
    }else{
      const ice=abs(noise(x*3,4*y,z*3)+rough*.42);
      if(ice<.09)c.lerp(new T.Color(0xd3ff8c),clamp((.09-ice)*10));
      if(latitude>.70)c.lerp(new T.Color(0xcffffb),clamp((latitude-.70)*7));
      elevation=h*.034+max(0,.2-ice)*.11
    }
    return {c:c.multiplyScalar(1+rough*.85),scale:1+elevation}
  }
  // Each corner belongs to up to six faces. Sample the relief only once.
  const cache=new Map();
  for(let i=0;i<p.count;i++){
    const x=n.getX(i),y=n.getY(i),z=n.getZ(i);
    const key=floor(x*512)*4194304+floor(y*512)*2048+floor(z*512);
    if(!cache.has(key))cache.set(key,sample(x,y,z));
    const {c,scale}=cache.get(key);
    p.setXYZ(i,p.getX(i)*scale,p.getY(i)*scale,p.getZ(i)*scale);
    colors.push(c.r,c.g,c.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));

  // The mesh retains its full colour information on the CPU fallback path.
  const m=new T.MeshPhongMaterial({vertexColors:true,specular:0x152339,shininess:16});
  m.onBeforeCompile=shader=>{
    shader.uniforms.skyTint={value:new T.Color(air[id])};
    shader.fragmentShader='uniform vec3 skyTint;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float edge=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
       outgoingLight += skyTint*(0.14*edge*edge+1.4*pow(edge,5.0));
       #include <opaque_fragment>`)
  };

  // One representative tint per triangle keeps coasts crisp as the globe turns.
  const tint=g.attributes.color;
  for(let i=0;i<tint.count;i+=3){
    const j=i+(i/3+floor(i/111))%3;
    for(let k=0;k<3;k++)tint.setXYZ(i+k,tint.getX(j),tint.getY(j),tint.getZ(j))
  }

  return new T.Mesh(g,m)
}
function atmosphere(root,id,r){
  // Radial emission in a single annular mesh, falling off beyond the limb.
  const g=new T.RingGeometry(.97,1.38,96,14),p=g.attributes.position,colors=[];
  const c=new T.Color(air[id]);
  for(let i=0;i<p.count;i++){
    const d=max(0,Math.hypot(p.getX(i),p.getY(i))-1);
    const t=(2.4*Math.exp(-d*30)+.36*Math.exp(-d*6))*fade(clamp((.38-d)/.26));
    // Match the navy starfield even in the software path without additive alpha.
    colors.push(c.r*t+.018,c.g*t+.043,c.b*t+.21)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const glow=basic(0xffffff,.16);
  glow.vertexColors=true;glow.blending=T.AdditiveBlending;
  glow.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb=max(vec3(0.0),diffuseColor.rgb-vec3(0.018,0.043,0.21));')
  };
  const halo=mesh(root,g,glow);
  halo.scale.setScalar(r);
  halo.renderOrder=-2;
  return halo
}
function planet(id){
  const root=new T.Group(),r=[1.45,1.05,.92][id];
  root.userData.radius=r;
  const globe=terrain(id,r),atmos=atmosphere(root,id,r);
  root.add(globe);
  globe.rotation.order='ZXY';
  globe.rotation.z=[.18,-.32,.29][id];
  globe.rotation.x=.19;
  if(id===2){
    const ring=new T.Group();
    ring.rotation.order='ZXY';
    ring.rotation.set(1.27,0,.38);root.add(ring);
    for(const [a,b,c,o] of [[1.21,1.32,0x55c2f5,.23],[1.34,1.53,0x57e4ec,.52],
      [1.53,1.59,0xc7ffb5,.91],[1.64,1.69,0x97fffc,.64],[1.7,1.87,0x77c9ff,.19],[1.89,1.915,0x8cfff0,.62]]){
      mesh(ring,new T.RingGeometry(r*a,r*b,96),basic(c,o))
    }
  }
  const moon=mesh(root,new T.IcosahedronGeometry(id===1?.105:.15,1),
    new T.MeshPhongMaterial({color:[0xd2d0c2,0xe39267,0x87e3e1][id],flatShading:true}));
  // Warm surface lights come online as settlements develop.
  const lights=new T.InstancedMesh(new T.IcosahedronGeometry(.029,0),basic(0xffec90),30);
  globe.add(lights);
  const lamp=new T.Object3D();
  for(let k=0;k<5;k++){
    for(let j=0;j<6;j++){
      lamp.position.set(.049*k,.32*sin(11*j)+.057*sin(2*k+7*j),1).setLength(r*1.02);
      lamp.position.applyAxisAngle(V(0,1,0),j*PI/3+.2);
      lamp.scale.setScalar(k?.55:1);lamp.updateMatrix();
      lights.setMatrixAt(k*6+j,lamp.matrix)
    }
  }
  function spin(t,site){
    globe.rotation.y=[.035,-.049,.033][id]*t;
    lights.visible=!id||!!site?.landed;
    lights.count=id?6*(min(4,site?.level||0)+1):30;
    const q=t*.095+id*2.7-.6;
    moon.position.set(cos(q)*(r+.46),sin(q)*.63-cos(q)*.47,sin(q)*(r+.43))
  }
  return {root,spin,atmos}
}

function corridor(scene,worlds,a,b,dx,dy,color){
  const path=new T.QuadraticBezierCurve3();
  const ribbon=new T.BufferGeometry();
  const steps=60,p=new T.BufferAttribute(new Float32Array((steps+1)*6),3);
  ribbon.setAttribute('position',p);
  const full=[],dashed=[];
  for(let i=0;i<steps;i++){
    const j=i*2,indices=[j,j+1,j+2,j+1,j+3,j+2];
    full.push(...indices);
    if(i%5<3)dashed.push(...indices)
  }
  const line=mesh(scene,ribbon,basic(color,.93));
  const pulse=mesh(scene,new T.SphereGeometry(.056,9,6),basic(0xeaffff));
  mesh(pulse,new T.SphereGeometry(.125,9,6),basic(color,.18));
  const haze=mesh(scene,ribbon.clone(),basic(color,.14));
  haze.geometry.setIndex(full);
  haze.material.blending=T.AdditiveBlending;
  haze.renderOrder=-1;
  function layout(){
    const start=worlds[a],end=worlds[b];
    path.v1.copy(start.position).lerp(end.position,.5).add(V(dx,dy,0));
    path.v0.copy(path.v1).sub(start.position).setLength(start.userData.radius+.06).add(start.position);
    path.v2.copy(path.v1).sub(end.position).setLength(end.userData.radius+.06).add(end.position);
    path.v1.z=1.26;
    for(const [geo,width] of [[ribbon,.018],[haze.geometry,.081]]){
      const buf=geo.attributes.position;
      for(let i=0;i<=steps;i++){
        const pos=path.getPoint(i/steps),t=path.getTangent(i/steps);
        buf.setXYZ(i*2,pos.x+t.y*width,pos.y-t.x*width,pos.z);
        buf.setXYZ(i*2+1,pos.x-t.y*width,pos.y+t.x*width,pos.z)
      }
      buf.needsUpdate=true;geo.computeBoundingSphere()
    }
  }
  let open;
  function show(t,trips,flying){
    const busy=trips>0||flying;
    if(busy!==open){
      open=busy;
      ribbon.setIndex(open?full:dashed);
      line.material.color.set(open?color:0xa7c8e7);
      line.material.opacity=open?.94:.51;
      haze.visible=open;
    }
    pulse.visible=trips>0;
    if(pulse.visible)path.getPoint((t*.23+a*.61+b*.43)%1,pulse.position)
  }
  return {a,b,path,layout,show}
}
function vessel(i,worlds,links){
  const group=new T.Group(),body=craft(i),jets=new T.Group();
  body.rotation.x=1.02;
  body.add(jets);group.add(body);
  for(const z of [0,-.248,.248]){
    const length=z?.28:.48;
    const plume=mesh(jets,new T.ConeGeometry(z?.043:.071,length,8).rotateZ(PI/2),basic(0x77efff,.82));
    plume.position.set((z?-.448:-.50)-length*.5,0,z)
  }
  const tangent=V();
  function move(t,ship,motion){
    group.visible=!!ship;
    if(!ship)return;
    const f=ship.flight;
    jets.visible=!!f;
    if(f){
      const lane=links.find(l=>(l.a===f.from&&l.b===f.to)||(l.a===f.to&&l.b===f.from));
      const u=clamp((t-f.start)/max(.01,f.end-f.start));
      const forward=lane.a===f.from,q=forward?u:1-u;
      lane.path.getPoint(q,group.position);
      lane.path.getTangent(q,tangent);
      if(!forward)tangent.negate();
      group.position.z+=.57;
      group.rotation.z=Math.atan2(tangent.y,tangent.x);
      group.scale.setScalar(.71+.32*sin(u*PI))
    }else{
      const w=worlds[ship.at],r=w.userData.radius+.25;
      const q=2.12*i+motion*.17;
      group.position.set(cos(q)*r,sin(q)*r*.81,r).add(w.position);
      group.rotation.z=Math.atan2(cos(q)*.81,-sin(q));
      group.scale.setScalar(.66)
    }
  }
  return {group,move}
}

export function starmap(scene){
  const globes=[0,1,2].map(planet),worlds=globes.map(w=>w.root);
  scene.add(...worlds);
  const links=[
    corridor(scene,worlds,0,1,-1.32,.27,0xffbf78),
    corridor(scene,worlds,0,2,1.12,-.78,0x78ffdc),
    corridor(scene,worlds,1,2,.37,1.46,0xbab0ff)
  ];
  const vessels=[0,1,2].map(i=>vessel(i,worlds,links));
  scene.add(...vessels.map(s=>s.group));
  let ratio,lastTime,lastExpedition,lastMotion;
  function update(t,expedition,motion=t){
    lastMotion=motion;
    lastTime=t;lastExpedition=expedition;
    const ships=expedition?.ships||[];
    globes.forEach((w,i)=>w.spin(motion,expedition?.sites?.[i-1]));
    for(const l of links){
      const flying=ships.some(({flight:f})=>f&&((f.from===l.a&&f.to===l.b)||(f.from===l.b&&f.to===l.a)));
      l.show(motion,expedition?.routes?.[l.a]?.[l.b]||0,flying)
    }
    vessels.forEach((v,i)=>v.move(t,ships.find(s=>s.id===i),motion))
  }
  function layout(aspect){
    if(ratio===aspect)return;
    ratio=aspect;
    const h=max(9.8,8.6/aspect),w=h*aspect;
    worlds[0].position.set(-.095*w,-.20*h,.36);
    worlds[1].position.set(-.26*w,.24*h,-.4);
    worlds[2].position.set(.232*w,.148*h,0);
    for(const g of globes)g.atmos.lookAt(V(0,0,18));
    for(const l of links)l.layout();
    update(lastTime??0,lastExpedition,lastMotion)
  }
  function look(cam,aspect){
    layout(aspect);
    cam.position.set(0,0,18);
    cam.quaternion.identity();
    cam.near=.1;cam.far=1500;cam.aspect=aspect;
    cam.fov=360/PI*Math.atan(max(9.8,8.6/aspect)/36);
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  layout(1);
  return {worlds,look,update}
}
