import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group} from './three.js';
import {makeWorld,pos,up,ground} from './world.js?v=05';
import {makeCity} from './city.js';
import {fresh,restore} from './v02/language.js?v=022';
import {frontier as territory} from './ridge.js';
import {frontier as district} from './frontier.js';
import {plots,advance,enableGrowth} from './growth.js?v=070';
import {nodes} from './valley.js';
import {colony} from './colonists.js?v=070';
import {league,knows} from './league.js?v=070';
import {institute} from './research.js';
import {expedition,buildingCosts,equipment,hulls} from './voyage.js';

const obstacles=[],reserved=plots.flat();
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
const n=obstacles.length;
obstacles.push(...reserved.map(([x,z])=>({x,z,r:1.69})));
const nav=territory(obstacles);
obstacles.splice(n,reserved.length);

// Run the same clock and physical workers as the game. Omitting expedition
// here creates a real older world, with an operating four-town economy.
function run(s,legacy=false){
  const residents=colony(s,nav),e=s.industry,towns=enableGrowth(e);
  const city=district(new Scene(),towns,[...obstacles],residents.bots,nodes);
  const network=league(s),lab=institute(s,knows),trip=legacy?null:expedition(s);
  let idle=0;
  function tick(){
    if(residents.step(city.step(s.life.elapsed<2.2,.1))){
      advance(e);
      city.sync();
      idle=0
    }
    assert.ok(++idle<500,'signalling workers stalled');
    network.step();lab.step();
    trip?.step()
  }
  return {tick,trip}
}

const sum=a=>a.reduce((n,x)=>n+x,0);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const cargo=v=>v.ships.map(h=>h.flight).filter(f=>f?.qty);
function balance(s){
  const v=s.voyage,{yard,sites,ships,stock,used,drawn,routes}=v;
  assert.equal(v.last,s.league.last);
  assert.equal(ships.length,yard.built);
  assert.equal(sum(routes.flat()),v.arrivals*2);
  assert.ok([yard.parts,drawn,...stock,...used].every(row=>row.length===6&&row.every(natural)));
  assert.ok(!yard.built||s.league.beacons,'building requires an orbital relay');
  for(const [i,row] of routes.entries()){
    assert.equal(row[i],0);
    row.forEach((count,j)=>assert.equal(routes[j][i],count))
  }
  const transit=Array(6).fill(0);
  for(const f of cargo(v)){
    assert.ok(f.from!==f.to&&natural(f.qty)&&f.start<=v.last&&v.last<f.end);
    transit[f.kind]+=f.qty
  }
  for(let k=0;k<6;k++){
    if(k<4){
      const town=s.league.towns.find(t=>t?.kind===k);
      assert.ok(drawn[k]<=(town?.used[k]??0),'exports must be removed from their producing town')
    }else assert.equal(drawn[k],0);
    const made=k<4?drawn[k]+(sites[2-k]?.printed||0):sites[k-4].mined;
    const inventory=sum(stock.map((row,i)=>row[k]+used[i][k]));
    assert.equal(made,inventory+yard.parts[k]+transit[k],
      'production must balance inventories, assembly, consumption and cargo at t='+v.last+' for good '+k);
    const hullCost=sum(hulls.slice(0,yard.built).map(row=>row[k]));
    assert.equal(used[0][k],hullCost+(k>=4?3*v.reactors:0))
  }
  for(const [i,a] of sites.entries()){
    const charged=buildingCosts.slice(0,a.level+Number(!!a.project));
    assert.equal(used[i+1][4+i],sum(charged.map(row=>row[0]))+a.printed*6+a.industry);
    assert.equal(used[i+1][equipment(i)],sum(charged.map(row=>row[1]))+a.upgrades);
    assert.equal(used[i+1][5-i],2*a.upgrades);
    assert.ok(!a.mined||(a.landed&&a.survey===100),'ore extraction requires a finished survey')
  }
}

function reload(s){
  const save=JSON.stringify(s),copy=restore(save),sim=run(copy);
  assert.ok(JSON.stringify(copy)===save,'opening a valid save changed the world');
  return {copy,...sim}
}

