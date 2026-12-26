// One speciality and three transferable applications per settlement.
// Each trial has its own notebook, so changing priorities never loses work.
import {techniques,kidNames} from './growth.js?v=070';
export const fields=['소재','로봇','전력','광학'];
export const inventions=[
 ['정밀 주조','다층 합금','자가 복원 외피'],
 ['협동 조립','자율 공작기','궤도 조립 로봇'],
 ['박막 전지','분산 전력망','궤도 송전'],
 ['별빛 추적','광학 중계','심우주 항법']
];
export const effect=(k,n=1)=>['생산 +'+8*n+'%','조립 +'+10*n+'%','전력 +'+3*n+' MW','운송 시간 −'+6*n+'%'][k];
const keys=[0,1,2,3],empty=()=>[0,0,0,0];
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const four=(a,fn)=>Array.isArray(a)&&a.length===4&&a.every(fn);
const needed=rank=>[2400,4600,6800][rank];
const limit=(t,k)=>k===t.kind?3:1;
const blank=t=>({path:t?.kind>=0?t.kind:null,rank:0,ice:false,priority:-1,ranks:empty(),work:empty(),history:[],students:[]});
export function benefits(r){
 const [metal,robotics,power,optics]=r?.ranks||empty();
 return {production:8*metal+(r?.ice?12:0),assembly:robotics,power:3*power+(r?.ice?5:0),optics}
}
export const researchPower=s=>s.research?.towns.reduce((n,r)=>n+benefits(r).power,0)||0;
export function samples(s,record){
 return Math.max(0,(natural(record?.samples)?record.samples:0)-s.research.towns.filter(r=>r.ice).length)
}
export function donate(s,record,i){
 const r=s.research.towns[i];
 if(!s.league.towns[i]||!r||r.ice||!samples(s,record))return false;
 r.ice=true;
 return true
}
function valid(r,t,l){
 if(!r||r.path!==(t?.kind>=0?t.kind:null)||typeof r.ice!=='boolean'||(!t&&r.ice)||
   ![-1,...keys].includes(r.priority)||!four(r.ranks,(n,k)=>natural(n)&&n<=(t?.level?limit(t,k):0))||
   r.rank!==(r.ranks[r.path]||0)||!four(r.work,(n,k)=>natural(n)&&(!n||(t?.level&&r.ranks[k]<limit(t,k)&&n<needed(r.ranks[k]))))||
   !Array.isArray(r.history)||r.history.length>6||!Array.isArray(r.students)||r.students.length>7)return false;
 const tally=empty();
 for(const entry of r.history){
   if(!entry||!keys.includes(entry.k)||!natural(entry.at)||entry.at>l.last||entry.n!==++tally[entry.k])return false
 }
 return tally.every((n,k)=>n===r.ranks[k])&&r.students.every(b=>b&&natural(b.atBirth)&&natural(b.known)&&b.atBirth<=b.known&&b.known<=r.rank)
}
// Children receive the library's current designs when commissioned. Earlier
// residents (including imported v0.6 populations) learn them by practice.
function teach(s,i,r,initial){
 if(i>=2)return;
 const district=s.industry.growth[i],school=district.buildings.some(b=>b.type==='school');
 const kids=district.children;
 r.students.length=Math.min(r.students.length,kids.length);
 for(const [j,b] of kids.entries()){
   if(!r.students[j]){
     const n=initial?0:school?r.rank:b.mentor>=10?r.students[b.mentor-10]?.known||0:0;
     r.students.push({atBirth:n,known:n})
   }
   const a=r.students[j];
   if(!initial&&a.known<r.rank&&s.industry.round>b.born&&(school||b.knowledge.length)){
     const next=r.history.find(h=>h.k===r.path&&h.n===a.known+1);
     if(next&&s.league.last-next.at>=12*(a.known+1))a.known++
   }
 }
}
export function apprentice(s,i,k){
 if(i>=2)return {boost:5*s.league.towns[i].workers,name:'현지 일꾼 '+s.league.towns[i].workers+'대'};
 const r=s.research.towns[i],kids=s.industry.growth[i].children;
 let boost=0,name='기초 연구팀';
 kids.forEach((b,j)=>{
   const related=techniques[[0,2,2,1][k]],knows=b.knowledge.includes(related);
   const score=2+(knows?6:0)+(b.inherited.includes(related)?4:0)+4*(r.students[j]?.known||0);
   if(score>boost){boost=score;name=kidNames[i][j]+' '+b.gen+'세대'}
 });
 return {boost,name}
}
export function institute(s,knows,notify=()=>{}){
 const l=s.league,prior=s.research?.version===1?s.research.towns:null;
 const labs=l.towns.map((t,i)=>{
   const r=prior?.[i];
   if(valid(r,t,l))return r;
   const fresh=blank(t);
   // A damaged notebook cannot refund an already donated specimen.
   fresh.ice=!!t&&r?.ice===true;return fresh
 });
 s.research={version:1,towns:labs};
 labs.forEach((r,i)=>teach(s,i,r,true));
 let last=l.last;
 function choices(i){
   const t=l.towns[i],r=labs[i],local=t.kind;
   const acquired=r.ranks.filter((v,k)=>v&&k!==local).length;
   const options=keys.map(k=>{
     const rank=r.ranks[k],max=limit(t,k),native=k===local;
     const peer=l.towns.findIndex(t=>t?.kind===k);
     const reason=rank===max?'연구 완료':local<0?'특산품 선정 중':!t.level?'생산 시설 건설 중':
       !native&&!r.rank?'특화 기술 1단계 필요':!knows(l,i,k)?(t.level<2?'공동 연구소 필요':peer<0?'교역 마을 미정착':'해당 마을과 교역 '+l.routes[i][peer]+'/2회'):
       native&&rank>acquired?'이웃 기술 연구 '+acquired+'/'+rank+'종':
       rank===2&&!l.beacons?'첫 궤도 중계기 필요':'';
     const score=(native?100:0)+(r.priority===k?1000:0)+(r.work[k]?30:0)+Math.min(20,l.routes[i][peer]||0);
     return {k,rank,max,reason,score,progress:rank===max?1:r.work[k]/needed(rank)}
   });
   const eligible=options.filter(o=>!o.reason).sort((a,b)=>b.score-a.score);
   const next=eligible[0]||options.find(o=>o.rank<o.max&&o.k===local)||options.find(o=>o.rank<o.max);
   // Preserve the next construction order even while testing a prototype.
   const reserve=[4,5,6,4][t.level],shortage=next&&!next.reason&&!r.work[next.k]&&t.stock[local]<=reserve;
   return {options,next,reserve,shortage}
 }
 function step(){
   const second=last!==l.last;
   last=l.last;
   l.towns.forEach((t,i)=>{
     if(!t)return;
     const r=labs[i],local=t.kind;
     if(local>=0)r.path=local;
     if(i<2&&(second||r.students.length!==s.industry.growth[i].children.length))teach(s,i,r,false);
     if(!second||!t.level||r.history.length===6)return;
     const {next,shortage}=choices(i);
     if(!next||next.reason||shortage)return;
     const {k,rank}=next;
     if(!r.work[k]){t.stock[local]--;t.used[local]++}
     r.work[k]+=100+apprentice(s,i,k).boost;
     if(r.work[k]<needed(rank))return;
     r.work[k]=0;
     const n=++r.ranks[k];r.rank=r.ranks[local];
     r.history.push({at:last,k,n});
     notify(i,inventions[k][n-1])
   })
 }
 return {step,choices,prioritize(i,k){
   if(!l.towns[i]||![-1,...keys].includes(k))return;
   labs[i].priority=k
 }}
}
