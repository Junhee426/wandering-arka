// An expedition belongs to three existing residents. Their work, signal and
// travel records stay on those same bodies, including when resuming a journey.
import {names,groups,local} from './v02/language.js?v=022';
import {docks} from './valley.js';
import {createBonds} from './bonds.js';
export const roles={outfit:'물자 수령',pioneer:'개척지 이동',construct:'공동 건설',relieve:'교대 이동',keeper:'마을 관리',replenish:'마을 충전'};
const nature=b=>b.state==='solar'?b.resume:b.state;
export const assigned=b=>Object.hasOwn(roles,nature(b));
const at=(b,[x,z])=>Math.hypot(b.x-x,b.z-z)<.09;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const list=(a,n,valid)=>Array.isArray(a)&&a.length===n&&a.every(valid);
const trio=(ids,t)=>list(ids,3,id=>groups[t].includes(id))&&new Set(ids).size===3;
const empty=()=>({version:1,teams:[null,null],camps:[null,null],logs:[[],[]],allowed:[true,true],
  aid:[0,0],cooldown:names.map(()=>0),saved:0});
function valid(state,s,plots){
 const bots=s.life.bots;
 return state&&state.version===1&&list(state.teams,2,(ids,t)=>ids===null||trio(ids,t))&&
  list(state.logs,2,a=>Array.isArray(a)&&a.length<=32&&a.every(x=>x&&nat(x.time)&&typeof x.msg==='string'&&x.msg.length<130))&&
  list(state.allowed,2,x=>typeof x==='boolean')&&list(state.aid,2,nat)&&
  list(state.cooldown,names.length,n=>Number.isFinite(n)&&n>=0)&&nat(state.saved)&&
  list(state.camps,2,(c,t)=>{
    const paid=s.industry.towns[t].expansion||0,team=state.teams[t];
    if(c===null)return paid===0&&!groups[t].some(id=>assigned(bots[id]));
    if(!c||!team||!nat(c.plot)||plots[c.plot]?.town!==t||![0,1,2].includes(c.level)||
       !Number.isFinite(c.progress)||c.progress<0||c.progress>1||!nat(c.shifts)||
       !Number.isFinite(c.changed)||!nat(c.start)||!nat(c.founded)||paid!==(c.level===2?14:6))return false;
    if(groups[t].some(id=>!team.includes(id)&&assigned(bots[id])))return false;
    if(!c.level)return c.keeper===-1&&c.progress<1&&team.every(id=>!['keeper','relieve','replenish'].includes(nature(bots[id])));
    return c.progress===1&&team.includes(c.keeper)&&nature(bots[c.keeper])==='keeper'&&
      team.filter(id=>nature(bots[id])==='keeper').length===1&&team.every(id=>!['outfit','pioneer','construct'].includes(nature(bots[id])))
  })
}
export function settlement(s,nav,{navigate,remember,home}){
 const {plots}=nav,life=s.life,bots=life.bots,e=s.industry,ties=createBonds(s);
 const reset=b=>Object.assign(b,{state:'rest',goal:-1,path:[],timer:0,end:[b.x,b.z]});
 if(!valid(s.pioneers,s,plots)){
   // Never duplicate a project or strand residents if only social data was damaged.
   for(const v of e.towns)if(v.expansion){v.spent-=v.expansion;v.bank+=v.expansion;delete v.expansion}
   for(const b of bots)if(assigned(b)){reset(b);delete b.resume}
   s.pioneers=empty()
 }
 const data=s.pioneers,{camps,teams}=data;
 function note(t,msg,milestone=false){
   const a=data.logs[t];a.unshift({time:Math.floor(life.time),msg,milestone});
   // Leave the founding story visible even after dozens of routine shifts.
   if(a.length>32){
     let i=a.length-1;
     while(i>0&&a[i].milestone)i--;
     a.splice(i,1)
   }
 }
 function spend(t,n){
   const v=e.towns[t];
   if(v.bank<n)return false;
   v.spent+=n;v.bank-=n;v.expansion=(v.expansion||0)+n;
   return true
 }
 function surveyed(t){
   const crew=teams[t]||groups[t];
   return plots.map((p,index)=>{
     if(p.town!==t)return null;
     // Founders rely on first-hand travel memories. Prefer repeated surveys
     // and areas known to several members, discounting steep routes.
     let score=0,visits=0;
     for(const id of crew){
       const m=bots[id].memory[p.landmark];
       if(m){visits+=m.count;score+=2+Math.log1p(m.count)-m.cost}
     }
     return visits?{index,score,visits}:null
   }).filter(Boolean).sort((a,b)=>b.score-a.score)
 }
 function round(){
   ties.round();
   for(const t of [0,1]){
     if(camps[t])continue;
     if(!teams[t]){
       const trio=ties.team(t);
       if(!trio)continue;
       teams[t]=trio;
       note(t,trio.map(id=>names[id]).join(' · ')+' 세 대가 개척단을 꾸렸어요.',true);
       for(const id of trio)remember(bots[id],'개척단 결성 · '+trio.filter(i=>i!==id).map(i=>names[i]).join(' · '))
     }
     const v=e.towns[t];
     if(!data.allowed[t]||v.level<2||v.bank<6)continue;
     const site=surveyed(t)[0];
     if(!site||!spend(t,6))continue;
     camps[t]={plot:site.index,progress:0,level:0,keeper:-1,shifts:0,changed:life.time,start:Math.floor(life.time),founded:0};
     note(t,plots[site.index].name+' 개척 결정 · 현지 조사 '+site.visits+'회 · 전지 6개 배정',true)
   }
 }
 function handoff(id){
   const t=local(id);
   ties.reset(id);data.cooldown[id]=0;
   if(!teams[t]?.includes(id))return;
   if(!camps[t]){
     teams[t]=null;
     note(t,names[id]+' 세대 교체 · 신뢰를 다시 쌓고 개척단을 모집합니다.')
   }else note(t,names[id]+' 후속기가 마을의 일과 교대 순서를 이어받았어요.')
 }
 function surveyor(id){
   const t=local(id);
   return !camps[t]&&data.allowed[t]&&teams[t]?.includes(id)&&!surveyed(t).length
 }
 function waiting(id){
   const t=local(id),c=camps[t],team=teams[t];
   if(!c||!team.includes(id))return false;
   if(!c.level)return true;
   return life.time-c.changed>=22&&id===team[(team.indexOf(c.keeper)+1)%3]
 }
 function dispatch(b){
   if(!waiting(b.id))return false;
   if(b.energy<68){home(b);return true}
   const t=local(b.id),slot=teams[t].indexOf(b.id),c=camps[t];
   const target=c.level?plots[c.plot].pads[slot]:docks[t][slot];
   if(!navigate(b,c.level?'relieve':'outfit',-1,target,nav))return false;
   remember(b,c.level?plots[c.plot].name+' 관리 교대':'건설용 전지 수령하러 출발');
   return true
 }
 function arrive(b){
   const t=local(b.id),team=teams[t],c=camps[t],site=plots[c.plot],slot=team.indexOf(b.id);
   const pad=site.pads[slot];
   if(b.state==='outfit'){
     if(!at(b,docks[t][slot])){navigate(b,'outfit',-1,docks[t][slot],nav);return}
     if(navigate(b,'pioneer',-1,pad,nav))remember(b,site.name+' 출발 · 전지 2개 운반');
     return
   }
   if(!at(b,pad)){navigate(b,b.state,-1,pad,nav);return}
   switch(b.state){
     case 'pioneer':
       b.state='construct';b.timer=0;
       b.yaw=Math.atan2(site.center[0]-b.x,b.z-site.center[1]);
       remember(b,site.name+' 도착 · 물자 하역');
       note(t,names[b.id]+' 도착 · 건설용 전지 2개 하역');break;
     case 'relieve':{
       const prior=bots[c.keeper];reset(prior);
       b.state='keeper';b.timer=0;c.changed=life.time;c.shifts++;c.keeper=b.id;
       note(t,site.name+' 관리 교대 · '+names[prior.id]+' → '+names[b.id]);
       remember(prior,'관리 임무 완료 · 탐사 복귀');remember(b,site.name+' 관리 시작');
       break
     }
     case 'keeper':case 'replenish':
       b.energy=Math.min(100,b.energy+(c.level===2?2.2:1.55));
       if(b.energy===100&&!b.fullyCharged){b.charges++;b.fullyCharged=true;remember(b,site.name+' 완충')}
       if(b.state==='replenish'&&b.energy===100&&b.timer>=4)reset(b);
       break
   }
 }
 function work(t){
   const c=camps[t];if(!c)return;
   const site=plots[c.plot],team=teams[t];
   if(c.level){
     if(c.level===1&&c.shifts>=2&&e.towns[t].level===3&&spend(t,8)){
       c.level=2;note(t,site.name+' 발전소 가동 · 전지 8개 사용 · 충전 속도 상승',true)
     }
     return
   }
   if(!team.every((id,k)=>bots[id].state==='construct'&&at(bots[id],site.pads[k])))return;
   // Three delivered loads are necessary. Tick and spend energy only on site.
   for(const id of team)bots[id].energy=Math.max(0,bots[id].energy-.06);
   c.progress=Math.min(1,c.progress+1/110);
   if(c.progress<1)return;
   c.level=1;c.keeper=team[0];c.changed=life.time;c.founded=Math.floor(life.time);
   for(const id of team){
     const b=bots[id];b.state=id===c.keeper?'keeper':'replenish';b.timer=0;
     remember(b,site.name+' 마을 창립')
   }
   note(t,site.name+' 마을 창립 · 첫 관리자 '+names[c.keeper]+' · 전력 +2 MW',true)
 }
 function aid(){
   // Only nearby residents lend actual charge. Helpers keep a safety margin.
   for(const b of bots){
     if(b.energy>=28||!['explore','rest','return','solar'].includes(b.state)||data.cooldown[b.id]>life.time)continue;
     const t=local(b.id);
     let donor=null,best=-1;
     for(const a of bots){
       if(a.energy<66||data.cooldown[a.id]>life.time||assigned(a)||a.state==='charging'||a.state==='return'||a.state==='solar')continue;
       if(local(a.id)!==t&&!s.linked)continue;
       const d=Math.hypot(a.x-b.x,a.z-b.z);
       if(d>3.4)continue;
       const score=2*ties.salience(a.id,b.id)+a.energy/100-d*.08;
       if(score>best){best=score;donor=a}
     }
     if(!donor)continue;
     donor.energy-=10;b.energy+=10;
     data.cooldown[donor.id]=data.cooldown[b.id]=life.time+14;
     ties.help(donor.id,b.id);data.aid[t]++;data.saved+=10;
     remember(donor,names[b.id]+'에게 에너지 10% 전달');
     remember(b,names[donor.id]+'에게 에너지 10% 받음');
     note(t,'에너지 10% 지원 · '+names[donor.id]+' → '+names[b.id])
   }
 }
 function tick(){
   work(0);work(1);
   if(Math.round(life.time*10)%5===0)aid()
 }
 return {data,ties,round,tick,waiting,dispatch,arrive,handoff,surveyed,aid,surveyor}
}
