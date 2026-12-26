import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from './three.js';
import {shipyard,craft} from './shipyard.js';

const local=(biome,design,progress,built=1)=>({
  local:true,biome,design,built,progress,assembling:built<2
});

test('reusing the dock across worlds recolours the same buffers and restores Arka',()=>{
  const scene=new Scene(),yard=shipyard(scene),home={built:0,progress:0,assembling:false};
  let horizon;
  scene.traverse(o=>{if(o.geometry?.isRingGeometry||o.geometry?.type==='RingGeometry')horizon=o.geometry});
  const attr=horizon.getAttribute('color'),initial=attr.array.slice();
  const visited=[];
  for(let i=0;i<6;i++){
    yard.update(42,local(i,i%3,.25));
    assert.equal(horizon.getAttribute('color'),attr);
    assert.notDeepEqual(attr.array,initial);
    for(const row of visited)assert.notDeepEqual(attr.array,row);
    visited.push(attr.array.slice());
    const version=attr.version;
    yard.update(43,local(i,i%3,.45));
    assert.equal(attr.version,version,'the background should only be repainted when the biome changes')
  }
  yard.update(44,home);
  assert.deepEqual(attr.array,initial);

  // Include every design and both the installed and ghost versions in the
  // warm-up. Subsequent switches cannot allocate more nodes or GPU resources.
  const seen=new Set();
  function visit(cold){
    for(let i=0;i<6;i++)for(const p of [0,.51,1]){
      yard.update(i,local(i,i%3,p));
      scene.traverse(o=>{
        for(const item of [o,o.geometry,o.material])if(item){
          if(cold)seen.add(item);
          else assert.ok(seen.has(item),'an asset was created on a repeat visit')
        }
      })
    }
  }
  visit(true);visit(false);visit(false)
});

test('local dock assembles its chosen design, respects completion and stays in view',()=>{
  const scene=new Scene(),cam=new PerspectiveCamera(),yard=shipyard(scene);
  for(const design of [0,1,2]){
    const parts=new Set();
    craft(design).traverse(o=>{if(o.isMesh)parts.add(o.geometry)});
    function installed(p,built){
      yard.update(9,local(2*design,design,p,built));
      let n=0;
      scene.traverseVisible(o=>{if(parts.has(o.geometry))n++});
      return n
    }
    assert.equal(installed(0,0),0);
    const n=installed(.5,1);
    assert.ok(n>0&&n<parts.size);
    assert.equal(installed(0,2),parts.size);
    assert.equal(installed(.5,1),n,'restoring partial progress must not show a finished ship')
  }
  const v=new Vector3();
  for(const aspect of [.55,.83,1.3,2.1]){
    yard.look(cam,aspect);cam.updateMatrixWorld();
    for(const progress of [0,.5,1]){
      yard.update(25,local(4,2,progress));scene.updateMatrixWorld();
      scene.traverseVisible(o=>{
        if(!o.isMesh||o.userData.immovable)return;
        const a=o.geometry.attributes.position;
        for(let i=0;i<a.count;i+=5){
          v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(cam);
          assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<=1)
        }
      })
    }
  }
})
