import {colonies,knows} from './colonies.js?v=0100';
// One second of logistics is ten ordinary robot steps. New contracts never
// advance on wall time. The ship holds the only copy of freight in transit.
import {goods} from './league.js?v=070';
export const planets=['아르카','루벨','세라'];
export const materials=[...goods,'코발트','메탄 얼음'];
export const fleet=['새벽호','노을호','은하호'];
export const hulls=[[6,4,4,2,0,0],[5,5,4,3,0,0],[7,4,5,3,3,3]];
export const facilities=['발전 기지','정제소','주거 모듈','우주항'];
export const buildingCosts=[[4,0],[6,0],[7,2],[9,2]]; // native ore, imported equipment
export const equipment=i=>i===0?2:1;
const work=[13,18,22,26],assembly=[34,39,48];
export const sum=list=>list.reduce((a,x)=>a+x,0);
const bin=()=>materials.map(()=>0);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const tuple=(x,n,p=nat)=>Array.isArray(x)&&x.length===n&&x.every(p);
const inventory=a=>tuple(a,6);
const seconds=(a,b)=>a*b===2?38:Math.max(a,b)===1?30:42;
const start=t=>({version:1,last:t,enabled:true,
  sites:[0,1].map(()=>({landed:false,survey:0,level:0,project:null,workers:0,
    mined:0,drill:0,boost:0,upgrades:0})),
  yard:{built:0,parts:bin(),start:null,launches:0},ships:[],
  stock:planets.map(bin),used:planets.map(bin),drawn:bin(),routes:planets.map(()=>[0,0,0]),
  arrivals:0,events:[],power:0,reactors:0});

function valid(v,l){
 if(!v||v.version!==1||v.last!==l.last||typeof v.enabled!=='boolean'||!inventory(v.drawn)||
    !tuple(v.stock,3,inventory)||!tuple(v.used,3,inventory)||!nat(v.arrivals)||
    !tuple(v.routes,3,r=>tuple(r,3))||sum(v.routes.flat())!==v.arrivals*2||
    !nat(v.power)||v.power>120||!nat(v.reactors)||!Array.isArray(v.events)||v.events.length>64||
    !v.events.every(e=>e&&typeof e.text==='string'&&e.text.length<140&&typeof e.major==='boolean'&&nat(e.time)&&e.time<=v.last))return false;
 const y=v.yard;
 if(!y||!nat(y.built)||y.built>3||!inventory(y.parts)||!nat(y.launches)||
    (y.built||sum(y.parts))&&!l.beacons||
    !y.parts.every((x,k)=>x<=(hulls[y.built]?.[k]??0))||
    y.start!==null&&(!nat(y.start)||y.start>v.last||y.built===3||v.last>=y.start+assembly[y.built]||sum(y.parts)!==sum(hulls[y.built])))return false;
 if(!tuple(v.sites,2,(a,i)=>{
   const p=a?.project;
   if(!a||typeof a.landed!=='boolean'||![a.level,a.survey,a.workers,a.mined,a.drill,a.boost,a.upgrades].every(nat)||
     ![a.printed??0,a.wait??0,a.industry??0].every(nat)||(a.wait??0)>=55||(a.printed??0)>4||
     (a.industry??0)+6*(a.printed??0)>v.used[i+1][i+4]||
     a.level>4||a.survey>100||a.drill>=100||a.boost>120||a.workers!==(a.landed?1+Number(a.level>=2)+Number(a.level>=3):0)||
     (!a.landed&&a.survey)||(a.survey<100&&(a.mined||a.level||p)))return false;
   return p===null||p&&p.stage===a.level&&p.stage<4&&nat(p.start)&&p.start<=v.last&&v.last<p.start+work[p.stage]
 }))return false;
 const targets=new Set();
 if(!tuple(v.ships,y.built,(h,id)=>{
   if(!h||h.id!==id||![0,1,2].includes(h.at)||!nat(h.ready)||![1,2].includes(h.target))return false;
   if(id<2){if(targets.has(h.target))return false;targets.add(h.target)}
   const f=h.flight;
   return f===null||f&&f.from===h.at&&f.to!==h.at&&[0,1,2].includes(f.to)&&nat(f.start)&&
    f.start<=v.last&&nat(f.end)&&f.end>v.last&&nat(f.kind)&&f.kind<6&&nat(f.qty)&&f.qty<=6
 }))return false;
 // Reconcile imports, construction, consumables, the assembly jig and in-flight goods.
 return v.routes.every((r,i)=>!r[i]&&r.every((n,j)=>n===v.routes[j][i]))&&
   v.drawn.every((x,k)=>{
     if(k<4&&x>sum(l.towns.map(t=>t?.used[k]||0)))return false;
     const produced=k<4?x+([1,2].includes(k)?v.sites[2-k].printed||0:0):v.sites[k-4].mined;
     return produced===y.parts[k]+sum(v.stock.map((a,i)=>a[k]+v.used[i][k]))+
       sum(v.ships.map(h=>h.flight?.kind===k?h.flight.qty:0))
   })
}

