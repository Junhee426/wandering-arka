// Autonomous residents. Reproducible 100 ms world steps are independent of rendering.
import {ground} from '../world.js?v=03';
import {colours,names,groups,local,finish,broadcast,successor} from './language.js?v=022';
export const sites=[
 {hub:[-2,27],pads:[[0,22],[8,24],[4,31]],watch:[.2,27.1],post:[2.3,29.5],center:[3,26.5]},
 {hub:[-18,24],pads:[[-19,19],[-13,23],[-18,29]],watch:[-16,24.4],post:[-15.5,26.7],center:[-16.5,24.5]}
];
export const activities={explore:'탐사 중',rest:'지형 조사',return:'충전소 복귀',charging:'충전 중',courier:'신호 수신',signal:'신호 발신',watch:'동료 관찰',solar:'비상 충전'};
export const lights=['민트','금빛','보라'];
const range=(a,b)=>Math.hypot(a.x-b[0],a.z-b[1]);
const bounded=(v,max)=>Number.isFinite(v)&&Math.abs(v)<=max;
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>bounded(x,90));
const validBody=(b,i)=>b&&b.id===i&&validPoint([b.x,b.z])&&bounded(b.energy,100)&&b.energy>=0&&
  Object.hasOwn(activities,b.state)&&(b.state!=='solar'||b.resume===undefined||Object.hasOwn(activities,b.resume))&&bounded(b.yaw,1e6)&&bounded(b.timer,1e6)&&
  Number.isInteger(b.goal)&&b.goal>=-1&&b.goal<8&&bounded(b.spent,1e6)&&bounded(b.distance,1e6)&&
  Array.isArray(b.path)&&b.path.length<256&&b.path.every(validPoint)&&validPoint(b.end)&&
  (b.state!=='explore'||b.goal>=0)&&
  Array.isArray(b.notes)&&b.notes.length<=5&&b.notes.every(v=>typeof v==='string'&&v.length<100)&&
  [b.charges,b.visits,b.birth,b.assignments,b.lastDuty].every(v=>bounded(v,1e12))&&
  Array.isArray(b.memory)&&b.memory.length===8&&b.memory.every(a=>a===null||a&&
   (bounded(a.count,1e10)&&bounded(a.cost,1e3)&&bounded(a.when,1e12)));
