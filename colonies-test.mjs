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
import {expedition,buildingCosts} from './voyage.js';
import {plans,consistent} from './colonies.js';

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
  const network=league(s),labs=institute(s,knows),trip=expedition(s);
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

const total=(list,fn)=>list.reduce((n,m)=>n+fn(m),0);
const workers=[1,1,2,3,3,4,5,6,6];
function audit({net,v,frontier,worlds}){
  assert.ok(consistent(net,v),'inconsistent frontier at '+v.last);
  let robots=0,towns=0,yards=0,depth=0,delivered=0,busy=0;
  for(const m of worlds.slice(1)){
    const root=m.id<=2,site=root?v.sites[m.id-1]:null;
    const parent=worlds[m.parent],ship=m.ship;
    if(!root){
      assert.ok(parent.children.includes(m.id));
      assert.equal(m.depth,parent.depth+1);
      assert.equal(m.lesson,parent.biome,'the local crew brings its home technology');
      assert.notEqual(m.biome,parent.biome);
      if(m.level<8)busy++;
      delivered+=ship.trips;
      if(!m.mined)assert.equal(m.level,0);
      if(m.survey<100)assert.equal(m.mined,0)
    }
    if(m.children.length){
      assert.equal(m.level,8);
      const targets=m.children.map(i=>worlds[i].biome);
      assert.equal(new Set(targets).size,targets.length,'sibling destinations must have different resources')
    }
    if(root?site.landed:ship.flight?.qty!==0){
      const stage=m.level||site?.level||0;
      robots+=workers[stage];
      if(stage>=3){towns++;depth=Math.max(depth,m.depth)}
      if(stage===8)yards++
    }
    // The first four levels of each root were billed by the old warehouses.
    // Include a project exactly once even while a completed ship is queued.
    const bills=plans.slice(root?4:0,m.level+m.children.length+Number(!!m.project));
    assert.equal(m.forged,m.parts+total(bills,b=>b[1]));
    const spent=total(bills,b=>b[0])+2*m.forged+m.sent;
    if(root){
      const i=m.id,k=3+i;
      const original=buildingCosts.slice(0,site.level+Number(!!site.project));
      assert.equal(site.industry,spent);
      assert.equal(v.used[i][k],total(original,b=>b[0])+site.printed*6+spent);
      const transit=total(v.ships,h=>h.flight?.kind===k?h.flight.qty:0);
      const onHand=total(v.stock,(row)=>row[k])+total(v.used,(row)=>row[k]);
      assert.equal(site.mined,onHand+v.yard.parts[k]+transit)
    }else assert.equal(m.mined,m.ore+spent);
    assert.ok(frontier.ore(m)>=0&&m.parts>=0)
  }
  assert.ok(busy<=6,'a seventh simultaneous construction slot opened');
  assert.equal(frontier.totals.workers,robots,'only count crews which have landed');
  assert.equal(frontier.totals.settled,towns);
  assert.equal(frontier.totals.depth,depth);
  assert.equal(frontier.totals.ports,yards);
  assert.equal(frontier.totals.deliveries,delivered);
  assert.equal(frontier.totals.ships,worlds.length-3)
}

function until(game,condition,timeout){
  const end=game.v.last+timeout;
  while(!condition()&&game.v.last<end){game.second();audit(game)}
  assert.ok(condition(),'expected milestone missing at '+game.v.last)
}

