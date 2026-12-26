import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accords,validAccords,unionName} from './accords.js';

// Small fixtures isolate diplomatic freight from founding ships. The
// integration suite also exercises it with the complete world economy.
const port=(id,parent,biome,level=8)=>({
  id,parent,biome,level,seed:0,lesson:parent?parent-1:-1,depth:parent?2:1,
  ore:48,sent:0,imports:0,consumed:0,ship:{flight:null}
});
function isolated(state={net:{worlds:[null,port(1,0,0,0),port(2,0,1,0),port(3,1,2),port(4,2,3)]},v:{last:0,enabled:true}}){
  const {net,v}=state;
  assert.ok(validAccords(net,v));
  const {step,stats}=accords(net,v,m=>m.ore,(m,n)=>{assert.ok(m.ore>=n+16);m.ore-=n});
  const tick=(count=1)=>{
    while(count--){
      v.last++;step();
      assert.ok(validAccords(net,v),'save must reload on second '+v.last);
      const worlds=net.worlds.slice(1);
      const transit=worlds.reduce((n,m)=>n+m.sent-m.imports-m.consumed,0);
      assert.equal(transit,net.accords.routes.filter(r=>r.flight).length*6)
    }
  };
  return {net,v,stats,tick,c:net.accords,w:net.worlds}
}

test('trade waits for complementary foreign ports and never reserves the same surplus twice',()=>{
  const {c,w,tick,v}=isolated();
  w[1].level=w[2].level=8;
  w[3].level=3;w[4].ore=18;
  tick(12);assert.equal(c.routes.length,0,'no second Rubel–Sera line');
  w[1].level=w[2].level=0;w[3].level=8;w[4].ore=19;
  w[4].biome=w[3].biome;
  tick(12);assert.equal(c.routes.length,0);
  w[4].biome=3;
  w.push(port(5,1,4));v.enabled=false;
  tick(12);assert.equal(c.routes.length,0);
  v.enabled=true;tick(12);
  assert.equal(c.routes.length,1);
  assert.equal(w[4].ore,16);
  assert.equal(w[4].imports,0);
  assert.equal(w[4].sent,3);
  assert.ok(c.routes[0].a===3||c.routes[0].a===5)
});

test('an outstanding contract survives a pause and reload, then both labs and three trades earn accession',()=>{
  const g=isolated();
  g.w[4].level=6;g.tick(12);g.v.enabled=false;g.tick(8);
  const {net,v,w,c,tick,stats}=isolated(structuredClone({net:g.net,v:g.v}));
  const r=c.routes[0],a=w[3],b=w[4];
  tick(r.flight.end-v.last-1);
  assert.equal(a.imports+b.imports,0);
  tick(120);assert.equal(stats.deliveries,1);
  assert.equal(a.imports,3);assert.equal(b.imports,3);
  assert.equal(a.sent,3);assert.equal(b.sent,3);
  assert.equal(r.flight,null);
  v.enabled=true;tick(25);
  assert.equal(r.trips,2);assert.equal(stats.shares,0);
  b.level=7;tick();
  assert.equal(r.sharedAt,v.last);
  assert.equal(a.learned,(1<<1)|(1<<3));
  assert.equal(b.learned,(1<<0)|(1<<2));
  assert.equal(stats.shares,4);assert.equal(a.alliance,0);
  tick(55);
  assert.equal(r.trips,3);
  assert.equal(a.alliance,b.alliance);
  assert.equal(a.joined,b.joined);
  assert.equal(stats.members,2);assert.equal(stats.alliances,1);
  tick(32);
  assert.equal(r.flight,null,'reserve the next berth for local ships');
  tick(120);
  assert.equal(r.flight.end-r.flight.start,Math.ceil(.75*r.travel));
  tick(200);assert.equal(r.trips,4,'full warehouses defer further departures');
  assert.deepEqual(isolated(structuredClone({net,v})).stats,stats);
  assert.notEqual(unionName(a.alliance),unionName(a.alliance+12))
});

test('a new signatory contributes to the alliance archive and malformed routes are rejected',()=>{
  const {w,net,v,c,tick,stats}=isolated();
  tick(168);
  assert.equal(stats.alliances,1);
  w.push(port(5,2,5));
  tick(168);
  assert.equal(c.routes.length,2);
  assert.equal(stats.members,3);
  assert.equal(stats.alliances,1);
  assert.equal(w[5].alliance,w[3].alliance);
  assert.ok(w[5].joined>w[3].joined);
  assert.ok(w[4].learned&(1<<5));
  assert.ok(w[5].learned&(1<<3));
  const changes=[
    x=>x.accords.routes.push(x.accords.routes[0]),
    x=>x.accords.routes[0].b=3,
    x=>x.accords.routes[0].trips+=900,
    x=>x.worlds[4].learned=64,
    x=>x.worlds[3].root=2,
    x=>x.worlds[3].joined=v.last+1,
    x=>x.worlds[5].alliance=2
  ];
  for(const change of changes){
    const copy=structuredClone(net);change(copy);
    assert.equal(validAccords(copy,v),false)
  }
});

test('two federations exchange discoveries on independent routes without merging',()=>{
  const {w,c,stats,tick}=isolated();
  w.push(port(5,1,4),port(6,2,5));
  tick(168);
  assert.equal(stats.alliances,2);
  assert.equal(stats.members,4);
  const first=w[3].alliance,second=w[5].alliance;
  assert.notEqual(first,second);
  w.push(port(7,2,4),port(8,1,3));
  tick(168);
  assert.equal(stats.members,6);
  assert.equal(w[7].alliance,first);
  assert.equal(w[8].alliance,second);
  assert.equal(w[3].learned&(1<<5),0);
  assert.equal(w[6].learned&(1<<2),0);
  tick(180);
  assert.equal(stats.alliances,2);
  assert.equal(stats.members,6);
  assert.ok(c.routes.some(r=>w[r.a].alliance!==w[r.b].alliance&&r.shared));
  assert.ok(w[3].learned&(1<<5));
  assert.ok(w[6].learned&(1<<2));
  for(const m of w.slice(3)){
    assert.equal(m.learned|(1<<m.biome)|(1<<m.lesson),63)
  }
});
