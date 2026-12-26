import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene} from './three.js';
import {ground,makeWorld,pos,up} from './world.js?v=05';
import {makeCity} from './city.js';
import {valley,sites,docks,pits} from './valley.js?v=05';
import {plots,hubs} from './growth.js';
import {districts} from './districts.js';

const reserved=plots.flat(),obstacles=[];
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
const lots=reserved.map(([x,z])=>({x,z,r:1.69}));
obstacles.push(...lots);
const {spots,route}=valley(obstacles);
const stops=[
  ...sites.flatMap(s=>[...s.pads,s.watch,s.post]),
  ...spots.flat().map(p=>[p.x,p.z]),...docks.flat(),...pits.flat()
];

test('all 16 foundations clear existing facilities and one another',()=>{
  assert.equal(lots.length,16);
  for(const p of lots)for(const q of obstacles){
    if(p===q)continue;
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=p.r+q.r,
      'overlapping foundations at '+[p.x,p.z]+' and '+[q.x,q.z]);
  }
});

test('all 1,892 trips and mid-trip reassignments stay clear after both towns fill up',()=>{
  assert.equal(stops.length,44);
  const seen=new Map();
  function check(start,end){
    const path=route(...start,...end);
    assert.deepEqual(path.at(-1),end,'blocked '+start+' to '+end);
    let [x,z]=start;
    for(const [a,b] of path){
      const key=[[x,z],[a,b]].sort().join('/');
      if(!seen.has(key)){
        const dx=a-x,dz=b-z,d=Math.hypot(dx,dz);
        assert.ok(d>0,key);
        for(const p of obstacles){
          const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(d*d)));
          assert.ok((x+dx*t-p.x)**2+(z+dz*t-p.z)**2>=(p.r+.67)**2,key);
        }
        const n=Math.ceil(d/.1);
        let last=ground(x,z);
        assert.ok(last>.3,key);
        for(let j=1;j<=n;j++){
          const h=ground(x+dx*j/n,z+dz*j/n);
          assert.ok(h>.3&&Math.abs(h-last)*n/d<.9,key);
          last=h;
        }
        seen.set(key,[x+dx/2,z+dz/2]);
      }
      x=a;z=b;
    }
  }
  for(const p of stops)for(const q of stops)if(p!==q)check(p,q);
  for(const p of [...seen.values()])for(const q of stops)check(p,q);
});

test('construction and reload produce the same geometry, with decks above terrain and water',()=>{
  const scene=new Scene(),update=districts(scene,plots,hubs);
  const towns=plots.map(()=>({buildings:[],project:null}));
  const types=['fab','habitat','school','solar','depot','habitat','habitat','spire'];
  for(const [slot,type] of types.entries()){
    const b={type,slot,parent:slot-1};
    for(const town of towns)town.project={...b,progress:.52};
    update(slot,0,towns);
    for(const town of towns){town.buildings.push(b);town.project=null}
    update(slot+.5,1,towns);
  }
  const restored=new Scene();
  districts(restored,plots,hubs)(0,0,towns);
  const blocks=restored.children[0].children;
  assert.equal(blocks.length,reserved.length);
  for(const [i,block] of blocks.entries()){
    const ready=scene.getObjectByName(block.name);
    assert.equal(ready.children.length,block.children.length);
    for(const [j,mesh] of block.children.entries()){
      const a=mesh.geometry.attributes.position.array;
      const b=ready.children[j].geometry.attributes.position.array;
      assert.equal(a.length,b.length);
      assert.ok(a.every((v,k)=>Number.isFinite(v)&&v===b[k]),block.name);
    }
    const [x,z]=reserved[i],normal=up(x,z);
    for(let j=0;j<48;j++)for(let r=0;r<=1.6;r+=.2){
      const a=j*Math.PI/24,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      const edge=pos(u,v,Math.max(0,ground(u,v)));
      assert.ok(block.position.clone().sub(edge).dot(normal)>.1,block.name);
    }
  }
});

test('a real founding crew builds and trains two thriving districts without player input',async()=>{
  const {fresh,restore}=await import('./v02/language.js?v=022');
  const {colony}=await import('./colonists.js?v=05');
  const {frontier}=await import('./frontier.js');
  const {enableGrowth,advance}=await import('./growth.js');
  const {nodes}=await import('./valley.js?v=05');
  const state=fresh(4),residents=colony(state,{route,spots}),e=state.industry;
  const towns=enableGrowth(e),scene=new Scene(),solids=obstacles.filter(b=>!lots.includes(b));
  const city=frontier(scene,towns,solids,residents.bots,nodes),before=solids.length;
  const activities=new Set();
  for(let k=0;k<7500;k++){
    const ready=city.step(state.life.elapsed<2.2,.1);
    for(const b of residents.bots)activities.add(b.state);
    if(!residents.step(ready))continue;
    advance(e);city.sync();
    city.update(k*.1,.46,0,-1);
    if(towns.every(t=>t.buildings.length===8))break;
  }
  for(const job of ['build','install','explore','deliver','charging'])assert.ok(activities.has(job),job);
  assert.equal(solids.length-before,16);
  assert.equal(city.units.filter(Boolean).length,14);
  for(const t of towns){
    assert.equal(t.children.length,7);
    assert.ok(t.children.some(b=>b.gen>=3));
    assert.ok(t.buildings.some(b=>b.builder!==undefined));
  }
  const resumed=restore(JSON.stringify(state));
  colony(resumed,{route,spots});
  assert.deepEqual(enableGrowth(resumed.industry),towns);
});