const trials=process.env.ARKA_SWEEP==='1'?12:1;
for(let seed=1000;seed<1000+trials;seed++){
  test('autonomous three-planet economy from a new game, seed '+seed,t=>{
    const s=fresh(seed);
    s.linked=Boolean(seed%2);
    const {tick,trip}=run(s),v=s.voyage;
    // Count actual completed flights by direction. The route display counts
    // an arrival on both ends, so route totals alone cannot prove two-way trade.
    const deliveries=Array.from({length:3},()=>[0,0,0]);
    const stages=[new Set(),new Set()],assembly=new Set();
    let first=0,prior=[],power=false;
    for(let i=0;i<19000;i++){
      const before=v.last;
      tick();
      if(v.last===before)continue;
      for(const f of prior)if(f.end<=v.last)deliveries[f.from][f.to]++;
      prior=cargo(v);
      assert.equal(sum(deliveries.flat()),v.arrivals);
      balance(s);
      const frame=trip.frame(s.life.time);
      if(frame.yard.assembling){
        assembly.add(frame.yard.built);
        assert.ok(frame.yard.progress>=0&&frame.yard.progress<1)
      }
      frame.sites.forEach((site,j)=>stages[j].add(site.level));
      if(v.yard.built&&!first)first=v.last;
      if(v.power>0)power=true;
      if(v.last%347===0)reload(s)
    }
    assert.ok(v.last>=1899);
    assert.deepEqual([...assembly],[0,1,2]);
    assert.equal(v.yard.built,3);
    assert.notEqual(v.ships[0].target,v.ships[1].target);
    for(const [i,site] of v.sites.entries()){
      assert.deepEqual([...stages[i]],[0,1,2,3,4]);
      assert.equal(site.level,4);
      assert.equal(site.workers,3);
      assert.ok(site.upgrades>0)
    }
    for(let a=0;a<3;a++)for(let b=0;b<3;b++){
      if(a!==b)assert.ok(deliveries[a][b]>0,'missing freight direction '+a+' -> '+b);
      assert.equal(v.routes[a][b],deliveries[a][b]+deliveries[b][a])
    }
    assert.ok(v.reactors>0&&power);
    reload(s);
    t.diagnostic('first spacecraft at '+first+'s · '+v.arrivals+' cargo arrivals · '+v.reactors+
      ' reactor cycles · upgrades '+v.sites.map(a=>a.upgrades).join('/'))
  })
}

test('migrate an active league, suspend freight, reload in transit and recover a damaged voyage',()=>{
  const old=fresh(1000),prior=run(old,true);
  for(let i=0;i<11000&&!old.league.beacons;i++)prior.tick();
  assert.ok(old.league.beacons&&!old.voyage);
  const s=restore(JSON.stringify(old)),{tick}=run(s);
  const {voyage:v,...base}=s;
  assert.deepEqual(base,old,'migration must preserve the working economy');
  assert.equal(v.last,s.league.last);
  assert.equal(sum(v.drawn)+v.arrivals+v.yard.built,0,'no replay of past deliveries');
  for(let i=0;i<9000&&!(v.yard.built===3&&cargo(v).length);i++)tick();
  assert.equal(v.yard.built,3);
  const pending=cargo(v);
  assert.ok(pending.length);
  v.enabled=false;
  const {copy,tick:step}=reload(s),w=copy.voyage;
  const end=Math.max(...pending.map(f=>f.end));
  for(let i=0;i<1700&&w.last<end+90;i++){
    step();
    if(i%10===0)balance(copy);
    assert.equal(w.arrivals,v.arrivals+pending.filter(f=>f.end<=w.last).length)
  }
  assert.ok(w.last>=end+90);
  assert.equal(w.enabled,false);
  assert.equal(w.yard.launches,v.yard.launches);
  assert.equal(w.arrivals,v.arrivals+pending.length);
  assert.equal(cargo(w).length,0);
  assert.deepEqual(w.drawn,v.drawn);
  const resumed=reload(copy);
  resumed.copy.voyage.enabled=true;
  for(let i=0;i<2000&&resumed.copy.voyage.arrivals===w.arrivals;i++)resumed.tick();
  assert.ok(resumed.copy.voyage.arrivals>w.arrivals,'trade did not resume');
  balance(resumed.copy);

  const damaged=restore(JSON.stringify(resumed.copy));
  damaged.voyage.stock[0][4]++;
  run(damaged);
  const {voyage:reset,...intact}=damaged;
  const {voyage:before,...expected}=resumed.copy;
  assert.deepEqual(intact,expected,'a broken warehouse must not wipe unrelated progress');
  assert.equal(reset.yard.built+reset.arrivals+sum(reset.stock.flat()),0);
  balance(damaged)
});
