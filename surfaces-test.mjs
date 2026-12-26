import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene,PerspectiveCamera,Vector3} from './three.js';
import {surface} from './surfaces.js?v=090';

for(const [index,planet] of ['루벨','세라','밀림','수정 계곡','황금 사막','용암 지대'].entries()){
  test(planet+' settlement, shipyard and mining share a stable camera with no stale colony state',()=>{
    const scene=new Scene(),camera=new PerspectiveCamera();
    const {look,update}=surface(scene,index);
    for(const aspect of [.5,.7,.83,1,1.45,2.3]){
      look(camera,aspect);camera.updateMatrixWorld();
      for(const landmark of [
        [-3.67,2.26,-.55],[2.49,.445,4.3],[-.58,3,-3.18],[-2,0,3.68],[2.72,2.55,-1.86],
        [-4.46,2.39,-4.16],[7,1,.65],[2.31,3.42,-5.83],[-.04,1.57,5.91],[-.04,0,7.79]
      ]){
        const {x,y,z}=new Vector3(...landmark).project(camera);
        assert.ok(Math.abs(x)<1&&Math.abs(y)<1&&Math.abs(z)<1);
      }
    }
    const site={survey:0,landed:false,level:0,project:null,workers:0,cycle:0,mined:0,docked:false};
    const fresh={...site};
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
    for(let stage=0;stage<8;stage++){
      const prior=count(2+stage);
      site.project={stage,progress:.5};
      assert.ok(count(2+stage)>prior);
      site.project=null;site.level++;
      if([1,2,4,5,6].includes(stage))site.workers++;
      assert.ok(count(2+stage)>prior);
    }
    const full=count(10);
    site.cycle=.42;
    assert.ok(count(11)>empty);
    site.docked=true;
    for(site.shipId=0;site.shipId<3;site.shipId++)assert.ok(count(12)>full);
    site.shipId=-1;site.docked=false;
    site.cycle=0;
    assert.equal(count(13),full);
    for(const design of [0,1,2]){
      site.assembling=true;site.design=design;
      site.hull=.38;
      const partial=count(14);
      assert.ok(partial>full);
      site.hull=1;
      assert.ok(count(15)>partial);
      site.assembling=false;
      assert.equal(count(16),full);
    }
    // Each biome is reused for many different planets, including empty sites.
    Object.assign(site,fresh);
    assert.equal(count(17),empty);
  });
}
