import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,finish,broadcast,restore} from './v02/language.js?v=022';
import {market,deliver,exchange,resetWorker} from './market.js';
import {createBonds} from './bonds.js';

function start(){
 const s=fresh(78);
 s.industry=market(null,null,93);
 return {s,b:createBonds(s)}
}
function call(s,b,ok,manual=false){
 // Keep each signal pair fixed so the effect of a single failure is visible.
 const q=s.turns[0];
 if(manual)broadcast(s,0,1);
 q.target=(q.guess+Number(!ok))%3;
 finish(s,[[0,6,10],[3,13,17]]);
 exchange(s.industry);
 b.round()
}

test('a missed signal makes the pair more familiar but less trusting; a manual call earns no speaker credit',()=>{
 const {s,b}=start();
 assert.deepEqual(b.friends(0),[]);
 call(s,b,true);
 assert.deepEqual(b.friends(0),[6]);
 assert.deepEqual(b.friends(10),[]);
 assert.equal(b.trust(0,6),18);
 assert.equal(b.affinity(0,6),16);
 const prior=b.salience(0,6);
 call(s,b,false);
 assert.equal(b.trust(6,0),5);
 assert.equal(b.affinity(0,6),20);
 assert.ok(b.salience(0,6)<prior);
 call(s,b,true,true);
 assert.deepEqual(b.stats(0,6),{wins:1,misses:1,trades:0,given:0,received:0});
 assert.equal(b.trust(0,6),5);
 assert.equal(b.affinity(0,6),20);
 b.round();
 assert.equal(b.trust(0,6),5)
});

test('an energy gift raises confidence in the donor; friendship and trust remain bounded in both directions',()=>{
 const {b}=start();
 b.help(2,0);
 b.help(0,7);
 assert.equal(b.trust(0,2),32);
 assert.equal(b.trust(2,0),14);
 assert.equal(b.affinity(2,0),b.affinity(0,2));
 assert.equal(b.stats(0,2).received,1);
 assert.equal(b.stats(2,0).given,1);
 assert.deepEqual(b.friends(0),[2,7]);
 for(let i=0;i<30;i++)b.help(0,2);
 assert.equal(b.trust(0,2),100);
 assert.equal(b.trust(2,0),100);
 assert.equal(b.affinity(2,0),100);
 assert.equal(b.salience(0,2),1);
 assert.equal(b.stats(2,0).received,30);
 b.help(0,0);
 assert.equal(b.salience(0,0),0)
});

test('a founding trio needs two trusted links, four cooperative events and three eligible locals',()=>{
 const {s,b}=start();
 for(let i=0;i<8;i++)b.help(3,0);
 for(let i=0;i<14;i++)call(s,b,false);
 assert.equal(b.team(0),null);
 assert.equal(b.team(1),null);
 assert.ok(b.friends(0).includes(3));
 assert.equal(b.salience(0,6),0);
 b.help(0,2);b.help(2,0);b.help(8,0);
 assert.equal(b.team(0),null);
 b.help(8,0);
 assert.deepEqual(b.team(0),[0,2,8]);
 assert.equal(b.team(0,id=>id!==8),null);
 for(let i=0;i<7;i++)b.help(7,0);
 assert.ok(b.team(0).includes(7));
 assert.deepEqual(b.team(0,id=>id!==7),[0,2,8]);
 b.reset(0);
 assert.deepEqual(b.friends(0),[]);
 assert.equal(b.team(0),null);
 assert.equal(b.trust(2,0),0);
 assert.equal(b.affinity(0,3),0)
});

test('v0.4 trades migrate once; reload never replays the pending swap or old generations’ ties',()=>{
 const s=fresh(104);
 const e=s.industry=market(null,null,86);
 for(let i=0;i<4;i++){
   deliver(e,7,0,2);deliver(e,11,1,2);
   finish(s);exchange(e);
 }
 const b=createBonds(s);
 assert.equal(b.stats(7,11).trades,4);
 assert.equal(b.trust(7,11),96);
 b.round();
 assert.equal(b.stats(11,7).trades,4);
 b.help(11,7);
 const copy=restore(JSON.stringify(s)),r=createBonds(copy);
 r.round();
 assert.deepEqual(s,copy);
 assert.deepEqual(r.stats(7,11),b.stats(7,11));
 resetWorker(copy.industry,7);r.reset(7);
 const next=createBonds(restore(JSON.stringify(copy)));
 assert.deepEqual(next.friends(7),[]);
 assert.equal(next.affinity(11,7),0);
 assert.equal(next.trust(7,11),0)
});

test('a completed barter is counted once and malformed relationship data rebuilds from confirmed trades alone',()=>{
 const {s,b}=start();
 deliver(s.industry,7,0,2);deliver(s.industry,11,1,2);
 call(s,b,false);
 assert.equal(b.stats(7,11).trades,1);
 assert.equal(b.trust(7,11),24);
 b.round();
 assert.equal(b.stats(7,11).trades,1);
 b.help(11,0);
 for(const change of [d=>d.pairs['7:11'].affinity=101,d=>d.pairs['7:11'].trades=-1,
    d=>d.pairs['11:7']=d.pairs['7:11'],d=>d.lastRound++,d=>d.pairs=null]){
   const copy=structuredClone(s);
   change(copy.bonds);
   const restored=createBonds(copy);
   assert.equal(restored.trust(7,11),24);
   assert.equal(restored.affinity(0,11),0)
 }
});
