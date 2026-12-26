import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group} from './three.js';
import {makeWorld,pos,up,ground} from './world.js?v=03';
import {makeCity} from './city.js';
import {fresh,restore,groups,local} from './v02/language.js?v=022';
import {costs} from './economy.js';
import {valley,docks} from './valley.js';
import {frontier} from './ridge.js';
import {assigned} from './settlements.js';
import {colony} from './colonists.js';

const obstacles=[];
makeWorld(new Scene(),obstacles);
makeCity({group:new Group(),pos,up,ground,obstacles});
const oldMap=valley(obstacles.slice()),nav=frontier(obstacles);
const at=(b,[x,z])=>Math.hypot(b.x-x,b.z-z)<.09;
const advance=(c,n)=>{while(n-->0)c.step()};
const read=s=>restore(JSON.stringify(s));

function replay(s,n){
  const copy=read(s),c=colony(copy,nav);
  assert.deepEqual(copy,s,'loading must preserve pending roles, stock and progress');
  advance(c,n);
  return copy
}

test('a v0.4 carrier keeps its cargo, experience and past trade partners on entering the frontier',()=>{
  const old=fresh(174);
  const v4=colony(old,oldMap);
  advance(v4,750);
  const loaded=()=>v4.bots.find(b=>b.state==='deliver'&&b.path.length);
  for(let i=0;i<300&&!loaded();i++)v4.step();
  const prior=loaded();
  assert.ok(prior&&prior.units>0);
  assert.equal(old.life.version,4);
  const s=read(old),c=colony(s,nav),b=c.bots[prior.id];
  assert.equal(s.life.version,5);
  assert.deepEqual(s.industry,old.industry);
  assert.deepEqual(s.robots,old.robots);
  assert.deepEqual(s.turns,old.turns);
  assert.deepEqual(s.pioneers.camps,[null,null]);
  const worker=s.industry.workers.find(w=>w.trades>0);
  assert.ok(worker,'the v0.4 fixture must have a real trade history');
  const id=s.industry.workers.indexOf(worker),peer=worker.partners.findIndex(n=>n>0);
  assert.equal(c.pioneers.ties.stats(id,peer).trades,worker.partners[peer]);
  for(const field of ['energy','state','slot','load','units','memory','road','visits','end']){
    assert.deepEqual(b[field],prior[field])
  }
  const item=b.load,w=s.industry.workers[b.id],received=w.made[item];
  for(let i=0;i<250&&b.units;i++)c.step();
  assert.equal(b.units,0);
  assert.ok(at(b,docks[local(b.id)][prior.slot]));
  assert.equal(w.made[item],received+prior.units)
});

test('only a nearby, eligible donor can lend charge; energy, cooldown and directional trust survive reload',()=>{
  const s=fresh(88),c=colony(s,nav),{aid,ties,data}=c.pioneers;
  const [a,b]=[c.bots[7],c.bots[8]];
  for(const body of c.bots)body.energy=53;
  Object.assign(a,{energy:80,x:0,z:22});
  Object.assign(b,{energy:12,x:8,z:24});
  const total=()=>c.bots.reduce((n,r)=>n+r.energy,0);
  const before=total();
  aid();
  assert.equal(b.energy,12);
  [b.x,b.z]=[.2,22];
  a.energy=65;aid();
  assert.equal(b.energy,12);
  a.energy=80;aid();
  assert.equal(total(),before);
  assert.equal(a.energy,70);
  assert.equal(b.energy,22);
  assert.equal(data.aid[0],1);
  assert.equal(data.saved,10);
  assert.ok(ties.trust(b.id,a.id)>ties.trust(a.id,b.id));
  const copy=read(s),restored=colony(copy,nav);
  restored.pioneers.aid();
  assert.deepEqual(copy,s,'neither side may repeat the transfer during cooldown')
});