export function expedition(s){
 const l=s.league;
 if(!valid(s.voyage,l))s.voyage=start(l.last);
 const v=s.voyage,{stock,used,sites,ships,yard,routes}=v;
 const log=(text,major=false)=>{
   const e=v.events;e.unshift({text,major,time:v.last});
   if(e.length>64){let j=e.length-1;while(j>0&&e[j].major)j--;e.splice(j||e.length-1,1)}
 };
 function spend(i,k,n){stock[i][k]-=n;used[i][k]+=n}
 for(const a of sites){a.printed??=0;a.wait??=0;a.industry??=0}
 const frontier=colonies(s,spend);
 function draw(k,n){
   const town=l.towns.find(t=>t?.kind===k);
   if(!l.enabled||!town?.open||town.stock[k]<n+2)return false;
   town.stock[k]-=n;town.used[k]+=n;v.drawn[k]+=n;
   return true
 }
 function yardStep(){
   const id=yard.built,recipe=hulls[id];
   if(!l.beacons||!recipe)return;
   if(yard.start===null){
     for(const [k,n] of recipe.entries()){
       if(yard.parts[k]>=n)continue;
       if(k<4){if(!draw(k,1))continue}
       else if(stock[0][k])stock[0][k]--;
       else continue;
       yard.parts[k]++
     }
     if(sum(yard.parts)<sum(recipe))return;
     yard.start=v.last;
     log('궤도 조선소 · '+fleet[id]+' 조립 시작',true);
     return
   }
   if(v.last-yard.start<assembly[id])return;
   yard.parts.forEach((n,k)=>used[0][k]+=n);
   yard.start=null;yard.parts=bin();yard.built++;
   // Prefer the closer prospect unless local power cells are in short supply.
   const first=stockOf(2)+4>=stockOf(1)?1:2;
   const target=id===0?first:id===1?3-ships[0].target:1;
   ships.push({id,at:0,target,ready:v.last+5,flight:null});
   log(fleet[id]+' 완성 · '+(id<2?planets[target]+' 탐사 준비':'행성 간 화물선 취역'),true)
 }
 function stockOf(k){return l.towns.find(t=>t?.kind===k)?.stock[k]||0}
 function develop(a,i){
   if(!a.landed)return;
   const j=i+1,k=i+4,b=stock[j],kit=equipment(i),foreign=9-k;
   if(a.survey<100){
     a.survey=Math.min(100,a.survey+(i?4:5));
     if(a.survey===100)log(planets[j]+' · '+materials[k]+' 광맥 발견',true);
     return
   }
   if(a.boost)a.boost--;
   if(a.level===4&&!a.boost&&b[foreign]>=2&&b[kit]){
     spend(j,foreign,2);spend(j,kit,1);a.boost=120;a.upgrades++;
     if(a.upgrades===1)log(planets[j]+' · '+(i?'코발트 절삭기':'메탄 발전기')+' 가동 · 채취 가속',true)
   }
   if(b[k]<48){
     a.drill+=drillSpeed(a,i);
     if(a.drill>=100){
       a.drill-=100;
       const n=Math.min(48-b[k],1+Number(a.level>=2));a.mined+=n;b[k]+=n
     }
   }
   if(a.project){
     if(v.last-a.project.start<work[a.level])return;
     a.project=null;a.level++;
     if(a.level===2||a.level===3)a.workers++;
     log(planets[j]+' · '+facilities[a.level-1]+' 완공'+(a.level===3?' · 정착지 성립':a.level===2?' · 채취 로봇 제작':''),true);
     return
   }
   if(a.level>=4)return;
   const [ore,parts]=buildingCosts[a.level];
   // A stranded refinery can print a substitute when supply is delayed.
   // Never print a part that's already been reserved by a local project.
   if(b[kit]<parts){
     if(b[k]>=ore+6&&++a.wait>=55){
       spend(j,k,6);a.printed++;b[kit]++;a.wait=0;
       log(planets[j]+' · 현지 자원으로 '+materials[kit]+' 제작')
     }
   }else a.wait=0;
   if(b[k]<ore||b[kit]<parts)return;
   spend(j,k,ore);spend(j,kit,parts);a.project={stage:a.level,start:v.last}
 }
 function drillSpeed(a,i){return 18-3*i+4*a.workers+4*Number(a.level>0)+(a.boost?14:0)+(knows(frontier.get(i+1),5)?8:0)}
 function arrive(h){
   const f=h.flight;
   if(!f||f.end>v.last)return;
   const {from,to,kind,qty}=f;
   h.at=to;h.flight=null;h.ready=v.last+9;
   if(qty){
     stock[to][kind]+=qty;
     routes[from][to]++;routes[to][from]++;v.arrivals++;
     log(planets[from]+' → '+planets[to]+' · '+materials[kind]+' '+qty+' 인도',routes[from][to]<=2)
   }
   if(to&&!sites[to-1].landed){
     const a=sites[to-1];a.landed=true;a.workers=1;
     log(fleet[h.id]+' · '+planets[to]+' 착륙 · 지질 조사 시작',true)
   }
 }
 function sail(h,to,kind=0,qty=0){
   const from=h.at;
   h.flight={from,to,kind,qty,start:v.last,end:v.last+Math.ceil(seconds(from,to)*(v.power ? .8 : 1))};
   yard.launches++;
   if(!qty)log(fleet[h.id]+' 출발 · '+planets[to]+' 탐사',true)
 }
 function launch(h){
   if(h.flight||h.ready>v.last)return;
   const {at,id,target}=h;
   if(id<2&&!sites[target-1].landed){sail(h,target);return}
   if(!v.enabled)return;
   if(!at){
     // A scout returns with ore, then hauls equipment back. The freighter
     // waits for both terminals, replenishes the neediest one and stays abroad.
     if(id===2){
       if(!sites.every(a=>a.level===4))return;
       h.target=stock[1][2]<=stock[2][1]?1:2
     }
     const to=h.target,kit=equipment(to-1);
     const n=Math.min(2,8-stock[to][kit]);
     if(n>0&&draw(kit,n))sail(h,to,kit,n);
     return
   }
   const a=sites[at-1],k=at+3;
   if(!a.level)return;
   const to=id===2?3-at:0;
   // Export only the surplus over the next construction order. A finite
   // receiver buffer applies backpressure even on the inter-colony route.
   const keep=a.level<4?buildingCosts[a.level][0]:2;
   const qty=Math.min(id===2?3:4,stock[at][k]-keep,(to?12:20)-stock[to][k]);
   if(qty<2)return;
   stock[at][k]-=qty;sail(h,to,k,qty)
 }
 function reactor(){
   if(v.power)v.power--;
   if(yard.built<3||v.power||stock[0][4]<3||stock[0][5]<3)return;
   spend(0,4,3);spend(0,5,3);v.reactors++;v.power=90;
   if(v.reactors===1)log('아르카 · 메탄 발전과 코발트 축전 · 전력 +12 MW',true)
 }
 function step(){
   if(l.last===v.last)return;
   v.last=l.last;
   ships.forEach(arrive);
   sites.forEach(develop);
   yardStep();reactor();ships.forEach(launch);frontier.step()
 }
 function frame(time){
   const t=time-v.last;
   const port={...yard,assembling:yard.start!==null,
     progress:yard.start===null?0:(time-yard.start)/assembly[yard.built]};
   const terrain=sites.map((a,i)=>{
     const ship=ships.find(h=>!h.flight&&h.at===i+1);
     return {...a,docked:!!ship,shipId:ship?.id??-1,
       cycle:Math.min(1,(a.drill+(stock[i+1][i+4]<48?t*drillSpeed(a,i):0))/100),
       project:a.project&&{...a.project,progress:(time-a.project.start)/work[a.level]}}
   });
   return {...v,yard:port,sites:terrain}
 }
 return {step,frame,frontier}
}
