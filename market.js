// Physical robots own their loads until they reach a workshop. All stock and
// barter below refer only to parts deposited there, including standing offers.
import {capacity,costs,found,restoreEconomy,specialty} from './economy.js';
import {groups,local,names} from './v02/language.js?v=022';

const size=names.length, history=32;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const bot=id=>nat(id)&&id<size;
const part=k=>k===0||k===1;
const list=(xs,n,f)=>Array.isArray(xs)&&xs.length===n&&xs.every(f);
const ties=()=>Array(size).fill(0);
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
function random(e){
 e.seed=(Math.imul(e.seed,1664525)+1013904223)>>>0;
 return e.seed/4294967296
}
function deals(xs){
 if(!Array.isArray(xs)||xs.length>size/2)return false;
 const used=new Set();
 for(const d of xs){
   if(!d||!bot(d.a)||!bot(d.b)||d.a===d.b||used.has(d.a)||used.has(d.b))return false;
   used.add(d.a);used.add(d.b)
 }
 return true
}
function valid(e){
 if(!e||!nat(e.seed)||e.seed>0xffffffff||!nat(e.round)||!nat(e.linkedTrades)||
    typeof e.trade!=='boolean'||typeof e.practice!=='boolean'||!deals(e.swaps)||
    !list(e.nodes,4,n=>nat(n)&&n<=capacity)||!list(e.harvested,2,nat))return false;
 const w=e.workers;
 if(!list(w,size,b=>b&&nat(b.cells)&&nat(b.trades)&&list(b.stock,2,nat)&&Math.min(...b.stock)===0&&
    list(b.made,2,nat)&&list(b.skill,2,x=>Number.isFinite(x)&&x>=0&&x<=1)&&
    Array.isArray(b.recent)&&b.recent.length<=20&&b.recent.every(part)&&list(b.partners,size,nat)))return false;
 if(!w.every((b,i)=>b.partners[i]===0&&b.partners.every((n,j)=>n===w[j].partners[i])&&
    sum(b.partners,n=>n)<=b.trades))return false;
 if(!list(e.towns,2,(v,t)=>v&&nat(v.level)&&v.level<=costs.length&&nat(v.trades)&&v.trades>=e.linkedTrades&&
    nat(v.cells)&&nat(v.bank)&&nat(v.spent)&&[undefined,6,14].includes(v.expansion)&&v.spent===sum(costs.slice(0,v.level),n=>n)+(v.expansion||0)&&
    nat(v.invested??0)&&v.cells===v.spent+v.bank+(v.invested??0)&&v.cells===sum(groups[t],i=>w[i].cells)&&
    2*v.trades-e.linkedTrades===sum(groups[t],i=>w[i].trades)))return false;
 if(!e.harvested.every((n,k)=>n===sum(w,b=>b.made[k])&&n===sum(w,b=>b.stock[k]+b.cells)))return false;
 const entries=[0,0];
 return Array.isArray(e.events)&&e.events.length<=2*history&&e.events.every(x=>x&&nat(x.round)&&x.round<=e.round+1&&
   part(x.town)&&nat(x.made)&&nat(x.stage)&&x.stage<=costs.length&&bot(x.robot)&&local(x.robot)===x.town&&
   part(x.resource)&&nat(x.count)&&x.count<=2&&(x.specialist===-1||bot(x.specialist))&&
   (x.role===-1||part(x.role))&&deals(x.swaps)&&++entries[x.town]<=history)
}
// Keep lifetime inventory/accounting intact. Only work after this snapshot
// counts as practice for a replacement, including cells assembled by barter.
function startCareer(e,b,gen){
 b.succession={gen,born:e.round,made:[...b.made],cells:b.cells}
}
function careers(e,robots){
 e.workers.forEach((b,id)=>{
   const c=b.succession,gen=robots?.[id]?.gen??c?.gen;
   if(!nat(gen)||gen<2){delete b.succession;return}
   // v0.6 tracked the generation, but not when its worker took over. Keep
   // its recorded skill; unassigned lifetime production cannot prove mastery.
   if(c?.gen!==gen||!nat(c.born)||c.born>e.round||!nat(c.cells)||c.cells>b.cells||
      !list(c.made,2,(n,k)=>nat(n)&&n<=b.made[k]))startCareer(e,b,gen)
 });
 return e
}
export function market(saved,legacyRaw,seed,robots){
 if(valid(saved))return careers(saved,robots);
 // The founding six keep their IDs, parts, proficiency and buildings.
 const old=legacyRaw?restoreEconomy(legacyRaw):found(seed);
 const {round,trade,practice,nodes,harvested,towns,linkedTrades,events}=old;
 const workers=names.map((_,id)=>({
   stock:[0,0],skill:[0,0],recent:[],made:[0,0],trades:0,cells:0,...old.workers[id],partners:ties()
 }));
 const e={seed:old.seed,round,trade,practice,nodes,harvested,towns,linkedTrades,workers,events,swaps:[]};
 return legacyRaw&&!valid(e)?market(null,null,seed,robots):careers(e,robots)
}

