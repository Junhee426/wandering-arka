import test from 'node:test';
import assert from 'node:assert/strict';
import {found,settle,restoreEconomy,specialty,retrain,capacity,costs} from './economy.js';

const seeds=Array.from({length:100},(_,i)=>1000+i);
const local={linked:false,signals:[true,true]};
const open={linked:true,signals:[true,true]};
const links=[local,open,{linked:true,signals:[false,true]},
  {linked:true,signals:[true,false]},{linked:true,signals:[false,false]}];
const home=id=>Math.floor(id/3);
const parts=(s,k)=>s.workers.reduce((n,w)=>n+w.stock[k],0);
const cells=s=>s.towns.reduce((n,v)=>n+v.cells,0);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const validJob=n=>n===0||n===1;

function advance(s,rounds,network=local){
  for(let i=0;i<rounds;i++)settle(s,network);
  return s;
}

test('each cell accounts for one of each part, including cells spent on buildings',()=>{
  for(const seed of seeds){
    const s=found(seed);
    assert.equal(s.round,0);
    assert.equal(s.trade,true);
    assert.equal(s.practice,true);
    assert.equal(s.workers.length,6);
    assert.equal(s.towns.length,2);
    assert.deepEqual([parts(s,0),parts(s,1)],[0,0]);
    for(let i=1;i<=100;i++){
      const before=s.towns.map(v=>({...v})), deposits=[...s.nodes], orders=[...s.orders];
      settle(s,links[(i+seed)%links.length]);
      const where=`seed ${seed}, round ${i}`;
      assert.equal(s.round,i,where);
      assert.equal(s.orders.length,6,where);
      assert.ok(s.orders.every(validJob),where);
      assert.equal(s.nodes.length,4,where);
      assert.ok(s.nodes.every(q=>count(q)&&q<=capacity),where);
      for(const [id,w] of s.workers.entries()){
        assert.equal(w.stock.length,2,where);
        assert.ok(w.stock.every(count)&&w.made.every(count),where);
        assert.equal(Math.min(...w.stock),0,where);
        assert.ok(w.skill.every(n=>n>=0&&n<=1),where);
        assert.ok(w.recent.length<=20&&w.recent.every(validJob),where);
        const node=2*home(id)+orders[id];
        deposits[node]-=s.harvest[id];
        assert.ok(count(deposits[node]),where);
      }
      for(const k of [0,1]){
        assert.equal(s.harvested[k],s.workers.reduce((n,w)=>n+w.made[k],0),where);
        assert.equal(s.harvested[k],parts(s,k)+cells(s),where);
      }
      for(const [j,v] of s.towns.entries()){
        const prev=before[j];
        assert.ok([v.cells,v.trades,v.bank,v.spent,v.level].every(count),where);
        assert.equal(v.cells,v.bank+v.spent,where);
        assert.ok(v.cells>=prev.cells&&v.trades>=prev.trades,where);
        const residents=s.workers.slice(3*j,3*j+3);
        assert.equal(v.cells,residents.reduce((n,w)=>n+w.cells,0),where);
        const available=prev.bank+(v.cells-prev.cells);
        const price=costs[prev.level]??Infinity;
        assert.equal(v.level,prev.level+Number(available>=price),where);
        assert.equal(v.spent,prev.spent+(available>=price?price:0),where);
        assert.equal(v.spent,costs.slice(0,v.level).reduce((a,b)=>a+b,0),where);
      }
    }
  }
});

