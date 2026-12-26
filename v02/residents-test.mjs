import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene} from '../three.js';
import {ground,makeWorld,pos,up} from '../world.js?v=03';
import {makeCity} from '../city.js';
import {fresh,restore,groups,local} from './language.js';
import {terrainRoutes} from './trails.js';
import {colony,sites} from './residents.js';

// Use the actual shorelines and tree, rock, city and mast collisions.
const obstacles=[];
makeWorld(new Scene(),obstacles);
makeCity({group:new Group(),pos,up,ground,obstacles});
for(const {hub:[x,z]} of sites)obstacles.push({x,z,r:1.1});
const nav=terrainRoutes(sites,obstacles);
const advance=(c,n)=>{for(let i=0;i<n;i++)c.step()};
const points=b=>[b.x,b.z];
const at=(b,[x,z])=>Math.hypot(b.x-x,b.z-z)<.1;
function nextRound(s,c){
  const initial=s.round;
  for(let i=0;i<600&&s.round===initial;i++)c.step();
  assert.equal(s.round,initial+1,'arrivals must lead to a new round');
}

test('twenty residents independently travel, learn and recharge on the terrain',()=>{
  for(const seed of [2,127]){
    const s=fresh(seed),c=colony(s,nav);
    assert.equal(c.bots.length,20);
    assert.equal(new Set(groups.flat()).size,20);
    const moved=new Set(),drained=new Set(),refilled=new Set();
    const initial=c.bots.map(points);
    let lastRound=0;
    for(let tick=0;tick<2400;tick++){
      if(tick===900)s.linked=true;
      if(tick===1700)s.observe=false;
      const previous=c.bots.map(b=>b.energy);
      if(c.step())lastRound=tick;
      assert.ok(tick-lastRound<600,'simulation stalled');
      for(const b of c.bots){
        const id=b.id;
        assert.ok(b.energy>=0&&b.energy<=100);
        assert.ok(ground(b.x,b.z)>0,'crossed water');
        if(!at(b,initial[id]))moved.add(id);
        if(b.energy<previous[id])drained.add(id);
        if(b.state==='charging'){
          assert.ok(sites[local(id)].pads.some(p=>at(b,p)));
          if(previous[id]<b.energy)refilled.add(id);
        }
      }
    }
    assert.deepEqual([moved.size,drained.size,refilled.size],[20,20,20]);
    for(const b of c.bots){
      const learner=s.robots[b.id];
      assert.ok(learner.seen>0&&learner.attempts>0);
      assert.ok(learner.weights.some(w=>w!==0));
      assert.ok(b.charges>0&&b.visits>0);
      const memories=b.memory.filter(Boolean);
      assert.ok(memories.length>=2);
      assert.equal(memories.reduce((n,m)=>n+m.count,0),b.visits);
      assert.ok(memories.every(m=>m.cost>0&&m.when<=s.life.time));
      assert.ok(b.notes.length>0&&b.notes.length<=5);
    }
  }
});

test('elapsed time alone cannot score a round before both couriers reach the selected pads',()=>{
  const s=fresh(201),c=colony(s,nav);
  const receivers=s.turns.map((q,i)=>{
    const b=c.bots[q.receiver],goal=sites[i].pads[q.guess];
    const start=sites[i].pads[(q.guess+1)%3];
    [b.x,b.z]=start;
    b.path=nav.route(...start,...goal);
    return {b,goal};
  });
  s.life.elapsed=100;
  assert.equal(c.step(),false);
  assert.equal(s.round,0);
  assert.ok(receivers.every(({b,goal})=>!at(b,goal)));
  assert.ok(s.robots.every(b=>b.attempts===0));
  nextRound(s,c);
  for(const {b,goal} of receivers){
    assert.ok(at(b,goal));
    assert.equal(s.robots[b.id].attempts,1);
  }
});

test('manual transmission retargets travel once and credits only the delivered result',()=>{
  const s=fresh(32),c=colony(s,nav);
  advance(c,7);
  const q=s.turns[0],light=(q.light+1)%3,b=c.bots[q.receiver];
  const original=points(b),speaker=structuredClone(s.robots[q.speaker]);
  c.command(0,light);
  assert.equal(q.manual,true);
  assert.equal(q.light,light);
  assert.deepEqual(points(b),original);
  assert.deepEqual(b.end,sites[0].pads[q.guess]);
  const sent=structuredClone(s);
  c.command(0,(light+1)%3);
  assert.deepEqual(s,sent);
  nextRound(s,c);
  assert.ok(at(b,sites[0].pads[q.guess]));
  assert.equal(s.guided,Number(q.guess===q.target));
  assert.deepEqual(s.robots[q.speaker],speaker);
  assert.equal(s.towns[0].last.manual,true);
});

