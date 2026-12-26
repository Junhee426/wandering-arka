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
import {institute,benefits,apprentice,inventions,researchPower,samples,donate} from './research.js';

const obstacles=[],reserved=plots.flat();
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
const count=obstacles.length;
obstacles.push(...reserved.map(([x,z])=>({x,z,r:1.69})));
const nav=territory(obstacles);
obstacles.splice(count,reserved.length);

function run(s,legacy=false){
 const residents=colony(s,nav),e=s.industry,towns=enableGrowth(e);
 const city=district(new Scene(),towns,[...obstacles],residents.bots,nodes);
 const network=league(s),alerts=[];
 const lab=legacy?null:institute(s,knows,(i,name)=>alerts.push({i,name}));
 function tick(){
   if(residents.step(city.step(s.life.elapsed<2.2,.1))){
     advance(e);
     city.sync()
   }
   network.step();
   lab?.step()
 }
 return {s,lab,tick,alerts}
}

// Let the real robots do all mining, building, shipping and research.
function until(world,ready,limit=1000){
 for(let i=0;i<limit&&!ready();i++)world.tick();
 assert.ok(ready(),'simulation did not reach expected state at '+world.s.life.time+'s')
}
function reopen(s){
 const save=JSON.stringify(s),copy=run(restore(save));
 assert.ok(JSON.stringify(copy.s)===save,'restore altered the simulation at '+s.life.time+'s');
 return copy
}
const sum=a=>a.reduce((n,x)=>n+x,0);
function accounting(s){
 const {towns,routes,flights}=s.league;
 for(const [i,t] of towns.entries()){
   if(!t||t.kind<0)continue;
   const r=s.research.towns[i],k=t.kind;
   const outbound=2*(sum(routes[i])+flights.filter(f=>f.a===i||f.b===i).length);
   const construction=[0,4,9,15][t.level]+4*t.pledged+(t.project?.cost[k]||0);
   const trials=r.history.length+r.work.filter(Boolean).length;
   assert.equal(t.used[k],construction+trials,'one local item per started trial, including paused ones');
   assert.equal(t.made,t.stock[k]+t.used[k]+outbound);
   for(const [j,peer] of towns.entries()){
     if(j===i||!peer||peer.kind<0)continue;
     assert.equal(t.stock[peer.kind]+t.used[peer.kind],2*routes[i][j])
   }
   for(const [field,rank] of r.ranks.entries()){
     if(rank||r.work[field])assert.ok(knows(s.league,i,field));
     if(field!==k&&(rank||r.work[field]))assert.ok(r.rank>=1);
     if(rank===3||rank===2&&r.work[field])assert.ok(s.league.beacons>0)
   }
 }
}

test('four autonomous specialties complete 24 trials, teach newborns and train existing apprentices',()=>{
 const {s,tick,alerts,lab}=run(fresh(1000)),l=s.league,labs=s.research.towns;
 const atBirth=[[],[]];
 let childSave=false,campSave=false;
 for(let frame=0;frame<8000;frame++){
   tick();
   for(const [i,r] of labs.entries()){
     const t=l.towns[i];
     assert.equal(r.path,t?.kind>=0?t.kind:null);
     if(i>=2){
       if(t&&!campSave){reopen(s);campSave=true}
       continue
     }
     const district=s.industry.growth[i];
     assert.equal(r.students.length,district.children.length);
     for(const [j,a] of r.students.entries()){
       if(atBirth[i][j]===undefined){
         const b=district.children[j];
         assert.equal(b.born,s.industry.round);
         const school=district.buildings.some(p=>p.type==='school');
         const mentor=b.mentor>=10?r.students[b.mentor-10].known:0;
         assert.equal(a.atBirth,school?r.rank:mentor);
         atBirth[i][j]=a.atBirth;
         if(a.atBirth&&!childSave){reopen(s);childSave=true}
       }
       assert.equal(a.atBirth,atBirth[i][j]);
       assert.ok(a.known>=a.atBirth&&a.known<=r.rank)
     }
   }
   if(frame%10===0)accounting(s)
 }
 assert.ok(childSave&&campSave);
 assert.deepEqual(labs.map(r=>r.path).sort(),[0,1,2,3]);
 assert.ok(l.beacons>0);
 assert.equal(alerts.length,24);
 for(const [i,r] of labs.entries()){
   assert.equal(r.rank,3);
   assert.deepEqual(r.ranks,r.ranks.map((_,k)=>k===r.path?3:1));
   assert.equal(r.history.length,6);
   assert.deepEqual(alerts.filter(a=>a.i===i).map(a=>a.name),r.history.map(h=>inventions[h.k][h.n-1]));
   assert.ok(lab.choices(i).options.every(o=>o.progress===1&&o.reason));
   assert.equal(lab.choices(i).next,undefined);
   assert.deepEqual(benefits(r),{production:r.path===0?24:8,assembly:r.path===1?3:1,
     power:r.path===2?9:3,optics:r.path===3?3:1});
   if(i<2){
     assert.ok(r.students.some(a=>a.atBirth===0));
     assert.ok(r.students.some(a=>a.atBirth>0));
     assert.ok(r.students.every(a=>a.known===3));
     assert.ok(apprentice(s,i,r.path).boost>=14)
   }else assert.equal(apprentice(s,i,r.path).boost,15)
 }
 assert.equal(researchPower(s),18);

 // Replay the same mature settlement without the completed inventions.
 // Verify actual factory, assembly and travel speeds, not just bonus labels.
 const plain=restore(JSON.stringify(s));
 delete plain.research;
 const baseline=run(plain,true),advanced=reopen(s),start=l.last;
 const [base,boost]=[plain.league,advanced.s.league];
 until(baseline,()=>base.last>start);
 until(advanced,()=>boost.last>start);
 const output=t=>t.made*1000+t.progress;
 assert.ok(boost.towns.some((t,i)=>output(t)>output(base.towns[i])));
 assert.ok(boost.towns.some((t,i)=>t.project&&base.towns[i].project&&t.project.done>base.towns[i].project.done));
 function trip(world){
   const flight=()=>world.s.league.flights.find(f=>f.a===2&&f.b===3&&f.start>start);
   until(world,flight);
   return flight().end-flight().start
 }
 assert.ok(trip(advanced)<trip(baseline))
});

