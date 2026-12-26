import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,restore,groups} from './v02/language.js?v=022';
import {valley} from './valley.js';
import {colony} from './colonists.js?v=070';
import {deliver,exchange,market,resetWorker} from './market.js?v=070';
import {advance,enableGrowth,techniques,workerTraits} from './growth.js?v=070';

const nav=valley([]);
function village(saved){
 const s=saved?restore(JSON.stringify(saved)):fresh(42);
 const sim=colony(s,nav),e=s.industry,t=enableGrowth(e)[0],id=s.turns[0].receiver;
 return {s,sim,e,t,id,w:e.workers[id]}
}
function pairs(e,id,n){
 for(let j=0;j<n;j++)for(const ore of [0,1])deliver(e,id,ore,1)
}
function days(e,n){
 for(let j=0;j<n;j++){exchange(e);advance(e)}
}
// The retiring robot mastered all techniques. Its neighbours have each
// assembled just one cell. The factory is a single shift from its first birth.
function assembly(){
 const v=village(),{e,t,id}=v;
 pairs(e,id,18);
 days(e,2);
 for(const other of groups[0])if(other!==id)pairs(e,other,1);
 days(e,5);
 assert.equal(t.project.type,'robot');
 assert.ok(t.project.progress>.8);
 return v
}

test('turnover immediately before birth keeps the inventory but removes the old teacher',()=>{
 const {s,e,id,t,w,sim}=assembly();
 const before=village(s);
 days(before.e,1);
 assert.deepEqual(before.t.children[0].mentorKnowledge,techniques);
 assert.equal(before.t.children[0].learned[2],.58*(18*.04));
 const balances=structuredClone([e.towns,e.harvested,w.made,w.cells,w.stock,t]);
 sim.turnover(0);
 assert.deepEqual([e.towns,e.harvested,w.made,w.cells,w.stock,t],balances);
 assert.deepEqual(workerTraits(w),{gen:2,born:e.round,skill:[0,0,0],knowledge:[]});
 const after=village(s);
 days(after.e,1);
 assert.deepEqual(after.t.children[0].inherited,[]);
 assert.equal(after.t.children[0].learned[2],.58*.04);
 // Even a fast learner needs four rounds before becoming a mentor.
 pairs(e,id,15);
 assert.deepEqual(workerTraits(w).knowledge,techniques);
 days(e,1);
 const pupil=t.children[0];
 assert.notEqual(groups[0][pupil.mentor],id);
 assert.deepEqual(pupil.inherited,[]);
 assert.equal(pupil.learned[2],.58*.04);
 assert.deepEqual(village(s).e,e)
});

test('each generation earns its own mastery and a later birth separates library and mentor contributions',()=>{
 let {s,sim,e,id,t,w}=village();
 pairs(e,id,49);
 days(e,8);
 sim.turnover(0);
 pairs(e,id,7);
 assert.deepEqual(workerTraits(w).knowledge,[]);
 pairs(e,id,1);
 assert.deepEqual(workerTraits(w).knowledge,techniques.slice(0,2));
 days(e,3);
 ({s,sim,e,id,t,w}=village(s));
 days(e,1);
 const first=t.children[0];
 assert.equal(first.born-w.succession.born,4);
 assert.equal(groups[0][first.mentor],id);
 assert.equal(first.mentorGen,2);
 assert.equal(first.gen,3);
 assert.equal(first.learned[2],.58*(8*.04));
 assert.deepEqual(first.mentorKnowledge,techniques.slice(0,2));
 assert.deepEqual(first.libraryKnowledge,[]);
 days(e,5);
 assert.deepEqual(t.library,techniques.slice(0,2));
 pairs(e,id,7);
 days(e,1);
 assert.deepEqual(t.library,techniques);
 sim.turnover(0);
 assert.equal(workerTraits(w).gen,3);
 assert.deepEqual(workerTraits(w).knowledge,[]);
 assert.equal(first.mentorGen,2);
 days(e,2);
 const second=t.children[1];
 assert.equal(second.mentor,10);
 assert.equal(second.mentorGen,3);
 assert.equal(second.gen,4);
 assert.deepEqual(second.mentorKnowledge,techniques.slice(0,2));
 assert.deepEqual(second.libraryKnowledge,techniques.slice(2));
 assert.deepEqual(second.inherited,techniques);
 assert.deepEqual(village(s).e,e)
});

test('an all-new cohort waits for a qualified teacher without recharging the project',()=>{
 let {e,id}=assembly();
 const start=e.round;
 for(const i of groups[0])resetWorker(e,i);
 const paid=structuredClone([e.towns[0],e.growth[0].used]);
 for(let n=0;n<3;n++){
   days(e,1);
   e=market(JSON.parse(JSON.stringify(e)));
   const t=enableGrowth(e)[0];
   assert.equal(t.children.length,0);
   assert.equal(t.project.progress,.99);
   assert.deepEqual([e.towns[0],t.used],paid)
 }
 days(e,1);
 const t=e.growth[0],pupil=t.children[0];
 assert.equal(pupil.born,start+4);
 assert.equal(pupil.gen,3);
 assert.deepEqual(pupil.inherited,[]);
 assert.deepEqual(pupil.learned,[0,0,0]);
 assert.equal(t.project,null);
 assert.deepEqual([e.towns[0],t.used],paid);
 assert.equal(e.workers[id].cells,18)
});

test('v0.6 saves retain old births, their skills and all balances, with a one-time baseline for replacements',()=>{
 const {e,s,id,sim,t,w}=assembly();
 days(e,1);
 sim.turnover(0);
 pairs(e,id,2);
 const child=t.children[0];
 delete child.mentorGen;delete child.mentorKnowledge;delete child.libraryKnowledge;
 delete w.succession;
 const old=village(s);
 assert.deepEqual(old.t,t);
 assert.deepEqual(old.e.towns,e.towns);
 assert.deepEqual(old.w.skill,w.skill);
 assert.deepEqual(old.w.succession,{gen:2,born:e.round,made:[20,20],cells:20});
 assert.deepEqual(workerTraits(old.w).knowledge,[]);
 pairs(old.e,id,8);
 const saved=village(old.s);
 assert.deepEqual(saved.e,old.e);
 assert.deepEqual(workerTraits(saved.w).knowledge,techniques.slice(0,2));
 // A corrupt baseline is repaired locally, never by wiping the economy.
 saved.w.succession.made[1]=999;
 const repaired=village(saved.s);
 assert.deepEqual(repaired.e.towns,saved.e.towns);
 assert.deepEqual(repaired.e.growth,saved.e.growth);
 assert.deepEqual(repaired.w.succession.made,saved.w.made);
 assert.deepEqual(workerTraits(repaired.w).knowledge,[])
});