test('successor starts at the same location with a blank vocabulary and travel memory',()=>{
  const s=fresh(75),c=colony(s,nav);
  advance(c,1200);
  const id=s.turns[1].receiver;
  const prev=structuredClone(s);
  assert.ok(prev.life.bots[id].visits>0&&prev.robots[id].seen>0);
  c.turnover(1);
  assert.equal(s.robots[id].gen,prev.robots[id].gen+1);
  assert.ok(s.robots[id].weights.every(w=>w===0));
  assert.equal(c.bots[id].visits,0);
  assert.ok(c.bots[id].memory.every(v=>v===null));
  assert.deepEqual(points(c.bots[id]),points(prev.life.bots[id]));
  for(const b of c.bots)if(b.id!==id){
    assert.deepEqual(b,prev.life.bots[b.id]);
    assert.deepEqual(s.robots[b.id],prev.robots[b.id]);
  }
  nextRound(s,c);
  assert.equal(s.robots[id].attempts,1);
  assert.ok(s.robots[id].weights.some(w=>w!==0));
});

test('JSON reload preserves pending manual calls, memory, movement and future random choices',()=>{
  const s=fresh(777),c=colony(s,nav);
  s.linked=true;
  advance(c,1031);
  c.turnover(0);
  c.command(1,1);
  advance(c,2);
  c.display();
  const copy=restore(JSON.stringify(s)),resumed=colony(copy,nav);
  assert.deepEqual(copy,s);
  assert.notEqual(copy.life.bots,s.life.bots);
  advance(c,1000);
  advance(resumed,1000);
  assert.deepEqual(copy,s);
});

test('six original residents and their pending cross-village calls survive migration',()=>{
  const old=fresh(9);
  old.robots=old.robots.slice(0,6);
  old.round=16;old.guided=2;old.linked=true;
  old.robots[3].gen=2;
  old.robots[0].weights[4]=1.8;
  old.towns[0].hits=8;
  old.turns=[0,1].map(i=>({
    receiver:i*3,speaker:(1-i)*3+1,observer:i*3+2,
    target:i,light:2,guess:1,cross:true,manual:i===1
  }));
  const s=restore(JSON.stringify(old)),c=colony(s,nav);
  assert.equal(c.bots.length,20);
  assert.equal(s.robots.length,20);
  assert.deepEqual(s.robots.slice(0,6),old.robots);
  assert.ok(s.robots.slice(6).every(r=>r.weights.every(w=>w===0)));
  for(const k of ['turns','towns','round','guided','linked','seed'])assert.deepEqual(s[k],old[k]);
  nextRound(s,c);
  assert.equal(s.guided,old.guided+1);
  assert.equal(s.towns[0].hits,old.towns[0].hits);
  assert.equal(s.towns[1].hits,old.towns[1].hits+1);
});

test('a depleted courier recovers in place and completes its route without teleporting',()=>{
  const s=fresh(995),c=colony(s,nav);
  const {receiver,guess}=s.turns[0],b=c.bots[receiver];
  const original=points(b),goal=sites[0].pads[guess];
  b.energy=0;
  c.step();
  assert.equal(b.state,'solar');
  assert.ok(b.energy>0);
  assert.deepEqual(points(b),original);
  const copy=restore(JSON.stringify(s)),restarted=colony(copy,nav);
  nextRound(copy,restarted);
  assert.ok(at(restarted.bots[receiver],goal));
  assert.equal(copy.robots[receiver].attempts,1);
});

test('only nearby peers also learn from the result while observation is enabled',()=>{
  for(const enabled of [true,false]){
    const s=fresh(236),c=colony(s,nav);
    const q=s.turns[0],pad=sites[0].pads[q.guess];
    const free=groups[0].filter(id=>![q.receiver,q.speaker,q.observer].includes(id));
    const far=nav.spots[0].find(o=>Math.hypot(o.x-pad[0],o.z-pad[1])>10);
    s.observe=enabled;
    for(const turn of s.turns){
      const b=c.bots[turn.receiver];
      [b.x,b.z]=sites[local(b.id)].pads[turn.guess];b.path=[];
    }
    for(const [id,p] of [[free[0],pad],[free[1],[far.x,far.z]]]){
      const b=c.bots[id];[b.x,b.z]=p;b.state='rest';b.timer=0;
    }
    s.life.elapsed=5;assert.ok(c.step());
    assert.equal(s.robots[free[0]].seen,enabled?1:0);
    assert.equal(s.robots[free[1]].seen,0);
    assert.equal(s.robots[q.receiver].seen,1);
  }
});
test('a damaged route is re-planned without dropping prior signal progress',()=>{
  const s=fresh(930),c=colony(s,nav);advance(c,800);
  const b=c.bots[s.turns[0].receiver];
  b.path=[];b.state='rest';
  const reloaded=restore(JSON.stringify(s)),r=colony(reloaded,nav);
  assert.equal(reloaded.round,s.round);
  assert.deepEqual(reloaded.robots,s.robots);nextRound(reloaded,r);
});
