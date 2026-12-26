// Expedition sites. Static geology is batched separately so the software
// renderer can cache the landscape while the rovers and machinery move.
import * as T from './three.js';
import {craft} from './shipyard.js';

const {sin,cos,PI,hypot}=Math, tau=PI*2;
const bone=0xfff4d6,steel=0x87a9ca,hull=0x314c70,ink=0x0c1c3d,orange=0xff842d,
      amber=0xffbf38,mint=0x74fff3,white=0xf7ffff,teal=0x0fa397;
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.12,side:T.DoubleSide});
const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const group=(parent,x=0,y=0,z=0)=>{
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
};
class Batch {
  p=[];n=[];c=[];i=[];
  add(geo,color,x=0,y=0,z=0,angle=0){
    const {position:p,normal:n}=geo.attributes,c=new T.Color(color),start=this.p.length/3;
    if(angle)geo.rotateY(angle);
    for(let i=0;i<p.count;i++){
      this.p.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
      this.n.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(c.r,c.g,c.b);
    }
    if(geo.index)for(const j of geo.index.array)this.i.push(start+j);
    else for(let j=0;j<p.count;j++)this.i.push(start+j);
    geo.dispose();
  }
  box(x,y,z,w,h,d,c,a=0){this.add(new T.BoxGeometry(w,h,d),c,x,y,z,a)}
  drum(x,y,z,r,h,c,b=r,n=12,a=0){this.add(new T.CylinderGeometry(r,b,h,n),c,x,y,z,a)}
  ring(x,y,z,r,w,c,n=32){this.add(new T.RingGeometry(r-w,r,n).rotateX(-PI/2),c,x,y,z)}
  // Ground contact and the footprint of the shadow cast by a vertical feature.
  shade(x,z,r,h,c,y=.009){
    const len=.77*h;
    this.add(new T.CircleGeometry(r,10).rotateX(-PI/2),c,x+.54*h,y,z-.54*h);
    if(len>0)this.add(new T.PlaneGeometry(2*r,len).rotateX(-PI/2),c,x+.27*h,y,z-.27*h,-PI/4);
  }
  emit(parent,material=metal){
    const g=new T.BufferGeometry();
    for(const [key,a] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.i);
    const mesh=new T.Mesh(g,material);parent.add(mesh);return mesh;
  }
}
const palette=[
  {floor:0xec8a55,shade:0x9d483f,stone:0x98394a,ridge:0xcd5731,cap:0xffa762,accent:teal,
   ore:0x1542dc,vein:0x009fff,flare:0x6afaff},
  {floor:0xa3d6f2,shade:0x557fc1,stone:0x28568d,ridge:0x37add4,cap:0xe3ffff,accent:orange,
   ore:0x5a9c0f,vein:0xc6fb1f,flare:0xfaffa1}
];
function geology(scene,ice,p){
  const root=group(scene),land=new Batch(),ore=new Batch(),shine=new Batch();
  root.userData.immovable=true;
  let seed=1943+ice;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Flat landing plain with irregular patches of sediment. The distant
  // mountain ridges are lower in contrast than the near basalt and ice.
  const grid=new T.PlaneGeometry(64,64,46,46).rotateX(-PI/2).toNonIndexed();
  const points=grid.attributes.position;
  const base=new T.Color(p.floor),shade=new T.Color(p.shade),cap=new T.Color(p.cap);
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    points.setXYZ(i,x+.29*sin(x*1.4+z*5),0,z+.36*cos(z*2+x*7));
  }
  const colors=[];
  for(let i=0;i<points.count;i+=3){
    const x=points.getX(i),z=points.getZ(i);
    const c=base.clone().lerp(shade,Math.min(.85,Math.max(0,(hypot(x,z)-4)*.06)))
      .lerp(cap,.11+.1*sin(x+z*.62)+rnd()*.095).multiplyScalar(.87+.14*rnd());
    for(let k=0;k<3;k++)colors.push(c.r,c.g,c.b);
  }
  grid.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  root.add(new T.Mesh(grid,metal));
  function ridge(x,z,r,h){
    const a=rnd()*tau,n=5+Math.floor(rnd()*3);
    const taper=.84;
    land.shade(x,z,r*1.11,0,p.shade);
    land.shade(x,z,r*.82,h,p.shade);
    if(ice){
      // Split glacier fins tilted in the prevailing wind.
      for(let j=-1;j<=1;j++){
        const h1=h*(j?.66:1),w=r*(j?.49:.69),xx=x+j*r*.62;
        land.add(new T.CylinderGeometry(.33*w,w,h1,5).translate(0,h1*.46,0).rotateZ(.23),
          j?0x3e94c4:p.stone,xx,0,z,a);
        land.add(new T.CylinderGeometry(.37*w,.48*w,h1*.17,5).translate(0,h1*.82,0).rotateZ(.23),
          p.ridge,xx,0,z,a);
        land.add(new T.CylinderGeometry(.24*w,.39*w,h1*.12,5).translate(0,h1*.95,0).rotateZ(.23),
          p.cap,xx,0,z,a);
      }
      return;
    }
    land.drum(x,h*.19,z,r*.87,h*.44,p.stone,r*1.15,n,a);
    land.drum(x,h*.46,z,r*.83,h*.12,p.ridge,r*.87,n,a);
    land.drum(x,h*.69,z,r*taper,h*.35,p.stone,r*.83,n,a);
    land.drum(x,h*.9,z,r*taper*.94,h*.12,p.ridge,r*taper*1.04,n,a);
    land.drum(x,h*.983,z,r*taper*.85,h*.087,p.cap,r*taper,n,a);
  }
  for(let i=0;i<48;i++){
    const a=tau*i/48,d=10+rnd()*6;
    ridge(d*sin(a),d*cos(a),.8+rnd()*2.8,(2+rnd()*5)*(cos(a)>.3?.23:1));
  }
  for(let i=0;i<25;i++){
    const a=tau*i/25,d=7.8+rnd()*1.2;
    ridge(d*sin(a),d*cos(a),.52+rnd()*1.13,(1+rnd()*2.8)*(cos(a)>.18?.31:1));
  }
  for(let i=0;i<440;i++){
    const a=rnd()*tau,d=3.9+rnd()*7,x=d*sin(a),z=d*cos(a),r=(.04+rnd()**3*.43)*(d<5?.36:1);
    if(d<5&&Math.abs(x)<4.6&&Math.abs(z)<4.7)continue;
    land.shade(x,z,r*1.16,.13,p.shade);
    land.add(new T.IcosahedronGeometry(r).scale(1,.48+rnd()*.8,.8),[p.stone,p.ridge,p.cap][i%3],x,.08*r,z,a);
  }
  function crystals(x,z,s,count){
    land.shade(x,z,1.39*s,0,p.shade);
    land.drum(x,.1*s,z,1.06*s,.21*s,p.stone,1.35*s,8);
    for(let i=0;i<count;i++){
      const a=i*2.4,d=i?s*(.37+rnd()*.7):0,xx=x+sin(a)*d,zz=z+cos(a)*d;
      const h=i?s*(.43+rnd()*.98):s*1.94,r=h*.21,lean=i?.29+rnd()*.46:.14;
      const cut=(b,t,y,l,c,batch=ore)=>{
        batch.add(new T.CylinderGeometry(t*r,b*r,l*h,5).translate(0,h*y,0).rotateX(lean),c,xx,.09*s,zz,a);
      };
      cut(.83,1,.355,.71,i%2?p.ore:p.vein);
      cut(1.01,.94,.73,.04,p.flare,shine);
      cut(.94,0,.875,.25,i%2?p.vein:p.flare);
    }
  }
  crystals(-2.05,3.68,1,12);
  crystals(-5.46,-2.77,.83,9);
  crystals(4.64,-4.25,.71,7);
  crystals(5.62,.75,.55,7);
  crystals(-.3,-6,.52,6);
  land.emit(root);ore.emit(root);shine.emit(root,glow);
}
const sites=[[2.72,-1.86,1.47,2.57],[-.58,-3.18,1.65,3.1],[-3.67,-.55,1.52,2.2],[2.49,2.55,1.76,.55]];
function structure(scene,i,p){
  const [x,z,r,h]=sites[i],root=group(scene,x,0,z);
  const m=new Batch(),l=new Batch(),rotor=new Batch();
  m.shade(0,0,r*1.12,0,p.shade);
  m.shade(0,0,r*.63,h,p.shade);
  m.drum(0,.13,0,r,.25,ink,r*1.05);
  m.drum(0,.28,0,r,.12,steel);
  m.drum(0,.35,0,r*.91,.055,hull);
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    l.box(r*.94*sin(a),.359,r*.94*cos(a),.26,.06,.08,k%2?mint:white,a);
  }
  if(i===0){
    m.drum(0,.73,0,.59,.72,teal,.77);
    m.drum(0,1.25,0,.44,.52,ink,.59);
    l.drum(0,1.16,0,.56,.13,mint);
    m.drum(0,1.55,0,.44,.28,bone,.59);
    m.drum(0,2,0,.16,.87,hull);
    m.drum(0,2.42,0,.29,.17,amber,.42);
    l.drum(0,2.55,0,.14,.12,mint);
    rotor.box(0,0,0,3.04,.12,.13,steel);
    for(const j of [-1,1]){
      rotor.box(j*1.14,0,0,1.23,.11,1.72,bone);
      for(let a=-1;a<=1;a++)for(let k=-2;k<=2;k++)
        rotor.box(j*1.14+a*.375,.07,k*.316,.334,.07,.28,k%2?0x2354bc:0x183b92);
      for(let k=-1;k<=1;k++){
        m.drum(j*.92,.64,k*.49,.215,.54,bone);
        m.drum(j*.92,.96,k*.49,.145,.13,amber,.214);
      }
    }
  }else if(i===1){
    m.drum(0,.96,0,1.12,1.18,hull,1.27,8);
    m.drum(0,1.44,0,1.2,.43,bone,1.22,8);
    m.drum(0,1.74,0,.96,.21,p.accent,1.22,8);
    for(const j of [-1,1]){
      m.drum(j*.69,2,-.32,.44,1.1,ink,.48);
      for(let k=0;k<3;k++)l.drum(j*.69,2.01+k*.17,-.32,.45,.078,p.flare);
      m.drum(j*.69,2.63,-.32,.47,.29,bone,.53);
      m.drum(j*.69,2.86,-.32,.31,.21,hull,.4);
      m.drum(j*.69,2.98,-.32,.33,.1,ink);
      m.box(j*.83,.97,.85,.235,1.19,.36,orange);
    }
    m.box(0,.78,1.18,1.21,.89,.34,ink);
    l.box(0,1.07,1.365,.98,.098,.05,p.flare);
    m.box(0,.391,1.42,1.06,.1,.74,steel);
    for(let k=-1;k<=1;k++)m.box(k*.34,.61,1.42,.28,.32,.36,p.ore);
    for(let k=0;k<6;k++)rotor.box(.45*sin(k*PI/3),0,.45*cos(k*PI/3),.24,.08,.59,steel,k*PI/3+.4);
  }else if(i===2){
    m.drum(0,.76,0,1.23,.84,bone,1.1);
    m.drum(0,1.21,0,1.23,.48,ink);
    m.drum(0,1.51,0,1.08,.21,p.accent,1.29);
    m.add(new T.SphereGeometry(.99,14,6,0,tau,0,PI/2).scale(1,.73,1),0x2a97bb,0,1.6,0);
    for(let k=0;k<12;k++){
      let a=k*PI/6;
      m.box(1.21*sin(a),1.21,1.21*cos(a),.073,.47,.095,bone,a);
      l.box(1.19*sin(a+.26),1.18,1.19*cos(a+.26),.45,.19,.048,0xffdf81,a+.26);
    }
    m.box(.58,.71,1.08,.74,.77,.52,hull,.42);
    m.box(.67,.7,1.29,.44,.66,.17,mint,.42);
    m.drum(-.92,2,-.38,.054,1.26,bone);
    rotor.add(new T.CylinderGeometry(.44,.11,.25,12).rotateX(.73),bone,0,.06,0);
    rotor.box(0,.29,.19,.068,.09,.14,orange);
  }else{
    m.drum(0,.401,0,1.43,.071,ink);
    l.ring(0,.447,0,1.33,.074,amber);
    for(let k=0;k<4;k++){
      let a=k*PI/2+.63;
      m.box(1.59*sin(a),.55,1.59*cos(a),.52,.49,.32,bone,a);
      l.box(1.59*sin(a),.82,1.59*cos(a),.38,.086,.21,mint,a);
    }
    for(let j of [-1,1])m.box(j*.36,.45,0,.14,.02,1.16,bone);
    m.box(0,.45,0,.67,.02,.14,bone);
    m.drum(-1.58,1,-.96,.1,2.01,steel);
    m.drum(-1.58,1.86,-.96,.23,.31,orange,.29);
    rotor.box(0,0,0,.63,.14,.17,mint);
  }
  m.emit(root);l.emit(root,glow);
  const top=rotor.emit(root,i===3?glow:metal);
  top.position.set(...[[0,1.92,0],[0,1.91,.46],[-.92,2.64,-.38],[-1.58,2.13,-.96]][i]);
  const scan=new Batch();scan.ring(0,0,0,r*1.06,.07,amber,12);
  const build=scan.emit(root,glow);
  return (t,level,project)=>{
    const building=project?.stage===i&&level<=i;
    root.visible=level>i||building;
    if(!root.visible)return;
    const phase=building?.08+.92*project.progress:1;
    root.scale.y=phase;
    build.visible=building;
    build.position.y=h+.12*sin(t*4);
    top.rotation.y=i===0?.3*sin(t*.38):i===2?t*.82:t*3;
    if(!i)top.rotation.x=.32;
  };
}
// A full work cycle consists of driving out, cutting, turning and hauling.
// All three rovers remain on the same level plain as the wheels.
function rover(scene,k,p){
  const base=group(scene),body=group(base),m=new Batch(),l=new Batch();
  const [sx,sz,ex,ez]=[[-.05,-.81,-1.21,2.01],[1.5,.12,4.53,.41],[-1.39,-1,-2.89,2.03]][k];
  const color=[amber,teal,orange][k];
  m.shade(0,0,.54,0,p.shade,.018);
  for(const j of [-1,1]){
    for(let f=-1;f<=1;f++){
      m.add(new T.CylinderGeometry(.161,.161,.17,9).rotateZ(PI/2),ink,j*.364,.166,f*.333);
      m.add(new T.CylinderGeometry(.087,.087,.034,9).rotateZ(PI/2),steel,j*.46,.166,f*.333);
    }
    m.box(j*.31,.39,0,.18,.082,.84,color);
  }
  m.box(0,.29,0,.62,.29,.86,hull);
  m.box(0,.48,0,.58,.18,.84,bone);
  m.box(0,.69,.178,.61,.33,.416,color);
  m.box(0,.7,.361,.65,.245,.135,ink);
  m.box(0,.6,-.22,.55,.11,.34,hull);
  m.drum(.2,.99,.15,.027,.32,hull);
  l.drum(.2,1.16,.15,.061,.08,mint);
  for(const j of [-1,1])l.box(j*.148,.713,.438,.103,.136,.036,mint);
  m.emit(body);l.emit(body,glow);
  const drill=new Batch(),cargo=new Batch(),spark=new Batch();
  drill.add(new T.CylinderGeometry(.052,.153,.39,8).rotateX(PI/2),steel,0,0,.17);
  drill.add(new T.CylinderGeometry(.123,.13,.13,8).rotateX(PI/2),orange);
  const head=drill.emit(body);
  for(let j=-1;j<=1;j++)cargo.add(new T.OctahedronGeometry(.163).scale(.85,1.3,1),j?p.vein:p.flare,j*.176,.744,-.26);
  const load=cargo.emit(body);
  for(let j=0;j<7;j++)spark.box(.17*sin(j*7),.17*cos(j*7),.04*sin(j),.05,.087,.046,j%2?white:amber);
  const sparks=spark.emit(head,glow);sparks.position.z=.43;
  if(k)base.scale.setScalar(.81);
  const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  return (t,site)=>{
    base.visible=k<site.workers;
    if(!base.visible)return;
    const surveying=site.survey<100;
    const c=surveying?site.survey/100:k?(site.cycle+(k===1?.43:.16))%1:site.cycle;
    const u=ease(c,0,.36)-ease(c,.64,.95);
    const dig=!surveying&&c>.36&&c<.56;
    base.position.set(sx+(k===2?u*u:u)*(ex-sx),0,sz+u*(ez-sz));
    base.rotation.y=Math.atan2((ex-sx)*(k===2?2*u:1),ez-sz)+PI*(ease(c,.56,.64)+ease(c,.95,1));
    body.position.y=dig?.009*sin(39*t):0;
    head.position.set(0,.31,.434+(dig?.091+.087*sin(t*28):0));
    head.rotation.z=t*8;
    load.visible=!surveying&&c>=.53&&c<.98;
    sparks.visible=dig;
    sparks.scale.setScalar(.85+.35*cos(22*t));
  };
}

