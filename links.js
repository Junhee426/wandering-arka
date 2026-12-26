// Link only actual acquaintances in the selected group. Curves stay above
// the terrain and are limited to three pairs regardless of population.
import * as T from './three.js';
import {ground,pos,mix} from './world.js?v=03';
export function friendships(scene,ties){
 const edges=Array.from({length:3},()=>{
   const geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(3*21),3);
   geo.setAttribute('position',xyz);
   const line=new T.Line(geo,new T.LineBasicMaterial({color:0x81eada,depthWrite:false,transparent:true}));
   line.frustumCulled=false;line.visible=false;scene.add(line);return {line,xyz}
 });
 return function update(bots,group,time){
   let n=0;
   for(let i=0;i<group.length;i++)for(let j=0;j<i;j++){
     const a=group[i],b=group[j],f=ties.affinity(a,b);
     if(!f)continue;
     const {line,xyz}=edges[n++],from=bots[a],to=bots[b];
     const trust=Math.min(ties.trust(a,b),ties.trust(b,a));
     line.visible=true;
     line.material.color.setHex(trust>=14?0x6cffe2:0xffc06a);
     line.material.opacity=.4+.003*f+.12*Math.sin(time*2.8+n);
     for(let k=0;k<21;k++){
       const u=k/20,x=mix(from.x,to.x,u),z=mix(from.z,to.z,u);
       const v=pos(x,z,ground(x,z)+1.15+Math.sin(Math.PI*u)*1.35);
       xyz.setXYZ(k,v.x,v.y,v.z)
     }
     xyz.needsUpdate=true
   }
   for(;n<edges.length;n++)edges[n].line.visible=false
 }
}