function body(id,xy,energy,time=0){
 return {id,x:xy[0],z:xy[1],yaw:0,energy,state:'rest',path:[],end:xy.slice(),timer:0,
    charges:0,visits:0,assignments:0,lastDuty:-1,birth:time,goal:-1,spent:0,distance:0,
    memory:Array(8).fill(null),notes:['탐사 시스템 가동']};
}
function remember(b,msg){b.notes.unshift(msg);b.notes.length=Math.min(b.notes.length,5)}
function length(b,points){
 let x=b.x,z=b.z,n=0;
 for(const [u,v] of points){n+=Math.hypot(x-u,z-v);x=u;z=v}
 return n;
}
function navigate(b,state,goal,end,nav){
 const path=nav.route(b.x,b.z,...end);
 if(!path.length&&range(b,end)>.08)return false;
 Object.assign(b,{state,goal,end:end.slice(),path,spent:0,distance:0,timer:0});
 return true;
}
function stepMotion(b){
 const point=b.path[0];
 if(!point)return;
 const dx=point[0]-b.x,dz=point[1]-b.z,dist=Math.hypot(dx,dz);
 const speed=b.state==='courier'?4.45:b.state==='return'?3.7:2.65+.17*(b.id%6);
 const step=Math.min(speed*.1,dist),k=step/(dist||1);
 const h=ground(b.x,b.z);
 b.x+=dx*k;b.z+=dz*k;
 const cost=step*.85+Math.max(0,ground(b.x,b.z)-h)*.54;
 b.distance+=step;b.spent+=cost;b.energy=Math.max(0,b.energy-cost);
 if(dist>.01){
   const a=Math.atan2(dx,-dz)-b.yaw;
   b.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*.75
 }
 if(step===dist)b.path.shift();
}
export function colony(s,nav){
 let life=s.life;
 const valid=life&&Number.isInteger(life.seed)&&bounded(life.time,1e12)&&bounded(life.elapsed,1e5)&&
   Array.isArray(life.bots)&&life.bots.length===names.length&&life.bots.every(validBody)&&s.turns.every((q,i)=>{
     const b=life.bots[q.receiver],pad=sites[i].pads[q.guess];
     const [x,z]=b.path.at(-1)??[b.x,b.z];
     return (b.state==='courier'||(b.state==='solar'&&b.resume==='courier'))&&
       b.goal===q.guess&&Math.hypot(x-pad[0],z-pad[1])<.1;
   });
 if(!valid){
   life=s.life={seed:s.seed>>>0,elapsed:0,time:0,bots:names.map((_,id)=>{
     const i=local(id),k=groups[i].indexOf(id),site=sites[i],pt=nav.spots[i][k-3];
     const start=k<3?[site.pads[2],site.watch,site.post][k]:[pt.x,pt.z];
     return body(id,start,k===4?31:62+(k*17+i*7)%38)
   })};
 }
 const bots=life.bots;
 function random(){
   life.seed=(Math.imul(1664525,life.seed)+1013904223)>>>0;
   return life.seed/4294967296
 }
 function home(b){
   const pads=sites[local(b.id)].pads;
   const options=pads.map((p,i)=>{
     const n=bots.filter(x=>x!==b&&local(x.id)===local(b.id)&&['return','charging'].includes(x.state)&&x.goal===i).length;
     return {p,i,score:range(b,p)+n*4}
   }).sort((a,b)=>a.score-b.score);
   for(const {p,i} of options){
     if(navigate(b,'return',i,p,nav)){
       remember(b,'잔량 '+Math.ceil(b.energy)+'% · '+(i+1)+'번 충전소로 복귀');return
     }
   }
   b.state='solar';b.timer=0
 }
 function explore(b){
   const spots=nav.spots[local(b.id)],pads=sites[local(b.id)].pads;
   const choices=spots.map(({x,z,name},i)=>{
     const d=range(b,[x,z]),m=b.memory[i];
     const revisit=m?Math.min(8,(life.time-m.when)/12):12;
     const crowd=bots.filter(a=>a!==b&&a.state==='explore'&&a.goal===i&&local(a.id)===local(b.id)).length;
     const cost=m?m.cost:.9;
     const back=Math.min(...pads.map(p=>range({x,z},p)));
     return {i,xy:[x,z],name,back,cost,score:revisit+random()*4-d*cost*.32-4*crowd-(d<2?45:0)}
   }).sort((a,b)=>b.score-a.score);
   for(const a of choices){
     const route=nav.route(b.x,b.z,...a.xy);
     if(!route.length||range(b,a.xy)<1.5)continue;
     const expected=length(b,route)*a.cost+1.3*a.back+11;
     if(expected>b.energy)continue;
     Object.assign(b,{state:'explore',goal:a.i,end:a.xy,path:route,spent:0,distance:0,timer:0});
     return
   }
   home(b)
 }
 function duty(id,state){
   const b=bots[id],i=local(id),q=s.turns[i],site=sites[i];
   const station=state==='courier'?q.guess:-1;
   const end=station>=0?site.pads[station]:state==='watch'?site.post:site.watch;
   b.lastDuty=s.round;b.assignments++;
   if(!navigate(b,state,station,end,nav)){
     // Terrain changed between saves. Recover the affected resident at its home pad.
     [b.x,b.z]=site.pads[0];remember(b,'경로 재설정 · 기지 복귀');
     navigate(b,state,station,end,nav)
   }
 }
 function assign(){
   for(const b of bots)if(['courier','signal','watch'].includes(b.state)){
     Object.assign(b,{state:'rest',timer:.25,path:[],goal:-1});
   }
   for(const q of s.turns){
     duty(q.receiver,'courier');duty(q.speaker,'signal');duty(q.observer,'watch')
   }
 }
 function chooseTeam(g){
   const ready=g.map(id=>bots[id]).filter(b=>b.energy>=46&&b.state!=='charging'&&b.state!=='return'&&b.state!=='solar');
   // Limit duty interruptions. Prefer nearby, less experienced receivers.
   const score=b=>s.robots[b.id].attempts*2+range(b,sites[local(b.id)].center)*.12+
     (b.lastDuty===s.round?4:0)+b.assignments*.4;
   ready.sort((a,b)=>score(a)-score(b));
   const first=ready.shift();
   ready.sort((a,b)=>a.assignments-b.assignments||a.lastDuty-b.lastDuty||b.energy-a.energy);
   return [first,...ready].filter(Boolean).slice(0,3).map(b=>b.id);
 }
 function conclude(){
   const teams=groups.map(chooseTeam);
   if(teams.some(g=>g.length<3))return false;
   const busy=new Set(s.turns.flatMap(q=>[q.receiver,q.speaker,q.observer]));
   const witnesses=[[],[]];
   for(const q of s.turns){
     const ok=q.guess===q.target,recv=bots[q.receiver];
     const result=lights[q.light]+' → '+(q.guess+1)+'번 '+(ok?'성공':'실패');
     remember(recv,'수신 · '+result);
     if(!q.manual)remember(bots[q.speaker],'발신 · '+result);
     if(s.observe)remember(bots[q.observer],'관찰 · '+result);
     if(s.observe){
       const i=local(q.receiver);
       for(const id of groups[i]){
         const b=bots[id];
         if(busy.has(id)||b.state==='solar'||range(b,[recv.x,recv.z])>8)continue;
         witnesses[i].push(id);remember(b,'목격 · '+result)
       }
     }
     if(ok)recv.energy=Math.min(100,recv.energy+9);
   }
   finish(s,teams,witnesses);life.elapsed=0;assign();
   return true;
 }
 function move(b){
   const i=local(b.id),was=b.state;
   b.timer+=.1;
   if(was==='charging'){
     b.energy=Math.min(100,b.energy+1.25);
     if(b.energy>=100){b.charges++;remember(b,(b.goal+1)+'번 충전소 · 완충');explore(b)}
     return
   }
   // Tiny backup panel lets a stranded rover restart without teleporting.
   if(b.energy<.01||was==='solar'){
     if(was!=='solar'){b.resume=was;b.state='solar';remember(b,'방전 · 태양광 비상 충전')}
     b.energy=Math.min(100,b.energy+.42);
     if(b.energy>=45){b.state=b.resume||'rest';delete b.resume;if(b.state==='rest')home(b)}
     return
   }
   if(was==='rest'){
     if(b.timer>.95){if(b.energy<35)home(b);else explore(b)}
     return
   }
   if(was==='explore'){
     const min=Math.min(...sites[i].pads.map(p=>range(b,p)));
     if(b.energy<Math.max(22,min*1.35+6)){home(b);return}
   }
   if(b.path.length)stepMotion(b);
   if(b.path.length)return;
   if(was==='return'){
     b.state='charging';b.timer=0;
   }else if(was==='explore'){
     const spot=nav.spots[i][b.goal],old=b.memory[b.goal];
     const cost=b.spent/Math.max(.1,b.distance);
     b.memory[b.goal]={count:(old?.count||0)+1,cost:old?old.cost*.6+cost*.4:cost,when:life.time};
     b.visits++;remember(b,spot.name+(old?' 재방문':' 발견')+' · '+Math.ceil(b.spent)+'% 사용');
     b.state='rest';b.timer=0
   }
 }
 if(!valid)assign();
 function step(){
   life.time+=.1;life.elapsed+=.1;
   bots.forEach(move);
   if(life.elapsed>=4.8&&s.turns.every(q=>{
     const b=bots[q.receiver];
     return b.state==='courier'&&!b.path.length&&range(b,sites[local(b.id)].pads[q.guess])<.1
   }))return conclude();
   return false;
 }
 function command(town,light){
   const q=s.turns[town];if(q.manual||![0,1,2].includes(light))return;
   broadcast(s,town,light);life.elapsed=0;
   const b=bots[q.receiver];navigate(b,'courier',q.guess,sites[town].pads[q.guess],nav);
 }
 function turnover(town){
   const id=successor(s,town),b=bots[id];
   bots[id]=body(id,[b.x,b.z],100,life.time);life.elapsed=0;duty(id,'courier');
 }
 function display(){
   for(const b of bots){
     b.work=b.state==='charging'||b.state==='courier'&&!b.path.length;
     b.cargo=false;b.exchange=0;
   }
   for(const q of s.turns){
     const rx=bots[q.receiver],tx=bots[q.speaker];
     rx.cargo=rx.work&&q.guess===q.target;
     tx.light=rx.light=colours[q.light];rx.exchange=Math.max(0,1-life.elapsed*.42);
     if(!q.manual)tx.exchange=rx.exchange
   }
 }
 return {bots,step,command,turnover,display}
}
