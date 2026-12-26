import * as T from './three.js';
import {pos,up,ground,align} from './world.js';

const tau=Math.PI*2, {sin,cos}=Math;
const ivory=0xfff2dc, trim=0x9caec0, carbon=0x162237, alloy=0x425870;
const orange=0xfc7a26, gold=0xffb833, light=0xfff5ce;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// Bake the small fittings into two indexed buffers per deployable section.
// No per-frame geometry construction or light/shadow pass.
class Parts {
  positions=[]; normals=[]; colors=[]; indices=[];
  add(g,color,x=0,y=0,z=0,yaw=0,project=null){
    const start=this.positions.length/3, shade=new T.Color(color);
    g.translate(x,y,z);
    if(yaw)g.rotateY(yaw);
    const {position:p,normal:n}=g.attributes;
    if(project){
      for(let i=0;i<p.count;i++){
        const v=project(p.getX(i),p.getY(i),p.getZ(i));
        p.setXYZ(i,v.x,v.y,v.z);
      }
      g.computeVertexNormals();
    }
    for(let i=0;i<p.count;i++){
      this.positions.push(p.getX(i),p.getY(i),p.getZ(i));
      this.normals.push(n.getX(i),n.getY(i),n.getZ(i));
      this.colors.push(shade.r,shade.g,shade.b);
    }
    if(g.index)for(const k of g.index.array)this.indices.push(start+k);
    else for(let i=0;i<p.count;i++)this.indices.push(start+i);
    g.dispose();
  }
  can(y,r,h,c,bottom=r,sides=16){
    this.add(new T.CylinderGeometry(r,bottom,h,sides),c,0,y);
  }
  slab(y,r,w,h,d,c,yaw,tilt=0){
    this.add(new T.BoxGeometry(w,h,d).rotateX(tilt),c,0,y,r,yaw);
  }
  ring(y,r,w,c,n=24){
    this.add(new T.TorusGeometry(r,w,5,n).rotateX(-Math.PI/2),c,0,y);
  }
  mount(root,mat){
    if(!this.positions.length)return;
    const g=new T.BufferGeometry();
    for(const [key,values] of [['position',this.positions],['normal',this.normals],['color',this.colors]])
      g.setAttribute(key,new T.Float32BufferAttribute(values,3));
    g.setIndex(this.indices);
    const mesh=new T.Mesh(g,mat);
    root.add(mesh);
    return mesh;
  }
}

function station(root,accent,metal,neon){
  const stages=[];
  function stage(height,draw){
    const section=new T.Group(),shell=new Parts(),led=new Parts();
    section.position.y=height;
    draw(shell,led);
    shell.mount(section,metal);led.mount(section,neon);
    root.add(section);stages.push(section);
  }
  stage(0,(a,b)=>{
    // Deep skirt at the downhill edge, with four ceramic stabilisers.
    a.can(-.075,.83,1.02,carbon,1.03,12);
    a.can(.42,.92,.15,trim,1.03,12);
    a.can(.52,.83,.10,ivory,.93,12);
    a.can(.65,.52,.24,alloy,.64);
    b.can(.764,.522,.06,accent);
    a.can(.84,.443,.102,ivory,.55);
    a.can(.91,.34,.066,carbon);
    b.add(new T.SphereGeometry(.266,12,6).scale(1,.78,1),accent,0,.913,0);
    for(let i=0;i<4;i++){
      const angle=tau*(i+.5)/4;
      a.slab(.1,.888,.331,.74,.216,ivory,angle,-.27);
      a.slab(.236,.944,.263,.151,.117,orange,angle,-.27);
      b.slab(.305,.926,.167,.036,.132,light,angle,-.27);
      for(const j of [-1,0,1])
        b.slab(.065,.894,.061,.21,.053,accent,angle+tau/8+j*.119,-.193);
    }
  });
  stage(.905,(a,b)=>{
    a.can(.126,.292,.245,carbon,.343);
    a.can(.578,.152,.68,trim,.211,10);
    a.can(.985,.15,.15,orange,.173,10);
    a.can(1.246,.122,.40,carbon,.157);
    for(let i=0;i<3;i++){
      const angle=tau*i/3+.2;
      a.slab(.524,.336,.126,1.21,.111,ivory,angle,-.25);
      b.slab(.546,.396,.043,.673,.026,accent,angle,-.25);
    }
    a.can(1.446,.267,.153,ivory,.144);
    b.can(1.59,.207,.139,accent);
    a.can(1.70,.163,.086,ivory,.251);
    b.can(1.768,.085,.061,light);
  });
  stage(1.55,(a,b)=>{
    // Four inward-sloping photovoltaic leaves with split cobalt cells.
    for(let i=0;i<4;i++){
      const yaw=(i+.5)*tau/4;
      a.slab(.011,.49,.10,.106,.686,alloy,yaw,-.36);
      a.slab(.089,.697,.509,.084,.782,ivory,yaw,-.36);
      for(let j=-1;j<=1;j++)for(const k of [-1,1]){
        a.add(new T.BoxGeometry(.198,.025,.219).rotateX(-.36),j?0x174585:0x2a60a5,
          .113*k,.145+.088*j,.677+.23*j,yaw);
      }
      b.slab(.223,1.064,.353,.037,.049,accent,yaw,-.36);
    }
    a.can(.606,.243,.139,trim,.203);
    b.ring(.614,.351,.026,accent,20);
  });
  stage(2.64,(a,b)=>{
    // Concave receiver with a suspended feed and a brushed metal rim.
    a.can(.122,.097,.296,alloy);
    a.can(.287,.22,.102,orange,.12);
    const profile=[[.09,.302],[.34,.34],[.59,.442],[.78,.576],
      [.78,.637],[.59,.51],[.34,.417],[.09,.379]].map(([x,y])=>new T.Vector2(x,y));
    a.add(new T.LatheGeometry(profile,24),ivory);
    a.ring(.611,.779,.038,alloy);
    b.ring(.643,.779,.018,accent);
    for(let i=0;i<3;i++){
      const angle=tau*i/3;
      a.slab(.879,.403,.039,.043,.884,trim,angle,.692);
      b.slab(.656,.746,.106,.049,.069,light,angle);
    }
    a.can(1.122,.15,.157,carbon,.112,10);
    b.add(new T.IcosahedronGeometry(.118,0),light,0,1.221);
    b.ring(1.122,.16,.029,accent,14);
  });
  return stages;
}

