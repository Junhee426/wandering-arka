import test from 'node:test';
import assert from 'node:assert/strict';
import {market,preference,extract,deliver,exchange,resetWorker} from './market.js';
import {capacity,costs,found,settle,specialty} from './economy.js';
import {groups,local} from './v02/language.js';

const fresh=seed=>market(null,null,seed);
function verify(e){
 const saved=JSON.parse(JSON.stringify(e));
 assert.deepEqual(market(saved),e);
 for(const k of [0,1]){
   assert.equal(e.harvested[k],e.workers.reduce((sum,b)=>sum+b.made[k],0));
   assert.equal(e.harvested[k],e.workers.reduce((sum,b)=>sum+b.stock[k]+b.cells,0));
 }
 for(const [i,v] of e.towns.entries()){
   assert.equal(v.cells,groups[i].reduce((sum,id)=>sum+e.workers[id].cells,0));
   assert.equal(v.bank+v.spent,v.cells);
   assert.equal(v.spent,costs.slice(0,v.level).reduce((sum,cost)=>sum+cost,0));
   assert.ok(e.events.filter(x=>x.town===i).length<=32)
 }
}
test('mined quantities stay with the carrier until delivery, even across a reload',()=>{
 const e=fresh(213),loads=[];
 e.practice=false;
 for(let j=0;j<capacity;j++)loads.push(extract(e,17,0));
 assert.equal(extract(e,17,0),0);
 assert.deepEqual(e.nodes,[capacity,capacity,0,capacity]);
 assert.deepEqual(e.harvested,[0,0]);
 assert.equal(e.events.length,0);
 verify(e);
 const resumed=market(JSON.parse(JSON.stringify(e)));
 loads.forEach(n=>deliver(resumed,17,0,n));
 assert.deepEqual(resumed.harvested,[capacity,0]);
 assert.equal(resumed.workers[17].stock[0],capacity);
 assert.deepEqual(resumed.workers[17].skill,[0,0]);
 assert.equal(resumed.events.length,capacity);
 exchange(resumed);
 assert.ok([1,2].includes(resumed.nodes[2]));
 verify(resumed)
});
test('twenty residents can each exchange one surplus part in the same round',()=>{
 const e=fresh(110);
 for(const g of groups)g.forEach((id,i)=>deliver(e,id,i%2,2));
 exchange(e);
 assert.equal(e.swaps.length,10);
 assert.equal(new Set(e.swaps.flatMap(({a,b})=>[a,b])).size,20);
 for(const {a,b} of e.swaps){
   assert.equal(local(a),local(b));
   assert.equal(e.workers[a].made[0],2);
   assert.equal(e.workers[b].made[1],2);
   assert.equal(e.workers[a].partners[b],1);
   assert.equal(e.workers[b].partners[a],1)
 }
 assert.ok(e.workers.every(b=>b.cells===1&&b.stock.every(n=>n===0)));
 for(const t of [0,1]){
   const event=e.events.find(x=>x.town===t);
   assert.equal(event.swaps.length,5);
   assert.equal(event.stage,1);
   assert.equal(event.made,10)
 }
 verify(e)
});
test('the network gate, trade switch, learned partners and generational turnover interact',()=>{
 const e=fresh(173);
 deliver(e,8,0,2);deliver(e,19,1,2);
 exchange(e,false);
 assert.equal(e.swaps.length,0);
 e.trade=false;exchange(e,true);
 assert.equal(e.swaps.length,0);
 e.trade=true;exchange(e,true);
 assert.deepEqual(e.swaps,[{a:8,b:19}]);
 assert.equal(e.linkedTrades,1);
 assert.equal(e.events[0].made,1);
 // Familiar partners bid ahead of equally good alternatives.
 deliver(e,8,0,2);deliver(e,19,1,2);deliver(e,3,1,2);
 exchange(e,true);
 assert.deepEqual(e.swaps,[{a:8,b:19}]);
 assert.equal(e.workers[8].partners[19],2);
 assert.equal(e.workers[19].partners[8],2);
 assert.equal(e.workers[8].partners[3],0);
 deliver(e,8,0,1);
 const before=structuredClone(e);
 resetWorker(e,8);
 assert.equal(e.workers[19].partners[8],0);
 assert.deepEqual(e.workers[8].stock,before.workers[8].stock);
 assert.deepEqual(e.workers[8].recent,[]);
 assert.deepEqual(e.workers[8].skill,[0,0]);
 assert.deepEqual(e.workers[19].skill,before.workers[19].skill);
 assert.deepEqual(e.towns,before.towns);
 verify(e)
});
test('skill, inventory, foreign demand and availability affect an initially neutral choice',()=>{
 const e=fresh(714);
 assert.equal(preference(e,9),0);
 deliver(e,9,0,1);
 assert.ok(preference(e,9)>0);
 e.practice=false;
 assert.ok(preference(e,9)<0);
 deliver(e,15,1,2);
 const own=preference(e,9);
 assert.ok(preference(e,9,true)>own);
 e.trade=false;
 assert.equal(preference(e,9,true),own);
 extract(e,10,1);
 assert.ok(preference(e,9)>own)
});
test('legacy saves retain six histories and balances, and malformed new saves recover safely',()=>{
 const old=found(879);
 for(let i=0;i<80;i++)settle(old,{linked:true});
 const raw=JSON.stringify(old),e=market(null,raw);
 assert.equal(e.workers.length,20);
 assert.deepEqual(e.towns,old.towns);
 assert.deepEqual(e.events,old.events);
 old.workers.forEach((b,i)=>{
   const {partners,...retained}=e.workers[i];
   assert.deepEqual(retained,b);
   assert.equal(partners.length,20)
 });
 assert.ok(e.workers.slice(6).every(b=>b.trades===0&&b.cells===0));
 verify(e);
 for(const change of [
   x=>x.workers[6].made[0]++,x=>x.workers[15].partners[0]++,x=>x.workers[3].stock[0]--,
   x=>x.towns[1].spent++,x=>x.events[0].robot=20,x=>x.swaps=[{a:9,b:9}],
   x=>x.nodes[2]=capacity+1,x=>x.workers[19].recent=[2]
 ]){
   const bad=structuredClone(e);change(bad);
   assert.deepEqual(market(bad,raw),e)
 }
});
test('replaying intermittent jobs after reload preserves yields, specialization and development',()=>{
 const e=fresh(197);
 function advance(s,t){
   for(const [i,g] of groups.entries()){
     for(const j of [0,1]){
       const id=g[2*((t+i)%5)+j],n=extract(s,id,j);
       if(n)deliver(s,id,j,n)
     }
   }
   exchange(s,t%3===0)
 }
 for(let i=0;i<57;i++)advance(e,i);
 const resumed=market(JSON.parse(JSON.stringify(e)));
 for(let i=57;i<140;i++){
   advance(e,i);advance(resumed,i);
   assert.deepEqual(e,resumed)
 }
 assert.ok(e.workers.every(b=>specialty(b)>=0));
 assert.ok(e.towns.every(v=>v.level===3&&v.trades>0));
 verify(e)
});
