import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,PerspectiveCamera,Scene,Vector3,Color} from './three.js';
import {galaxy,unionColor} from './galaxy.js';

function system(count){
  const worlds=[],links=[];
  for(let id=0;id<count;id++){
    const parent=Math.max(0,(id-1)>>1),depth=Math.floor(Math.log2(id+1));
    const root=id<3?id:worlds[parent].root;
    worlds.push({id,parent,depth,root,level:8,landed:true,biome:(id+5)%6,alliance:id>2?id%3+1:0});
    if(id)links.push({a:parent,b:id,kind:'tree',trade:id>=2,progress:null})
  }
  return {worlds,links,mode:'all',through:Infinity,angle:0,tilt:0,selected:0}
}

function chart(){
  const scene=new Scene(),cam=new PerspectiveCamera();
  const map=galaxy(scene);
  const obj=name=>scene.getObjectByName(name);
  const coords=(mesh,i)=>{
    const matrix=new Matrix4();
    obj(mesh).getMatrixAt(i,matrix);
    return new Vector3().setFromMatrixPosition(matrix)
  };
  return {scene,cam,...map,obj,coords}
}

test('world picking follows the projected spheres across phones, tablets and rotated views',()=>{
  const {cam,update,look,positions,radii,obj,coords}=chart();
  for(const n of [3,7,20,80,288]){
    const data=system(n);
    data.selected=n-1;
    for(const aspect of [393/845,393/426,1,522/390,1024/580]){
      for(const angle of [0,.8,3]){
        data.angle=angle;
        data.tilt=.35*Math.sin(angle*1.7);
        update(2,data);look(cam,aspect);
        assert.equal(obj('worlds').count,n);
        assert.equal(obj('alliances').count,n-3);
        assert.ok(obj('target').position.equals(positions[data.selected]));
        for(let i=0;i<n;i++){
          const p=positions[i],v=p.clone().project(cam);
          assert.ok(coords('worlds',i).distanceTo(p)<1e-5);
          assert.ok(radii[i]>0&&Math.abs(v.z)<1);
          const r=radii[i]*cam.projectionMatrix.elements[5]/(cam.position.z-p.z);
          assert.ok(Math.abs(v.x)+r/aspect<1&&Math.abs(v.y)+r<1)
        }
      }
    }
  }
});

test('layer selection distinguishes ancestral trade, exploratory paths and union members',()=>{
  const {update,obj,coords,positions}=chart();
  const data=system(7);
  const lane={a:3,b:6,kind:'trade',alliance:1,allied:true,progress:0,progressBack:0};
  data.links.push(lane);
  update(0,data);
  const count=()=>obj('corridors').geometry.drawRange.count;
  const single=count()/7;
  assert.ok(single>0);
  assert.equal(obj('cargo').count,2);
  assert.ok(coords('cargo',0).distanceTo(positions[3])<1e-5);
  assert.ok(coords('cargo',1).distanceTo(positions[6])<1e-5);
  lane.progress=lane.progressBack=1;
  update(0,data);
  assert.ok(coords('cargo',1).distanceTo(positions[3])<1e-5);
  assert.ok(coords('cargo',0).distanceTo(positions[6])<1e-5);
  lane.progressBack=null;
  for(const [mode,n,hulls,halos] of [['tree',6,0,0],['trade',6,1,0],['union',1,1,4],['all',7,1,4]]){
    data.mode=mode;update(0,data);
    assert.equal(count(),n*single);
    assert.equal(obj('cargo').count,hulls);
    assert.equal(obj('alliances').count,halos);
    assert.equal(obj('generations').count,mode==='tree'?2:0)
  }
  const c=new Color();
  obj('alliances').getColorAt(0,c);
  assert.equal('#'+c.getHexString(),unionColor(1));
  assert.notEqual(unionColor(1),unionColor(2));
  assert.notEqual(unionColor(0),unionColor(1))
});

test('filtering generations removes hidden beacons, preserves camera targets and reuses GPU buffers',()=>{
  const {scene,update,obj,positions}=chart(),data=system(80);
  data.selected=12;
  for(const link of data.links)link.progress=.32;
  update(0,data);
  const initial=positions.map(v=>v.clone()),initialRefs=positions.slice();
  const resources=()=>scene.children.flatMap(o=>[o,o.geometry,o.material,o.instanceMatrix,o.instanceColor,...Object.values(o.geometry.attributes)]);
  const before=resources();
  assert.ok(scene.children.length<=10);
  for(const depth of [3,2,1,0,6,1,6]){
    data.through=depth;update(0,data);
    const n=Math.min(2**(depth+1)-1,80);
    assert.equal(obj('worlds').count,n);
    assert.equal(obj('cargo').count,n-1);
    assert.equal(positions.filter(Boolean).length,n);
    assert.equal(obj('target').visible,n>12);
    const current=resources();
    assert.ok(before.length===current.length&&before.every((a,i)=>current[i]===a))
  }
  const short=system(3);
  update(0,short);assert.equal(positions.length,3);
  update(0,data);assert.deepEqual(positions,initial);
  assert.ok(positions.every((v,i)=>v===initialRefs[i]));
  assert.ok(resources().every((v,i)=>v===before[i]))
});
