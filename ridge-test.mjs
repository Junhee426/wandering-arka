import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group} from './three.js';
import {makeWorld,ground,pos,up} from './world.js?v=03';
import {makeWorld as makeExpandedWorld} from './world.js?v=05';
import {plots as foundations} from './growth.js';
import {makeCity} from './city.js';
import {valley,sites,docks,pits} from './valley.js';
import {frontier,plots} from './ridge.js';

const obstacles=[];
makeWorld(new Scene(),obstacles);
const {lots}=makeCity({group:new Group(),pos,up,ground,obstacles});
const legacy=valley(obstacles);
const original=obstacles.length;
const {route,spots,plots:available}=frontier(obstacles);
const stops=[...sites.flatMap(s=>[...s.pads,s.watch,s.post]),
  ...spots.flat().map(p=>[p.x,p.z]),...docks.flat(),...pits.flat()];
const bays=plots.flatMap(p=>p.pads);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);

test('four distinct frontier sites have reachable discovery points and three safe bays each',()=>{
  assert.equal(available,plots);
  assert.deepEqual(spots,legacy.spots);
  assert.equal(obstacles.length,original+4);
  frontier(obstacles);
  assert.equal(obstacles.length,original+4);
  assert.deepEqual(plots.map(p=>p.town),[0,0,1,1]);
  assert.equal(new Set(plots.map(p=>p.name)).size,4);
  assert.equal(new Set(plots.map(p=>p.town+'-'+p.landmark)).size,4);
  for(const {town,landmark,center,pads} of plots){
    const {x,z}=spots[town][landmark];
    assert.ok(distance(center,[x,z])<6.5);
    assert.ok(distance(center,sites[town].hub)>10);
    assert.equal(pads.length,3);
    assert.deepEqual(route(x,z,...center),[]);
    for(const lot of lots)assert.ok(distance(center,[lot.x,lot.z])>9);
    for(const a of pads){
      assert.ok(ground(...a)>.5);
      assert.ok(distance(a,center)>2.5&&distance(a,center)<2.8);
      for(const b of pads)if(a!==b)assert.ok(distance(a,b)>2);
      for(const b of [...stops,...bays])if(a!==b)assert.ok(distance(a,b)>1.6);
    }
    for(const p of obstacles){
      const d=distance(center,[p.x,p.z]);
      if(d===0)assert.ok(p.r>=1.65);
      else assert.ok(d>p.r+1.65);
    }
  }
});

// Independently check each segment against the entire planet, including
// scenery outside the route planner's valley clipping rectangle.
const checked=new Map();
function trip(start,end,pathfinder=route,blocks=obstacles,visited=checked){
  const path=pathfinder(...start,...end);
  assert.deepEqual(path.at(-1),end,'unreachable '+start+' -> '+end);
  let [x,z]=start;
  for(const [a,b] of path){
    const key=[[x,z],[a,b]].sort().join(',');
    if(!visited.has(key)){
      const dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
      assert.ok(len>0,key);
      for(const p of blocks){
        const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(len*len)));
        assert.ok(Math.hypot(x+t*dx-p.x,z+t*dz-p.z)>=p.r+.67,key);
      }
      const n=Math.ceil(len/.1);
      let h=ground(x,z);
      assert.ok(h>.3,key);
      for(let i=1;i<=n;i++){
        const next=ground(x+dx*i/n,z+dz*i/n);
        assert.ok(next>.3&&Math.abs(next-h)*n/len<.9,key);
        h=next;
      }
      visited.set(key,[x+dx/2,z+dz/2]);
    }
    x=a;z=b;
  }
}

test('existing v0.4 routes remain clear when the survey markers appear',()=>{
  for(const a of stops)for(const b of stops)if(a!==b)trip(a,b,legacy.route);
});
test('all 3,080 directed trips remain clear and crews can safely reroute mid-journey',t=>{
  const all=[...stops,...bays];
  assert.equal(all.length,56);
  for(const a of all)for(const b of all)if(a!==b)trip(a,b);
  const midpoints=[...checked.values()];
  for(const a of midpoints)for(const b of all)if(distance(a,b)>.01)trip(a,b);
  t.diagnostic(midpoints.length+' distinct segment midpoints');
});

test('the two full districts leave all new destinations accessible',()=>{
  const reserved=foundations.flat(),blocks=[];
  makeExpandedWorld(new Scene(),blocks,reserved);
  makeCity({group:new Group(),pos,up,ground,obstacles:blocks});
  for(const [x,z] of reserved){
    for(const p of plots){
      assert.ok(distance(p.center,[x,z])>=5.1);
      for(const bay of p.pads)assert.ok(distance(bay,[x,z])>=3.25);
    }
    blocks.push({x,z,r:1.69});
  }
  const expanded=frontier(blocks),all=[...stops,...bays],seen=new Map();
  for(const a of all)for(const b of all)if(a!==b)trip(a,b,expanded.route,blocks,seen);
  for(const a of [...seen.values()])for(const b of bays)if(distance(a,b)>.01)trip(a,b,expanded.route,blocks,seen);
});
