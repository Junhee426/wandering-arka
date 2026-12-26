// Photo-style framing over the tracking camera. Offsets live in fractions
// of the unobscured viewport at 1×, independent of orientation and DPI.
const gain=1.36,limit=v=>Math.max(-.46,Math.min(.46,v));
const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
export function observer(panel){
 const home=document.getElementById('observerHome'),fold=document.getElementById('observerFold'),pace=document.getElementById('pace');
 let folded=false,scroll=0,focus,W=0,H=0;
 let x=0,y=0,inverse=1,tx=0,ty=0,target=1;
 home.innerHTML=icon('M8 4H5a1 1 0 0 0-1 1v3m12-4h3a1 1 0 0 1 1 1v3M4 16v3a1 1 0 0 0 1 1h3m8 0h3a1 1 0 0 0 1-1v-3M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z');
 home.title='관찰 시점 복귀';
 fold.innerHTML=icon('M4 5h16M6 11l6 6 6-6');
 function blocked(){
   return pace.disabled||panel.classList.contains('guide')||panel.classList.contains('survey')
 }
 function foldPanel(next){
   if(next)scroll=panel.scrollTop;
   folded=next;
   panel.classList.toggle('observerFolded',next);
   fold.title=next?'관찰창 펼치기':'관찰창 접기';
   fold.setAttribute('aria-label',fold.title);
   fold.setAttribute('aria-expanded',String(!next));
   panel.scrollTop=next?0:scroll
 }
 fold.onclick=()=>{if(folded||!blocked())foldPanel(!folded)};
 function center(){tx=ty=0;target=1}
 home.onclick=center;
 function reset(){
   scroll=x=y=W=H=0;inverse=1;focus=undefined;
   center();foldPanel(false)
 }
 function pan(dx,dy){
   if(!W||!H)return;
   tx=limit(tx+dx*target/W);ty=limit(ty+dy*target/H)
 }
 function zoomTo(v,anchor){
   const next=Math.max(1/3.6,Math.min(1/.68,Math.exp(v/gain)));
   if(anchor&&W&&H){
     // Keep the original point under a moving two-finger midpoint.
     const {x,y,dx=0,dy=0}=anchor;
     tx=limit(tx+((x-W/2)*(next-target)+dx*target)/W);
     ty=limit(ty+((y-H/2)*(next-target)+dy*target)/H)
   }
   target=next
 }
 function apply(cam,w,h,p,dt,key){
   if(folded&&blocked())foldPanel(false);
   if(focus!==undefined&&focus!==key)center();
   focus=key;
   // The tracking camera sets its normal view offset before each call.
   const {offsetX,offsetY}=cam.view;
   W=Math.max(1,w-2*offsetX);H=Math.max(1,h-2*offsetY);
   const k=1-Math.exp(-dt*18);
   x+=(tx-x)*k;y+=(ty-y)*k;inverse+=(target-inverse)*k;
   const factor=1+(inverse-1)*p;
   if(Math.abs(x)+Math.abs(y)+Math.abs(factor-1)<1e-6)return;
   cam.fov=Math.atan(Math.tan(cam.fov*Math.PI/360)*factor)*360/Math.PI;
   cam.setViewOffset(w,h,offsetX-x*W*p/factor,offsetY-y*H*p/factor,w,h)
 }
 reset();
 return {get folded(){return folded},get zoom(){return Math.log(target)*gain},zoomTo,pan,reset,apply}
}
