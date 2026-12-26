import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, Scene} from '../three.js';
import {makeWorld,ground,pos,up} from '../world.js?v=03';
import {makeCity} from '../city.js';
import {terrainRoutes} from './trails.js';

const sites = [
  {hub:[-2,27],pads:[[0,22],[8,24],[4,31]],watch:[.2,27.1],post:[2.3,29.5]},
  {hub:[-18,24],pads:[[-19,19],[-13,23],[-18,29]],watch:[-16,24.4],post:[-15.5,26.7]}
];

test('all 312 local journeys connect on real terrain and support mid-trip diversion',()=>{
  const obstacles=[];
  makeWorld(new Scene(),obstacles);
  makeCity({group:new Group(),pos,up,ground,obstacles});
  for (const {hub:[x,z]} of sites) obstacles.push({x,z,r:1.1});
  const {spots,route}=terrainRoutes(sites,obstacles);
  assert.equal(new Set(spots.flat().map(p=>p.name)).size,16);
  assert.deepEqual(route(0,22,-8,0),[]); // underwater
  assert.deepEqual(route(0,22,-2,27),[]); // radio mast
  let count=0;
  for (const [i,s] of sites.entries()){
    const stops=[...s.pads,s.watch,s.post,...spots[i].map(p=>[p.x,p.z])];
    for (const start of stops) for (const end of stops) {
      if (start===end) continue;
      const path=route(...start,...end);
      assert.deepEqual(path.at(-1),end);
      let [x,z]=start;
      for(const [a,b] of path){
        const dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
        assert.ok(len>0);
        for(const p of obstacles){
          const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(len*len)));
          assert.ok((x+dx*t-p.x)**2+(z+dz*t-p.z)**2 >= (p.r+.67)**2);
        }
        const n=Math.ceil(len/.1);
        let h=ground(x,z);
        for(let j=1;j<=n;j++){
          const next=ground(x+dx*j/n,z+dz*j/n);
          assert.ok(next>.3 && Math.abs(next-h)*n/len<.9);
          h=next;
        }
        const pad=s.pads[count%3];
        assert.deepEqual(route(x+dx*.5,z+dz*.5,...pad).at(-1),pad);
        x=a;z=b;
      }
      count++;
    }
  }
  assert.equal(count,312);
});
