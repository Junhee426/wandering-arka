import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from './three.js';
import {starmap} from './starmap.js';
import {shipyard} from './shipyard.js';

test('ships follow all six flight directions on the same clock even in a paused or accelerated view',()=>{
  const scene=new Scene(),cam=new PerspectiveCamera();
  const map=starmap(scene);
  const exp={ships:[],routes:[[0,1,2],[1,0,3],[2,3,0]],sites:[{landed:true,level:4},{landed:true,level:3}]};
  const vessels=scene.children.slice(-3);
  for(const aspect of [.64,.8,1.25,2.1]){
    map.look(cam,aspect);
    for(let from=0;from<3;from++)for(let to=0;to<3;to++){
      if(from===to)continue;
      const id=(from+to)%3;
      exp.ships=[{id,at:from,flight:{from,to,start:30,end:70}}];
      const obj=vessels[id];
      map.update(30,exp,10);
      assert.ok(obj.visible);
      const start=obj.position.clone();
      for(const t of [40,50,60]){
        map.update(t,exp,11);
        const p=obj.position.clone(),screen=p.clone().project(cam);
        assert.ok(Math.abs(screen.x)<1&&Math.abs(screen.y)<1);
        assert.ok(p.distanceTo(start)>.2);
        map.update(t,exp,12);
        assert.deepEqual(obj.position,p)
      }
      map.update(70,exp,12);
      const end=obj.position.clone();
      assert.ok(end.distanceTo(map.worlds[to].position)<end.distanceTo(map.worlds[from].position));
      assert.ok(start.distanceTo(map.worlds[to].position)>start.distanceTo(map.worlds[from].position))
    }
  }
});

test('ship assembly stays in frame and progresses independently of frame count',()=>{
  const scene=new Scene(),cam=new PerspectiveCamera(),dock=shipyard(scene);
  for(const aspect of [.6,.83,1.45]){
    dock.look(cam,aspect);cam.updateMatrixWorld();
    for(let built=0;built<=3;built++)for(const progress of [0,.56,1]){
      dock.update(23,{built,progress,assembling:built!==3});
      scene.updateMatrixWorld();
      scene.traverseVisible(o=>{
        if(!o.isMesh||o.userData.immovable)return;
        const v=new Vector3(),a=o.geometry.attributes.position;
        for(let i=0;i<a.count;i+=7){
          v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(cam);
          assert.ok(Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05&&Math.abs(v.z)<=1)
        }
      })
    }
  }
})
