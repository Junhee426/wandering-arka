import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group} from './three.js';
import {makeWorld,pos,up,ground} from './world.js?v=05';
import {makeCity} from './city.js';
import {fresh,restore} from './v02/language.js?v=022';
import {frontier as territory} from './ridge.js';
import {frontier as district} from './frontier.js';
import {plots,advance,enableGrowth} from './growth.js';
import {nodes} from './valley.js';
import {colony} from './colonists.js';
import {league,era,knows} from './league.js';

const obstacles=[],reserved=plots.flat();
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
const n=obstacles.length;
obstacles.push(...reserved.map(([x,z])=>({x,z,r:1.69})));
const nav=territory(obstacles);
obstacles.splice(n,reserved.length);

// Include the signalling, physical worker and building loops. No stock, time
// or settlements are injected, including when generating a v0.5.1 save.
function run(s,legacy=false){
  const residents=colony(s,nav),e=s.industry,towns=enableGrowth(e);
  const city=district(new Scene(),towns,[...obstacles],residents.bots,nodes);
  const network=legacy?null:league(s);
  let idle=0;
  return ()=>{
    if(residents.step(city.step(s.life.elapsed<2.2,.1))){
      advance(e);
      city.sync();
      idle=0;
      for(const v of e.towns)assert.equal(v.cells,v.bank+v.spent+v.invested)
    }
    assert.ok(++idle<500,'work assignments must not stall the signalling loop');
    network?.step()
  }
}

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const sum=(a,b)=>a+b;
function balance(s){
  const {towns,routes,flights,completed}=s.league;
  assert.equal(routes.flat().reduce(sum,0),completed*2);
  assert.equal(new Set(flights.map(f=>f.id)).size,flights.length);
  const moving=[0,0,0,0];
  for(const f of flights){
    assert.ok(towns[f.a]&&towns[f.b]&&f.a!==f.b&&f.start<f.end);
    moving[f.a]+=2;
    moving[f.b]+=2
  }
  for(const [i,t] of towns.entries()){
    assert.equal(routes[i][i],0);
    const sent=2*routes[i].reduce(sum,0)+moving[i];
    if(!t){
      assert.ok(i>=2);
      assert.equal(sent,0);
      continue
    }
    if(i>=2){
      const camp=s.pioneers.camps[i-2];
      assert.ok(camp?.level&&t.plot===camp.plot,'only founded sites may produce')
    }
    assert.ok(natural(t.made)&&t.stock.every(natural)&&t.used.every(natural));
    const local=t.kind<0?0:t.stock[t.kind]+t.used[t.kind];
    assert.equal(local+sent,t.made,'stock + consumed + shipped must equal local production');
    for(const [j,peer] of towns.entries()){
      assert.equal(routes[i][j],routes[j][i]);
      if(i===j||!peer||peer.kind<0)continue;
      assert.equal(t.stock[peer.kind]+t.used[peer.kind],2*routes[i][j],
        'imported goods belong to the recipient exactly once, on delivery')
    }
  }
}

function rehydrate(s){
  const save=JSON.stringify(s),copy=restore(save);
  const tick=run(copy);
  assert.ok(JSON.stringify(copy)===save,'reopening the world changed the simulation');
  return {copy,tick}
}

function advanced(s){
  const l=s.league;
  balance(s);
  assert.deepEqual(l.towns.map(t=>t.kind).sort(),[0,1,2,3]);
  assert.ok(l.towns.every(t=>t.level===3));
  assert.ok(l.towns.slice(2).every(t=>t.workers===3));
  for(const i of [0,1,2,3])for(const k of [0,1,2,3])assert.ok(knows(l,i,k));
  assert.ok(l.routes[2][3]>0,'new settlements must trade with each other');
  assert.ok(l.beacons>0,'four advanced towns should finish a shared project');
  assert.equal(era(l),4)
}

test('existing towns can produce in isolation, settle interrupted freight exactly once, then reconnect',()=>{
  const old=fresh(1000),prior=run(old,true);
  const ready=()=>old.pioneers.camps.every(c=>c?.level)&&old.industry.growth.some(t=>t.project);
  for(let i=0;i<5000&&!ready();i++)prior();
  assert.ok(ready()&&!old.league);
  const s=restore(JSON.stringify(old)),step=run(s);
  const {league:market,...before}=s;
  assert.deepEqual(before,old,'the new economy must preserve in-progress districts and residents');
  assert.ok(market.towns.every(t=>t.raw===0&&t.made===0),'prior deliveries must not be replayed');
  market.enabled=false;
  for(let i=0;i<1800;i++)step();
  balance(s);
  assert.equal(market.completed,0);
  assert.equal(market.flights.length,0);
  assert.equal(market.beacons,0);
  assert.ok(market.towns.every(t=>t.made>0&&t.level===1));
  for(const [i,t] of market.towns.entries())for(const k of [0,1,2,3]){
    assert.equal(knows(market,i,k),k===t.kind,'an isolated village only knows its own technology')
  }
  market.enabled=true;
  for(let i=0;i<1000&&!market.flights.length;i++)step();
  assert.ok(market.flights.length);
  market.enabled=false;
  const pending=market.flights.length;
  const end=Math.max(...market.flights.map(f=>f.end));
  const {copy,tick}=rehydrate(s);
  const l=copy.league;
  for(let i=0;i<1000&&copy.life.time<end+20;i++){
    tick();
    balance(copy)
  }
  assert.equal(l.enabled,false);
  assert.equal(l.completed,pending);
  assert.equal(l.flights.length,0);
  const isolated=l.routes[3].slice();
  l.towns[3].open=false;
  l.enabled=true;
  for(let i=0;i<1250;i++)tick();
  assert.deepEqual(l.routes[3],isolated);
  assert.ok(l.completed>pending,'independent neighbours should trade when one port is closed');
  assert.equal(l.beacons,0);
  l.towns[3].open=true;
  for(let i=0;i<7000&&!l.beacons;i++)tick();
  advanced(copy);

  // A forged stock record must not be imported, nor wipe unrelated saves.
  const damaged=restore(JSON.stringify(copy));
  damaged.league.towns[0].stock[0]++;
  run(damaged);
  assert.equal(damaged.league.completed,0);
  assert.deepEqual(damaged.industry,copy.industry);
  assert.deepEqual(damaged.pioneers,copy.pioneers)
});

const trials=process.env.ARKA_SWEEP==='1'?12:1;
for(let seed=1000;seed<1000+trials;seed++){
  test('four towns develop and exchange surpluses autonomously, seed '+seed,t=>{
    const s=fresh(seed);
    s.linked=Boolean(seed%2);
    const tick=run(s),l=s.league;
    let first=0;
    for(let i=0;i<11000;i++){
      tick();
      if(i%10===0)balance(s);
      if(i%913===0)rehydrate(s);
      if(l.beacons&&!first)first=Math.round(s.life.time)
    }
    advanced(s);
    rehydrate(s);
    t.diagnostic('specialties '+l.towns.map(v=>v.kind).join('/')+' · '+l.completed+
      ' delivered · first beacon at '+first+'s · '+l.beacons+' total')
  })
}
