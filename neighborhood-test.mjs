import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Scene,Vector3} from './three.js';
import {neighborhood} from './neighborhood.js';

function chart(){
  const scene=new Scene(),camera=new PerspectiveCamera(),map=neighborhood(scene);
  const nodes=[1,0,3,4].map(id=>({id,biome:id%6,seed:39275*id,level:4,landed:true}));
  const lanes=[0,1,2].map(shipId=>({shipId,trade:0,progress:null,founder:false,returning:false}));
  const draw=(t=0)=>{
    map.update(t,{nodes,lanes});
    scene.updateMatrixWorld()
  };
  map.look(camera,393/410);draw();
  return {...map,scene,camera,nodes,lanes,draw}
}

test('map keeps all planet targets and their labels in the free part of the phone screen',()=>{
  const {worlds,look,camera,draw}=chart();
  for(const [w,h] of [[393,410],[844,390],[393,788],[320,324],[375,460],[768,590]]){
    look(camera,w/h);draw();
    const labels=worlds.map(({position,userData},i)=>{
      const p=position.clone().project(camera);
      const radius=position.clone().add(new Vector3(userData.radius,0,0)).project(camera).sub(p).x*w/2;
      const x=(1+p.x)*w/2,y=(1-p.y)*h/2;
      assert.ok(radius>22&&x>radius&&x+radius<w&&y>radius&&y+radius<h);
      return {x,y:y+(i===1?-1:1)*(radius+24)}
    });
    for(const [i,a] of labels.entries()){
      assert.ok(a.x>=52&&a.x<=w-52&&a.y>=12&&a.y<=h-12);
      for(const b of labels.slice(i+1))assert.ok(Math.abs(a.y-b.y)>32||Math.abs(a.x-b.x)>104)
    }
  }
});

test('prospects, active expeditions and arrivals reflect changes on each independent lane',()=>{
  const {nodes,worlds,lanes,scene,draw}=chart();
  for(let i=0;i<3;i++){
    const ship=scene.getObjectByName('expedition-'+i),lane=lanes[i];
    assert.equal(ship.visible,false);
    lane.progress=0;draw();
    assert.ok(ship.visible&&ship.children[i].visible);
    const depart=ship.position.clone();
    lane.progress=.47;draw(2);
    const at=ship.position.clone(),angle=ship.rotation.z;
    lane.progress=1;draw(4);
    assert.ok(ship.position.distanceTo(worlds[i+1].position)<depart.distanceTo(worlds[i+1].position));
    lane.progress=.47;lane.returning=true;draw(6);
    assert.ok(ship.position.equals(at)&&Math.cos(ship.rotation.z-angle)<-.999);
    lane.progress=null;lane.trade++;draw(8);
    assert.equal(ship.visible,false)
  }
  for(const i of [1,2]){
    const node=nodes[i+1],aim=scene.getObjectByName('prospect-'+i);
    assert.equal(aim.visible,false);
    nodes[i+1]=null;lanes[i]=null;draw();
    assert.ok(aim.visible&&aim.position.equals(worlds[i+1].position)&&!worlds[i+1].visible);
    nodes[i+1]={...node,landed:false};draw();
    assert.ok(!aim.visible&&worlds[i+1].visible)
  }
});

test('travelling across generations reuses every buffer and restores the same terrain',()=>{
  const {nodes,worlds,scene,draw}=chart();
  const resources=()=>{
    const refs=[];
    scene.traverse(o=>{
      refs.push(o,o.material);
      if(o.geometry)refs.push(o.geometry,o.geometry.index,...Object.values(o.geometry.attributes))
    });
    return refs
  };
  const terrain=worlds[0].getObjectByName('terrain').geometry.attributes.color;
  const old=terrain.array.slice(),first=nodes[0],base=resources(),version=terrain.version;
  draw(10);
  assert.equal(terrain.version,version);
  const samples=new Set();
  for(let i=0;i<18;i++){
    nodes[0]={id:150+i,seed:0xffffffff-Math.floor(i/6),biome:i%6,level:i%9,landed:i>0};
    draw(i);
    assert.ok(terrain.array.every(Number.isFinite));
    samples.add(terrain.array.slice(0,144).join(','));
    const current=resources();
    assert.ok(current.length===base.length&&current.every((object,i)=>object===base[i]))
  }
  assert.equal(samples.size,18);
  nodes[0]=first;draw(20);
  assert.equal(worlds[0].getObjectByName('terrain').geometry.attributes.color,terrain);
  assert.deepEqual(terrain.array,old)
});
