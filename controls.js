import {$} from './hud.js';
import {clamp} from './world.js';
export function controls({zoomTo,getZoom,pan,scan,boost,pause,tap,isObserving=()=>false}){
 const canvas=$('game'),stick=$('joystick'),knob=$('knob');
 const fingers=new Map(),keys=new Set();
 let joystickId=null,x=0,y=0,span=0,startZoom=0,moved=0;
 function pair(){const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 function startPinch(){
   if(fingers.size===2){span=Math.max(pair(),6);startZoom=getZoom();moved=99}
 }
 function down(event){
   if(event.button!==0&&event.pointerType==='mouse')return;
   const {pointerId:id,clientX:x,clientY:y}=event;
   canvas.setPointerCapture(id);fingers.set(id,{x,y});
   if(fingers.size===1)moved=0;
   startPinch()
 }
 function move(event){
   const {pointerId:id,clientX:x,clientY:y}=event,p=fingers.get(id);
   if(!p)return;
   const dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;moved+=Math.hypot(dx,dy);
   if(fingers.size===2){
     const [a,b]=fingers.values();
     const anchor=isObserving()?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,dx:dx/2,dy:dy/2}:undefined;
     zoomTo(startZoom+Math.log(span/Math.max(pair(),6))*1.36,false,anchor)
   }
   else if(fingers.size===1&&moved>3)pan(dx,dy)
 }
 function up(e){
  if(!fingers.has(e.pointerId))return;
  if(fingers.size===1&&moved<7&&e.type==='pointerup')tap(e.clientX,e.clientY);
  if(fingers.size===2&&e.type==='pointerup'&&!isObserving()){const z=getZoom();if(Math.abs(Math.round(z)-z)<.14)zoomTo(Math.round(z),false)}
  fingers.delete(e.pointerId);startPinch();
 }
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
 for(const key of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(key,up);
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();
   const anchor=isObserving()?{x:e.clientX,y:e.clientY}:undefined;
   zoomTo(getZoom()+clamp(e.deltaY*(e.deltaMode?22:1)*.0028,-.46,.46),false,anchor)
 },{passive:false});
 document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
 document.addEventListener('gesturechange',e=>e.preventDefault(),{passive:false});
 document.addEventListener('contextmenu',e=>e.preventDefault());
 function shift(e){
  if(joystickId!==e.pointerId)return;
  const r=stick.getBoundingClientRect(),d=r.width*.38;
  x=(e.clientX-r.x-r.width/2)/d;y=(e.clientY-r.y-r.height/2)/d;
  const k=Math.max(1,Math.hypot(x,y));x/=k;y/=k;
  knob.style.transform='translate('+x*d+'px,'+y*d+'px)'
 }
 function resetStick(){joystickId=null;x=y=0;knob.style.transform=''}
 stick.onpointerdown=e=>{if(joystickId!==null)return;stick.setPointerCapture(e.pointerId);joystickId=e.pointerId;shift(e)};
 stick.onpointermove=shift;stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===joystickId)resetStick()};
 function reset(){keys.clear();resetStick();fingers.clear()}
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
 window.addEventListener('keydown',e=>{
  if($('tips').open||e.metaKey||e.ctrlKey||e.altKey)return;
  keys.add(e.code);if(e.repeat)return;
  if(e.key.match(/^[1-4]$/))zoomTo(+e.key-1,true);
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')boost();
  if(e.code==='Space'){e.preventDefault();scan()}
  if(e.code==='Escape')pause()
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 return {read(){let a=x+(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft')),b=y+(keys.has('KeyS')||keys.has('ArrowDown'))-(keys.has('KeyW')||keys.has('ArrowUp'));
 let k=Math.max(1,Math.hypot(a,b));return [a/k,b/k]},reset,resetStick};
}
