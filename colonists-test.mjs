import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene} from './three.js';
import {ground,makeWorld,pos,up} from './world.js?v=03';
import {makeCity} from './city.js';
import {fresh,restore,finish,local} from './v02/language.js';
import {terrainRoutes} from './v02/trails.js';
import {colony as oldColony,sites as oldSites} from './v02/residents.js';
import {found,settle} from './economy.js';
import {deliver} from './market.js';
import {valley,sites,pits,docks} from './valley.js';
import {colony} from './colonists.js';

const obstacles=[];
makeWorld(new Scene(),obstacles);
makeCity({group:new Group(),pos,up,ground,obstacles});
const oldMap=terrainRoutes(oldSites,obstacles.slice()),nav=valley(obstacles);
const at=(b,[x,z])=>Math.hypot(b.x-x,b.z-z)<.1;
function advance(c,ticks){while(ticks-->0)c.step()}
function waitFor(c,state){
  for(let i=0;i<1200;i++){
    const b=c.bots.find(b=>b.state===state);
    if(b)return b;
    c.step();
  }
  assert.fail('No robot reached '+state);
}

test('the same 20 explorers recharge, learn, extract at pits and deposit at workshops',()=>{
  const s=fresh(112),c=colony(s,nav),e=s.industry,extracted=[0,0];
  assert.equal(c.bots.length,20);
  assert.equal(e.workers.length,20);
  let overlapping=0;
  for(let tick=0;tick<3600;tick++){
    if(tick===1200)s.linked=true;
    const prev=c.bots.map(({state,slot,mine,load,units})=>({state,slot,mine,load,units}));
    const arrived=c.step(),transit=[0,0];
    for(const b of c.bots){
      const a=prev[b.id],town=local(b.id);
      assert.ok(b.energy>=0&&b.energy<=100);
      if(b.state==='charging')assert.ok(sites[town].pads.some(p=>at(b,p)));
      if(b.units){
        assert.equal(b.state,'deliver');
        assert.equal(b.mine,2*town+b.load);
        transit[b.load]+=b.units;
        if(!a.units){
          assert.equal(a.state,'drill');
          assert.ok(at(b,pits[a.mine][a.slot]));
          extracted[b.load]+=b.units;
        }else{
          assert.equal(b.units,a.units);
          assert.equal(b.load,a.load);
          if(arrived)overlapping++;
        }
      }else if(a.units)assert.ok(at(b,docks[town][a.slot]),'lost cargo before unloading');
    }
    for(const k of [0,1])assert.equal(extracted[k],e.harvested[k]+transit[k]);
    if(!arrived)continue;
    for(const k of [0,1]){
      assert.equal(e.harvested[k],e.workers.reduce((n,w)=>n+w.stock[k]+w.cells,0));
      assert.equal(e.harvested[k],e.workers.reduce((n,w)=>n+w.made[k],0));
    }
    for(const {a,b} of e.swaps){
      if(local(a)!==local(b))assert.ok(s.linked&&s.towns.every(t=>t.last.cross&&t.last.ok));
    }
  }
  assert.ok(overlapping>0,'signal rounds must coexist with active deliveries');
  for(const b of c.bots){
    assert.ok(b.charges>0&&b.visits>0&&b.memory.some(Boolean));
    assert.ok(s.robots[b.id].attempts>0&&s.robots[b.id].seen>0);
    assert.ok(b.road.some(v=>v>0)&&e.workers[b.id].made.some(v=>v>0));
  }
  assert.ok(e.towns.every(t=>t.trades>0&&t.level>0&&t.cells===t.spent+t.bank));
});

test('finishing a timer or exhausting a route away from the target cannot create parts',()=>{
  const s=fresh(22),c=colony(s,nav),e=s.industry;
  const miner=waitFor(c,'drill');
  [miner.x,miner.z]=sites[local(miner.id)].pads[0];
  miner.timer=10;
  c.step();
  assert.equal(miner.units,0);
  const carrier=waitFor(c,'deliver'),w=e.workers[carrier.id];
  const units=carrier.units,made=w.made.slice();
  carrier.path=[];
  assert.ok(!at(carrier,docks[local(carrier.id)][carrier.slot]));
  c.step();
  assert.equal(carrier.units,units);
  assert.deepEqual(w.made,made);
  assert.ok(carrier.path.length);
});

test('only two successful cross-village calls open a trade route for deposited parts',()=>{
  // Keep the offers identical. Vary the link, its state at call time and each outcome.
  for(const [sent,linked,ok0,ok1] of [[0,1,1,1],[1,0,1,1],[1,1,0,1],[1,1,1,0],[1,1,1,1]]){
    const s=fresh(73);
    s.linked=!!sent;finish(s);s.linked=!!linked;
    const c=colony(s,nav),e=s.industry;
    deliver(e,0,0,2);deliver(e,3,1,2);
    s.turns.forEach((q,i)=>{
      q.target=([ok0,ok1][i]?q.guess:q.guess+1)%3;
      const b=c.bots[q.receiver];
      [b.x,b.z]=sites[i].pads[q.guess];b.path=[];
    });
    s.life.elapsed=5;
    assert.ok(c.step());
    const allowed=sent&&linked&&ok0&&ok1;
    assert.equal(e.linkedTrades,allowed);
    assert.equal(e.workers[0].partners[3],allowed);
    assert.ok(e.towns.every(v=>v.cells===allowed));
  }
});

test('mid-delivery reload preserves emergency power, a manual call and future choices',()=>{
  const s=fresh(771),c=colony(s,nav);
  s.linked=true;advance(c,940);
  const b=waitFor(c,'deliver'),units=b.units;
  b.energy=0;c.step();
  assert.equal(b.state,'solar');
  assert.equal(b.units,units);
  c.command(0,2);c.display();
  const copy=restore(JSON.stringify(s)),resumed=colony(copy,nav);
  assert.deepEqual(copy,s);
  advance(c,620);advance(resumed,620);
  assert.deepEqual(copy,s);
  assert.ok(b.energy>0&&b.state!=='solar');
});

test('real v0.2 journeys and v0.3 accounts migrate together without duplicating residents',()=>{
  const legacy=fresh(32),old=oldColony(legacy,oldMap),accounts=found(41);
  advance(old,673);
  for(let i=0;i<32;i++)settle(accounts,{linked:true});
  const s=restore(JSON.stringify(legacy)),c=colony(s,nav,JSON.stringify(accounts)),e=s.industry;
  assert.deepEqual(s.robots,legacy.robots);
  assert.deepEqual(s.turns,legacy.turns);
  assert.equal(c.bots.length,20);
  for(const b of c.bots){
    const prior=old.bots[b.id];
    assert.deepEqual(b.memory,prior.memory);
    assert.equal(b.energy,prior.energy);
  }
  assert.equal(e.workers.length,20);
  assert.deepEqual(e.towns,accounts.towns);
  assert.deepEqual(e.harvested,accounts.harvested);
  for(const [id,w] of accounts.workers.entries()){
    for(const key of Object.keys(w))assert.deepEqual(e.workers[id][key],w[key]);
  }
  advance(c,500);
  assert.ok(s.round>legacy.round&&e.round>accounts.round);
  const reloaded=restore(JSON.stringify(s));
  colony(reloaded,nav,JSON.stringify(accounts));
  assert.deepEqual(reloaded,s);
});
