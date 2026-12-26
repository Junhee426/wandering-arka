import * as T from './three.js';
import {pos,up,ground,vec,Y} from './world.js?v=05';
import {colors,townName} from './league.js';
import {port} from './freight.js';

const sites=[[13.8,41,11.3,-1.42],[4.75,47.8,8.4,-2.92],[-31,6.8,1.7,.2],[-41,9,4.4,2.3]];
// Distances are scaled to the part of the canvas left free by the mobile panel.
export function atlas(l,board,labels){
 const X=vec(1,0,0),rot=new T.Quaternion(),aim=new T.Quaternion(),tilt=new T.Quaternion();
 const eye=vec();
 let valid=false,orbital=false;
 function look(cam,w,h,W,H,dt,p){
   const focus=board.focus,show=board.orbit;
   let target,distance;
   if(show){
     target=vec(0,0,0);
     aim.setFromAxisAngle(X,-1.12);
     distance=237/Math.sin(Math.atan(Math.tan(53*Math.PI/360)*Math.min(W,H)/h))
   }else{
     let x,z,y,yaw=0,pitch=-1.12,size;
     if(focus>=2){
       [x,z,y,yaw]=sites[l.towns[focus].plot];size=16.5;
       if(l.towns[focus].plot===3)pitch=-.99
     }else if(focus>=0){
       [x,z]=focus?[ -18,25.8 ]:[10.5,26];
       size=31;y=ground(x,z)+2
     }else{
       const expanded=l.towns[2]||l.towns[3];
       x=expanded?-12:-6;z=expanded?26:24.8;
       yaw=expanded?(H>W?.35:-.33):0;pitch=-1.08;
       y=expanded?7.7:5.5;
       size=expanded?(H>W?74:68):43
     }
     distance=size*h/Math.min(W,H);
     target=pos(x,z,y);
     aim.setFromUnitVectors(Y,up(x,z)).multiply(tilt.setFromAxisAngle(Y,yaw)).multiply(tilt.setFromAxisAngle(X,pitch))
   }
   const k=!valid||show!==orbital?1:1-Math.exp(-dt*9);
   valid=true;orbital=show;
   rot.slerp(aim,k);
   eye.lerp(vec(0,0,distance).applyQuaternion(aim).add(target),k);
   cam.quaternion.slerp(rot,p);cam.position.lerp(eye,p);
   cam.near=show?3:.23;cam.fov=53;cam.setViewOffset(w,h,(w-W)*p/2,(h-H)*p/2,w,h)
 }
 function mark(cam,visible,w,h,W,H){
   const placed=[];
   for(const [i,el] of labels.entries()){
     const t=l.towns[i];
     el.hidden=true;
     if(!visible||!t||board.focus>=0||board.orbit)continue;
     const [x,z]=port(i,t),v=pos(x,z,ground(x,z)+6.1).project(cam);
     const px=(v.x+1)*w/2,py=(1-v.y)*h/2-5;
     if(v.z>1||px<0||px>W||py<0||py>H)continue;
     if(el.textContent!==townName(l,i))el.textContent=townName(l,i);
     el.style.setProperty('--dye',colors[t.kind]||'#d7f6ff');
     const left=Math.max(42,Math.min(W-42,px));
     let top=Math.max(40,py);
     for(const b of placed)if(Math.abs(b.left-left)<77&&Math.abs(b.top-top)<31)top=b.top+31;
     el.style.left=left+'px';el.style.top=top+'px';el.hidden=false;placed.push({left,top})
   }
 }
 function pick(x,y){
   if(board.focus>=0||board.orbit)return true;
   for(const [i,el] of labels.entries()){
     if(el.hidden)continue;
     const r=el.getBoundingClientRect();
     if(x>r.left-4&&x<r.right+4&&y>r.top-6&&y<r.bottom+40){board.select(i);break}
   }
   return true
 }
 return {look,mark,pick,reset(){valid=false}}
}