export function surface(scene,index){
  const p=palette[index];
  geology(scene,index,p);
  const buildings=sites.map((_,i)=>structure(scene,i,p));
  const workers=[0,1,2].map(k=>rover(scene,k,p));
  const pad=group(scene,sites[3][0],0,sites[3][1]);
  const marker=new Batch();
  marker.ring(0,.02,0,1.63,.046,bone);
  for(let j=0;j<8;j++)marker.box(1.68*sin(j*PI/4),.13,1.68*cos(j*PI/4),.093,.25,.093,amber);
  const beacon=marker.emit(pad,glow);
  const dock=group(pad),ships=[0,1,2].map(n=>craft(n));
  dock.add(...ships);dock.rotation.y=.24;
  for(const ship of ships){ship.scale.setScalar(3.03);ship.position.y=.434}
  const mask=new Batch();
  mask.add(new T.CircleGeometry(1,18).scale(1.47,.76,1).rotateX(-PI/2),p.shade,0,.019);
  const footprint=mask.emit(dock);
  const survey=new Batch();
  survey.ring(0,.03,0,1,.014,p.flare);
  const sweep=survey.emit(scene,glow);
  function update(time,site){
    for(const change of buildings)change(time,site.level,site.project);
    for(const move of workers)move(time,site);
    sweep.visible=site.landed&&site.survey<100;
    sweep.scale.setScalar(.1+(time*1.75)%5.2);
    pad.visible=Boolean(site.landed||site.docked||site.level);
    const progress=site.project?.stage===3?.08+.92*site.project.progress:0;
    beacon.visible=site.level<4&&!progress;
    dock.visible=site.docked;
    dock.position.y=.445*(site.level>=4?1:progress);
    footprint.visible=beacon.visible;
    const selected=site.shipId??(site.level>=4?2:index);
    for(let n=0;n<ships.length;n++)ships[n].visible=n===selected;
  }
  function look(cam,aspect){
    cam.fov=33;cam.near=.1;cam.far=180;cam.aspect=aspect;
    cam.position.set(.25,.72,.65).normalize().multiplyScalar(Math.max(18.4,20.4/aspect));
    cam.position.y+=.58;cam.lookAt(0,.58,0);cam.updateProjectionMatrix();
  }
  return {update,look};
}