// Positive values favour electrodes. The caller weighs travel and exploration.
// No role is assigned here: the displayed specialty is only a moving statistic.
export function preference(e,id,linked=false){
 const b=e.workers[id],t=local(id),deposit=2*t;
 const practice=e.practice?4.5*(b.skill[0]-b.skill[1]):0;
 const pressure=(e.towns[t].level>0 ? .53 : .68)*(b.stock[0]-b.stock[1]);
 const supply=.09*(e.nodes[deposit]-e.nodes[deposit+1]);
 let demand=0;
 if(e.trade)e.workers.forEach((other,j)=>{
   if(id===j)return;
   const weight=local(j)===t?1:linked ? .28 : 0;
   const need=Math.max(-2,Math.min(2,other.stock[1]-other.stock[0]));
   demand+=weight*need*(1+Math.min(.5,b.partners[j]*.1))
 });
 return Math.max(-5,Math.min(5,practice-pressure+supply+.17*demand))
}
export function extract(e,id,k){
 if(!bot(id)||!part(k))return 0;
 const t=local(id),node=t*2+k;
 if(!e.nodes[node])return 0;
 const bonus=(e.practice ? .87*e.workers[id].skill[k]**2 : 0)+(e.towns[t].level>=2 ? .12 : 0);
 const n=Math.min(e.nodes[node],1+Number(random(e)<bonus));
 e.nodes[node]-=n;
 return n
}
function assemble(e,id){
 const b=e.workers[id],v=e.towns[local(id)],n=Math.min(...b.stock);
 b.stock[0]-=n;b.stock[1]-=n;b.cells+=n;
 v.bank+=n;v.cells+=n;
 return n
}
function record(e,t,event){
 const v=e.towns[t],cost=costs[v.level];
 let stage=0;
 if(cost!==undefined&&v.bank>=cost){
   v.bank-=cost;v.spent+=cost;stage=++v.level
 }
 e.events.unshift({town:t,stage,specialist:-1,role:-1,swaps:[],...event});
 let n=0;
 for(let i=0;i<e.events.length;i++){
   if(e.events[i].town===t&&++n>history){e.events.splice(i,1);break}
 }
}
export function deliver(e,id,k,count){
 if(!bot(id)||!part(k)||(count!==1&&count!==2))return 0;
 const b=e.workers[id],before=specialty(b);
 b.stock[k]+=count;b.made[k]+=count;e.harvested[k]+=count;
 b.recent.push(k);if(b.recent.length>20)b.recent.shift();
 if(e.practice){b.skill[k]+=(1-b.skill[k])*.23;b.skill[1-k]*=.86}
 const role=specialty(b),gained=role>=0&&role!==before,made=assemble(e,id);
 record(e,local(id),{round:e.round+1,robot:id,resource:k,count,made,
   specialist:gained?id:-1,role:gained?role:-1});
 return made
}
function barter(e,linked,ties){
 const w=e.workers,offers=[];
 // Each party must retain a part after the swap to complete its own cell.
 // Familiar partners break close ties but never outrank a larger local surplus.
 for(let a=0;a<size;a++){
   if(w[a].stock[0]<2)continue;
   for(let b=0;b<size;b++){
     if(w[b].stock[1]<2)continue;
     const foreign=local(a)!==local(b);
     if(foreign&&!linked)continue;
     const familiarity=ties?.salience(a,b)??0,mutual=ties?Math.min(familiarity,ties.salience(b,a)):0;
     const bonus=ties ? .35*Math.min(1,w[a].partners[b]/5)+.6*mutual:Math.min(.9,w[a].partners[b]*.15);
     const score=w[a].stock[0]+w[b].stock[1]-(foreign?1.25:0)+bonus;
     offers.push({a,b,score})
   }
 }
 offers.sort((x,y)=>y.score-x.score);
 const used=new Set(),made=[0,0];
 for(const {a,b} of offers){
   if(used.has(a)||used.has(b))continue;
   used.add(a);used.add(b);e.swaps.push({a,b});
   const x=local(a),y=local(b);
   w[a].stock[0]--;w[a].stock[1]++;w[b].stock[1]--;w[b].stock[0]++;
   w[a].trades++;w[b].trades++;w[a].partners[b]++;w[b].partners[a]++;
   e.towns[x].trades++;
   if(x!==y){e.towns[y].trades++;e.linkedTrades++}
   made[x]+=assemble(e,a);made[y]+=assemble(e,b)
 }
 for(let t=0;t<2;t++){
   const swaps=e.swaps.filter(({a,b})=>local(a)===t||local(b)===t);
   if(!swaps.length)continue;
   const {a,b}=swaps[0],robot=local(a)===t?a:b;
   record(e,t,{round:e.round,robot,resource:robot===a?0:1,count:0,made:made[t],swaps})
 }
}
export function exchange(e,linked=false,ties){
 e.round++;e.swaps=[];
 if(e.trade)barter(e,linked,ties);
 for(let k=0;k<4;k++)e.nodes[k]=Math.min(capacity,e.nodes[k]+1+Number(random(e)<.5));
 return e.swaps
}
export function resetWorker(e,id,gen){
 const b=e.workers[id];
 startCareer(e,b,gen??(b.succession?.gen??1)+1);
 b.skill=[0,0];b.recent=[];
 b.partners.fill(0);
 for(const other of e.workers)other.partners[id]=0
}
