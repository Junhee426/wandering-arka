// Autonomous residents. Reproducible 100 ms world steps are independent of rendering.
import {ground} from './world.js?v=03';
import {colours,names,groups,local,finish,broadcast,successor} from './v02/language.js?v=022';
import {sites,pits,docks,nodes} from './valley.js';
import {market,preference,extract,deliver,exchange,resetWorker} from './market.js?v=070';
import {settlement,assigned,roles} from './settlements.js';
import {plots,plans} from './growth.js?v=070';
import {specialty,ores,partNames} from './economy.js';
export {sites};
export const activities={...roles,build:'현장 이동',install:'시공 중',seek:'광맥 이동',drill:'채취 중',deliver:'운반 중',explore:'탐사 중',rest:'지형 조사',return:'충전소 복귀',charging:'충전 중',courier:'신호 수신',signal:'신호 발신',watch:'동료 관찰',solar:'비상 충전'};
export const lights=['민트','금빛','보라'];
const range=(a,b)=>Math.hypot(a.x-b[0],a.z-b[1]);
const bounded=(v,max)=>Number.isFinite(v)&&Math.abs(v)<=max;
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>bounded(x,90));
const validBody=(b,i)=>b&&b.id===i&&validPoint([b.x,b.z])&&bounded(b.energy,100)&&b.energy>=0&&
  Object.hasOwn(activities,b.state)&&(b.state!=='solar'||b.resume===undefined||Object.hasOwn(activities,b.resume))&&bounded(b.yaw,1e6)&&bounded(b.timer,1e6)&&
  Number.isInteger(b.goal)&&b.goal>=-1&&b.goal<8&&bounded(b.spent,1e6)&&bounded(b.distance,1e6)&&
  Array.isArray(b.path)&&b.path.length<256&&b.path.every(validPoint)&&validPoint(b.end)&&
  (![b.state,b.resume].includes('explore')||b.goal>=0)&&
  (![b.state,b.resume].some(m=>m==='return'||m==='charging')||[0,1,2].includes(b.goal))&&
  Array.isArray(b.notes)&&b.notes.length<=5&&b.notes.every(v=>typeof v==='string'&&v.length<100)&&
  [b.charges,b.visits,b.birth,b.assignments,b.lastDuty].every(v=>bounded(v,1e12))&&
  Array.isArray(b.memory)&&b.memory.length===8&&b.memory.every(a=>a===null||a&&
   (bounded(a.count,1e10)&&bounded(a.cost,1e3)&&bounded(a.when,1e12)));