test('cross-village swaps need a link and both signals in the current round',()=>{
  let across=0,within=0;
  for(const seed of seeds){
    const s=found(seed);
    for(let i=0;i<60;i++){
      const net=links[i%links.length], priorCross=s.linkedTrades;
      const stocks=s.workers.map(w=>[...w.stock]), orders=[...s.orders];
      const previous=s.workers.map(w=>w.cells), busy=new Set();
      settle(s,net);
      for(const [id,n] of s.harvest.entries())stocks[id][orders[id]]+=n;
      let crossed=0;
      for(const {a,b} of s.swaps){
        assert.ok(count(a)&&a<6&&count(b)&&b<6);
        assert.notEqual(a,b);
        assert.ok(!busy.has(a)&&!busy.has(b));
        busy.add(a);busy.add(b);
        const x=stocks[a],y=stocks[b];
        assert.ok(x[0]-x[1]>=2&&y[1]-y[0]>=2);
        x[0]--;x[1]++;y[0]++;y[1]--;
        if(home(a)!==home(b)){
          assert.ok(net.linked&&net.signals.every(Boolean));
          across++;crossed++;
        }else if(!net.linked)within++;
      }
      assert.equal(s.linkedTrades,priorCross+crossed);
      for(const [id,w] of s.workers.entries()){
        const made=w.cells-previous[id];
        for(const k of [0,1])assert.equal(stocks[id][k]-made,w.stock[k]);
      }
    }
  }
  assert.ok(across>0&&within>0);
});

test('a reload preserves the planned work, inventories and random sequence',()=>{
  const s=advance(found(1057),29,open);
  s.practice=false;
  const copy=restoreEconomy(JSON.stringify(s));
  assert.deepEqual(copy,s);
  for(let i=0;i<31;i++){
    s.trade=copy.trade=i%4!==0;
    s.practice=copy.practice=i%3!==0;
    settle(s,links[i%links.length]);
    settle(copy,links[i%links.length]);
    assert.deepEqual(copy,s);
  }
  const corrupt=[
    b=>b.workers[1].stock[1]=-1,
    b=>b.workers[2].stock[0]++,
    b=>b.towns[0].spent++,
    b=>b.orders[4]=2,
    b=>b.nodes[1]=capacity+1,
    b=>b.workers[0].skill[1]=null
  ];
  for(const change of corrupt){
    const bad=structuredClone(s);
    change(bad);
    assert.equal(restoreEconomy(JSON.stringify(bad)).round,0);
  }
  assert.equal(restoreEconomy('broken').round,0);
});

test('a successor inherits parts but not the predecessor’s craft experience',()=>{
  const s=advance(found(1019),37);
  const id=s.workers.findIndex(w=>w.stock.some(Boolean)&&w.skill.some(Boolean));
  assert.notEqual(id,-1);
  const before=structuredClone(s);
  retrain(s,id);
  assert.deepEqual(s.workers[id].stock,before.workers[id].stock);
  assert.deepEqual(s.workers[id].skill,[0,0]);
  assert.deepEqual(s.workers[id].recent,[]);
  assert.equal(specialty(s.workers[id]),-1);
  s.workers.forEach((w,j)=>{if(id!==j)assert.deepEqual(w,before.workers[j])});
  assert.deepEqual(s.towns,before.towns);
  assert.deepEqual(restoreEconomy(JSON.stringify(s)),s);
  for(let i=0;i<8&&!s.workers[id].recent.length;i++)settle(s,local);
  assert.equal(s.workers[id].recent.length,1);
  assert.ok(s.workers[id].skill.some(x=>x>0));
});

test('specialty needs at least eight observations and 80% repeat work',()=>{
  const w=found(1000).workers[0];
  for(const part of [0,1]){
    w.recent=Array(7).fill(part);
    assert.equal(specialty(w),-1);
    w.recent.push(part,1-part,1-part);
    assert.equal(specialty(w),part);
    w.recent.push(1-part);
    assert.equal(specialty(w),-1);
  }
});

