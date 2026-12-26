import {accords,validAccords} from './accords.js';
// Each family link has one physical vessel. Its founding flight carries a
// newly assembled rover, then the same hull hauls ore in both directions.
// Roots use the existing voyage stores, never a copy of the starting cargo.
export const ores=['코발트','메탄 얼음','바이오섬유','자수정','태양석','흑요석'];
export const terrains=['붉은 협곡','빙하','밀림','수정 계곡','황금 사막','용암 지대'];
export const colors=['#ffb07a','#86deff','#7cf5be','#d9adff','#ffd279','#ff908b'];
export const facilities=['발전 기지','정제소','주거 모듈','우주항','부품 공방','로봇 공장','천문 연구소','조선소'];
export const specialties=['합금 성형','극저온 추진','섬유 복합재','광학 측량','집광 발전','내열 절삭'];
export const effects=['조립 가속','항해 단축','부품 가공 가속','지질 조사 가속','건설 가속','채굴 가속'];
// Native material, fabricated parts, nominal work seconds.
export const plans=[[4,0,13],[6,0,16],[7,0,19],[9,0,21],[10,0,21],[8,3,24],[9,4,26],[12,6,30],[12,7,34],[14,8,38]];
export const workersAt=level=>1+Number(level>=2)+Number(level>=3)+Math.max(0,level-4)-(level===8?1:0);
const names=['아르카','루벨','세라','솔렌','베르다','아스테르','리오라','아르덴','누마','라피스','에오스','이솔','네린','카일라','미르','하온','벨리카','테온','키라','엘리오','로엔','이네스','오르카','카논','비올라','제니스','포르마','노바','헤이즈','메이아','아르온','레아','타린','루시드','유리아'];
export function worldName(id){
 if(id<names.length)return names[id];
 const n=id-3;
 return names[3+n%32]+' '+(1+Math.floor(n/32))
}
const rnd=n=>(Math.imul(n,1664525)+1013904223)>>>0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
export const jobIndex=m=>m.level<8?m.level:8+m.children.length;
export const design=m=>(m.biome+(m.children.length?1:0))%3;
export const knows=(m,k)=>m.level>=7&&m.biome===k||m.level>=5&&m.lesson===k||!!(m.learned&(1<<k));
const world=(id,parent,biome,seed,richness=100)=>({
 id,parent:parent?.id||0,depth:1+(parent?.depth||0),lesson:parent?.biome??-1,biome,seed,richness,
 children:[],level:0,survey:0,ore:0,mined:0,drill:0,forged:0,parts:0,press:0,project:null,ready:0,
 sent:0,imports:0,consumed:0,boost:0,ship:null
});
function prospect(parent,list,seed){
 // Pick the best of several orbital observations. An unrepresented resource
 // in the local network wins over a slightly richer duplicate deposit.
 const near=new Set([parent.biome,...parent.children.map(i=>list[i].biome)]);
 const known=new Set(list.slice(1).map(m=>m.biome));
 let best;
 for(let k=0;k<6;k++){
   seed=rnd(seed);
   if(near.has(k))continue;
   const richness=85+((seed>>>9)%36),distance=29+((seed>>>16)%21);
   const score=richness-distance*.65+(known.has(k)?0:70)+(k!==parent.lesson?18:0);
   if(!best||score>best.score)best={score,k,richness,distance,seed}
 }
 return best
}
function initial(s){
 const seed=s.seed>>>0;
 return {version:1,enabled:true,seed,worlds:[null,world(1,null,0,rnd(seed)),world(2,null,1,rnd(seed+1))],events:[]}
}

