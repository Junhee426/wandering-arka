// Local chart of a settlement, its home world and the next two expeditions.
// Reuse four globe buffers and three paths, even after many generations.
import * as T from './three.js';
import {craft} from './shipyard.js?v=090';

const {sin,cos,PI,floor,abs,max,min}=Math;
const V=(...p)=>new T.Vector3(...p),color=n=>new T.Color(n);
const limit=x=>max(0,min(x,1)),mix=(a,b,x)=>a+x*(b-a);
const basic=(ink,opacity=1)=>new T.MeshBasicMaterial({
  color:ink,side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity===1,opacity,toneMapped:false
});
function add(parent,g,m){
  const object=new T.Mesh(g,m);
  parent.add(object);return object
}
function arc(parent,r,width,ink,opacity,steps=96,dash=0,solid=1){
  const g=new T.RingGeometry(r-width/2,r+width/2,steps);
  if(dash){
    const ix=[];
    for(let i=0;i<steps;i++)if(i%dash<solid)ix.push(...g.index.array.subarray(6*i,6*i+6));
    g.setIndex(ix)
  }
  return add(parent,g,basic(ink,opacity))
}

// Sampling a continuous three dimensional field avoids seams at the poles.
let salt=372159;
const field=Float32Array.from({length:4096},()=>((salt=Math.imul(salt,1664525)+1013904223|0)>>>0)/2147483648-1);
const fade=t=>t*t*(3-2*t);
function noise(x,y,z){
  const i=floor(x),j=floor(y),k=floor(z);
  const a=fade(x-i),b=fade(y-j),c=fade(z-k);
  const n=i+81*j+1369*k;
  const row=p=>mix(field[p&4095],field[(p+1)&4095],a);
  return mix(mix(row(n),row(n+81),b),mix(row(n+1369),row(n+1450),b),c)
}
const tones=[
  [0x351b43,0x923333,0xe05028,0xff8741,0xffcc80], // Canyons
  [0x163e8c,0x0078ae,0x31d7ec,0xabfaff,0xffffff], // Glaciers
  [0x0d3968,0x007991,0x09ab7c,0x78cc51,0xffffac], // Canopy
  [0x2b146e,0x562fa4,0x9953ef,0xf588ff,0xffcee2], // Amethyst
  [0x882a34,0xc55722,0xf59e31,0xffd354,0xffecad], // Dunes
  [0x0a1230,0x231934,0x483244,0x6d3740,0x95533a], // Basalt
  [0x0a2d70,0x005db2,0x059cc3,0x27b243,0xe2dc54]  // Arka
].map(p=>p.map(color));
const sky=[0xff7851,0x58eeff,0x52ffad,0xe471ff,0xffc64e,0xff4220,0x55baff].map(color);
const snow=color(0xeaffff),lava=color(0xff4913),gold=color(0xffdc4c),crack=color(0x21daff);
function paint(g,biome,seed){
  const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;
  const scale=2.1+.65*((seed>>>8)&255)/255;
  const a=seed%277,b=(seed>>>8)%389,d=(seed>>>16)%643;
  const ramp=tones[biome],shade=color(0);
  for(let i=0;i<p.count;i+=3){
    const x=(n.getX(i)+n.getX(i+1)+n.getX(i+2))/3;
    const y=(n.getY(i)+n.getY(i+1)+n.getY(i+2))/3;
    const z=(n.getZ(i)+n.getZ(i+1)+n.getZ(i+2))/3;
    const grit=noise(12*x+a,12*y+b,12*z+d)*.16+noise(32*x,32*y,32*z)*.11;
    const alt=noise(scale*x+a,scale*y+b,scale*z+d)+noise(5*x+b,5*y+d,5*z+a)*.45+grit;
    const line=abs(noise(2.5*x+b,3*y+alt*.4,2.5*z+d)+.39*grit);
    const band=sin(y*61+alt*9);
    const h=limit(.48+.52*alt+(biome===4?.15*band:0))*4;
    const j=min(3,floor(h));
    shade.copy(ramp[j]).lerp(ramp[j+1],h-j);
    if(biome===0){
      shade.multiplyScalar(.95+.16*band);
      if(line<.115)shade.lerp(line<.026?crack:ramp[0],.9);
      if(abs(y)>.92)shade.lerp(ramp[4],.72)
    }else if(biome===1){
      if(line<.11)shade.lerp(snow,.64);
      shade.lerp(snow,limit((abs(y)-.60+grit)*3.6))
    }else if(biome===2||biome===6){
      if(biome===6){
        if(alt<0)shade.copy(ramp[0]).lerp(ramp[2],limit(alt+1));
        else shade.copy(ramp[3]).lerp(ramp[4],limit(alt*.72));
        shade.lerp(snow,limit((abs(y)-.78+grit*.3)*7))
      }
      const cloud=noise(x*4+d,y*10+alt,z*4+b)+grit*1.5;
      if(cloud>.34)shade.lerp(snow,min(.87,(cloud-.34)*2))
    }else if(biome===3){
      if(line<.034)shade.lerp(snow,.78);
      else if(line<.11)shade.lerp(ramp[3],.63)
    }else if(biome===4){
      if(line<.08)shade.lerp(ramp[4],.74)
    }else if(line<.168){
      shade.lerp(line<.036?gold:lava,limit((.168-line)*12))
    }
    shade.multiplyScalar(1+grit*.74);
    for(let k=i;k<i+3;k++)c.setXYZ(k,shade.r,shade.g,shade.b)
  }
  c.needsUpdate=true
}