// Isolate the economy from signal-learning noise. Every village receives
// the same successful local signals for every round of every comparison.
function benchmark(trade,practice){
  let made=0,swaps=0,electrodes=0,casings=0,both=0;
  for(const seed of seeds){
    const s=found(seed);
    s.trade=trade;s.practice=practice;
    assert.ok(s.workers.every(w=>specialty(w)===-1));
    for(let i=0;i<60;i++){
      settle(s,local);
      swaps+=s.swaps.length;
    }
    made+=cells(s);
    const jobs=s.workers.map(specialty);
    assert.ok(jobs.every(j=>[-1,0,1].includes(j)));
    electrodes+=jobs.filter(j=>j===0).length;
    casings+=jobs.filter(j=>j===1).length;
    for(const start of [0,3]){
      const village=jobs.slice(start,start+3);
      if(village.includes(0)&&village.includes(1))both++;
    }
  }
  return {made,swaps,electrodes,casings,specialists:electrodes+casings,both};
}

test('specialization develops through work and trade across 100 matched seeds',t=>{
  const modes=[benchmark(true,true),benchmark(false,true),benchmark(true,false),benchmark(false,false)];
  const names=['trade + practice','practice only','trade only','neither'];
  modes.forEach(({made,swaps,specialists,electrodes,casings,both},i)=>{
    t.diagnostic(`${names[i]}, round 60, seeds 1000–1099: ${made} cells, ${swaps} swaps, ${specialists}/600 specialists (${electrodes} electrode, ${casings} casing), ${both}/200 villages with both crafts`);
  });
  const [full,noTrade,noPractice,neither]=modes;
  assert.equal(noTrade.swaps+neither.swaps,0);
  assert.ok(full.swaps>0&&noPractice.swaps>0);
  assert.ok(full.electrodes>0&&full.casings>0&&full.both>0);
  assert.ok(full.specialists>Math.max(noTrade.specialists,noPractice.specialists,neither.specialists));
  assert.ok(full.made>noPractice.made);
});

test('a specialist can change its next order when its neighbours need a different part',t=>{
  let specialists=0,usualShort=0,otherShort=0,changed=0,affectedSeeds=0;
  for(const seed of seeds){
    const state=advance(found(seed),60);
    let affected=false;
    for(const [id,w] of state.workers.entries()){
      const job=specialty(w);
      if(job<0)continue;
      specialists++;
      // Each counterfactual begins from the same pre-round RNG, orders and
      // skills. Only the part supplied to the two neighbours differs.
      function nextOrder(supplied){
        const s=structuredClone(state);
        for(const [j,other] of s.workers.entries()){
          if(j===id||home(j)!==home(id))continue;
          other.stock[supplied]+=6;
          other.made[supplied]+=6;
          s.harvested[supplied]+=6;
        }
        settle(s,local);
        return s.orders[id];
      }
      const needUsual=nextOrder(1-job),needOther=nextOrder(job);
      if(needUsual!==job)usualShort++;
      if(needOther!==job)otherShort++;
      if(needUsual!==needOther){
        changed++;
        affected=true;
      }
    }
    if(affected)affectedSeeds++;
  }
  t.diagnostic(`${changed}/${specialists} changed orders across ${affectedSeeds} seeds. Orders outside the current specialty: ${usualShort} when neighbours need that specialty, ${otherShort} when they need the other craft.`);
  assert.ok(affectedSeeds>0);
  assert.ok(otherShort>usualShort);
});

test('visible ore loads and last 24 days match the settled inventory after reload',async()=>{
  const {loads}=await import('./economy.js');
  const state=found(123);
  for(let i=0;i<120;i++){
    const before=JSON.stringify(state),shown=loads(state);
    assert.equal(JSON.stringify(state),before);
    settle(state,open);
    assert.deepEqual(shown,state.harvest);
    for(const event of state.events.slice(0,2)){
      assert.equal(event.round,state.round);
      assert.deepEqual(event.swaps,state.swaps.filter(q=>[home(q.a),home(q.b)].includes(event.town)));
      assert.equal(event.count,shown[event.robot]);
    }
  }
  const saved=restoreEconomy(JSON.stringify(state));
  assert.deepEqual(saved,state);
  for(const town of [0,1])assert.equal(saved.events.filter(e=>e.town===town).length,24);
});
