import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,CatmullRomCurve3,Vector3} from './three.js';
import {makeWorld,ground,pos,up,pathPts} from './world.js?v=05';
import {makeCity} from './city.js';
import {plots as foundations} from './growth.js';
import {frontier,plots} from './ridge.js';
import {sites,docks,pits} from './valley.js';
import {precincts,lots,radius} from './precinct.js';

const distance=([x,z],[a,b])=>Math.hypot(x-a,z-b);
const reserved=foundations.flat(),obstacles=[];
makeWorld(new Scene(),obstacles,reserved);
makeCity({group:new Group(),pos,up,ground,obstacles});
for(const [x,z] of reserved)obstacles.push({x,z,r:1.69});
const {spots,route}=frontier(obstacles);

test('all twelve industrial plots clear mature districts, the curved promenade and one another',()=>{
  const path=new CatmullRomCurve3(pathPts.map(([x,z])=>new Vector3(x,0,z))).getPoints(318);
  assert.equal(lots.length,4);
  for(const [i,group] of lots.entries()){
    assert.equal(group.length,3);
    for(const point of group){
      assert.ok(distance(point,plots[i].center)<7);
      for(const v of path)assert.ok(distance(point,[v.x,v.z])>radius+1.85);
      for(const other of lots.flat())if(other!==point)assert.ok(distance(point,other)>2*radius);
      for(const {x,z,r} of obstacles)assert.ok(distance(point,[x,z])>radius+r)
    }
  }
});

test('no industrial plot obstructs the 3,080 resident routes already in use on the full map',()=>{
  const stops=[...sites.flatMap(s=>[...s.pads,s.watch,s.post]),...spots.flat().map(p=>[p.x,p.z]),
    ...docks.flat(),...pits.flat(),...plots.flatMap(p=>p.pads)];
  const checked=new Set();
  let count=0;
  for(const a of stops)for(const b of stops)if(a!==b){
    const points=route(...a,...b);
    assert.deepEqual(points.at(-1),b);
    count++;
    let [x,z]=a;
    for(const [u,v] of points){
      const key=[x,z,u,v].join(',');
      if(!checked.has(key)){
        const dx=u-x,dz=v-z;
        for(const [i,j] of lots.flat()){
          const k=Math.max(0,Math.min(1,((i-x)*dx+(j-z)*dz)/(dx*dx+dz*dz)));
          assert.ok(Math.hypot(x+k*dx-i,z+k*dz-j)>radius+.68,key)
        }
        checked.add(key)
      }
      x=u;z=v
    }
  }
  assert.equal(count,3080)
});

test('every site supports both industries and registers each completed plot exactly once',()=>{
  for(let plot=0;plot<4;plot++)for(const kind of [2,3]){
    const scene=new Scene(),blocks=[],draw=precincts(scene,blocks);
    const league={towns:[null,null,null,null]};
    draw(0,0,league);
    const town={kind,plot};
    league.towns[plots[plot].town+2]=town;
    for(let i=0;i<=3;i++){
      town.workers=town.level=i;
      draw(i*2,2,league);
      draw(i*2+1,.42,league);
      assert.deepEqual(blocks,lots[plot].slice(0,i).map(([x,z])=>({x,z,r:radius})));
      assert.equal(scene.children[0].children.length,i);
      scene.updateMatrixWorld();
      for(const unit of scene.children[0].children){
        const frame=unit.matrixWorld.clone().invert();
        for(const part of unit.children)if(part.isMesh){
          const local=frame.clone().multiply(part.matrixWorld);
          const p=part.geometry.attributes.position,pt=new Vector3();
          for(let k=0;k<p.count;k++){
            pt.fromBufferAttribute(p,k).applyMatrix4(local);
            assert.ok(Number.isFinite(pt.y)&&Math.hypot(pt.x,pt.z)<radius)
          }
        }
      }
    }
    draw(10,2,league);
    assert.equal(scene.children[0].visible,false)
  }
});

test('a construction projection follows actual work, becoming solid only upon completion',()=>{
  const scene=new Scene(),blocks=[],draw=precincts(scene,blocks);
  const camp={kind:2,plot:0,level:0,workers:0,project:{stage:0,done:30}};
  const l={towns:[null,null,camp,null]};
  draw(0,.46,l);
  assert.equal(blocks.length,0);
  const unit=scene.children[0].children[0],worker=unit.getObjectByName('Local worker');
  assert.equal(worker.visible,false);
  assert.equal(unit.children[0].material.transparent,true);
  const plane=unit.children.at(-1),first=plane.position.y;
  draw(10,.46,l);
  assert.equal(plane.position.y,first);
  camp.project.done+=30;
  draw(11,.46,l);
  assert.ok(plane.position.y>first);
  Object.assign(camp,{project:null,level:1,workers:1});
  draw(12,.46,l);
  assert.equal(blocks.length,1);
  assert.equal(worker.visible,true);
  assert.equal(plane.visible,false);
  assert.equal(unit.children[0].material.transparent,false);
  draw(13,1,l);
  assert.equal(worker.visible,false)
})
