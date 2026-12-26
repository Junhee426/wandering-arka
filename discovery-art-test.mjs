import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from './three.js';
import {plots,hubs} from './growth.js';
import {districts} from './districts.js';
import {precincts} from './precinct.js';
import {discoveryArt} from './discovery-art.js';

const state=()=>({
  industry:{growth:[0,1].map(slot=>({buildings:[{slot,type:'school',parent:-1}]}))},
  league:{towns:[{},{},{plot:1,level:2,kind:2},{plot:2,level:2,kind:3}]},
  research:{towns:[0,1,2,3].map(path=>({path,rank:0,ice:false}))}
});

test('carriers stay centred on real library and lab decks, even on slopes',()=>{
  const scene=new Scene(),s=state();
  districts(scene,plots,hubs)(0,0,s.industry.growth);
  precincts(scene,[])(0,0,s.league);
  discoveryArt(scene)(0,0,s);
  const [homes,labs,art]=scene.children;
  const decks=[...homes.children,labs.children[1],labs.children[3]];
  assert.equal(art.children.length,4);
  decks.forEach((deck,i)=>{
    const offset=deck.worldToLocal(art.children[i].position.clone());
    assert.ok(offset.distanceTo(new Vector3(0,i<2?3.35:2.72,0))<1e-6)
  })
});

test('completed sites only, animated and bounded to three draws through upgrades',()=>{
  const scene=new Scene(),s=state(),update=discoveryArt(scene);
  const visible=()=>{
    const meshes=[];
    scene.traverseVisible(o=>{if(o.isMesh)meshes.push(o)});
    return meshes
  };
  s.league.towns[2].level=1;
  s.research.towns[0].path=null;
  update(1,0,s);assert.equal(visible().length,4);
  const initial=visible()[0],before=initial.parent.rotation.y;
  update(2,0,s);
  assert.equal(visible()[0],initial);
  assert.notEqual(initial.parent.rotation.y,before);
  s.league.towns[2].level=2;
  s.research.towns[0].path=0;
  for(let rank=1;rank<=3;rank++){
    for(const t of s.research.towns){t.rank=rank;t.ice=true}
    update(3,1,s);
    assert.equal(visible().length,12);
    for(const m of visible())assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
  }
  update(4,2,s);assert.equal(visible().length,0);
  s.industry.growth[1].buildings.length=0;
  update(5,0,s);assert.equal(visible().length,9)
});
