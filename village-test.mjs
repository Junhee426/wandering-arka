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

// Use the actual 3D world's obstacles, including the 16 future construction lots.
const obstacles=[],reserved=plots.flat();
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
const n=obstacles.length;
obstacles.push(...reserved.map(([x,z])=>({x,z,r:1.69})));
const nav=territory(obstacles);
obstacles.splice(n,reserved.length);

const trials=process.env.ARKA_SWEEP==='1'?12:1;
for(let seed=1000;seed<1000+trials;seed++){
 test('settlers, factories and apprentices share one economy for 12 minutes, seed '+seed,t=>{
   const s=fresh(seed);
   s.linked=Boolean(seed%2);
   const sim=colony(s,nav),e=s.industry,towns=enableGrowth(e);
   const city=district(new Scene(),towns,[...obstacles],sim.bots,nodes);
   let last=0;
   for(let i=0;i<7200;i++){
     if(sim.step(city.step(s.life.elapsed<2.2,.1))){
       advance(e);
       city.sync();
       last=i;
       for(const v of e.towns)assert.equal(v.cells,v.bank+v.spent+v.invested)
     }
     assert.ok(i-last<500,'a new building or assignment must not stall communication');
     if(i%330===0||i===7199){
       const snap=JSON.stringify(s),copy=restore(snap);
       colony(copy,nav);
       enableGrowth(copy.industry);
       assert.equal(JSON.stringify(copy)===snap,true,'restoration changed saved data at step '+i)
     }
   }
   for(const [i,town] of towns.entries()){
     assert.equal(town.buildings.length,8);
     assert.equal(town.children.length,7);
     assert.ok(town.children.some(b=>b.mentor>=10));
     const camp=s.pioneers.camps[i],events=s.pioneers.logs[i];
     assert.equal(camp.level,2);
     assert.ok(camp.shifts>=2);
     assert.equal(e.towns[i].expansion,14);
     assert.ok(events.length<=32&&events.filter(x=>x.milestone).length===4);
     assert.ok(s.pioneers.aid[i]>0)
   }
   t.diagnostic(s.pioneers.camps.map(c=>nav.plots[c.plot].name+' '+c.founded+'s').join(' / '))
 })
}