// Pads wrap over the true height field, including the downhill lake shore.
// A shallow bevel rises just above the nearby pedestrian paving.
function pad(x,z,index,accent,shell,led,root,activeMat){
  const floor=(a,b,c)=>pos(x+a,z+c,ground(x+a,z+c)+b);
  const points=[[.003,.123],[.447,.123],[.624,.143],[.76,.158],[.869,.115],[.925,.015],[.932,-.156]];
  function lathe(parts,c,profile){
    parts.add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24),c,0,0,0,0,floor);
  }
  lathe(shell,carbon,points.slice(0,4).reverse());
  lathe(shell,ivory,points.slice(3).reverse());
  lathe(led,accent,[[.71,.165],[.643,.164]]);
  for(let j=0;j<4;j++){
    const a=tau*(j+.5)/4;
    shell.add(new T.BoxGeometry(.136,.043,.115),orange,0,.156,.794,a,floor);
  }
  for(let j=0;j<=index;j++){
    const u=(j-index*.5)*.296;
    led.add(new T.CylinderGeometry(.099,.105,.022,10),0xffffff,u,.15,0,0,floor);
  }
  const signal=new Parts();
  for(let i=0;i<3;i++){
    const arc=new T.RingGeometry(.751,.864,10,1,i*tau/3+.045,tau/3-.09).rotateX(-Math.PI*.5);
    signal.add(arc,0xffffff,0,.186,0,0,floor);
  }
  const rim=signal.mount(root,activeMat);rim.visible=false;
  return {rim,center:pos(x,z,ground(x,z)),up:up(x,z),slopeX:ground(x+.5,z)-ground(x-.5,z),
    slopeZ:ground(x,z+.5)-ground(x,z-.5)};
}

