// Village economy. Every robot starts with the same skills, empty cargo, and
// no assigned profession. Specialties are observations, never inputs to policy.
export const economyKey='wandering.world.arka.industry.3';
export const costs=[4,12,24];
export const stages=['야영지','공동 창고','조립 공방','에너지 도시'];
export const capacity=12;
export const townOf=id=>Math.floor(id/3);
export const partNames=['전극','외피'];
export const ores=['구리','규석'];
const makeWorker=()=>({stock:[0,0],skill:[0,0],recent:[],made:[0,0],trades:0,cells:0});
const makeTown=()=>({level:0,cells:0,bank:0,spent:0,trades:0});
function random(s){
 s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
 return s.seed/4294967296
}
export function specialty(b){
 if(b.recent.length<8)return -1;
 const fraction=b.recent.reduce((a,x)=>a+x,0)/b.recent.length;
 return fraction>=.8?1:fraction<=.2?0:-1
}
export function found(seed=Math.floor(Math.random()*4294967296)){
 const s={seed:seed>>>0,round:0,trade:true,practice:true,harvested:[0,0],swaps:[],nodes:Array(4).fill(capacity),
  towns:[makeTown(),makeTown()],workers:Array.from({length:6},makeWorker),orders:[],harvest:[],events:[],linkedTrades:0};
 plan(s,false);
 return s
}
function plan(s,linked){
 // Estimate what is worth crafting using recent proficiency, open offers,
 // personal inventory cost, and visible abundance. Retain some exploration.
 s.orders=s.workers.map((b,id)=>{
  const town=townOf(id),skill=s.practice?b.skill[0]-b.skill[1]:0;
  const surplus=b.stock[0]-b.stock[1];
  const pressure=(s.towns[town].level?.61:.77)*surplus;
  let demand=0;
  if(s.trade)s.workers.forEach((other,j)=>{
   if(id===j)return;
   const distance=town===townOf(j)?1:linked?.32:0;
   demand+=Math.sign(other.stock[1]-other.stock[0])*distance
  });
  const quantity=s.nodes[2*town]-s.nodes[2*town+1];
  const value=3.8*skill-pressure+.45*demand+.08*quantity;
  return random(s)<.018+.964/(1+Math.exp(-1.55*value))?0:1
 });
}
function produce(s){
 const start=Math.floor(random(s)*6);
 s.harvest=Array(6).fill(0);
 for(let i=0;i<6;i++){
  const id=(i+start)%6,b=s.workers[id],town=townOf(id),k=s.orders[id],node=2*town+k;
  const roll=random(s),bonus=(s.practice?b.skill[k]**2:0)*.91+(s.towns[town].level>=2?.12:0);
  const n=Math.min(1+Number(roll<bonus),s.nodes[node]);
  if(n===0)continue;
  s.nodes[node]-=n;s.harvest[id]=n;b.stock[k]+=n;s.harvested[k]+=n;b.made[k]+=n;
  b.recent.push(k);if(b.recent.length>20)b.recent.shift();
  if(s.practice){b.skill[k]+=(1-b.skill[k])*.23;b.skill[1-k]*=.86}
 }
}
// Preview the exact yield for the carrier meshes without advancing the save.
export function loads(s){
 const pending={...s,nodes:s.nodes.slice(),workers:s.workers.map(b=>({...b,stock:b.stock.slice(),skill:b.skill.slice(),made:b.made.slice(),recent:b.recent.slice()})),harvested:s.harvested.slice()};
 produce(pending);return pending.harvest
}
function barter(s,linked,signals){
 // Each party keeps enough for its own next battery. Compare only offers
 // that increase feasible assembly for BOTH robots. Prefer local, large surpluses.
 const offers=[],w=s.workers;
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  const a=w[i].stock,b=w[j].stock,diffA=a[0]-a[1],diffB=b[1]-b[0];
  if(diffA<2||diffB<2)continue;
  const foreign=townOf(i)!==townOf(j);
  if(foreign&&!(linked&&signals[0]&&signals[1]))continue;
  offers.push({a:i,b:j,score:diffA+diffB-(foreign?1.5:0)})
 }
 offers.sort((a,b)=>b.score-a.score);
 const busy=new Set();
 for(const {a,b} of offers){
  if(busy.has(a)||busy.has(b))continue;
  busy.add(a);busy.add(b);
  w[a].stock[0]--;w[a].stock[1]++;w[b].stock[1]--;w[b].stock[0]++;
  w[a].trades++;w[b].trades++;
  s.swaps.push({a,b});
  const x=townOf(a),y=townOf(b);
  s.towns[x].trades++;
  if(x!==y){s.towns[y].trades++;s.linkedTrades++}
 }
}
function assemble(s){
 const made=[0,0];
 s.workers.forEach((b,i)=>{
   const t=townOf(i),v=s.towns[t],n=Math.min(...b.stock);
   b.stock[0]-=n;b.stock[1]-=n;b.cells+=n;
   v.bank+=n;v.cells+=n;made[t]+=n
 });
 return made
}
export function settle(s,{linked=false,signals=[true,true]}={}){
 const old=s.workers.map(specialty),orders=s.orders;
 s.swaps=[];s.round++;produce(s);
 if(s.trade)barter(s,linked,signals);
 const made=assemble(s);
 for(let i=0;i<2;i++){
   const v=s.towns[i],newStage=v.level<costs.length&&v.bank>=costs[v.level];
   if(newStage){
    const n=costs[v.level];v.bank-=n;v.spent+=n;v.level++
   }
   const trades=s.swaps.filter(x=>townOf(x.a)===i||townOf(x.b)===i);
   const gained=s.workers.findIndex((b,id)=>townOf(id)===i&&specialty(b)>=0&&specialty(b)!==old[id]);
   const id=[i*3,i*3+1,i*3+2].sort((a,b)=>s.harvest[b]-s.harvest[a])[0];
   const event={round:s.round,town:i,made:made[i],stage:newStage?v.level:0,
    robot:id,resource:orders[id],count:s.harvest[id],specialist:gained,role:gained>=0?specialty(s.workers[gained]):-1,
    swaps:trades};
   s.events.unshift(event);
 }
 s.events.length=Math.min(s.events.length,48);
 // Renewable deposits. Random starting priority rotates scarce resource access.
 for(let j=0;j<4;j++)s.nodes[j]=Math.min(capacity,s.nodes[j]+2+Number(random(s)<.50));
 plan(s,linked&&signals.every(Boolean));
 return s
}
export function retrain(s,id){
 const b=s.workers[id];b.skill=[0,0];b.recent=[];
 s.orders[id]=random(s)<.5?0:1
}
export function restoreEconomy(raw){
 try{
  const s=JSON.parse(raw),nat=n=>Number.isSafeInteger(n)&&n>=0,
   list=(a,n,fn)=>Array.isArray(a)&&a.length===n&&a.every(fn),bin=n=>n===0||n===1,
   bot=n=>nat(n)&&n<6,pairs=a=>Array.isArray(a)&&a.length<=3&&a.every(p=>bot(p.a)&&bot(p.b)&&p.a!==p.b);
  const valid=nat(s.seed)&&nat(s.round)&&nat(s.linkedTrades)&&typeof s.practice==='boolean'&&typeof s.trade==='boolean'
   &&list(s.harvested,2,nat)&&list(s.nodes,4,n=>nat(n)&&n<=capacity)&&pairs(s.swaps)&&list(s.orders,6,bin)
   &&list(s.harvest,s.round===0?0:6,n=>nat(n)&&n<=2)
   &&list(s.towns,2,v=>nat(v.level)&&v.level<=3&&nat(v.trades)&&nat(v.cells)&&nat(v.bank)&&nat(v.spent)
     &&v.spent===costs.slice(0,v.level).reduce((a,b)=>a+b,0)&&v.cells===v.bank+v.spent)
   &&list(s.workers,6,b=>nat(b.trades)&&nat(b.cells)&&list(b.stock,2,nat)&&list(b.made,2,nat)
     &&list(b.skill,2,x=>Number.isFinite(x)&&x>=0&&x<=1)&&Array.isArray(b.recent)&&b.recent.length<=20&&b.recent.every(bin))
   &&Array.isArray(s.events)&&s.events.length<=48&&s.events.every(e=>nat(e.round)&&bin(e.town)&&nat(e.made)&&nat(e.stage)&&e.stage<=3
     &&bot(e.robot)&&bin(e.resource)&&nat(e.count)&&e.count<=2&&(e.specialist===-1||bot(e.specialist))&&(e.role===-1||bin(e.role))&&pairs(e.swaps));
  if(valid&&s.harvested.every((n,k)=>n===s.workers.reduce((t,b)=>t+b.stock[k]+b.cells,0)
   &&n===s.workers.reduce((t,b)=>t+b.made[k],0))
   &&s.towns.every((v,i)=>v.cells===s.workers.slice(i*3,i*3+3).reduce((n,b)=>n+b.cells,0)))return s
 }catch{}
 return found()
}
