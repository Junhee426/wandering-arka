import {groups} from './v02/language.js?v=022';
// The two settlements share the founders' bank with the industry simulation.
// A settled mining trip supplies tailings in addition to its electrical part.
// Expansion spends batteries and recovered material exactly once, at reservation.
export const plots=[
 [[12.9,24.8],[17.7,21.3],[18.2,26.2],[22.8,21.5],[23.5,26.4],[17.8,31.3],[12.5,34.9],[8.8,32.1]],
 [[-26.6,24.9],[-25.7,29.9],[-21.3,31.7],[-16.3,34],[-11,32.9],[-7,23.8],[-12,18.6],[-28.9,18.9]]
];
export const hubs=[[4.9,25.3],[-16.6,25.3]];
const plan=(name,material,cells,work,effect)=>({name,material,cells,work,effect});
export const plans={
 fab:plan('로봇 공장',9,2,2,'새 로봇 제작 가능'),
 habitat:plan('주거동',10,3,2,'충전 공간 3칸 확장'),
 robot:plan('새 로봇',9,5,2.4,'선배에게 기술 배우기'),
 school:plan('기억 도서관',18,7,4,'마을의 노하우를 함께 전수'),
 solar:plan('태양광 단지',21,6,4,'작업 속도 +25% · 전력 +4 MW'),
 depot:plan('자재 센터',26,7,4,'잔석 회수량 증가'),
 spire:plan('별빛 관측탑',60,16,8,'궤도 송전 +8 MW')
};
export const skillNames=['구리 회수','규석 회수','정밀 조립'];
export const techniques=['구리 선별','규석 분리','모듈 설계'];
export const kidNames=[['다래','단비','마루','초아','보름','여울','은하'],['솔이','한결','두리','가람','아라','도담','윤슬']];
export const count=(t,type)=>t.buildings.filter(b=>b.type===type).length;
export const capacityFor=t=>Math.min(17,10+3*count(t,'habitat'));
export const output=t=>4*count(t,'solar')+8*count(t,'spire');
export function nextType(t,v){
 const n=t.children.length,has=k=>count(t,k)>0;
 if(!has('fab'))return 'fab';
 if(!has('habitat'))return 'habitat';
 if(n===0)return 'robot';
 // Excess material makes power the bottleneck. Short supplies favour recycling.
 if(n>=2&&!has('solar')&&(t.material>22||v.bank<6||n>=4))return 'solar';
 if(!has('depot')&&n>=2&&(t.material<14||n>=5))return 'depot';
 if(!has('school')&&(n>=3||n>=1&&v.bank>=7))return 'school';
 if(n<7)return n+10>=capacityFor(t)?'habitat':'robot';
 return has('spire')?null:'spire'
}
function chooseLot(t,i,type){
 const lots=plots[i],used=new Set(t.buildings.map(b=>b.slot));
 let score=Infinity,result;
 for(let slot=0;slot<lots.length;slot++){
   if(used.has(slot))continue;
   const [x,z]=lots[slot];
   for(const from of [{slot:-1},...t.buildings]){
     const [a,b]=lots[from.slot]||hubs[i];
     const neighbours=t.buildings.filter(p=>Math.hypot(lots[p.slot][0]-x,lots[p.slot][1]-z)<7).length;
     const preference=type==='solar'?-.16*z:type==='habitat'?-.8*neighbours:0;
     const noise=Math.sin(t.seed+slot*19.72+7.4*t.buildings.length)*1.35;
     const cost=Math.hypot(a-x,b-z)+preference+noise;
     if(cost<score){score=cost;result={slot,parent:from.slot}}
   }
 }
 return result
}
const rules=['learn','mine','carry','assemble','build','teach','maintain'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const triple=a=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=1);
const tech=a=>Array.isArray(a)&&a.length<=3&&a.every(n=>techniques.includes(n))&&new Set(a).size===a.length;
function valid(t,v,round){
 if(!t||!nat(t.seed)||t.day!==round||![t.material,t.gathered,t.used].every(nat)||t.gathered!==t.material+t.used||
   !Array.isArray(t.delivered)||t.delivered.length!==2||!t.delivered.every(nat)||
   !Array.isArray(t.residue)||t.residue.length!==2||!t.residue.every(nat)||!Array.isArray(t.buildings)||t.buildings.length>8||
   !Array.isArray(t.children)||t.children.length>7||!triple(t.archive)||!tech(t.library))return false;
 const hasBuilder=b=>b.builder===undefined||nat(b.builder)&&b.builder<10;
 const used=new Set();let material=0,cells=0;
 function account(type){material+=plans[type].material;cells+=plans[type].cells}
 function lot(b){
   if(!b||!hasBuilder(b)||!Object.hasOwn(plans,b.type)||b.type==='robot'||!nat(b.slot)||b.slot>=8||used.has(b.slot)||
     (b.parent!==-1&&!used.has(b.parent)))return false;
   used.add(b.slot);account(b.type);return true
 }
 if(!t.buildings.every(b=>lot(b)&&nat(b.day)&&b.day<=round)||count(t,'habitat')>3||
   Object.keys(plans).some(k=>k!=='habitat'&&count(t,k)>1)||t.children.length+10>capacityFor(t))return false;
 for(let j=0;j<t.children.length;j++){
   const b=t.children[j];
   if(!b||(['assemble','build'].includes(b.job)&&!t.project)||!count(t,'fab')||!nat(b.born)||b.born>round||!nat(b.mentor)||b.mentor>=j+10||
     !nat(b.gen)||b.gen<2||!triple(b.skill)||!triple(b.learned)||!tech(b.knowledge)||
     !tech(b.inherited)||!rules.includes(b.job)||![0,1].includes(b.ore))return false;
   // A founder slot can have a different occupant now. Older saves always
   // used generation 1 for those slots, even after a manual replacement.
   const gen=b.mentor<10?(b.mentorGen??1):t.children[b.mentor-10].gen;
   if(b.gen!==gen+1||(b.mentorGen!==undefined&&b.mentorGen!==gen))return false;
   if(b.mentorKnowledge!==undefined||b.libraryKnowledge!==undefined){
     if(!tech(b.mentorKnowledge)||!tech(b.libraryKnowledge))return false;
     const sources=[...b.mentorKnowledge,...b.libraryKnowledge];
     if(sources.length!==b.inherited.length||sources.some((k,i)=>k!==b.inherited[i]))return false
   }
   account('robot')
 }
 if(t.project){
   const p=t.project;
   if(!hasBuilder(p)||!(p.progress>=0&&p.progress<1&&Number.isFinite(p.progress)))return false;
   if(p.type==='robot'){
     if(!count(t,'fab')||p.slot!==t.buildings.find(b=>b.type==='fab').slot||t.children.length+10>=capacityFor(t))return false;
     account('robot')
   }else if(!lot(p)||count(t,p.type)>=(p.type==='habitat'?3:1))return false
 }
 return t.used===material&&v.invested===cells
}
// Count only goods unloaded in town. Legacy production is the opening
// balance, and unsold stock or a reload must never create more material.
const delivered=(s,i)=>[0,1].map(k=>groups[i].reduce((n,id)=>n+s.workers[id].made[k],0));
export function enableGrowth(s){
 if(!Array.isArray(s.growth))s.growth=[];
 for(let i=0;i<2;i++){
   const v=s.towns[i];
   if(valid(s.growth[i],v,s.round)&&delivered(s,i).every((n,k)=>s.growth[i].delivered[k]<=n))continue;
   // A damaged extension must not discard the older workshop or signal save.
   if(v.invested)v.bank+=v.invested;
   v.invested=0;
   s.growth[i]={seed:(s.seed+1783*i)>>>0,day:s.round,buildings:[],children:[],project:null,
     material:0,gathered:0,used:0,delivered:delivered(s,i),residue:[0,0],archive:[0,0,0],library:[]}
 }
 s.growth.length=2;
 return s.growth
}
function record(t,people){
 if(!count(t,'school'))return;
 for(const b of people){
   b.skill.forEach((n,k)=>{t.archive[k]=Math.max(n,t.archive[k])});
   for(const word of b.knowledge)if(!t.library.includes(word))t.library.push(word)
 }
}
export function workerTraits(w){
 const c=w.succession,cells=w.cells-(c?.cells??0);
 return {gen:c?.gen??1,born:c?.born??0,skill:[...w.skill,Math.min(.9,cells*.04)],
   knowledge:techniques.filter((_,k)=>k===2?cells>=15:w.made[k]-(c?.made[k]??0)>=8)}
}
function teachers(s,t,i){
 return groups[i].map(id=>workerTraits(s.workers[id])).concat(t.children)
}
function birth(s,t,i){
 const all=teachers(s,t,i);
 // Compare experience and expertise, then favour mentors with fewer pupils.
 let merit=-Infinity,mentor=-1;
 all.forEach((b,j)=>{
   if(b.gen>1&&s.round-b.born<4)return;
   const pupils=t.children.filter(k=>k.mentor===j&&k.gen===b.gen+1).length;
   // Manual turnovers alone confer no advantage over a practiced elder.
   const score=Math.max(...b.skill)+.21*b.knowledge.length+(j<10?0:.28*(b.gen-1))-.62*pupils;
   if(score>merit){merit=score;mentor=j}
 });
 if(mentor<0)return false;
 const b=all[mentor],school=count(t,'school');
 const learned=b.skill.map((n,k)=>Math.max(n*(school?.79:.58),t.archive[k]*.69));
 const mentorKnowledge=[...b.knowledge],libraryKnowledge=t.library.filter(k=>!b.knowledge.includes(k));
 const inherited=[...mentorKnowledge,...libraryKnowledge];
 t.children.push({gen:b.gen+1,mentor,mentorGen:b.gen,born:s.round,learned,skill:[...learned],
   mentorKnowledge,libraryKnowledge,inherited,knowledge:[...inherited],job:'learn',ore:learned[1]>learned[0]?1:0});
 return true
}
function assign(t){
 const pending=t.project;
 let crew=0;
 const demand=t.residue.slice();
 const pupils=t.children.filter(b=>b.born===t.day);
 for(const [j,b] of t.children.entries()){
   if(b.born===t.day){b.job='learn';continue}
   if(pupils.some(p=>p.mentor===10+j)){b.job='teach';continue}
   const preferred=b.skill[1]+demand[1]*.26>b.skill[0]+demand[0]*.26?1:0;
   b.ore=preferred;
   if(pending&&crew<2&&(t.material>10||crew===0||b.skill[2]>.7)){
     b.job=pending.type==='robot'?'assemble':'build';crew++
   }else if(t.buildings.length>=3&&t.material>=18&&(j+t.day)%t.children.length>=2){
     // Rotate through finished lots when the recovery line is fully staffed.
     b.job='maintain'
   }else{
     b.job=(j+t.day)%3===0?'carry':'mine';
     demand[preferred]-=4
   }
 }
}
function collect(t,n){t.material+=n;t.gathered+=n}
function work(t,apply=true){
 // The founders run the site printer. Trainees add labour or recover finite
 // tailings from the mine they know. Training and archive data affect output.
 let effort=t.project?.builder===undefined?1:1.42;
 for(const b of t.children){
   if(b.job==='teach'||b.job==='learn')continue;
   const assembly=b.job==='assemble'||b.job==='build',service=b.job==='maintain',k=assembly||service?2:b.ore;
   const trained=b.knowledge.includes(techniques[k]);
   if(assembly)effort+=.24+.55*b.skill[2]+(trained?.27:0);
   if(!apply)continue;
   if(!assembly&&!service){
     const n=Math.min(t.residue[k],1+Number(b.skill[k]>.55)+Number(trained)+count(t,'depot'));
     if(!n)continue;
     collect(t,n);t.residue[k]-=n
   }
   b.skill[k]+=(1-b.skill[k])*(service?.08:.17);
   if(!trained&&b.skill[k]>=.7)b.knowledge.push(techniques[k])
 }
 return effort*(count(t,'solar')?1.25:1)
}
export function forecast(t,fraction){
 const p=t.project;
 return p?Math.min(.999,p.progress+Math.min(1-p.progress,work(t,false)/plans[p.type].work)*fraction):0
}
export function advance(s){
 for(let i=0;i<2;i++){
   const t=s.growth[i],v=s.towns[i];
   if(t.day>=s.round)continue;
   t.day=s.round;
   const totals=delivered(s,i);
   for(const [k,quantity] of totals.entries()){
     const n=quantity-t.delivered[k];
     collect(t,n);t.residue[k]+=n
   }
   t.delivered=totals;
   const p=t.project,effort=work(t);
   record(t,teachers(s,t,i));
   if(p){
     p.progress+=effort/plans[p.type].work;
     if(p.progress>=1){
       if(p.type!=='robot'){
         const built={type:p.type,slot:p.slot,parent:p.parent,day:t.day};
         if(p.builder!==undefined)built.builder=p.builder;
         t.buildings.push(built)
       }
       // If the entire cohort just turned over, keep the paid assembly
       // until an eligible mentor is available. Do not reserve it again.
       if(p.type!=='robot'||birth(s,t,i))t.project=null;
       else p.progress=.99
     }
   }
   if(!t.project&&v.level>=1){
     const type=nextType(t,v),cost=plans[type];
     if(cost&&t.material>=cost.material&&v.bank>=cost.cells){
       const place=type==='robot'?{slot:t.buildings.find(b=>b.type==='fab').slot,parent:-1}:chooseLot(t,i,type);
       t.project={...place,type,progress:0};
       v.bank-=cost.cells;v.invested+=cost.cells;
       t.material-=cost.material;t.used+=cost.material
     }
   }
   assign(t)
 }
}