test('v0.6 settlements retain stock and residents, and isolated labs cannot learn foreign techniques',()=>{
 const old=run(fresh(1000),true);
 old.s.league.enabled=false;
 until(old,()=>old.s.league.towns.every(t=>t?.level),5500);
 // v0.6 children had only a combined inherited list.
 for(const t of old.s.industry.growth)for(const b of t.children){
   delete b.mentorGen;delete b.mentorKnowledge;delete b.libraryKnowledge
 }
 const world=run(restore(JSON.stringify(old.s))),{s,lab}=world;
 const {research,...rest}=s;
 assert.deepEqual(rest,old.s);
 assert.ok(research.towns.every(r=>!r.rank&&r.students.every(a=>!a.atBirth&&!a.known)));
 for(const [i,r] of research.towns.entries())lab.prioritize(i,(r.path+1)%4);
 until(world,()=>research.towns.every(r=>r.rank===1),1500);
 const end=s.league.last+60;
 until(world,()=>s.league.last>=end);
 assert.equal(s.league.completed,0);
 for(const [i,r] of research.towns.entries()){
   assert.equal(r.history.length,1);
   assert.equal(r.history[0].k,r.path);
   assert.ok(!r.work.some(Boolean));
   assert.ok(lab.choices(i).options.every(o=>o.reason));
   if(i<2)assert.ok(r.students.every(a=>!a.atBirth&&a.known===1))
 }
 accounting(s);
 const resumed=reopen(s);
 resumed.s.league.enabled=true;
 until(resumed,()=>resumed.s.research.towns.some(r=>r.history.length>1),2400);
 accounting(resumed.s)
});

test('changing priorities pauses and resumes the original paid trial across a save',()=>{
 const world=run(fresh(1000)),{s,lab}=world;
 const i=2,r=s.research.towns[i];
 until(world,()=>{
   const t=s.league.towns[i];
   if(!t?.level||!r.work.some(Boolean))return false;
   const {options,reserve}=lab.choices(i);
   return t.stock[t.kind]>reserve&&options.some(o=>!o.reason&&!r.work[o.k])
 },6500);
 const first=r.work.findIndex(Boolean),progress=r.work[first];
 const other=lab.choices(i).options.find(o=>!o.reason&&!r.work[o.k]).k;
 lab.prioritize(i,other);
 assert.equal(lab.choices(i).next.k,other);
 until(world,()=>r.work[other]>0);
 assert.equal(r.work[first],progress);
 accounting(s);
 const resumed=reopen(s),copy=resumed.s.research.towns[i],paused=copy.work[other];
 assert.equal(copy.priority,other);
 const rank=copy.ranks[first];
 resumed.lab.prioritize(i,first);
 until(resumed,()=>copy.ranks[first]>rank);
 assert.equal(copy.work[other],paused);
 resumed.lab.prioritize(i,-1);
 until(resumed,()=>copy.work[other]===0);
 accounting(resumed.s)
});

test('one ice sample funds one settlement and damaged research cannot refund it or erase other work',()=>{
 const world=run(fresh(1000)),{s}=world,record={samples:1};
 assert.equal(donate(s,record,2),false);
 assert.equal(donate(s,{samples:0},0),false);
 assert.equal(samples(s,record),1);
 assert.ok(donate(s,record,0));
 assert.equal(samples(s,record),0);
 assert.equal(donate(s,record,1),false);
 record.samples++;
 assert.equal(donate(s,record,0),false);
 assert.equal(samples(s,record),1);
 assert.equal(researchPower(s),5);
 assert.equal(benefits(s.research.towns[0]).production,12);
 until(world,()=>s.research.towns.slice(0,2).every(r=>r.rank),1800);
 const copy=reopen(s).s;
 assert.equal(samples(copy,record),1);
 copy.research.towns[0].history[0].n=99;
 const repaired=run(restore(JSON.stringify(copy))).s;
 assert.deepEqual(repaired.league,s.league);
 assert.deepEqual(repaired.research.towns.slice(1),s.research.towns.slice(1));
 assert.equal(repaired.research.towns[0].rank,0);
 assert.ok(repaired.research.towns[0].ice);
 assert.equal(samples(repaired,record),1)
});

if(process.env.ARKA_SWEEP==='1')for(let seed=1000;seed<=1011;seed++){
 test('research and industrial growth coexist without intervention, seed '+seed,t=>{
   const s=fresh(seed);
   s.linked=Boolean(seed%2);
   const world=run(s);
   until(world,()=>s.league.beacons>0,11000);
   const first=s.league.last;
   until(world,()=>world.alerts.length===24,11000-Math.floor(s.life.time*10));
   t.diagnostic('research seed '+seed+' · first relay '+first+'s · all trials '+s.league.last+'s');
   accounting(s);
   reopen(s)
 })
}