function satellite(parent){
  const body=new T.Group();
  parent.add(body);
  add(body,new T.BoxGeometry(.118,.108,.12),basic(0xffcc7b));
  for(const sign of [-1,1]){
    const solar=add(body,new T.BoxGeometry(.13,.069,.02),basic(0x83dbff));
    solar.position.x=sign*.126
  }
  return body
}

function globe(scene,index){
  const root=new T.Group(),ring=new T.Group();
  scene.add(root);root.add(ring);
  const g=new T.IcosahedronGeometry(1,index?15:24),tint=color(0xffffff);
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  const mat=new T.MeshPhongMaterial({vertexColors:true,specular:0x182235,shininess:16});
  mat.onBeforeCompile=s=>{
    s.uniforms.airTint={value:tint};
    s.fragmentShader='uniform vec3 airTint;\n'+s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
       outgoingLight += airTint*(.17*rim*rim+1.58*pow(rim,5.0));
       #include <opaque_fragment>`)
  };
  const surface=add(root,g,mat);surface.name='terrain';surface.rotation.order='ZXY';
  const halo=arc(root,1.013,.042,0xffffff,.52);
  const aura=arc(root,1.055,.079,0xffffff,.13);
  const bands=[arc(ring,1.24,.13,0xffffff,.28),arc(ring,1.343,.055,0xffffff,.83),
    arc(ring,1.44,.088,0xffffff,.43),arc(ring,1.54,.024,0xffffff,.88)];
  ring.rotation.order='ZXY';
  const moon=add(root,new T.IcosahedronGeometry(.092,1),
    new T.MeshPhongMaterial({flatShading:true,color:0xbacddf}));
  const orbital=satellite(root);
  const lights=new T.InstancedMesh(new T.IcosahedronGeometry(.024,0),basic(0xffed97),48);
  surface.add(lights);
  const light=new T.Object3D();
  for(let i=0;i<48;i++){
    const k=i%6,theta=k*PI/3+.063*floor(i/6);
    light.position.set(sin(theta),.39*sin(k*7.45)+.066*sin(i*3.61),cos(theta)).setLength(1.008);
    light.scale.setScalar(i<6?1.12:.63);light.updateMatrix();
    lights.setMatrixAt(i,light.matrix)
  }
  let lastSeed=-1,lastBiome;
  function draw(t,world){
    root.visible=!!world;
    if(!world)return;
    const biome=world.id===0?6:world.biome,seed=world.seed>>>0;
    if(seed!==lastSeed||biome!==lastBiome){
      lastSeed=seed;lastBiome=biome;
      paint(g,biome,seed);
      tint.copy(sky[biome]);halo.material.color.copy(tint);aura.material.color.copy(tint);
      moon.material.color.copy(tint).lerp(snow,.33);
      surface.rotation.z=(seed%127-63)*.006;
      surface.rotation.x=.25;
      ring.visible=biome===1||biome===3||biome!==6&&seed%6===1;
      ring.rotation.set(1.29,0,(seed%2?1:-1)*.34);
      for(const [i,band] of bands.entries())band.material.color.copy(tint).lerp(snow,i%2?.57:.08)
    }
    surface.rotation.y=(seed%137)*.15+t*(biome%2?-.052:.043);
    lights.visible=world.landed;lights.count=min(48,max(1,world.level)*6);
    const q=t*.19+seed%53;
    moon.visible=!index||seed%3===0;
    moon.position.set(1.34*cos(q),.55*sin(q)+.27*cos(q),1.28*sin(q));
    orbital.visible=world.level>=4&&world.landed;
    orbital.scale.setScalar(index?.58:.52);
    orbital.position.set(1.21*cos(2*q),-.34*sin(2*q)-.45*cos(2*q),1.21*sin(2*q));
    orbital.rotation.z=-.35;orbital.rotation.y=-2*q
  }
  return {root,draw}
}

