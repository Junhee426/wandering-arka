// Industrial goods are separate from the original electrodes, shells and batteries.
// The two old mills recover offcuts from NEW deliveries. A frontier station starts
// with just a collector, then builds and staffs its own facilities out of stock.
import {villages} from './v02/language.js?v=022';
import {plots} from './ridge.js';
import {hubs} from './growth.js?v=070';
import {benefits} from './research.js';

export const goods=['합금','회로','전력셀','렌즈'];
export const colors=['#ffad6e','#6be1ff','#ffe572','#c3a1ff'];
export const plants=['합금 제련소','회로 공장','태양전지 공장','광학 공장'];
export const techs=['경량 주조','병렬 제어','축전 설계','광학 항법'];
export const effects=['생산 속도 +12%','시공 속도 +30%','생산 속도 +15%','운송 시간 −15%'];
export const eras=['산업의 태동','교역 시대','기술 교류','도시 연합','궤도 문명'];
export const townName=(l,i)=>i<2?villages[i]:l.towns[i]?plots[l.towns[i].plot].name:villages[i-2]+' 개척지';
export const facility=(t,n)=>[plants[t.kind],'공동 연구소','하늘항'][n];
const zero=()=>[0,0,0,0];
const sum=a=>a.reduce((n,x)=>n+x,0);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const four=(a,fn=nat)=>Array.isArray(a)&&a.length===4&&a.every(fn);
const total=(s,i)=>s.industry.growth[i].delivered;
const point=(t,i)=>i<2?hubs[i]:plots[t.plot].center;
const settlement=(plot,kind,source)=>({plot,kind,source,level:0,workers:0,
  made:0,stock:zero(),used:zero(),raw:0,progress:0,research:0,project:null,pledged:0,open:true});
export const era=l=>l.beacons?4:l.towns.every(t=>t?.level===3)?3:
  l.towns.some(t=>t?.level>=2)?2:l.completed?1:0;
export const extraPower=l=>l.towns.slice(2).reduce((n,t)=>n+(t?.level||0)*2,0)+
  (l.beacons?8+2*Math.min(6,l.beacons):0);
