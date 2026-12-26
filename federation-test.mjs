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
import {league,knows as townKnows} from './league.js?v=070';
import {institute} from './research.js';
import {expedition} from './voyage.js';
import {knows,consistent} from './colonies.js';

const obstacles=[],reserved=plots.flat();
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
const count=obstacles.length;
obstacles.push(...reserved.map(([x,z])=>({x,z,r:1.69})));
const nav=territory(obstacles);
obstacles.splice(count,reserved.length);

// Use the live game's clock, residents, production, research and three-planet
// economy. No simulated time or inventory is inserted into the save.
function run(s){
  const residents=colony(s,nav),e=s.industry,towns=enableGrowth(e);
  const city=district(new Scene(),towns,[...obstacles],residents.bots,nodes);
  const network=league(s),labs=institute(s,townKnows),trip=expedition(s);
  const v=s.voyage,net=v.network,worlds=net.worlds,frontier=trip.frontier;
  function second(){
    const before=v.last;
    for(let n=0;n<12&&v.last===before;n++){
      if(residents.step(city.step(s.life.elapsed<2.2,.1))){advance(e);city.sync()}
      network.step();labs.step();trip.step()
    }
    assert.equal(v.last,before+1)
  }
  return {s,v,net,worlds,frontier,second}
}

function reload({s}){
  const save=JSON.stringify(s),game=run(restore(save));
  assert.equal(JSON.stringify(game.s)===save,true,'resume must not rerun an order, voyage or delivery');
  return game
}

// Recover the individual manifests from the alternating family freighters
// and the independent paired convoys, without using the warehouse totals.
function audit(g){
  const {v,net,worlds,frontier}=g;
  assert.ok(consistent(net,v),'invalid frontier at '+v.last);
  const {routes}=net.accords,stats=frontier.diplomacy.stats;
  const out=worlds.map(()=>0),into=worlds.map(()=>0),partners=worlds.map(()=>new Set()),groups=new Map();
  let shares=0,members=0,deliveries=0;
  for(const m of worlds.slice(1)){
    const h=m.ship;
    assert.equal(m.root,m.id<3?m.id:worlds[m.parent].root);
    const site=v.sites[m.id-1];
    assert.ok(m.discovered>=0&&m.discovered<=v.last);
    assert.equal(m.landing!=null,site?site.landed:h.flight?.qty!==0);
    assert.equal(m.settled!=null,(site?.level??m.level)>=3);
    assert.equal(m.firstTrade!=null,!!(site?v.routes[0][m.id]:h.trips));
    if(m.landing!=null)assert.ok(m.discovered<=m.landing&&m.landing<=v.last);
    if(m.settled!=null)assert.ok(m.landing<=m.settled&&m.settled<=v.last);
    if(m.firstTrade!=null)assert.ok(m.landing<=m.firstTrade&&m.firstTrade<=v.last);
    if(h){
      if(h.refit)assert.ok((m.learned|worlds[m.parent].learned)&2,'refit requires transferred propulsion technology');
      // The first load is sent back by the settlers, then the ship alternates.
      const outward=3*Math.floor(h.trips/2),inward=3*Math.ceil(h.trips/2);
      out[m.parent]+=outward;into[m.id]+=outward;
      out[m.id]+=inward;into[m.parent]+=inward;
      if(h.flight?.qty)out[h.at]+=h.flight.qty
    }
    if(m.alliance){
      members++;
      if(!groups.has(m.alliance))groups.set(m.alliance,[]);
      groups.get(m.alliance).push(m);
      assert.ok(m.joined>0&&m.joined<=v.last)
    }
    for(let k=0;k<6;k++)if(m.learned&(1<<k)){
      shares++;
      assert.ok(knows(m,k),'received technology is not available to local industry')
    }
  }
  for(const r of routes){
    const {a,b,trips,flight}=r,x=worlds[a],y=worlds[b];
    assert.notEqual(x.root,y.root);
    assert.notEqual(x.biome,y.biome);
    assert.ok(a>2||b>2,'the original Rubel–Sera service already operates');
    assert.ok(!partners[a].has(b),'duplicate agreement');
    partners[a].add(b);partners[b].add(a);
    assert.ok(partners[a].size<=2&&partners[b].size<=2);
    if(flight)assert.ok(flight.start<=v.last&&flight.end>v.last);
    deliveries+=trips;
    for(const id of [a,b]){
      out[id]+=3*(trips+Number(!!flight));
      into[id]+=3*trips
    }
    if(r.shared){
      assert.ok(trips>=2&&x.level>=7&&y.level>=7);
      assert.ok(knows(x,y.biome)&&knows(y,x.biome),'technology must move both ways')
    }
  }
  for(const m of worlds.slice(1)){
    assert.equal(m.sent,out[m.id],'duplicate or missing dispatch at '+m.id);
    assert.equal(m.imports+m.consumed,into[m.id],'duplicate or missing arrival at '+m.id);
    assert.ok(frontier.ore(m)>=0)
  }
  assert.equal(stats.deliveries,deliveries);
  assert.equal(stats.shares,shares);
  assert.equal(stats.members,members);
  assert.equal(stats.alliances,groups.size);
  for(const members of groups.values()){
    assert.equal(new Set(members.map(m=>m.root)).size,2,'a union requires both lineages');
    for(let k=0;k<6;k++){
      assert.ok(members.every(m=>knows(m,k)===knows(members[0],k)),'a design failed to reach every member')
    }
  }
  return groups
}

