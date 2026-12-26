import test from 'node:test';
import assert from 'node:assert/strict';
import {market,deliver,exchange} from './market.js';
import {groups} from './v02/language.js';
import {enableGrowth,advance,capacityFor,plans,plots,techniques} from './growth.js';

function start(seed){
  const s=market(null,null,seed);
  enableGrowth(s);
  return s;
}
// Use four of the original twenty in each village. Two successive loads
// of the same part support barter. Reversing the loads every second day
// permits assembly without barter. Include IDs well beyond the first six.
function deliverLoads(s){
  for(const ids of groups){
    for(const [j,id] of ids.slice(-4).entries()){
      deliver(s,id,(j+Math.floor(s.round/2))%2,1);
    }
  }
}
function day(s){
  deliverLoads(s);
  exchange(s);
  advance(s);
}
function reload(s){
  const copy=market(JSON.parse(JSON.stringify(s)));
  enableGrowth(copy);
  return copy;
}

// Independently recompute outlays from the objects in the world. A project
// reserves materials and cells once, including the day it leaves the queue.
function audit(s,i){
  const v=s.towns[i],t=s.growth[i],limit=capacityFor(t);
  assert.ok(limit>=groups[i].length+t.children.length&&limit<=17);
  assert.ok([v.bank,v.invested,t.material,t.gathered,t.used].every(n=>Number.isFinite(n)&&n>=0));
  assert.equal(v.cells,v.bank+v.spent+v.invested);
  assert.equal(t.gathered,t.material+t.used);
  const lots=new Set(),items=[...t.buildings];
  if(t.project){
    assert.ok(t.project.progress>=0&&t.project.progress<=1);
    items.push(t.project);
  }
  let cells=t.children.length*plans.robot.cells,material=t.children.length*plans.robot.material;
  for(const {type,slot,parent} of items){
    cells+=plans[type].cells;
    material+=plans[type].material;
    if(type==='robot')continue;
    assert.ok(plots[i][slot]&&!lots.has(slot));
    assert.ok(parent===-1||lots.has(parent),'road must meet the hub or an earlier building');
    lots.add(slot);
  }
  assert.equal(v.invested,cells);
  assert.equal(t.used,material);
  if(t.children.length||t.project?.type==='robot'){
    assert.ok(t.buildings.some(b=>b.type==='fab'));
    assert.ok(t.buildings.some(b=>b.type==='habitat'));
    if(t.project?.type==='robot')assert.ok(groups[i].length+t.children.length<limit);
  }
}

test('v0.4 market saves gain a district without losing balances, trade partners or worker experience',()=>{
  const old=market(null,null,72);
  for(let n=0;n<55;n++){deliverLoads(old);exchange(old)}
  delete old.growth;
  for(const v of old.towns)delete v.invested;
  const s=reload(old);
  assert.equal(s.growth.length,2);
  assert.deepEqual(s.workers,old.workers);
  assert.equal(s.workers.length,20);
  assert.ok(s.workers.some(w=>w.partners.some(Boolean)));
  assert.deepEqual(s.harvested,old.harvested);
  assert.deepEqual(s.events,old.events);
  assert.equal(s.round,old.round);
  assert.equal(s.seed,old.seed);
  for(const [i,v] of s.towns.entries()){
    assert.deepEqual(v,{...old.towns[i],invested:0});
    assert.equal(s.growth[i].children.length,0);
    assert.equal(s.growth[i].buildings.length,0);
    audit(s,i);
  }
  assert.deepEqual(reload(s),s);
  exchange(s);
  advance(s);
  assert.ok(s.growth.every(t=>t.gathered===0),'historical deposits must not be collected again');
  for(let n=0;n<100;n++)day(s);
  assert.ok(s.growth.every(t=>t.children.length>0));
});

test('a mid-day reload credits all twenty couriers exactly once in their own villages',()=>{
  const s=start(77);
  const totals=[0,0];
  for(const [i,ids] of groups.entries())for(const [j,id] of ids.entries()){
    const units=i===1&&j%2===1?2:1;
    deliver(s,id,j%2,units);
    totals[i]+=units;
  }
  const copy=reload(s);
  assert.deepEqual(copy,s);
  exchange(copy);
  advance(copy);
  assert.deepEqual(copy.growth.map(t=>t.gathered),totals);
  exchange(copy);
  advance(copy);
  assert.deepEqual(copy.growth.map(t=>t.gathered),totals);
});

test('elapsed time cannot replace harvest or pay for the first building',()=>{
  const s=start(8);
  for(let n=0;n<20;n++){
    exchange(s);
    advance(s);
    for(const [i,t] of s.growth.entries()){
      audit(s,i);
      assert.equal(t.gathered,0);
      assert.equal(t.project,null);
      assert.equal(t.buildings.length+t.children.length,0);
    }
  }
  for(let n=0;n<50;n++)day(s);
  assert.ok(s.growth.every(t=>t.buildings.length>0));
});