const workDefaults=()=>({mine:-1,load:-1,units:0,slot:-1,reason:'',road:[null,null],streak:0,leg:0});
const onJob=b=>['seek','drill','deliver'].includes(b.state==='solar'?b.resume:b.state);
function validJob(b){
 const active=onJob(b),carrying=active&&(b.state==='solar'?b.resume:b.state)==='deliver';
 return Array.isArray(b.road)&&b.road.length===2&&b.road.every(n=>n===null||bounded(n,500)&&n>=0)
   &&Number.isInteger(b.streak)&&b.streak>=0&&bounded(b.leg,1000)
   &&typeof b.reason==='string'&&b.reason.length<80
   &&(active?[2*local(b.id),2*local(b.id)+1].includes(b.mine)&&[0,1,2].includes(b.slot):b.mine===-1)
   &&(carrying?b.load===b.mine%2&&[1,2].includes(b.units):b.load===-1&&b.units===0);
}
function body(id,xy,energy,time=0){
 return {...workDefaults(),id,x:xy[0],z:xy[1],yaw:0,energy,state:'rest',path:[],end:xy.slice(),timer:0,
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
export function colony(s,nav,legacyRaw){
 const e=s.industry=market(s.industry,legacyRaw,s.seed,s.robots);
 let life=s.life;
 const valid=life&&Number.isInteger(life.seed)&&bounded(life.time,1e12)&&bounded(life.elapsed,1e5)&&
   Array.isArray(life.bots)&&life.bots.length===names.length&&life.bots.every(validBody)&&s.turns.every((q,i)=>{
     const b=life.bots[q.receiver],pad=sites[i].pads[q.guess];
     const [x,z]=b.path.at(-1)??[b.x,b.z];
     return (b.state==='courier'||(b.state==='solar'&&b.resume==='courier'))&&
       b.goal===q.guess&&Math.hypot(x-pad[0],z-pad[1])<.1;
   });
 // Route legacy residents around the newly built mines and workshops once.
 const migrating=valid&&life.version!==4&&life.version!==5;
 if(migrating)for(const b of life.bots){
   Object.assign(b,workDefaults());
   const site=sites[local(b.id)];
   if(!nav.route(b.x,b.z,...site.pads[0]).length){
     [b.x,b.z]=site.pads[0];remember(b,'공사 구역 우회 · 기지에서 재출발');
   }
   if(b.state==='solar'){b.state=b.resume||'rest';delete b.resume}
   if(b.state==='rest'||b.state==='charging')continue;
   const end=b.state==='signal'?site.watch:b.state==='watch'?site.post:b.end;
   if(!navigate(b,b.state,b.goal,end,nav)){
     b.state='rest';b.path=[];b.timer=0
   }
 }
 const rebuild=!valid||!life.bots.every(validJob);
 if(rebuild){
   life=s.life={seed:s.seed>>>0,elapsed:0,time:0,bots:names.map((_,id)=>{
     const i=local(id),k=groups[i].indexOf(id),site=sites[i],pt=nav.spots[i][k-3];
     const start=k<3?[site.pads[2],site.watch,site.post][k]:[pt.x,pt.z];
     return body(id,start,k===4?31:62+(k*17+i*7)%38)
   })};
 }
 // v0.4 already knows the workshop. Preserve cargo, elapsed jobs and memory
 // while steering the next segment around the new construction plots.
 if(nav.plots&&!rebuild&&!migrating&&life.version!==5){
   for(const b of life.bots){
     const site=sites[local(b.id)];
     if(!nav.route(b.x,b.z,...site.pads[0]).length){
       [b.x,b.z]=site.pads[0];remember(b,'새 건설 구역을 피해 기지에서 출발')
     }
     if(b.path.length)b.path=nav.route(b.x,b.z,...b.end)
   }
 }
 life.version=nav.plots?5:4;
 const bots=life.bots;
 const pioneers=nav.plots?settlement(s,nav,{navigate,remember,home}):null;
 const glow=[0,0];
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
 // Choose between real jobs only when a survey or the previous duty ends.
 // Estimate travel on the terrain and refine that estimate with this robot's
 // measured trip costs. No robot ID, profession flag or quota chooses an ore.
 // A resident volunteers at the nearest reachable edge of a new site. Once
 // apprentices are available, the founders can return to prospecting.
 const access=new Map();
 function volunteer(b,i,team){
   const district=e.growth?.[i],p=district?.project;
   if(!p||p.builder!==undefined||b.energy<43||life.elapsed>5.9||
      district.children.some(c=>['build','assemble'].includes(c.job))||
      team.some(r=>r.state==='build'||r.state==='install'))return false;
   const [x,z]=plots[i][p.slot],key=i*8+p.slot;
   if(!access.has(key)){
     const [u,v]=docks[i][1],base=Math.atan2(u-x,v-z);
     let stop=null;
     for(const r of [2.6,3.2,4.2]){
       for(let j=0;j<16;j++){
         const a=base+Math.ceil(j/2)*(j%2?1:-1)*Math.PI/8;
         const target=[x+Math.sin(a)*r,z+Math.cos(a)*r];
         if(nav.route(u,v,...target).length){stop=target;break}
       }
       if(stop)break
     }
     access.set(key,stop)
   }
   const stop=access.get(key);
   if(!stop||range(b,stop)*1.4+14>b.energy||!navigate(b,'build',p.slot,stop,nav))return false;
   b.reason=plans[p.type].name+(p.type==='robot'?' 조립':' 건설');
   remember(b,b.reason+' 지원');return true
 }
 function decide(b){
   if(pioneers?.dispatch(b))return;
   const town=local(b.id),w=e.workers[b.id],team=groups[town].map(id=>bots[id]);
   if(b.energy<35){home(b);return}
   if(volunteer(b,town,team))return;
   // A crew that lacks a first-hand survey explores the two candidate areas.
   if(pioneers&&pioneers.surveyor(b.id)){explore(b);return}
   if(!b.visits||b.streak>=2||life.elapsed>6||team.filter(onJob).length>=4||random()<.14){explore(b);return}
   const options=[];
   for(let k=0;k<2;k++){
     const mine=2*town+k;
     const taken=team.filter(a=>a.mine===mine&&a.load<0).map(a=>a.slot);
     if(e.nodes[mine]<=taken.length)continue;
     const stops=pits[mine].map((pt,slot)=>({pt,slot})).filter(x=>!taken.includes(x.slot));
     stops.sort((a,c)=>range(b,a.pt)-range(b,c.pt));
     if(!stops.length)continue;
     const {pt,slot}=stops[0],path=nav.route(b.x,b.z,...pt);
     if(!path.length)continue;
     const origin={x:pt[0],z:pt[1]},dock=docks[town][1];
     const cost=length(b,path)+length(origin,nav.route(...pt,...dock));
     if(cost*1.1+15>b.energy)continue;
     options.push({k,mine,slot,path,pt,expense:.65*cost+.35*(b.road[k]??cost)+taken.length*1.4});
   }
   if(!options.length){explore(b);return}
   const bias=preference(e,b.id,s.linked);
   const travel=options.length===2?(options[1].expense-options[0].expense)*.11:0;
   const pick=options.length===1?0:random()<.018+.964/(1+Math.exp(-1.55*(bias+travel)))?0:1;
   const {k,mine,slot,pt,path}=options[pick],other=1-k;
   const reason=options.length===1?'작업 가능한 광맥':w.stock[k]<w.stock[other]?'부족한 부품 보충':
    e.practice&&w.skill[k]>w.skill[other]+.15?'익숙한 작업':
    travel*(k?-1:1)>.2?'이동 비용 절약':e.trade&&e.workers.some((a,id)=>id!==b.id&&(s.linked||local(id)===town)&&a.stock[other]>a.stock[k])?'이웃의 부품 수요':'광맥 조사';
   Object.assign(b,{state:'seek',mine,slot,end:pt,path,goal:-1,reason,timer:0,spent:0,distance:0});
   remember(b,ores[k]+' 선택 · '+reason)
 }
 function unload(b){
   const k=b.mine%2,w=e.workers[b.id],old=specialty(w),town=local(b.id);
   const before=e.towns[town].cells;
   deliver(e,b.id,k,b.units);
   if(e.towns[town].cells>before)glow[town]=1;
   const cost=b.leg+b.spent;
   b.road[k]=b.road[k]===null?cost:b.road[k]*.65+cost*.35;
   b.streak++;
   remember(b,partNames[k]+' '+b.units+'개 가공 · 이동 '+Math.ceil(cost)+'%');
   if(specialty(w)>=0&&specialty(w)!==old)remember(b,partNames[specialty(w)]+' 전문으로 성장');
   releaseJob(b)
 }
 function releaseJob(b){
   Object.assign(b,{state:'rest',timer:0,mine:-1,slot:-1,load:-1,units:0,leg:0,goal:-1})
 }
 function drill(b){
   if(b.timer<1.15)return;
   const town=local(b.id),k=b.mine%2;
   // Do not extract until there is a free berth and a path for the load.
   const stops=docks[town].map((pt,slot)=>({pt,slot})).filter(({slot})=>
     !bots.some(a=>a.load>=0&&local(a.id)===town&&a.slot===slot));
   stops.sort((a,c)=>range(b,a.pt)-range(b,c.pt));
   if(!stops.length)return;
   const {pt,slot}=stops[0],path=nav.route(b.x,b.z,...pt);
   if(!path.length){releaseJob(b);return}
   const units=extract(e,b.id,k);
   if(!units){releaseJob(b);remember(b,'광맥 소진 · 작업 재선택');return}
   b.energy=Math.max(0,b.energy-1.6);
   remember(b,ores[k]+' '+units+'개 채취 · 공방으로 출발');
   Object.assign(b,{state:'deliver',slot,load:k,units,leg:b.spent,end:pt,path,timer:0,spent:0,distance:0})
 }
 function explore(b){
   const spots=nav.spots[local(b.id)],pads=sites[local(b.id)].pads;
   const survey=pioneers?.surveyor(b.id);
   const choices=spots.map(({x,z,name},i)=>{
     const d=range(b,[x,z]),m=b.memory[i];
     const revisit=m?Math.min(8,(life.time-m.when)/12):12;
     const crowd=bots.filter(a=>a!==b&&a.state==='explore'&&a.goal===i&&local(a.id)===local(b.id)).length;
     const cost=m?m.cost:.9;
     const back=Math.min(...pads.map(p=>range({x,z},p)));
     return {i,xy:[x,z],name,back,cost,score:(survey&&nav.plots.some(p=>p.town===local(b.id)&&p.landmark===i)?48:0)+revisit+random()*4-d*cost*.32-4*crowd-(d<2?45:0)}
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
   const ready=g.map(id=>bots[id]).filter(b=>!onJob(b)&&!['build','install'].includes(b.state)&&!assigned(b)&&!pioneers?.waiting(b.id)&&b.energy>=46&&b.state!=='charging'&&b.state!=='return'&&b.state!=='solar');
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
   finish(s,teams,witnesses);
   const connected=s.linked&&s.towns.every(v=>v.last.cross&&v.last.ok);
   exchange(e,connected,pioneers?.ties);
   pioneers?.round();
   for(const {a,b} of e.swaps){
     remember(bots[a],'교환 · '+names[b]+' · 전극 → 외피');
     remember(bots[b],'교환 · '+names[a]+' · 외피 → 전극');
     glow[local(a)]=glow[local(b)]=1
   }
   life.elapsed=0;assign();
   return true;
 }
 function move(b){
   const i=local(b.id),was=b.state;
   b.timer+=.1;
   if(b.energy<100&&b.fullyCharged)delete b.fullyCharged;
   if(was==='charging'){
     b.energy=Math.min(100,b.energy+(e.towns[i].level===3?1.65:1.25));
     if(b.energy>=100){b.charges++;remember(b,(b.goal+1)+'번 충전소 · 완충');decide(b)}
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
     if(b.timer>.95)decide(b)
     return
   }
   if(was==='build'||was==='install'){
     const p=e.growth?.[i]?.project;
     if(!p||p.slot!==b.goal||p.builder!==undefined){
       b.state='rest';b.path=[];b.timer=.4;return
     }
     if(b.path.length){stepMotion(b);return}
     if(range(b,b.end)>.1){b.state='rest';return}
     if(was==='build'){
       const [x,z]=plots[i][p.slot];
       b.state='install';b.timer=0;b.yaw=Math.atan2(x-b.x,b.z-z)
     }else if(b.timer>=.7){
       p.builder=groups[i].indexOf(b.id);
       b.energy=Math.max(0,b.energy-2);
       remember(b,b.reason+' · 현장 조립 완료');b.state='rest';b.timer=0
     }
     return
   }
   if(was==='explore'){
     const min=Math.min(...sites[i].pads.map(p=>range(b,p)));
     if(b.energy<Math.max(22,min*1.35+6)){home(b);return}
   }
   if(b.path.length)stepMotion(b);
   if(b.path.length)return;
   if(assigned(b)){pioneers.arrive(b);return}
   if(was==='seek'){
     if(range(b,pits[b.mine][b.slot])>.1){releaseJob(b);return}
     b.state='drill';b.timer=0;
     const [x,z]=nodes[b.mine];b.yaw=Math.atan2(x-b.x,b.z-z);
   }else if(was==='drill'){
     if(range(b,pits[b.mine][b.slot])<.1)drill(b);else releaseJob(b);
   }else if(was==='deliver'){
     const berth=docks[i][b.slot];
     if(range(b,berth)<.1)unload(b);
     else b.path=nav.route(b.x,b.z,...berth)
   }else if(was==='return'){
     if(range(b,sites[i].pads[b.goal])>.1){home(b);return}
     b.state='charging';b.timer=0;
   }else if(was==='explore'){
     const spot=nav.spots[i][b.goal],old=b.memory[b.goal];
     const cost=b.spent/Math.max(.1,b.distance);
     b.memory[b.goal]={count:(old?.count||0)+1,cost:old?old.cost*.6+cost*.4:cost,when:life.time};
     b.streak=0;b.visits++;remember(b,spot.name+(old?' 재방문':' 발견')+' · '+Math.ceil(b.spent)+'% 사용');
     b.state='rest';b.timer=0
   }
 }
 if(rebuild||s.turns.some(q=>bots[q.receiver].state!=='courier'&&bots[q.receiver].resume!=='courier'))assign();
 function step(crewReady=true){
   life.time+=.1;life.elapsed+=.1;
   for(let i=0;i<2;i++)glow[i]=Math.max(0,glow[i]-.08);
   bots.forEach(move);pioneers?.tick();
   if(crewReady&&life.elapsed>=4.8&&s.turns.every(q=>{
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
   resetWorker(e,id,s.robots[id].gen);pioneers?.handoff(id);
   bots[id]=body(id,[b.x,b.z],100,life.time);life.elapsed=0;duty(id,'courier');
 }
 function display(){
   for(const b of bots){
     b.work=b.state==='install'||b.state==='construct'||b.state==='keeper'||b.state==='drill'||b.state==='charging'||b.state==='courier'&&!b.path.length;
     b.cargo=b.state==='pioneer';b.exchange=0;
   }
   for(const q of s.turns){
     const rx=bots[q.receiver],tx=bots[q.speaker];
     rx.cargo=rx.work&&q.guess===q.target;
     tx.light=rx.light=colours[q.light];rx.exchange=Math.max(0,1-life.elapsed*.42);
     if(!q.manual)tx.exchange=rx.exchange
   }
 }
 return {bots,glow,pioneers,step,command,turnover,display}
}
