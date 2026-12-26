import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from './three.js';
import {observer} from './observer.js';

function rig(w=390,h=844,W=390,H=376){
 const elements=new Map(),flags=new Set();
 function element(id){
   if(!elements.has(id))elements.set(id,{
     setAttribute(key,value){this[key]=value},setPointerCapture(){},
     addEventListener(key,fn){this[key]=fn},
     classList:{contains:k=>flags.has(k),toggle(k,b){b?flags.add(k):flags.delete(k)}}
   });
   return elements.get(id)
 }
 globalThis.document={getElementById:element,querySelectorAll:()=>[],addEventListener(){}};
 globalThis.window={addEventListener(){}};
 const panel=element('lab'),lens=observer(panel),cam=new PerspectiveCamera(53,w/h,.1,100);
 cam.position.z=10;cam.updateMatrixWorld();
 function render(dt=2,key='village'){
   cam.fov=53;cam.setViewOffset(w,h,(w-W)/2,(h-H)/2,w,h);
   lens.apply(cam,w,h,1,dt,key)
 }
 function pixel(v=new Vector3()){
   const pt=v.clone().project(cam);
   return [(1+pt.x)*w/2,(1-pt.y)*h/2]
 }
 function point(x,y){return new Vector3(2*x/w-1,1-2*y/h,0).unproject(cam)}
 render();
 return {panel,flags,element,lens,render,pixel,point,cam}
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<.01,`${x} expected near ${y}`);
const at=([x,y],a,b)=>{near(x,a);near(y,b)};

test('portrait and landscape pan in visible pixels at any magnification',()=>{
 for(const dims of [[390,844,390,376],[844,390,470,390],[844,390,844,310]]){
   const {lens,render,pixel,cam}=rig(...dims);
   const [, ,W,H]=dims;
   at(pixel(),W/2,H/2);
   lens.zoomTo(-1.36*Math.log(2));render();
   near(Math.tan(cam.fov*Math.PI/360),Math.tan(53*Math.PI/360)/2);
   lens.pan(43,-21);render();
   at(pixel(),W/2+43,H/2-21);
   render();at(pixel(),W/2+43,H/2-21)
 }
});
test('pinch center stays fixed throughout interpolation, recenter is smooth',()=>{
 const {lens,render,pixel,point,cam,element}=rig();
 const anchor=point(269,230);
 lens.zoomTo(-1.36*Math.log(2),{x:269,y:230});
 render(.016);at(pixel(anchor),269,230);
 render();at(pixel(anchor),269,230);
 lens.pan(48,-11);render();at(pixel(anchor),317,219);
 const start=cam.fov;
 element('observerHome').onclick();render(.016);
 assert.ok(cam.fov>start&&cam.fov<53);
 render();near(cam.fov,53);at(pixel(anchor),269,230);
 lens.pan(60,10);lens.zoomTo(.23);render();
 render(2,'another-village');at(pixel(),195,188);near(cam.fov,53)
});
test('fold preserves speed, pause state and scroll; guide, survey and decisions stay open',()=>{
 const {lens,render,panel,element,flags}=rig();
 const fold=element('observerFold'),pace=element('pace'),pause=element('pause');
 pace.textContent='10×';pause.setAttribute('aria-pressed','true');panel.scrollTop=183;
 fold.onclick();assert.equal(lens.folded,true);assert.equal(fold['aria-expanded'],'false');
 assert.ok(flags.has('observerFolded'));assert.equal(panel.scrollTop,0);
 fold.onclick();assert.equal(panel.scrollTop,183);
 assert.equal(pace.textContent,'10×');assert.equal(pause['aria-pressed'],'true');
 for(const flag of ['guide','survey']){
   flags.add(flag);fold.onclick();assert.equal(lens.folded,false);flags.delete(flag)
 }
 fold.onclick();pace.disabled=true;render();assert.equal(lens.folded,false);
 pace.disabled=false;fold.onclick();lens.zoomTo(-1000);render();
 near(Math.exp(-lens.zoom/1.36),3.6);lens.zoomTo(1000);near(Math.exp(-lens.zoom/1.36),.68);
 lens.reset();assert.equal(lens.folded,false);assert.equal(lens.zoom,0)
});
test('actual touch events move the pinch midpoint and preserve fractional zoom on release',async()=>{
 const {element,lens,pixel,point,render}=rig(),canvas=element('game');
 const {controls}=await import('./controls.js');
 let taps=0,observing=true;
 controls({zoomTo:(z,_,a)=>lens.zoomTo(z,a),getZoom:()=>lens.zoom,pan:lens.pan,
   isObserving:()=>observing,tap:()=>taps++});
 function finger(type,id,x,y){canvas[type]({pointerId:id,type,clientX:x,clientY:y,pointerType:'touch'})}
 const anchor=point(200,140);
 finger('pointerdown',1,150,140);finger('pointerdown',2,250,140);
 finger('pointermove',1,125,165);finger('pointermove',2,325,165);
 finger('pointerup',1,125,165);finger('pointerup',2,325,165);
 render();at(pixel(anchor),225,165);near(lens.zoom,-Math.log(2)*1.36);assert.equal(taps,0);
 element('observerHome').onclick();render();
 canvas.wheel({clientX:200,clientY:140,deltaY:-52,preventDefault(){}});
 render();at(pixel(anchor),200,140);
 lens.zoomTo(0);observing=false;
 finger('pointerdown',1,150,140);finger('pointerdown',2,250,140);
 finger('pointermove',2,350,140);finger('pointerup',1,150,140);finger('pointerup',2,350,140);
 near(lens.zoom,-1)
});