function prospect(scene){
  const body=new T.Group();scene.add(body);
  arc(body,.59,.046,0x8fc7ea,.68,72,6,4);
  arc(body,.86,.023,0x8fc7ea,.42,72,18,13);
  add(body,new T.OctahedronGeometry(.14),basic(0x81deff));
  return body
}
function ship(parent){
  const root=new T.Group(),tangent=V();
  const hulls=[0,1,2].map(i=>craft(i));
  root.add(...hulls);parent.add(root);
  for(const h of hulls)h.rotation.x=1.07;
  const jets=new T.Group();
  root.add(jets);
  for(const side of [0,-1,1]){
    const length=side?.25:.42;
    const exhaust=add(jets,new T.ConeGeometry(side?.045:.07,length,8).rotateZ(PI/2),basic(0x8aeaff));
    exhaust.position.set((side?-.45:-.50)-length/2,side*.21,0)
  }
  function draw(t,path,flight){
    const u=flight?.progress;
    root.visible=Number.isFinite(u);
    if(!root.visible)return;
    hulls.forEach((h,i)=>h.visible=i===flight.shipId);
    path.getPoint(limit(u),root.position);
    root.position.z+=.78;
    path.getTangent(limit(u),tangent);
    root.rotation.z=Math.atan2(tangent.y,tangent.x)+(flight.returning?PI:0);
    root.scale.setScalar(.54+.27*sin(PI*u));
    jets.scale.x=.99+.09*sin(14*t)
  }
  return {root,draw}
}

function route(scene,index,origin,target){
  const path=new T.QuadraticBezierCurve3();
  const root=new T.Group();
  scene.add(root);
  const craft=ship(root);craft.root.name='expedition-'+index;
  const stroke=new T.BufferGeometry();
  const n=56,line=new T.BufferAttribute(new Float32Array((n+1)*6),3);
  stroke.setAttribute('position',line);
  const whole=[],dash=[];
  for(let i=0;i<n;i++){
    const j=2*i,row=[j,j+1,j+2,j+2,j+1,j+3];
    whole.push(...row);if(i%7<4)dash.push(...row)
  }
  const solid=add(root,stroke,basic(0x73ffe0));
  const weak=new T.BufferGeometry();
  weak.setAttribute('position',line);weak.setIndex(dash);stroke.setIndex(whole);
  const empty=add(root,weak,basic(0x5687ab));
  const pulse=add(root,new T.SphereGeometry(.052,8,6),basic(0xebfeff));
  const aim=index>0?prospect(scene):null;
  if(aim)aim.name='prospect-'+index;
  const bias=[V(1.56,0,.11),V(-1.23,1.58,.1),V(1.23,1.58,.1)][index];
  function layout(aspect){
    if(aim){
      aim.position.copy(target.position);
      aim.scale.setScalar(target.userData.radius)
    }
    path.v1.copy(target.position).lerp(origin.position,.5).addScaledVector(bias,min(1.62,max(1,aspect)));
    path.v0.copy(path.v1).sub(origin.position).setZ(0).setLength(origin.userData.radius+.07).add(origin.position);
    path.v2.copy(path.v1).sub(target.position).setZ(0).setLength(target.userData.radius+.06).add(target.position);
    path.v1.z=.85;
    for(let i=0;i<=n;i++){
      const point=path.getPoint(i/n),v=path.getTangent(i/n);
      const d=index?.018:.016;
      line.setXYZ(i*2,point.x+v.y*d,point.y-v.x*d,point.z);
      line.setXYZ(i*2+1,point.x-v.y*d,point.y+v.x*d,point.z)
    }
    line.needsUpdate=true;stroke.computeBoundingSphere();weak.computeBoundingSphere()
  }
  function draw(t,flight){
    if(aim){aim.visible=!target.visible&&origin.visible;aim.rotation.z=t*.14}
    root.visible=origin.visible&&(target.visible||!!aim);
    if(!root.visible)return;
    const trade=flight?.trade>0,active=Number.isFinite(flight?.progress);
    solid.visible=trade||active;empty.visible=!solid.visible;
    solid.material.color.setHex(flight?.founder?0xffc76a:index?0x64e0c6:0x7dbbff);
    pulse.visible=trade&&!active;
    if(pulse.visible)path.getPoint((t*.24+index*.33)%1,pulse.position);
    craft.draw(t,path,flight)
  }
  return {draw,layout}
}

export function neighborhood(scene){
  const globes=Array.from({length:4},(_,i)=>globe(scene,i));
  const worlds=globes.map(g=>g.root);
  const links=worlds.slice(1).map((node,index)=>route(scene,index,worlds[0],node));
  let ratio;
  function look(cam,aspect){
    const h=max(10,9.75/aspect),w=h*aspect;
    if(aspect!==ratio){
      ratio=aspect;
      const tall=limit((.95-aspect)*2);
      const positions=[[.50,.50,1.44],[.50,.19-.022*tall,.74],
        [.185,.704+.057*tall,.92],[.815,.704+.057*tall,.92]];
      worlds.forEach((node,i)=>{
        const [x,y,r]=positions[i];
        node.position.set((x-.5)*w,(.5-y)*h,0);
        node.userData.radius=r*(1+.09*tall);
        node.scale.setScalar(node.userData.radius)
      });
      links.forEach(link=>link.layout(aspect))
    }
    cam.position.set(0,0,24);cam.quaternion.identity();
    cam.near=.1;cam.far=1500;cam.aspect=aspect;
    cam.fov=360/PI*Math.atan(h/48);
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  function update(time,data){
    globes.forEach((obj,i)=>obj.draw(time,data?.nodes?.[i]));
    links.forEach((obj,i)=>obj.draw(time,data?.lanes?.[i]))
  }
  update(0,null);
  return {look,update,worlds}
}
