import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene} from './three.js';
import {ground,makeWorld,pos,up} from './world.js?v=03';
import {makeCity} from './city.js';
import {valley,sites,shops,nodes,docks,pits} from './valley.js';

const obstacles=[];
makeWorld(new Scene(),obstacles);
makeCity({group:new Group(),pos,up,ground,obstacles});
const initial=obstacles.length;
const {spots,route}=valley(obstacles);
const stops=[
  ...sites.flatMap(s=>[...s.pads,s.watch,s.post]),
  ...spots.flat().map(p=>[p.x,p.z]),...docks.flat(),...pits.flat()
];

test('world structures are registered once and never treated as work stops',()=>{
  assert.equal(obstacles.length,initial+8);
  valley(obstacles);
  assert.equal(obstacles.length,initial+8);
  assert.deepEqual(sites.map(s=>s.pads),[
    [[0,22],[8,24],[4,31]],[[-19,19],[-13,23],[-18,29]]
  ]);
  assert.equal(new Set(spots.flat().map(p=>p.name)).size,16);
  assert.equal(new Set(stops.map(p=>p.join(','))).size,44);
  assert.deepEqual(route(0,22,-8,0),[]); // Mid-lake.
  for(const center of [...shops,...nodes,...sites.map(s=>s.hub)]){
    assert.deepEqual(route(0,22,...center),[]);
  }
  for(const [facilities,bays,reach] of [[shops,docks,2.8],[nodes,pits,1.8]]){
    for(const [i,[x,z]] of facilities.entries()){
      assert.equal(bays[i].length,3);
      for(const [a,b] of bays[i])assert.ok(Math.hypot(x-a,z-b)<=reach);
    }
  }
});

// Validate each distinct segment once, independently of the route builder.
const checked=new Map();
function checkTrip(start,end){
  const path=route(...start,...end);
  assert.deepEqual(path.at(-1),end,'unreachable '+start+' -> '+end);
  let [x,z]=start;
  for(const [a,b] of path){
    const key=[[x,z],[a,b]].sort().join(',');
    if(!checked.has(key)){
      const dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
      assert.ok(len>0,key);
      for(const p of obstacles){
        const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(len*len)));
        assert.ok((x+t*dx-p.x)**2+(z+t*dz-p.z)**2 >= (p.r+.67)**2,key);
      }
      const n=Math.ceil(len/.1);
      let h=ground(x,z);
      assert.ok(h>.3,key);
      for(let i=1;i<=n;i++){
        const next=ground(x+dx*i/n,z+dz*i/n);
        assert.ok(next>.3 && Math.abs(next-h)*n/len<.9,key);
        h=next;
      }
      checked.set(key,[x+dx/2,z+dz/2]);
    }
    x=a;z=b;
  }
}

test('all 1,892 directed trips and mid-route reassignments clear water, slopes and obstacles',()=>{
  for(const start of stops)for(const end of stops)if(start!==end)checkTrip(start,end);
  const midpoints=Array.from(checked.values());
  for(const start of midpoints)for(const end of stops)checkTrip(start,end);
});