export function beacons(scene,coords){
  const root=new T.Group();
  root.name='Meadow relay network';scene.add(root);
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.13,side:T.DoubleSide});
  const neon=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const activeMat=new T.MeshBasicMaterial({color:gold,toneMapped:false,side:T.DoubleSide});
  const shell=new Parts(),led=new Parts();
  const sites=coords.map(({hub:[x,z],pads},i)=>{
    const base=align(new T.Group(),x,z);
    root.add(base);
    const accent=i?0xffa46f:0x52f9e3;
    const stages=station(base,accent,metal,neon);
    const targets=pads.map(([x,z],j)=>pad(x,z,j,accent,shell,led,root,activeMat));
    return {base,stages,targets,axis:up(x,z),height:0,tip:pos(x,z,ground(x,z)+3.861),level:-1,since:0};
  });
  shell.mount(root,metal);led.mount(root,neon);

  const m=new T.Matrix4(),v=V(),q=new T.Quaternion(),scale=V();
  const photonCount=8;
  function lights(count){
    const points=new T.InstancedMesh(new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({toneMapped:false}),count);
    points.instanceMatrix.setUsage(T.DynamicDrawUsage);
    points.frustumCulled=false;root.add(points);
    return points;
  }
  const photons=lights(sites.length*photonCount);
  for(let i=0;i<photons.count;i++)photons.setColorAt(i,new T.Color(i%3?gold:light));
  const a=sites[0].tip,b=sites[1].tip;
  const middle=a.clone().lerp(b,.5);
  middle.addScaledVector(middle.clone().normalize(),a.distanceTo(b)*.281);
  const curve=new T.QuadraticBezierCurve3(a,middle,b);
  const bridge=new T.Mesh(new T.TubeGeometry(curve,42,.024,5,false),
    new T.MeshBasicMaterial({color:0x70f9fa,transparent:true,opacity:.68,depthWrite:false,toneMapped:false}));
  root.add(bridge);
  const packets=lights(12),axis=V(0,1,0),tangent=V(),ab=b.clone().sub(middle),ac=middle.clone().sub(a);
  for(let i=0;i<12;i++)packets.setColorAt(i,new T.Color(i%4?0x51faff:light));
  // Each end of the link follows the corresponding telescoping antenna.
  // Offset the 43 cross sections only when the mast heights change.
  const tube=bridge.geometry.attributes.position, original=tube.array.slice();
  const fractions=Array.from({length:43},(_,i)=>curve.getUtoTmapping(i/42));
  const homeA=a.clone(),homeB=b.clone(),da=V(),db=V();
  function attach(){
    da.copy(sites[0].axis).multiplyScalar(sites[0].height-3.861);
    db.copy(sites[1].axis).multiplyScalar(sites[1].height-3.861);
    a.copy(homeA).add(da);b.copy(homeB).add(db);
    ac.subVectors(middle,a);ab.subVectors(b,middle);
    for(let i=0;i<43;i++){
      const u=fractions[i];
      v.copy(da).multiplyScalar((1-u)**2).addScaledVector(db,u*u);
      for(let j=6*i;j<6*i+6;j++){
        const k=j*3;
        tube.setXYZ(j,original[k]+v.x,original[k+1]+v.y,original[k+2]+v.z);
      }
    }
    tube.needsUpdate=true;
  }
  let count=0;
  function update(t,zoom,levels,activePads,linked){
    root.visible=zoom<1.78;
    if(!root.visible)return;
    count=0;
    let resize=false;
    for(let i=0;i<sites.length;i++){
      const site=sites[i],level=levels[i]|0;
      if(site.level!==level) {
        site.since=site.level<0||t<.01?t-1:t;
        site.level=level;
      }
      for(let j=0;j<4;j++){
        const piece=site.stages[j];
        piece.visible=j<=level;
        if(piece.visible)piece.scale.y=j===level&&j>0?.01+.99*T.MathUtils.smoothstep(t-site.since,0,.63):1;
      }
      const height=level===3?2.64+1.221*site.stages[3].scale.y:
        level===2?2.673:level===1?.905+1.768*site.stages[1].scale.y:1.08;
      if(site.height!==height){site.height=height;resize=true}
      const target=activePads[i];
      for(let j=0;j<site.targets.length;j++)site.targets[j].rim.visible=j===target;
      const pad=site.targets[target];
      if(!pad||zoom>1.29)continue;
      for(let k=0;k<photonCount;k++){
        const phase=(t*.67+k*.375+i*.17)%1;
        const angle=t*.94+k*tau/photonCount;
        const radius=.809-.278*phase;
        const x=radius*cos(angle),z=radius*sin(angle);
        const size=(.022+.031*sin(Math.PI*phase))*(1+zoom*.48);
        v.copy(pad.center).addScaledVector(pad.up,.224+phase*.98+x*pad.slopeX+z*pad.slopeZ);
        v.x+=x;v.z+=z;
        m.makeScale(size,1.72*size,size).setPosition(v);photons.setMatrixAt(count++,m);
      }
    }
    photons.count=count;photons.visible=count>0;
    photons.instanceMatrix.needsUpdate=true;
    activeMat.color.setRGB(1,.5+.19*sin(t*4.7),.046);
    if(resize)attach();
    bridge.visible=packets.visible=!!linked;
    if(!linked)return;
    bridge.material.opacity=.67+.12*sin(t*3.3);
    for(let i=0;i<12;i++){
      const j=i%4, u=(t*.342+Math.floor(i/4)/3+1-.011*j)%1;
      curve.getPoint(u,v);
      tangent.lerpVectors(ac,ab,u).normalize();
      q.setFromUnitVectors(axis,tangent);
      const r=(.111-.022*j)*(1+.46*zoom);
      scale.set(r,r*1.8,r);
      packets.setMatrixAt(i,m.compose(v,q,scale));
    }
    packets.instanceMatrix.needsUpdate=true;
  }
  update(0,0,[0,0],[0,0],false);
  return update;
}
