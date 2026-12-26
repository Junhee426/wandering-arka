// Canvas renderer for devices where a WebGL context cannot be created.
import * as T from './three.js';
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(x,y,a)=>x+(y-x)*a;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const pi=Math.PI,tau=pi*2;
const q=new T.Vector3(),axis=new T.Vector3(),direction=new T.Vector3();
const bake={};
let seed=4861;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const lookup=Float32Array.from({length:65536},rnd);
function noise(x,y){
 let X=Math.floor(x),Y=Math.floor(y),a=smooth(x-X),b=smooth(y-Y);
 let i=(X+Y*256)&65535;
 return mix(mix(lookup[i],lookup[(i+1)&65535],a),mix(lookup[(i+256)&65535],lookup[(i+257)&65535],a),b);
}
function surface(w,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 return c.getContext('2d');
}
function stops(g,...colors){colors.forEach(([a,c])=>g.addColorStop(a,c));return g}
function glow(c,x,y,r,colour){
 let g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,colour);g.addColorStop(1,'rgba(0,0,0,0)');
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function sphere(icy){
 const S=icy?266:368;
 const c=surface(S),image=c.createImageData(S,S),data=image.data;
 for(let j=0,i=0;j<S;j++)for(let k=0;k<S;k++,i+=4){
  let x=(k+.5)*2/S-1,y=(S-j-.5)*2/S-1,dd=x*x+y*y;
  if(dd>1)continue;
  let z=Math.sqrt(1-dd),a=Math.atan2(x,z),b=Math.asin(y);
  let shade=smooth((-.85*x+.36*y+.23*z+.36)/1.29),rim=(1-z)**3;
  let r,g,B;
  if(icy){
   let f=noise(a*4,b*4),m=noise(a*13.2,b*13.2),u=noise(a*29,b*29);
   let edge=Math.abs(a-.52*b-.18*Math.sin(5*b)-.1*Math.sin(8*b)-.46*f-.11*m-.075*u+.25);
   edge=Math.min(edge,.048+Math.abs(b-.18*a-.25*f+.24*m));
   const crack=smooth((edge-.069)*23);
   const lum=(.44*f+.31*m+.24*u+ .23*rnd()+.23)*(.22+1.18*shade);
   const iceLight=1-smooth(edge*8.9);
   r=mix(2,217*lum,crack);
   g=mix(42+161*iceLight,210*lum+20,crack)+34*rim;
   B=mix(55+186*iceLight,222*lum+47,crack)+78*rim;
  }else{
   let s=3.8*a,v=b*9.6;
   let f=noise(s,v),g1=noise(s*3+f*2,v*1.8+f),u=noise(s*11,v*5+f);
   v+=.42*(f-.5)+.25*(g1-.5)+.09*(u-.5)+.054*Math.sin(3.2*s+v*1.76);
   let grain=noise(s*9,v*14);
   let mask=clamp(.52+.29*Math.sin(2*v)+.18*Math.sin(6.28*v+grain)+.11*Math.sin(v*10+2)+.067*Math.sin(v*25)+.28*(grain-.5)+.16*(g1-.5));
   let red=smooth((mask-.05)*1.82),white=smooth((mask-.34)*1.5);
   let l=Math.pow(shade,.63),shine=(rim*.94+shade**6*.31)*shade,detail=grain*9;
   r=4+(230*red+50*white+40+detail)*(.07+l)+220*shine+14*rim;
   g=10+(80*red+120*white+24+detail)*(.067+l)+135*shine+24*rim;
   B=19+(30*red+105*white+48+detail)*(.071+l)+44*shine+63*rim;
  }
  data[i]=r;data[i+1]=g;data[i+2]=B;data[i+3]=255*clamp((1-dd)*S/3);
 }
 c.putImageData(image,0,0);return c.canvas;
}
function ringLayer(){
 const c=surface(1500,370);c.translate(750,185);c.scale(278,66);
 for(let i=0;i<386;i++){
  const r=1.23+i*.00356;
  const opacity=clamp(.59+.13*Math.sin(r*96)+.12*Math.cos(r*185)+.19*(rnd()-.5))*smooth((r-1.23)/.21)*smooth((2.56-r)/.23);
  if(Math.abs(r-1.866)<.023||Math.abs(r-2.25)<.012)continue;
  c.globalAlpha=i===385?.39:opacity;
  let l=(Math.sin(r*47)+rnd())*16;
  c.strokeStyle='rgb('+[247+l,179+l,134+l].map(Math.round).join(',')+')';
  c.lineWidth=.0057;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
 }
 c.globalCompositeOperation='source-atop';c.globalAlpha=1;
 c.fillStyle=stops(c.createLinearGradient(-2.7,0,2.7,0),[0,'#ffd1a555'],[.5,'#261c400a'],[1,'#0c0e30b3']);
 c.fillRect(-2.7,-2.8,5.4,5.6);
 return c.canvas;
}
function starLayer(){
 const c=surface(1640,900);
 for(let i=0;i<350;i++){
  const x=rnd()*1640,y=1090-.32*x+(rnd()-.5)*210;
  glow(c,x,y,8+rnd()*99,'rgba(38,108,202,'+(rnd()*.075)+')')
 }
 for(let i=0;i<2250;i++){
  let x=rnd()*1640,y=rnd()*900,p=rnd()**8;
  if(p>.79)glow(c,x,y,p*6,'#70acff5a');
  c.globalAlpha=.3+rnd()*.7;
  c.fillStyle=i%13===0?'#ffe4ce':'#d8eaff';c.fillRect(x,y,.75+1.34*p,.75+1.34*p);
 }
 return c.canvas;
}
function cloudLayer(){
 const c=surface(1280,232);
 for(let i=0;i<25;i++){
  let x=rnd()*1280,y=36+rnd()*150;
  for(let j=0;j<15;j++){
   let h=rnd()*12+5,dx=x+j*7,dy=y+15*Math.sin(j*.4)+rnd()*6;
   c.fillStyle=stops(c.createLinearGradient(0,dy-h,0,dy+h),[0,'#ffe6b7'],[.24,'#ffa37a'],[1,'#b67693']);
   c.beginPath();c.ellipse(dx,dy,16+20*rnd(),h,0,0,tau);c.fill()
  }
 }
 return c.canvas;
}
function planet(c,object,cam,W,H,icy,daylight){
 q.copy(object.position).applyMatrix4(cam.matrixWorldInverse);
 const distance=-q.z;if(distance<1)return;
 const radius=object.scale.x*cam.projectionMatrix.elements[5]*H*.5/distance;
 q.applyMatrix4(cam.projectionMatrix);
 let x=(q.x+1)*W*.5,y=(1-q.y)*H*.5;
 const extent=radius*(icy?1.22:2.75);
 if(radius<1||x+extent<0||x-extent>W||y+extent<0||y-extent>H)return;
 c.save();c.translate(x,y);
 c.globalAlpha=1-daylight*.27;
 if(icy){
  bake.ice??=sphere(true);
  glow(c,0,0,radius*1.25,'#63dfffbc');
  c.drawImage(bake.ice,-radius,-radius,2*radius,2*radius);
 }else{
  bake.gas??=sphere(false);bake.rings??=ringLayer();
  axis.set(0,1,0).applyQuaternion(object.quaternion);
  const tilt=clamp(Math.abs(axis.dot(direction.copy(cam.position).sub(object.position).normalize())));
  axis.transformDirection(cam.matrixWorldInverse);
  c.rotate(Math.atan2(axis.x,axis.y));
  const r=radius,hw=r*750/278,hh=r*185/66*Math.max(.013,tilt);
  c.drawImage(bake.rings,0,0,1500,185,-hw,-hh,hw*2,hh);
  glow(c,-.41*r,-.32*r,r*.75,'#ff9a5acf');
  c.drawImage(bake.gas,-r,-r,2*r,2*r);
  c.drawImage(bake.rings,0,185,1500,185,-hw,0,hw*2,hh);
 }
 c.restore()
}
export function drawSky(ctx,cam,space,z,t,W,H){
 const day=1-smooth((z-.06)/1.53),flight=smooth(z-2);
 ctx.save();
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 ctx.fillStyle=stops(ctx.createLinearGradient(0,0,0,H),[0,'#03081a'],[.43,'#030917'],[1,'#05152b']);
 ctx.fillRect(0,0,W,H);
 const down=direction.copy(cam.position).normalize().dot(q.setFromMatrixColumn(cam.matrixWorld,2));
 const horizon=clamp(.5+(.227-down)*cam.projectionMatrix.elements[5]/2);
 if(day>0){
  ctx.globalAlpha=day;
  const h=Math.max(horizon*H,H*.12);
  ctx.fillStyle=stops(ctx.createLinearGradient(0,0,0,h*1.16),[0,'#273c7c'],[.26,'#525d99'],[.57,'#b3819e'],[.82,'#ffc29a'],[1,'#ffe9c9']);
  ctx.fillRect(0,0,W,H);
 }
 bake.stars??=starLayer();
 ctx.globalAlpha=1-day*.54;
 let sw=Math.max(W*1.12,H*1.83),sh=sw/1.8222;
 ctx.drawImage(bake.stars,(W-sw)*(.5+.36*cam.matrixWorld.elements[8]),(H-sh)*.56,sw,sh);
 const sx=W*(.069+.016*Math.sin(t*.015)),sy=H*mix(.218,horizon-.093,day);
 ctx.globalAlpha=.85*Math.max(day,flight);
 glow(ctx,sx,sy,H*.38,'#ff8c484f');glow(ctx,sx,sy,H*.095,'#ffb46194');glow(ctx,sx,sy,H*.046,'#ffdb8de9');
 ctx.fillStyle='#fff4d8';ctx.beginPath();ctx.arc(sx,sy,H*(.006+day*.023),0,tau);ctx.fill();
 ctx.globalAlpha=1;
 planet(ctx,space.giant,cam,W,H,false,day);
 if(space.moon.visible)planet(ctx,space.moon,cam,W,H,true,0);
 if(day>0){
  const h=Math.max(.14,horizon)*H;
  ctx.globalAlpha=day;
  ctx.fillStyle=stops(ctx.createLinearGradient(0,0,0,h),[0,'#6078d200'],[.48,'#ffc6ab13'],[1,'#ffc790eb']);
  ctx.fillRect(0,0,W,H);
  bake.clouds??=cloudLayer();
  ctx.globalAlpha=.56*day;ctx.drawImage(bake.clouds,0,h-H*.28,W,H*.34);
 }
 ctx.restore();
}
