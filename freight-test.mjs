import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from './three.js';
import {R,ground,proj} from './world.js?v=05';
import {freight,port} from './freight.js';

function model(first=0,second=2){
  const scene=new Scene(),draw=freight(scene);
  const data={
    time:0,towns:[{kind:0},{kind:1},{kind:3,plot:first},{kind:2,plot:second}],
    flights:[],routes:Array.from({length:4},()=>[0,0,0,0])
  };
  const visible=name=>{
    const matches=[];
    scene.traverseVisible(o=>{if(o.name===name)matches.push(o)});
    return matches
  };
  return {data,draw,visible}
}
const distance=([x,z],[a,b])=>Math.hypot(x-a,z-b);

test('both cargoes travel in separate lanes and arrive over the right port on every map',()=>{
  for(const first of [0,1])for(const second of [2,3]){
    const {data,draw,visible}=model(first,second);
    for(let a=0;a<3;a++)for(let b=a+1;b<4;b++){
      data.flights=[{a:b,b:a,start:0,end:20}];
      for(let i=0;i<=50;i++){
        data.time=Math.min(19.999,i*.4);
        draw(i,.46,data,true,b);
        const pair=visible('Cargo lifter');
        assert.equal(pair.length,2);
        assert.ok(pair[0].position.distanceTo(pair[1].position)>2.1);
        for(const [j,obj] of pair.entries()){
          const xy=proj(obj.position);
          assert.ok(obj.position.length()-R-ground(...xy)>5);
          if(i===0||i===50){
            const target=(i===0)===(j===0)?a:b;
            assert.ok(distance(xy,port(target,data.towns[target]))<.61)
          }
        }
      }
    }
  }
});

test('routes follow real shipments, remain still while paused and clear when the camera zooms out',()=>{
  const {data,draw,visible}=model();
  data.time=5;
  data.flights=[[0,1],[1,2],[3,0]].map(([a,b])=>({a,b,start:2,end:10}));
  data.routes[2][3]=data.routes[3][2]=1;
  draw(0,.46,data,true);
  assert.equal(visible('Active lane').length,6);
  assert.equal(visible('Established route').length,1);
  const before=visible('Cargo lifter').map(o=>o.position.toArray());
  assert.equal(before.length,6);
  draw(50,.46,data,false);
  assert.deepEqual(visible('Cargo lifter').map(o=>o.position.toArray()),before);
  assert.equal(visible('Active lane').length+visible('Established route').length,0);
  draw(52,2,data,false);
  assert.equal(visible('Cargo lifter').length,0);
  data.time=10;
  draw(55,.46,data,true);
  assert.equal(visible('Cargo lifter').length+visible('Active lane').length,0)
});

test('unchosen industries and empty frontier sites create only the two main beacons',()=>{
  const {data,draw,visible}=model();
  data.towns=[{kind:-1},{kind:-1},null,null];
  draw(0,.46,data,true);
  assert.equal(visible('Trade beacon').length,2);
  assert.equal(visible('Active lane').length+visible('Established route').length,0)
})
