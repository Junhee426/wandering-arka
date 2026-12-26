import test from 'node:test';
import assert from 'node:assert/strict';
import {chart} from './galactic-history.js';

const world=(id,parent,depth,root,discovered,landing,settled,joined)=>({
 id,parent,depth,root,discovered,landing,settled,joined,departure:landing-30,eta:landing,
 level:8,yardAt:settled+45,biome:id-1,alliance:joined?1:0,goodsAt:settled-4
});
function example(){
 const worlds=[null,world(1,0,1,1,0,50,100,0),world(2,0,1,2,0,60,110,450),
   world(3,1,2,1,200,230,280,450)];
 worlds[3].ship={at:3,travel:40,flight:{start:490,qty:3}};
 const routes=[{a:3,b:2,opened:330,shared:true,sharedAt:390,flight:{start:490,end:510}}];
 return {sites:[{},{}],ships:[],network:{worlds,direct:160,accords:{routes}}}
}

test('galaxy history reveals discoveries, settlements, trade, knowledge and membership only when earned',()=>{
 const v=example(),prior=JSON.stringify(v);
 const at=t=>chart(v,500,t);
 assert.equal(at(0).settled,0);
 assert.equal(at(199).worlds.length,3);
 assert.equal(at(199).trade,3);
 assert.equal(at(215).links.find(r=>r.b===3).progress,.5);
 assert.equal(at(229).worlds[3].landed,false);
 assert.equal(at(230).worlds[3].landed,true);
 assert.equal(at(279).depth,1);
 assert.equal(at(280).depth,2);
 assert.equal(at(280).settled,3);
 assert.equal(at(329).cross,0);
 assert.equal(at(330).cross,1);
 assert.equal(at(389).shared,0);
 assert.equal(at(390).shared,1);
 assert.equal(at(449).alliances,0);
 assert.equal(at(450).alliances,1);
 assert.equal(at(450).members,2);
 assert.equal(at(450).links.at(-1).allied,true);
 assert.equal(at(150).settled,2);
 assert.equal(JSON.stringify(v),prior,'seeking changes neither stock nor the live record')
});
test('only live cargo moves both ways and the family freighter is shown returning',()=>{
 const v=example(),live=chart(v,500);
 assert.equal(live.links.at(-1).progress,.5);
 assert.equal(live.links.at(-1).progressBack,.5);
 assert.equal(live.links.find(r=>r.b===3).progress,.75);
 assert.equal(live.trade,5);
 assert.ok(chart(v,500,499).links.every(l=>l.progress==null&&l.progressBack==null))
});