test('both towns expand with or without trade and never double-pay projects or reuse lots',()=>{
  for(const trade of [true,false])for(const seed of [0,5,23,80,199,65535]){
    const s=start(seed);
    s.trade=trade;
    for(let n=0;n<250;n++){
      day(s);
      audit(s,0);
      audit(s,1);
    }
    for(const [i,t] of s.growth.entries()){
      assert.equal(s.towns[i].level,3);
      assert.equal(t.buildings.length,8);
      assert.equal(t.children.length,7);
      assert.equal(t.project,null);
      assert.equal(capacityFor(t),17);
      assert.equal(s.towns[i].trades>0,trade);
    }
  }
});

test('descendants can teach younger robots, with inherited skills distinct from later practice',()=>{
  const s=start(42);
  const snapshots=[[],[]];
  for(let n=0;n<180;n++){
    day(s);
    for(const [i,t] of s.growth.entries())for(const [j,b] of t.children.entries()){
      if(snapshots[i][j])continue;
      assert.equal(b.born,s.round);
      assert.ok(Number.isInteger(b.mentor)&&b.mentor>=0&&b.mentor<groups[i].length+j);
      const mentor=t.children[b.mentor-groups[i].length];
      assert.equal(b.gen,mentor?mentor.gen+1:2);
      if(mentor)assert.ok(mentor.born<b.born);
      else assert.ok(s.workers[groups[i][b.mentor]].made.some(Boolean));
      assert.deepEqual(b.knowledge,b.inherited);
      if(mentor)assert.ok(mentor.knowledge.every(k=>b.inherited.includes(k)));
      assert.equal(b.learned.length,3);
      assert.ok(b.learned.some(n=>n>0));
      snapshots[i][j]=b.learned.slice();
    }
  }
  for(const [i,t] of s.growth.entries()){
    assert.ok(t.children.some(b=>b.gen>=3));
    assert.ok(t.children.some(b=>b.knowledge.length>0));
    assert.ok(t.children.some(b=>b.skill.some((n,k)=>n>b.learned[k])));
    for(const [j,b] of t.children.entries()){
      assert.deepEqual(b.learned,snapshots[i][j]);
      assert.equal(b.skill.length,3);
      assert.ok([...b.skill,...b.learned].every(n=>Number.isFinite(n)&&n>=0&&n<=1));
      assert.equal(new Set(b.knowledge).size,b.knowledge.length);
      assert.ok(b.knowledge.every(k=>typeof k==='string'&&k.length>0));
    }
  }
});

test('an inherited sorting technique increases recovery from the same finite supply',()=>{
  const s=start(42);
  for(let n=0;n<120;n++){
    day(s);
    const t=s.growth[0];
    const j=t.children.findIndex(b=>['mine','carry'].includes(b.job)&&
      b.inherited.includes(techniques[b.ore])&&t.residue[b.ore]>8);
    if(j<0)continue;
    // Replay exactly the same shift after removing only the inherited lesson.
    const copy=structuredClone(s),pupil=copy.growth[0].children[j],ore=pupil.ore;
    pupil.knowledge=pupil.knowledge.filter(k=>k!==techniques[ore]);
    day(s);
    day(copy);
    const extra=t.gathered-copy.growth[0].gathered;
    assert.ok(extra>0);
    assert.equal(copy.growth[0].residue[ore]-t.residue[ore],extra);
    assert.deepEqual(s.growth[1],copy.growth[1]);
    return;
  }
  assert.fail('no descendant used a learned sorting technique');
});

test('daily reloads preserve construction, assembly, knowledge and the next planning decision',()=>{
  const live=start(120);
  let resumed=reload(live),building=false,assembly=false;
  for(let n=0;n<120;n++){
    live.trade=resumed.trade=n%5!==0;
    day(live);
    day(resumed);
    resumed=reload(resumed);
    assert.deepEqual(resumed,live);
    for(const {project} of live.growth)if(project){
      if(project.type==='robot')assembly=true;
      else building=true;
    }
  }
  assert.ok(building&&assembly);
});

test('district maintenance spreads idle crews without billing further construction',()=>{
  const s=start(901);
  for(let j=0;j<160;j++)day(s);
  const totals=s.towns.map(v=>v.invested);
  for(let i=0;i<2;i++){
    assert.equal(s.growth[i].children.filter(b=>b.job==='maintain').length,5);
    assert.ok(s.growth[i].children.some(b=>b.job==='mine'||b.job==='carry'));
    audit(s,i);
  }
  for(let j=0;j<10;j++)day(s);
  assert.deepEqual(s.towns.map(v=>v.invested),totals);
  assert.deepEqual(reload(s),s);
});

test('pay once per settlement and isolate damaged district data',()=>{
  const s=start(8414);
  for(let j=0;j<50;j++)day(s);
  const saved=structuredClone(s);
  advance(s);
  assert.deepEqual(s,saved);
  s.growth[0].children[0].mentor=100;
  const repaired=reload(s);
  assert.deepEqual(repaired.growth[1],saved.growth[1]);
  assert.deepEqual(repaired.workers,saved.workers);
  assert.equal(repaired.towns[0].bank,saved.towns[0].bank+saved.towns[0].invested);
  assert.equal(repaired.growth[0].children.length,0);
});
