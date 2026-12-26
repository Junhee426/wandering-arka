import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,PerspectiveCamera,Vector3} from './three.js';
import {surface} from './surfaces.js';

for(const [index,planet] of ['루벨','세라'].entries()){
  test(planet+' settlement construction, landing and mining share a stable camera and valid transforms',()=>{
    const scene=new Scene(),camera=new PerspectiveCamera();
    const {look,update}=surface(scene,index);
    for(const aspect of [.7,.83,1,1.45,2.3]){
      look(camera,aspect);camera.updateMatrixWorld();
      for(const landmark of [[-3.67,2.26,-.55],[2.49,.445,4.3],[-.58,3,-3.18],[-2,0,3.68],[2.72,2.55,-1.86]]){
        const {x,y,z}=new Vector3(...landmark).project(camera);
        assert.ok(Math.abs(x)<1&&Math.abs(y)<1&&Math.abs(z)<1);
      }
    }
    const site={survey:0,landed:false,level:0,project:null,workers:0,cycle:0,mined:0,docked:false};
    function count(t){
      update(t,site);scene.updateMatrixWorld();
      let n=0;
      scene.traverseVisible(o=>{
        assert.ok(o.matrixWorld.elements.every(Number.isFinite));
        if(o.isMesh)n++;
      });
      return n;
    }
    const empty=count(0);
    site.landed=true;site.workers=1;
    assert.ok(count(1)>empty);
    site.survey=100;
    for(let stage=0;stage<4;stage++){
      site.project={stage,progress:.5};
      assert.ok(count(2+stage)>empty);
      site.project=null;site.level++;
      if(stage===1||stage===2)site.workers++;
    }
    const full=count(6);
    site.cycle=.42;
    assert.ok(count(7)>empty);
    site.docked=true;
    for(site.shipId=0;site.shipId<3;site.shipId++)assert.ok(count(8)>full);
    site.shipId=-1;site.docked=false;
    site.cycle=0;
    assert.equal(count(9),full);
  });
}