export const knows=(l,i,k)=>{
 const t=l.towns[i];
 if(!t||t.kind<0)return false;
 if(t.kind===k)return t.level>=1;
 const j=l.towns.findIndex(v=>v?.kind===k);
 return t.level>=2&&j>=0&&l.routes[i][j]>=2
};
function addEvent(l,msg,major=false){
 const a=l.events;
 a.unshift({msg,major,time:Math.floor(l.time)});
 if(a.length>48){
   let n=a.length-1;
   while(n>0&&a[n].major)n--;
   a.splice(n||a.length-1,1)
 }
}
// A local investment first; the laboratory needs one foreign technique.
// An air terminal and each subsequent orbital payload require all four trades.
export function recipe(l,i){
 const t=l.towns[i];
 if(!t||t.kind<0)return null;
 const k=t.kind,n=t.level,cost=zero();
 if(t.project?.cost)return {...t.project,ready:true,title:n<3?facility(t,n):l.beacons<6?'궤도 중계기 '+(l.beacons+1)+'호':'중계망 정비',work:[8,12,16,12][n]};
 let ready=true;
 if(n===0)cost[k]=4;
 if(n===1){
   cost[k]=5;
   const choices=l.towns.map(v=>v?.kind??-1).filter(x=>x>=0&&x!==k);
   choices.sort((a,b)=>t.stock[b]-t.stock[a]||Number(b===(k^1))-Number(a===(k^1)));
   if(!choices.length)return null;
   cost[choices[0]]=2;
   ready=t.research>=2
 }
 if(n>=2){
   cost.fill(2);cost[k]=n===2?6:4;
   ready=n===2?goods.every((_,j)=>knows(l,i,j)):t.pledged===l.beacons
 }
 const title=n<3?facility(t,n):l.beacons<6?'궤도 중계기 '+(l.beacons+1)+'호':'중계망 정비';
 return {title,cost,ready,work:[8,12,16,12][n]}
}
function startState(s){
 const seen=[0,1].map(i=>total(s,i).slice());
 return {version:1,enabled:true,time:s.life.time,last:Math.floor(s.life.time),seen,
   towns:[settlement(-1,-1,0),settlement(-1,-1,0),null,null],
   routes:Array.from({length:4},zero),flights:[],completed:0,beacons:0,events:[]}
}
function valid(l,s){
 if(!l||l.version!==1||typeof l.enabled!=='boolean'||l.time!==s.life.time||l.last!==Math.floor(l.time)||
    !nat(l.beacons)||!nat(l.completed)||!four(l.routes,r=>four(r))||
    !Array.isArray(l.seen)||l.seen.length!==2||!l.seen.every((a,i)=>Array.isArray(a)&&a.length===2&&a.every((n,k)=>nat(n)&&n<=total(s,i)[k]))||
    !Array.isArray(l.events)||l.events.length>48||!l.events.every(e=>e&&typeof e.msg==='string'&&e.msg.length<150&&nat(e.time)&&e.time<=l.time&&typeof e.major==='boolean')||
    !four(l.towns,(t,i)=>{
      const c=s.pioneers.camps[i-2];
      if(i>1&&!c?.level)return t===null;
      if(!t||t.plot!==(i<2?-1:c.plot)||!(i<2?[-1,0,1]:[2,3]).includes(t.kind)||
         ![t.made,t.raw,t.level,t.progress,t.source,t.research,t.pledged].every(nat)||t.source>200||
         t.progress>=1000||t.level>3||t.pledged<l.beacons||t.pledged>l.beacons+1||
         t.workers!==(i<2?0:t.level)||!four(t.stock)||!four(t.used)||typeof t.open!=='boolean')return false;
      const p=t.project;
      return p===null||!!p&&t.kind>=0&&p.stage===t.level&&four(p.cost)&&p.cost.every((n,k)=>n<=t.used[k])&&nat(p.done)&&p.done<[80,120,160,120][p.stage]
    }))return false;
 const known=l.towns.filter(t=>t&&t.kind>=0).map(t=>t.kind);
 if(new Set(known).size!==known.length||!Array.isArray(l.flights)||l.flights.length>3)return false;
 const busy=new Set(),out=zero();
 for(const f of l.flights){
   if(!f||!nat(f.a)||!nat(f.b)||f.a>=f.b||!(l.towns[f.a]?.kind>=0)||!(l.towns[f.b]?.kind>=0)||
      !nat(f.start)||f.start>l.time||!nat(f.end)||f.end<=l.time||!nat(f.id)||busy.has(f.a*4+f.b))return false;
   busy.add(f.a*4+f.b);out[f.a]+=2;out[f.b]+=2
 }
 if(sum(l.routes.map(sum))!==2*l.completed)return false;
 return l.towns.every((t,i)=>{
   const r=l.routes[i];
   if(r[i]||!r.every((v,j)=>v===l.routes[j][i]))return false;
   if(!t)return !sum(r);
   if(t.research!==sum(r))return false;
   // Reconcile every stored good, including packages which left but have not arrived.
   const balance=zero();
   if(t.kind>=0)balance[t.kind]=t.made-2*sum(r)-out[i];
   else if(t.made||t.level)return false;
   for(const [j,v] of l.towns.entries())if(v&&v.kind>=0)balance[v.kind]+=2*r[j];
   return balance.every((n,k)=>n===t.stock[k]+t.used[k])
 })
}
export function league(s){
 if(!valid(s.league,s))s.league=startState(s);
 const l=s.league,{towns,flights,routes}=l;
 const name=i=>townName(l,i);
 const log=(msg,major)=>addEvent(l,msg,major);
 function found(){
   if(towns[0].kind<0&&l.seen.every(a=>sum(a)>=4)){
     // Comparative advantage uses the observed copper share, not the town ID.
     const ratio=l.seen.map(([c,q])=>c/(c+q));
     const metal=ratio[0]===ratio[1]?s.seed%2:Number(ratio[0]<ratio[1]);
     for(let i=0;i<2;i++){
       const t=towns[i];t.kind=Number(i!==metal);
       t.source=Math.round(100*l.seen[i][t.kind]/sum(l.seen[i]));
       log(name(i)+' · 납품 실적을 비교해 '+goods[t.kind]+' 생산 시작',true)
     }
   }
   for(let i=2;i<4;i++){
     const c=s.pioneers.camps[i-2];
     if(!c?.level||towns[i])continue;
     // Local sunlight and crystals vary by site. The second crew sees an
     // unmet export market for the missing good, outweighing a weaker deposit.
     const [solar,quartz]=[[115,97],[108,116],[94,119],[114,103]][c.plot];
     const other=towns[5-i];
     const k=other?5-other.kind:solar>quartz?2:3;
     towns[i]=settlement(c.plot,k,k===2?solar:quartz);
     log(name(i)+' · '+(other?'미공급 품목':'입지 여건')+'에 따라 '+goods[k]+' 산업 선택',true)
   }
 }
 function unload(){
   for(let n=flights.length-1;n>=0;n--){
     const f=flights[n];if(f.end>l.time)continue;
     flights.splice(n,1);
     const {a,b}=f;
     routes[a][b]++;routes[b][a]++;l.completed++;
     for(const [i,j] of [[a,b],[b,a]]){
       const t=towns[i],k=towns[j].kind;
       t.stock[k]+=2;t.research++;
       if(routes[i][j]===2&&t.level>=2)log(name(i)+' · '+name(j)+'에서 '+techs[k]+' 도입',true)
     }
     log(name(a)+' '+goods[towns[a].kind]+' 2 ↔ '+name(b)+' '+goods[towns[b].kind]+' 2',routes[a][b]===1)
   }
 }
 function runTown(t,i){
   const k=t.kind;if(k<0)return;
   const foreign=i>=2;
   const lab=benefits(s.research?.towns?.[i]);
   const boost=12*knows(l,i,0)+15*knows(l,i,2)+lab.production;
   if(foreign){
     // Independent collector. No withdrawal from a founder's battery reserve.
     t.raw=Math.min(12,t.raw+1)
   }
   if(t.stock[k]<20&&t.raw){
     const camp=foreign?s.pioneers.camps[i-2]:null;
     const capacity=foreign?t.source+35*t.workers+(camp.level===2?22:0):
       126+Math.floor(t.source/3)+14*s.industry.towns[i].level+5*s.industry.growth[i].children.length;
     t.progress+=Math.round(capacity*(100+boost)/100);
     if(t.progress>=1000){
       t.progress-=1000;t.raw--;t.stock[k]++;t.made++
     }
   }
   if(t.project){
     const p=t.project;
     p.done+=10+3*knows(l,i,1)+lab.assembly;
     if(p.done<[80,120,160,120][p.stage])return;
     t.project=null;
     if(t.level<3){
       log(name(i)+' · '+facility(t,t.level)+' 완공'+(foreign?' · 일꾼 1대 제작':''),true);
       t.level++;
       if(foreign)t.workers++;
       if(t.level===2)for(const [j,count] of routes[i].entries()){
         if(count>=2)log(name(i)+' · '+name(j)+'에서 '+techs[towns[j].kind]+' 도입',true)
       }
     }else t.pledged++;
     return
   }
   const plan=recipe(l,i);
   if(!plan?.ready||plan.cost.some((n,j)=>n>t.stock[j]))return;
   plan.cost.forEach((n,j)=>{t.stock[j]-=n;t.used[j]+=n});
   t.project={stage:t.level,done:0,cost:plan.cost}
 }
 function trade(){
   if(!l.enabled||flights.length>=3)return;
   const choices=[],visits=zero(),busy=new Set();
   for(const f of flights){visits[f.a]++;visits[f.b]++;busy.add(f.a*4+f.b)}
   const offer=i=>{
     const t=towns[i];
     if(!t?.open||!t.level||visits[i]>=(t.level===3?2:1))return false;
     // Protect the next local order; crews never export the last input for construction.
     const keep=t.project?2:[4,5,6,4][t.level];
     return t.stock[t.kind]>=keep+2
   };
   const demand=(i,k)=>{
     const t=towns[i],stock=t.stock[k];
     if(stock>=6)return 0;
     const plan=recipe(l,i);
     return (plan?.cost[k]>stock?12:0)+(6-stock)+(!knows(l,i,k)?3:0)
   };
   for(let a=0;a<3;a++)for(let b=a+1;b<4;b++){
     if(!offer(a)||!offer(b)||busy.has(4*a+b))continue;
     const A=towns[a],B=towns[b],x=demand(a,B.kind),y=demand(b,A.kind);
     if(!x&&!y)continue;
     const [u,v]=point(A,a),[w,z]=point(B,b);
     const distance=Math.hypot(u-w,v-z);
     // A mutual shortage outweighs distance. Short, familiar lanes break ties.
     const score=x+y+(x&&y?4:0)+Math.min(1,routes[a][b]/6)-distance*.03;
     choices.push({a,b,score,distance})
   }
   const pick=choices.sort((a,b)=>b.score-a.score)[0];
   if(!pick)return;
   const {a,b,distance}=pick;
   const optics=Math.max(...[a,b].map(i=>benefits(s.research?.towns?.[i]).optics));
   const speed=(1-.06*optics)*((knows(l,a,3)||knows(l,b,3)) ? .85 : 1)*(s.linked ? .9 : 1)*(1-.04*Math.min(l.beacons,6));
   const duration=Math.max(5,Math.ceil((7+distance/6)*speed));
   for(const i of [a,b])towns[i].stock[towns[i].kind]-=2;
   flights.push({id:l.completed+flights.length+1,a,b,start:l.last,end:l.last+duration})
 }
 function step(){
   if(l.time===s.life.time)return;
   l.time=s.life.time;
   if(l.last===Math.floor(l.time)){
     if((!towns[2]&&s.pioneers.camps[0]?.level)||(!towns[3]&&s.pioneers.camps[1]?.level))found();
     return
   }
   l.last=Math.floor(l.time);
   for(const i of [0,1]){
     const a=total(s,i),t=towns[i];
     // Reclaim one offcut per delivery. The pre-existing stocks are not replayed.
     t.raw=Math.min(30,t.raw+sum(a)-sum(l.seen[i]));
     l.seen[i]=a.slice()
   }
   found();unload();
   towns.forEach((t,i)=>{if(t)runTown(t,i)});
   if(towns.every(t=>t&&t.pledged>l.beacons)){
     l.beacons++;
     log(l.beacons<=6?'네 마을 공동 제작 · 궤도 중계기 '+l.beacons+'호 가동':'네 마을 공동 정비 · 중계망 유지',l.beacons<=6)
   }
   trade()
 }
 found();
 return {step}
}
