import * as T from './three.js';
import {R,PI,clamp,mix,smooth,up,pos,proj,ground,Y,vec} from './world.js';
import {makeRover,makeSatellite} from './rover.js';

export function player(scene,obstacles){
 const rover=makeRover();scene.add(rover.root);
 const n=up(0,36),v=vec(),fwd=vec(0,0,-1),basis=new T.Quaternion(),mat=new T.Matrix4();
 const shadow=new T.Mesh(new T.CircleGeometry(1,32).rotateX(-PI/2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 tex;void main(){float f=1.-smoothstep(.12,.5,length(tex-.5));gl_FragColor=vec4(.012,.019,.032,.68*f);}'
 }));
 shadow.scale.set(1.6,1,1.43);scene.add(shadow);
 const pulse=new T.Mesh(new T.RingGeometry(.98,1,90).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x7ffff5,transparent:true,depthWrite:false,side:T.DoubleSide}));
 scene.add(pulse);pulse.visible=false;
 let boostTimer=0,charge=1,scanTimer=0,heading=0,lastH=0;
 const p={n,v,x:0,z:36,h:4,charge,root:rover.root,yaw:.105,tilt:0};
 p.go=(x,z,yaw=0)=>{p.x=x;p.z=z;p.yaw=yaw;p.tilt=0;n.copy(up(x,z));v.set(0,0,0);heading=yaw;boostTimer=scanTimer=0;lastH=0};
 p.boost=()=>{if(charge<.24||boostTimer>0)return false;boostTimer=1.38;charge-=.24;return true};
 p.scan=()=>{scanTimer=1.55;pulse.position.copy(rover.root.position);pulse.quaternion.copy(basis)};
 function physics(dt,a,b){
   const {x,z}=p,fast=boostTimer>0;
   let h=ground(x,z);const wet=h<.05;
   basis.setFromUnitVectors(Y,n);
   const sx=(ground(x+.44,z)-ground(x-.44,z))/.88,sz=(ground(x,z+.44)-ground(x,z-.44))/.88;
   const tangent=vec(a,0,b).applyAxisAngle(Y,-p.yaw);
   if(fast&&tangent.lengthSq()<.003)tangent.set(0,0,-1).applyAxisAngle(Y,-p.yaw);
   const input=tangent.length();
   if(input>.025){
    let ang=Math.atan2(tangent.x,-tangent.z);
    heading+=Math.atan2(Math.sin(ang-heading),Math.cos(ang-heading))*(1-Math.exp(-dt*9));
   }
   const accel=(fast?28:18)*(wet?.77:1);
   tangent.multiplyScalar(accel);
   if(!wet&&input>.02){tangent.x-=clamp(sx,-.65,.65)*11;tangent.z-=clamp(sz,-.65,.65)*11}
   v.addScaledVector(tangent.applyQuaternion(basis),dt);
   v.multiplyScalar(Math.exp(-dt*(input>.02?(fast?1.54:2.35):4.15)));
   v.projectOnPlane(n);v.clampLength(0,fast?19:10);
   if(v.lengthSq()<.0006){v.set(0,0,0);return}
   let candidate=n.clone().multiplyScalar(R).addScaledVector(v,dt).normalize(),[cx,cz]=proj(candidate);
   if(Math.hypot(cx,cz)<163){
    for(const o of obstacles){
     const dx=cx-o.x,dz=cz-o.z,l2=dx*dx+dz*dz,limit=o.r+.71;
     if(l2>=limit*limit)continue;
     const dist=Math.sqrt(l2)||.001;
     cx=o.x+dx*limit/dist;cz=o.z+dz*limit/dist;
     let axis=vec(dx/dist,0,dz/dist).applyQuaternion(basis),impact=axis.dot(v);
     if(impact<0)v.addScaledVector(axis,-impact*(1.16+Math.min(.5,-impact*.035)));
    }
   }
   if(ground(cx,cz)-Math.max(h,0)>Math.max(.31,v.length()*dt*1.4)){v.multiplyScalar(-.37);return}
   p.x=cx;p.z=cz;n.copy(up(cx,cz));
 }
 p.update=(dt,t,xy,z)=>{
   boostTimer=Math.max(0,boostTimer-dt);scanTimer=Math.max(0,scanTimer-dt);
   if(!boostTimer)charge=Math.min(1,charge+dt*(p.quickCharge?.066:.044));p.charge=charge;p.hot=boostTimer>0;p.scanning=scanTimer>0;
   const steps=Math.max(1,Math.ceil(dt/.018));
   for(let i=0;i<steps;i++)physics(dt/steps,...xy);
   basis.setFromUnitVectors(Y,n);
   const {x,z:cz}=p,h=ground(x,cz);
   p.h=Math.max(.09,h)+.11;
   let a=ground(x-.44,cz)-ground(x+.44,cz),b=ground(x,cz-.44)-ground(x,cz+.44);
   const normal=(h<.05?vec(0,1,0):vec(a,.88,b).normalize()).applyQuaternion(basis);
   const center=rover.root.position.copy(n).multiplyScalar(R+p.h+.85);
   rover.root.quaternion.copy(basis);rover.root.rotateY(-heading);
   rover.root.visible=shadow.visible=z<1.65;
   shadow.position.copy(n).multiplyScalar(R+p.h+.022);shadow.quaternion.setFromUnitVectors(Y,normal);
   rover.update(dt,t,v.length(),boostTimer>0);
   pulse.visible=scanTimer>0&&z<1;
   if(pulse.visible){pulse.scale.setScalar(.3+17*(1.55-scanTimer));pulse.material.opacity=scanTimer*.53}
 };
 p.go(0,36,.10);return p;
}
export function relay(scene){
 const group=new T.Group();scene.add(group);
 const sats=[makeSatellite(),makeSatellite()];sats.forEach(s=>group.add(s));
 const U=vec(.925,.008,-.38).normalize(),V=vec(.43,.53,1).normalize().addScaledVector(U,-U.dot(vec(.43,.53,1).normalize())).normalize();
 function at(a){return U.clone().multiplyScalar(Math.cos(a)*249).addScaledVector(V,Math.sin(a)*249)}
 const line=new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({length:192},(_,i)=>at(i*2*PI/192))),new T.LineBasicMaterial({color:0x70eaff,transparent:true,opacity:.52,depthWrite:false}));
 group.add(line);
 return (t,z,cam)=>{
  const f=smooth(1.14,1.8,z)*(1-smooth(2.22,2.85,z));group.visible=f>.001;
  line.material.opacity=.48*f;
  for(let i=0;i<2;i++){
   let a=t*.051+i*PI;
   let s=sats[i];s.position.copy(at(a));s.quaternion.copy(cam.quaternion);s.rotateZ(.22*Math.sin(a*2)+.2);s.rotateY(.18);s.scale.setScalar(f*1.5)
  }
 }
}