function cost(m,column){
 let n=0;
 for(let j=0;j<jobIndex(m)+Number(!!m.project);j++)n+=plans[j][column];
 return n
}
export function consistent(net,v){
 if(!net||net.version!==1||!nat(net.seed)||typeof net.enabled!=='boolean'||!Array.isArray(net.worlds)||
    net.worlds.length<3||net.worlds[0]!==null||!Array.isArray(net.events)||net.events.length>55||
    !net.events.every(e=>e&&nat(e.time)&&e.time<=v.last&&typeof e.text==='string'&&e.text.length<120))return false;
 const list=net.worlds;
 let traveling=0,sent=0,received=0;
 for(let i=1;i<list.length;i++){
   const m=list[i];
   if(!m||m.id!==i||!nat(m.parent)||m.parent>=i||(i>2)!==!!m.parent||
      ![m.biome,m.seed,m.level,m.survey,m.drill,m.ore,m.mined,m.forged,m.parts,m.press,m.ready,
        m.sent,m.imports,m.consumed,m.boost,m.richness].every(nat)||m.level>8||m.survey>100||m.drill>=100||
      m.biome>5||m.parts>16||m.ore>48||m.press>=60||m.boost>60||m.richness<85||m.richness>120||
      !Array.isArray(m.children)||m.children.length>2||new Set(m.children).size!==m.children.length||
      m.children.some(id=>!nat(id)||id<=i||list[id]?.parent!==i)||m.children.length&&m.level!==8)return false;
   const p=list[m.parent],h=m.ship,j=jobIndex(m);
   if(m.depth!==(p?.depth||0)+1||m.lesson!==(p?.biome??-1))return false;
   if(m.project!==null&&(!m.project||m.project.stage!==j||!plans[j]||
      !nat(m.project.done)||m.project.done>=plans[j][2]*10))return false;
   if(m.ready&&(m.ready>v.last||j<8||!m.project||m.project.done!==plans[j][2]*10-1))return false;
   if(i<=2){
     const a=v.sites[i-1];
     if(m.biome!==i-1||h||m.survey||m.ore||m.mined||m.drill||m.level!==0&&m.level<4||
        (a.level<4?m.level!==0||m.project:m.level<4))return false
   }else{
     if(!p.children.includes(i)||m.survey<100&&(m.level||m.mined||m.project)||
        !h||![0,1,2].includes(h.design)||![h.travel,h.trips,h.at,h.ready].every(nat)||
        h.travel<20||h.travel>60||![m.id,m.parent].includes(h.at))return false;
     const f=h.flight;
     if(f!==null){
       if(!f||!nat(f.start)||f.start>v.last||f.start+h.travel<=v.last||
          ![0,3].includes(f.qty)||!f.qty&&(m.survey||h.trips||h.at!==m.parent))return false;
       traveling+=f.qty
     }
     if(m.mined!==m.ore+2*m.forged+cost(m,0)+m.sent)return false
   }
   if(m.forged!==m.parts+cost(m,1))return false;
   sent+=m.sent;received+=m.imports+m.consumed
 }
 if(!validAccords(net,v))return false;
 // Each simultaneous barter holds two lots, released together upon docking.
 for(const route of net.accords?.routes??[])if(route.flight)traveling+=6;
 return sent===traveling+received
}
export function colonies(s,spend){
 const v=s.voyage;
 if(!consistent(v.network,v))v.network=initial(s);
 const net=v.network,list=net.worlds;
 const get=id=>list[id];
 const root=m=>m.id<=2?v.sites[m.id-1]:null;
 const ore=m=>m.id<=2?v.stock[m.id][m.id+3]:m.ore;
 function debit(m,n){
   if(m.id>2)m.ore-=n;
   else{spend(m.id,m.id+3,n);root(m).industry+=n}
 }
 const log=(m,event)=>{
   net.events.unshift({time:v.last,text:worldName(m.id)+' · '+event});
   if(net.events.length>55)net.events.pop()
 };
 const diplomacy=accords(net,v,ore,debit,log);
 // For legacy worlds the earliest known state is the migration snapshot.
 // Only new milestones get exact timestamps. Keep this separate from the
 // rolling event journal so a whole expansion can be replayed after reload.
 function record(m){
   const a=root(m);
   m.discovered??=v.last;
   const h=a?v.ships.find(h=>h.id<2&&h.target===m.id):m.ship;
   if(h?.flight){
     if(!h.flight.qty){
       m.departure??=h.flight.start;
       m.eta??=h.flight.end??h.flight.start+h.travel
     }else m.goodsAt??=v.last
   }
   if(a?a.landed:m.ship.flight?.qty!==0)m.landing??=v.last;
   if((a?.level??m.level)>=3)m.settled??=v.last;
   if(m.level===8)m.yardAt??=v.last;
   if(a?v.routes[0][m.id]:m.ship.trips)m.firstTrade??=v.last
 }
 function launch(m){
   const pick=prospect(m,list,rnd(net.seed+m.seed+list.length));
   const child=world(list.length,m,pick.k,pick.seed,pick.richness);
   const travel=Math.ceil(pick.distance*(knows(m,1) ? .78 : 1));
   child.guidance=knows(m,3);child.discovered=v.last;child.departure=v.last;child.eta=v.last+travel;
   child.ship={design:design(m),travel,at:m.id,flight:{start:v.last,qty:0},trips:0,ready:0};
   m.children.push(child.id);list.push(child);m.project=null;m.ready=0;
   log(m,m.children.length+'호 출항 → '+worldName(child.id)+' · '+terrains[child.biome])
 }
 function arrive(m){
   const h=m.ship,f=h.flight;
   if(!f||v.last<f.start+h.travel)return;
   const to=h.at===m.id?m.parent:m.id;
   h.flight=null;h.at=to;
   // Previously built freighters also benefit from a partner's technology.
   // Refit only in port. Never recalculate an in-progress flight.
   const dock=list[to];
   h.ready=v.last+14-2*Number(knows(dock,0))-2*Number(knows(dock,2))-2*Number(knows(dock,4));
   if(!f.qty){log(m,worldName(m.parent)+' 개척선 착륙');return}
   list[to].imports+=f.qty;h.trips++;
   if(h.trips<=2)log(list[to],worldName(to===m.id?m.parent:m.id)+' 화물 '+f.qty+'개 도착')
 }
 function ship(m){
   const h=m.ship;
   if(!v.enabled||h.flight||h.ready>v.last||m.level<2)return;
   const from=list[h.at],to=from===m?list[m.parent]:m;
   if(to.imports>=9||ore(from)<19)return;
   if(!h.refit&&((from.learned|to.learned)&2)){
     h.travel=Math.max(20,Math.ceil(h.travel*.85));h.refit=true
   }
   m.goodsAt??=v.last;
   debit(from,3);from.sent+=3;h.flight={start:v.last,qty:3}
 }
 function mine(m){
   if(m.ship.flight?.qty===0)return;
   if(m.survey<100){
     m.survey=Math.min(100,m.survey+(m.lesson===3||m.guidance?8:5));
     if(m.survey===100)log(m,ores[m.biome]+' 발견 · 채취 시작');
     return
   }
   if(m.ore<48){
     m.drill+=Math.round((18+3*workersAt(m.level)+(m.boost?7:0)+(knows(m,5)?8:0))*m.richness/100);
     if(m.drill>=100){
       m.drill-=100;
       const qty=Math.min(m.level>=2?2:1,48-m.ore);
       m.ore+=qty;m.mined+=qty
     }
   }
 }
 function grow(m){
   const base=root(m);
   if(base){
     if(base.level<4)return;
     m.level=Math.max(4,m.level)
   }else{
     mine(m);
     if(m.survey<100)return
   }
   if(m.boost)m.boost--;
   if(!m.boost&&m.imports>=3){m.imports-=3;m.consumed+=3;m.boost=60}
   const j=jobIndex(m);
   if(j===10||m.ready)return;
   const [raw,parts,seconds]=plans[j];
   if(m.level>=5&&m.parts<Math.max(parts,8)&&ore(m)>=2){
     m.press+=10+(knows(m,2)?5:0)+(m.boost?4:0);
     if(m.press>=60){
       m.press-=60;debit(m,2);m.forged++;m.parts++
     }
   }
   if(!m.project){
     if(ore(m)<raw||m.parts<parts)return;
     debit(m,raw);m.parts-=parts;
     m.project={stage:j,done:0};
     if(j>=8)log(m,(m.children.length+1)+'호 선체 조립 시작');
     return
   }
   m.project.done+=10+(knows(m,j<8?4:0)?3:0)+(m.boost?3:0);
   if(m.project.done<seconds*10)return;
   if(j>=8){
     m.project.done=seconds*10-1;m.ready=v.last;return
   }
   m.project=null;m.level++;
   if([3,5,7,8].includes(m.level))log(m,facilities[j]+' 완공'+(j===6?' · '+specialties[m.biome]+' 개발':''))
 }
 // Limit simultaneous deep-space surveys and construction, not generations.
 // FIFO launch slots prevent a productive capital from starving the frontier.
 function step(){
   let busy=0;const waiting=[];
   for(let i=3;i<list.length;i++)arrive(list[i]);
   for(let i=1;i<list.length;i++){
     const m=list[i];
     grow(m);record(m);
     if(m.ready)waiting.push(m);
     if(i>=3&&m.level<8)busy++
   }
   for(let i=3;i<list.length;i++)ship(list[i]);
   if(net.enabled&&busy<6){
     waiting.sort((a,b)=>a.ready-b.ready||a.id-b.id);
     for(const m of waiting.slice(0,6-busy))launch(m)
   }
   if(v.routes[1][2]||v.ships[2]?.flight?.from)net.direct??=v.last;
   diplomacy.step();
   count()
 }
 const totals={};
 function count(){
   let workers=0,settled=0,ships=0,depth=0,ports=0,deliveries=0,front=1;
   for(let i=1;i<list.length;i++){
     const m=list[i],a=root(m);
     if(a?!a.landed:m.ship.flight?.qty===0)continue;
     front=i;
     const level=m.level||a?.level||0;
     workers+=workersAt(level);
     if(level>=3){settled++;depth=Math.max(depth,m.depth)}
     if(level===8)ports++;
     if(m.ship)deliveries+=m.ship.trips
   }
   ships=list.length-3;
   Object.assign(totals,{workers,settled,ships,depth,ports,deliveries,front})
 }
 for(const m of list.slice(1,3)){
   if(root(m).level===4)m.level=Math.max(m.level,4)
 }
 if(v.routes[1][2]||v.ships[2]?.flight?.from)net.direct??=v.last;
 for(let i=1;i<list.length;i++)record(list[i]);
 count();
 return {net,get,ore,step,totals,diplomacy}
}
