import * as T from './three.js';
import {R,smooth} from './world.js?v=05';

const tau=2*Math.PI, radius=R+48;
// Kepler scaling relative to the two original relays at r=249. All positions
// come from the saved clock, so closing the map or pausing never shifts a slot.
const rate=.051*(249/radius)**1.5;
const ink=0x132642,slate=0x305067,gold=0xffb54e,foil=0xffe9a2,ice=0xf3ffff,mint=0x5cffe4;
const paint=(color,opacity=1)=>new T.MeshBasicMaterial({
  color,side:T.DoubleSide,toneMapped:false,transparent:opacity<1,opacity,depthWrite:opacity===1
});

// One faceted mesh per craft. The bus keeps +Y pointed at zenith, the
// reflector points down, and the two segmented solar wings trail the orbit.
function satellite(){
  const p=[],col=[],index=[];
  function fit(shape,tint,x,y,z){
    const first=p.length/3,a=shape.attributes.position,n=shape.attributes.normal;
    const c=new T.Color(tint);
    for(let k=0;k<a.count;k++){
      p.push(a.getX(k)+x,a.getY(k)+y,a.getZ(k)+z);
      const light=.66+.31*Math.abs(n.getZ(k))+.18*n.getY(k)-.12*n.getX(k);
      col.push(c.r*light,c.g*light,c.b*light)
    }
    for(const id of shape.index.array)index.push(first+id);
    shape.dispose()
  }
  const box=(x,y,z,w,h,d,c)=>fit(new T.BoxGeometry(w,h,d),c,x,y,z);
  const can=(y,r,r2,h,c)=>fit(new T.CylinderGeometry(r,r2,h,8),c,0,y,0);
  box(0,.35,0,13.2,1.42,1.32,ice);
  for(const side of [-1,1]){
    const x=side*11.32;
    box(x,.5,0,13.75,7.8,.67,0x74f7ea);
    box(x,.5,0,12.98,7.03,.78,ink);
    for(let i=0;i<3;i++)for(const j of [-1,1]){
      box(x+4.26*(i-1),.5+j*1.69,0,3.87,3.02,.94,j===1?0x2281b4:0x12528b)
    }
    box(x,.5,0,13.21,.31,1.01,0x90faff);
    box(18.12*side,.5,0,.85,4.98,1.03,ice);
    box(4.18*side,.45,0,1.02,2.92,1.61,gold)
  }
  can(.15,3.87,3.87,7.81,ink);
  can(.47,3.96,3.96,5.21,gold);
  can(3.35,3.94,3.94,.84,foil);
  can(4.45,1.78,2.67,1.46,slate);
  can(5.44,1.4,1.9,.77,mint);
  can(-3.19,3.88,3.88,.87,foil);
  can(-4.13,1.18,1.18,1.09,slate);
  can(-5.35,1.41,4.54,1.88,ice);
  can(-6.56,4.62,4.62,.61,mint);
  can(-7.61,.48,.48,1.55,gold);
  for(const z of [-3.84,3.84]){
    box(0,.44,z,3.85,3.68,.53,ink);
    box(0,.44,z*1.08,2.28,2.26,.43,mint)
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(index);
  const mat=paint(0xffffff);mat.vertexColors=true;
  return new T.Mesh(g,mat)
}

// Indexed strips work in both renderers. They retain depth testing, so the
// far side disappears behind the planet when the player rotates the globe.
function orbit(width,tint,alpha,dashes=false,span=tau,offset=0){
  const steps=span===tau?240:18;
  const g=new T.RingGeometry(radius-width/2,radius+width/2,steps,1,offset,span);
  if(dashes){
    const kept=[];
    for(let k=0;k<steps;k+=3)kept.push(...g.index.array.subarray(k*6,(k+1)*6));
    g.setIndex(kept)
  }
  return new T.Mesh(g,paint(tint,alpha))
}
export function relays(scene){
  const plane=new T.Group(),wheel=new T.Group();
  plane.name='Village relay orbit';scene.add(plane);
  plane.rotation.x=.31-Math.PI/2;
  const plan=orbit(1.7,0xf9eaba,.74,true),line=orbit(1.34,0x95ffe8,.73),glow=orbit(4.62,0x3fdcca,.16);
  plane.add(plan,glow,line,wheel);
  const satellites=[];
  function create(){
    const frame=new T.Group(),craft=satellites.length?satellites[0].craft.clone():satellite();
    craft.position.y=radius;
    const wake=orbit(2.7,0xffdc88,.88,false,.248,Math.PI/2-.345);
    frame.add(craft,wake);wheel.add(frame);
    return {frame,craft,wake}
  }
  return function update(t,zoom,l,show){
    const count=Math.min(6,l.beacons);
    const fade=show?1:smooth(1.49,1.88,zoom)*(1-smooth(2.13,2.64,zoom));
    plane.visible=fade>.01&&(show||count>0);
    if(!plane.visible)return;
    plan.visible=count===0;
    line.visible=glow.visible=count>0;
    line.material.opacity=fade*(show?.81:.48);
    glow.material.opacity=fade*(show?.21:.09);
    wheel.rotation.z=(l.time*rate)%tau+.37;
    while(satellites.length<count)satellites.push(create());
    for(let i=0;i<satellites.length;i++){
      const {frame,craft,wake}=satellites[i];
      frame.visible=i<count;
      if(!frame.visible)continue;
      frame.rotation.z=i*tau/count;
      craft.scale.setScalar(fade*(show?1:.7));
      wake.visible=show
    }
  }
}