test('v0.8 scouts bootstrap an independent frontier, survive reloads and trade across generations',t=>{
  let g=run(fresh(1000));
  until(g,()=>g.v.yard.built===1&&g.v.ships[0].flight,1100);
  assert.ok(g.v.sites.every(a=>!a.landed));
  const legacy=restore(JSON.stringify(g.s));
  delete legacy.voyage.network;
  for(const a of legacy.voyage.sites){delete a.wait;delete a.printed;delete a.industry}
  const older=JSON.stringify(legacy);
  g=run(restore(older));
  const projected=restore(JSON.stringify(g.s));
  delete projected.voyage.network;
  for(const a of projected.voyage.sites){delete a.wait;delete a.printed;delete a.industry}
  assert.equal(JSON.stringify(projected)===older,true,'migration rewrote the scouts or their source economy');

  g.v.enabled=false;g.net.enabled=false;
  until(g,()=>g.worlds.slice(1,3).every(m=>m.ready),930);
  assert.equal(g.v.yard.built,2);
  assert.equal(g.worlds.length,3);
  assert.ok(g.v.sites.every(a=>a.level===4&&a.printed===4),'each stranded site prints its own supplies');
  g=reload(g);
  const ready=g.worlds.slice(1).map(m=>m.ready);
  for(let n=0;n<25;n++){g.second();audit(g)}
  assert.deepEqual(g.worlds.slice(1).map(m=>m.ready),ready);
  assert.equal(g.worlds.length,3,'paused launches remain at the dock');

  g.net.enabled=true;g.second();
  assert.equal(g.worlds.length,5);
  assert.ok(g.worlds.slice(3).every(m=>m.ship.flight?.qty===0));
  audit(g);g=reload(g);
  until(g,()=>g.frontier.totals.depth>=4,1250);
  assert.equal(g.v.arrivals,0);
  assert.equal(g.frontier.totals.deliveries,0);
  assert.equal(g.net.accords.routes.length,0,'a trade hold also covers cross-lineage contracts');
  assert.equal(g.v.yard.built,2,'the Arka freighter cannot be made without imports');
  assert.equal(new Set(g.worlds.slice(1).map(m=>m.biome)).size,6);
  for(const m of g.worlds.slice(1,3)){
    assert.equal(m.children.length,2);
    assert.ok(m.children.every(i=>g.worlds[i].children.length>0),'each family launches a second generation')
  }
  t.diagnostic('without freight, depth '+g.frontier.totals.depth+' at '+g.v.last+'s');

  // Reopen trade. Pause it with real loaded freighters in transit, then
  // restore and count the exact quantity delivered to each intended world.
  g.v.enabled=true;
  until(g,()=>g.worlds.slice(3).some(m=>m.ship.flight?.qty),120);
  g.v.enabled=false;
  const pending=g.worlds.slice(3).filter(m=>m.ship.flight?.qty).map(m=>{
    const h=m.ship,f=h.flight;
    return {to:h.at===m.id?m.parent:m.id,amount:f.qty,end:f.start+h.travel}
  });
  const swaps=g.net.accords.routes.filter(r=>r.flight).map(({a,b,flight})=>({a,b,end:flight.end}));
  g=reload(g);
  const latest=Math.max(...pending.map(f=>f.end),...swaps.map(f=>f.end));
  while(g.v.last<latest+20){
    g.second();audit(g);
    const arrived=pending.filter(f=>f.end<=g.v.last);
    const exchanged=swaps.filter(f=>f.end<=g.v.last);
    assert.equal(g.frontier.totals.deliveries,arrived.length);
    assert.equal(g.frontier.diplomacy.stats.deliveries,exchanged.length);
    for(const m of g.worlds.slice(1)){
      const bilateral=3*exchanged.filter(f=>f.a===m.id||f.b===m.id).length;
      assert.equal(m.imports+m.consumed,bilateral+total(arrived,f=>f.to===m.id?f.amount:0))
    }
  }
  g=reload(g);
  g.v.enabled=true;
  until(g,()=>g.frontier.totals.depth>=5&&g.v.arrivals>0&&
    g.worlds.slice(1,3).every(m=>m.consumed>0)&&g.worlds.slice(3).some(m=>m.consumed>0&&m.ship.trips>=2),900);
  g=reload(g);audit(g);
  t.diagnostic('after resuming freight at '+g.v.last+'s, '+JSON.stringify(g.frontier.totals));

  // A malformed branch cannot become its own ancestor; the original three
  // worlds, including all goods already spent, must survive repair.
  const corrupt=restore(JSON.stringify(g.s));
  corrupt.voyage.network.worlds[3].parent=3;
  const repaired=run(corrupt);
  const {network:next,...after}=repaired.v,{network:old,...before}=g.v;
  assert.ok(consistent(next,after));
  assert.notDeepEqual(next,old);
  assert.deepEqual(after,before);
  assert.ok(consistent(reload(repaired).net,after))
});