test('two autonomous trios pick up cells, build only on site, rotate keepers and pay once per facility',()=>{
  const s=fresh(1002);s.linked=true;
  const c=colony(s,nav),p=s.pioneers,bots=c.bots;
  const trips=new Set(),landed=new Set(),owners=[new Set(),new Set()];
  let lastRound=0,overlap=0,launched=false,building=false,established=false;
  const checkpoints=new Map();
  for(let i=0;i<6000;i++){
    const was=bots.map(b=>b.state),progress=p.camps.map(x=>x?.progress??0);
    if(c.step())lastRound=i;
    assert.ok(i-lastRound<400,'communication must not stall while a colony is away');
    const onDuty=new Set(s.turns.flatMap(q=>[q.receiver,q.speaker,q.observer]));
    for(const b of bots){
      assert.ok(b.energy>=0&&b.energy<=100);
      if(!assigned(b))continue;
      assert.ok(!onDuty.has(b.id)&&!b.units,'settlers cannot be reassigned mid-journey');
      if(i===lastRound)overlap++;
      const t=local(b.id),team=p.teams[t],slot=team.indexOf(b.id);
      assert.ok(slot>=0);
      const site=nav.plots[p.camps[t].plot];
      if(b.state==='pioneer'&&was[b.id]==='outfit'){
        assert.ok(at(b,docks[t][slot]),'construction cargo must come from the workshop');
        trips.add(b.id)
      }
      if(b.state==='construct'){
        assert.ok(trips.has(b.id)&&at(b,site.pads[slot]));
        landed.add(b.id)
      }
      if(b.state==='keeper'){
        assert.ok(at(b,site.pads[slot]));
        owners[t].add(b.id)
      }
    }
    for(const t of [0,1]){
      const town=s.industry.towns[t],camp=p.camps[t],crew=p.teams[t];
      const outlay=camp?(camp.level===2?14:6):0;
      assert.equal(town.expansion||0,outlay);
      assert.equal(town.spent,costs.slice(0,town.level).reduce((n,cost)=>n+cost,outlay));
      assert.equal(town.bank+town.spent,town.cells);
      if(!camp)continue;
      const site=nav.plots[camp.plot];
      assert.equal(site.town,t);
      assert.ok(crew.some(id=>bots[id].memory[site.landmark]));
      assert.ok(crew.every(id=>groups[t].includes(id)));
      if(camp.progress>progress[t]){
        assert.ok(crew.every((id,k)=>landed.has(id)&&at(bots[id],site.pads[k])));
      }
      if(camp.level){
        assert.equal(camp.progress,1);
        assert.equal(bots[camp.keeper].state,'keeper');
        assert.equal(crew.filter(id=>bots[id].state==='keeper').length,1)
      }
      if(camp.level===2)assert.ok(camp.shifts>=2&&town.level===3)
    }
    // Compare future decisions in addition to checking the instant of reload.
    if(checkpoints.has(i)){
      assert.deepEqual(s,checkpoints.get(i));
      checkpoints.delete(i)
    }
    if(!launched&&bots.some(b=>b.state==='pioneer'&&b.path.length)){
      checkpoints.set(i+57,replay(s,57));launched=true
    }
    if(!building&&p.camps.some(x=>x&&x.progress>.3&&x.progress<1)){
      checkpoints.set(i+97,replay(s,97));building=true;
      // An interrupted crew cannot build remotely, even if all three
      // residents still report the same task and their timers have expired.
      const copy=read(s),halted=colony(copy,nav),data=copy.pioneers;
      const town=data.camps.findIndex(x=>x&&x.progress>.3&&x.progress<1);
      const site=data.camps[town],amount=site.progress;
      const absent=halted.bots[data.teams[town][0]];
      [absent.x,absent.z]=docks[town][0];
      halted.pioneers.tick();
      assert.equal(site.progress,amount)
    }
    if(!established&&p.camps.every(x=>x?.level)){
      checkpoints.set(i+305,replay(s,305));established=true
    }
    if(p.camps.every(x=>x?.level===2)&&!checkpoints.size)break
  }
  assert.equal(bots.length,20);
  assert.ok(launched&&building&&established&&overlap>0);
  assert.equal(trips.size,6);
  assert.equal(landed.size,6);
  assert.ok(p.camps.every(x=>x?.level===2));
  assert.ok(owners.every(g=>g.size===3));
  assert.deepEqual(replay(s,0),s);
  assert.ok(p.logs.every(a=>a.length<=32))
});

test('withholding a permit blocks land use and spending in just that village, and can be reversed',()=>{
  const s=fresh(1003),c=colony(s,nav),p=s.pioneers;
  p.allowed[0]=false;
  for(let i=0;i<4000;i++){
    c.step();
    assert.equal(p.camps[0],null);
    assert.equal(s.industry.towns[0].expansion||0,0);
    if(p.camps[1]?.level&&p.teams[0]&&s.industry.towns[0].bank>=6&&c.pioneers.surveyed(0).length)break
  }
  assert.ok(p.camps[1]?.level);
  assert.ok(p.teams[0]&&c.pioneers.surveyed(0).length);
  const copy=read(s),after=colony(copy,nav),data=copy.pioneers;
  assert.equal(data.allowed[0],false);
  data.allowed[0]=true;
  const round=copy.round;
  for(let i=0;i<2300&&!data.camps[0]?.level;i++)after.step();
  assert.ok(copy.round>round);
  assert.ok(data.camps[0]?.level);
  assert.deepEqual(data.teams[0],p.teams[0]);
  assert.equal(copy.industry.towns[0].expansion,6)
});