function until(g,limit,condition){
  const stop=g.v.last+limit;
  while(g.v.last<stop){
    g.second();
    if(condition(audit(g)))return
  }
  assert.fail('milestone missing at '+g.v.last+'s '+JSON.stringify(g.frontier.diplomacy.stats))
}

function oldFormat(s){
  const copy=restore(JSON.stringify(s)),net=copy.voyage.network;
  delete net.accords;delete net.direct;
  for(const m of net.worlds.slice(1)){
    delete m.root;delete m.learned;delete m.alliance;delete m.joined;
    delete m.discovered;delete m.landing;delete m.settled;delete m.firstTrade;
    delete m.departure;delete m.eta;delete m.goodsAt;delete m.yardAt;
    delete m.guidance;if(m.ship)delete m.ship.refit
  }
  return JSON.stringify(copy)
}

test('v0.9 settlements trade across lineages, share research and form lasting federations',t=>{
  let g=run(fresh(1003));
  until(g,1800,()=>g.worlds.length>=5&&g.worlds.slice(3).some(m=>m.ship.flight));
  assert.equal(g.net.accords.routes.length,0);
  const legacy=oldFormat(g.s);
  g=run(restore(legacy));
  assert.ok(oldFormat(g.s)===legacy,'migration lost an existing colony, flight or warehouse');
  assert.ok(g.worlds.slice(1).every(m=>m.discovered===g.v.last),'migration invented earlier discovery dates');
  audit(g);

  // Freeze departures as soon as a paired convoy is loaded. Both consignments
  // must arrive together, exactly once and on schedule across a save/reload.
  until(g,780,()=>g.net.accords.routes.some(r=>r.flight));
  const {a,b,flight:{end}}=g.net.accords.routes.find(r=>r.flight);
  assert.equal(g.frontier.diplomacy.stats.deliveries,0);
  g.v.enabled=false;
  g=reload(g);
  const route=g.net.accords.routes.find(r=>r.a===a&&r.b===b);
  const exports=g.worlds.slice(1).map(m=>m.sent);
  while(g.v.last<end+75){
    g.second();audit(g);
    assert.equal(route.trips,Number(g.v.last>=end));
    assert.equal(!!route.flight,g.v.last<end);
    for(const m of g.worlds.slice(1))assert.equal(m.sent,exports[m.id-1]??0,'departure during freight hold')
  }
  assert.ok(!g.net.accords.routes.some(r=>r.flight));
  assert.equal(g.frontier.diplomacy.stats.shares,0);
  assert.equal(g.frontier.diplomacy.stats.members,0);
  g=reload(g);
  g.v.enabled=true;

  const voyageTimes=g.worlds.map(m=>m?.ship?.travel);
  until(g,700,()=>g.frontier.diplomacy.stats.shares>0);
  assert.ok(g.net.accords.routes.some(r=>r.shared));
  assert.ok(g.worlds.some(m=>m&&m.learned&~((1<<m.biome)|(m.lesson<0?0:1<<m.lesson))),
    'all newly reported technology was already known locally');
  t.diagnostic('first independent research exchange by '+g.v.last+'s');
  g=reload(g);
  let accelerated=false,refitted=false;
  until(g,1400,groups=>{
    // After learning cryogenic propulsion, an existing freighter is upgraded
    // once in port. Its original schedule is retained until that departure.
    for(const m of g.worlds.slice(3)){
      const original=voyageTimes[m.id];
      if(original===undefined)continue;
      if(m.ship.refit)refitted=true;
      assert.equal(m.ship.travel,m.ship.refit?Math.max(20,Math.ceil(original*.85)):original)
    }
    for(const r of g.net.accords.routes){
      if(r.flight?.start!==g.v.last)continue;
      const x=g.worlds[r.a],y=g.worlds[r.b];
      if(!x.alliance||x.alliance!==y.alliance||Math.max(x.joined,y.joined)>=g.v.last)continue;
      assert.equal(r.flight.end-r.flight.start,Math.ceil(r.travel*.75));
      accelerated=true
    }
    return accelerated&&refitted&&Array.from(groups.values()).some(group=>group.length>=3)
  });
  const before={...g.frontier.diplomacy.stats};
  assert.ok(g.net.accords.routes.some(r=>r.shared&&r.trips>=3));
  g=reload(g);audit(g);
  assert.deepEqual(g.frontier.diplomacy.stats,before);
  until(g,1800,()=>g.net.accords.routes.some(r=>{
    const x=g.worlds[r.a],y=g.worlds[r.b];
    return x.alliance&&y.alliance&&x.alliance!==y.alliance&&r.shared&&r.trips>=3
  }));
  assert.ok(g.frontier.diplomacy.stats.deliveries>before.deliveries);
  g=reload(g);audit(g);
  t.diagnostic('after reopening interplanetary trade at '+g.v.last+'s, '+JSON.stringify(g.frontier.diplomacy.stats))
});
