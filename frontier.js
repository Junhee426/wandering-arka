import {groups} from './v02/language.js?v=022';
import {districts} from './districts.js';
import {apprentices} from './apprentices.js';
import {plots,hubs,forecast} from './growth.js';
import {navigator} from './routes.js?v=05';
import {clamp} from './world.js';

const tones=[0x3bc9c1,0xffa051,0xb090fa,0x69adff,0x8cdc55,0xec8c99,0xf2cc5c];
const range=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const bearing=(b,p)=>Math.atan2(p[0]-b.x,b.z-p[1]);
export function frontier(scene,towns,obstacles,bodies,nodes){
 const show=districts(scene,plots,hubs),fleet=apprentices(scene),units=Array(14);
 const blocked=new Set(),rendered=towns.map(()=>({}));
 // Keep pads clear for loading. Route workers around all future foundations
 // so a new building cannot cut through a route that is already in use.
 const barriers=obstacles.filter(b=>b.z>10&&b.z<40&&Math.abs(b.x)<32).concat(plots.flat().map(([x,z])=>({x,z,r:1.69})));
 const berths=([x,z],r,offset)=>Array.from({length:8},(_,j)=>{
   let best,score=-Infinity;
   for(let k=0;k<24;k++){
     const a=offset+Math.PI*(j/4+k/12),p=[x+r*Math.sin(a),z+r*Math.cos(a)];
     const clearance=Math.min(...barriers.filter(b=>b.x!==x||b.z!==z).map(b=>range(p,[b.x,b.z])-b.r));
     const value=Math.min(clearance,.68)+.3*Math.cos(k*Math.PI/12);
     if(value>score){best=p;score=value}
   }
   return best
 });
 const stops=plots.map((row,i)=>row.map(p=>berths(p,2.34,Math.atan2(hubs[i][0]-p[0],hubs[i][1]-p[1]))));
 const mines=nodes.map(p=>berths(p,1.87,0));
 const nav=[];
 function walk(i,b,target,dt,scale=1){
   // Local circular obstacles are enough for these short shuttles.
   if(!nav[i]){
     const center=i?[-16,25]:[11,27];
     const local=barriers.filter(o=>range(center,[o.x,o.z])<16&&o.z>15);
     nav[i]=navigator(center,local,17)
   }
   return nav[i](b,target,dt*scale)
 }
 function sync(){
   towns.forEach((t,i)=>{
     for(const site of [...t.buildings,t.project]){
       if(!site||site.type==='robot')continue;
       const key=i*8+site.slot;
       if(blocked.has(key))continue;
       const [x,z]=plots[i][site.slot];
       obstacles.push({x,z,r:1.69});blocked.add(key)
     }
     t.children.forEach((b,j)=>{
       const k=i*7+j;
       if(!units[k]){
         const slot=t.buildings.find(p=>p.type==='fab').slot;
         const [x,z]=stops[i][slot][j];
         units[k]={x,z,yaw:0,color:tones[(i*2+j)%7],gen:b.gen,spawn:b.born===t.day?0:1}
       }
     })
   })
 }
 sync();
 function step(out,dt){
   let arrived=true;
   for(let i=0;i<2;i++){
     const t=towns[i],p=t.project;
     if(!t.children.length)continue;
     const fab=t.buildings.find(b=>b.type==='fab').slot;
     const depot=t.buildings.find(b=>b.type==='depot')?.slot??fab;
     const school=t.buildings.find(b=>b.type==='school')?.slot??fab;
     t.children.forEach((c,j)=>{
       const b=units[7*i+j],kind=c.job,lesson=kind==='learn'||kind==='teach';
       if(b.cycle!==t.day){b.cycle=t.day;b.visited=false}
       const going=out||!b.visited;
       const service=kind==='maintain',craft=kind==='build'||kind==='assemble',mine=2*i+c.ore;
       const inspection=service?t.buildings[(t.day+j+(going?0:1))%t.buildings.length].slot:-1;
       const dest=lesson?school:service?inspection:craft?(going?fab:p.slot):depot;
       const target=going&&!lesson&&!craft&&!service?mines[mine][j]:stops[i][dest][j];
       const at=walk(i,b,target,dt,2.6);
       b.job=kind;b.work=at;b.spawn=clamp(b.spawn+dt*.92);
       b.load=lesson||service||at&&!going?0:craft?-1:going?0:1;
       b.mentor=kind==='learn'?(c.mentor<10?bodies[groups[i][c.mentor]]:units[i*7+c.mentor-10]):null;
       if(at)b.yaw=bearing(b,b.mentor?[b.mentor.x,b.mentor.z]:going&&!lesson&&!craft&&!service?nodes[mine]:plots[i][dest]);
       if(going&&at)b.visited=true;
       arrived=arrived&&at&&!going
     })
   }
   return arrived
 }
 function update(t,zoom,phase,focus){
   const elapsed=phase;
   towns.forEach((v,i)=>{
     const progress=forecast(v,elapsed);
     rendered[i].buildings=v.buildings;
     rendered[i].project=v.project?{...v.project,progress}:null
   });
   show(t,zoom,rendered);fleet.update(t,zoom,units,focus)
 }
 return {update,step,sync,roots:fleet.roots,units,rendered}
}
