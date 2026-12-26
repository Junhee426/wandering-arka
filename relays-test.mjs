import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from './three.js';
import {relays} from './relays.js';
import {extraPower} from './league.js';
import {R} from './world.js?v=05';

test('the six relay slots use the world clock, keep constant spacing, and survive maintenance',()=>{
 const scene=new Scene(),draw=relays(scene),l={time:0,beacons:0,towns:[null,null,null,null]};
 const orbit=scene.getObjectByName('Village relay orbit');
 const positions=()=>{
   scene.updateMatrixWorld();
   const frames=orbit.children.find(o=>o.isGroup);
   return frames.children.filter(frame=>frame.visible).map(frame=>frame.children[0].getWorldPosition(new Vector3()))
 };
 draw(1,0,l,true);
 assert.ok(orbit.visible);
 assert.equal(positions().length,0);
 assert.equal(extraPower(l),0);
 for(const n of [1,2,3,4,5,6,7,54]){
   l.beacons=n;draw(1,0,l,true);
   const active=Math.min(n,6),now=positions();
   assert.equal(now.length,active);
   assert.equal(extraPower(l),8+2*active);
   for(const [i,x] of now.entries()){
     assert.ok(Math.abs(x.length()-R-48)<1e-6);
     if(active>1)assert.ok(Math.abs(x.angleTo(now[(i+1)%active])-2*Math.PI/active)<1e-6)
   }
   draw(22,0,l,true);
   assert.deepEqual(positions(),now);
   l.time+=4;
   draw(22,0,l,true);
   assert.ok(positions()[0].distanceTo(now[0])>1);
 }
 draw(23,0,l,false);
 assert.equal(orbit.visible,false);
 draw(23,2,l,false);
 assert.equal(orbit.visible,true)
});
