import * as T from './three.js';
export const R=168,PI=Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,p)=>a+(b-a)*p;
const {sin,cos,abs,hypot,exp,sqrt,max,min,pow}=Math;
export function smooth(a,b,x){let v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
export const vec=(x,y,z)=>new T.Vector3(x,y,z);
export function up(x,z){let d=hypot(x,z)||.0001,r=d/R;return vec(sin(r)*x/d,cos(r),sin(r)*z/d)}
export function pos(x,z,h=0){return up(x,z).multiplyScalar(R+h)}
export function proj(n){const k=R*Math.atan2(hypot(n.x,n.z),n.y)/(hypot(n.x,n.z)||1);return [k*n.x,k*n.z]}
export function align(obj,x,z,h=ground(x,z),yaw=0){obj.position.copy(pos(x,z,h));obj.quaternion.setFromUnitVectors(Y,up(x,z));obj.rotateY(yaw);return obj}
export const Y=vec(0,1,0);
let seed=3381;
export function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const tab=Float32Array.from({length:65536},()=>rand()*2-1);
function noise(x,y){let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,i=a+b*231;u=u*u*(3-2*u);v=v*v*(3-2*v);
return mix(mix(tab[i&65535],tab[(i+1)&65535],u),mix(tab[(i+231)&65535],tab[(i+232)&65535],u),v)}
export function lake(x,z){return hypot((x+8)/26,z/20)}
export function town(x,z){return Math.min(Math.max(18-x,x-51,z-16,-36-z),Math.max(-21-x,x-40,z+20,-44-z))}
export function ground(x,z){
 let d=hypot(x,z),f=smooth(54,94,d),h=0;
 if(f<1){
 let l=lake(x,z);
 let shore=mix(-2.3,.8,smooth(.83,1.045,l+.014*noise(x*.55,z*.55)));
 let hill=smooth(19,40,z)*(5.3+2.6*noise(x*.08,z*.07))+smooth(18,35,z)*smooth(3,13,abs(x))*3.1;
 let cliff=smooth(25,37,-x+noise(x*.17,z*.17)*2)*smooth(9,-5,z)*(10+3*noise(x*.048,z*.06));
 let terrain=cliff+hill+(1+noise(x*.077,z*.077))*smooth(32,56,d)*6+.25*noise(x*.26,z*.26);
 h=shore+smooth(0,7,town(x,z))*terrain*smooth(1.01,1.16,l);
 }
 if(f>0){
 let a=noise(.013*x+18,z*.013+12),b=noise(.029*x,z*.029),c=noise(.07*x,z*.07),e=noise(x*.18,z*.18);
 let ridge=exp(-pow((z+88-13*sin(x*.058))/27,2)-pow(x/123,2));
 let base=2+15*a+6*b+3*c+1.4*e+3*cos(x/64)-6*sin(z*.028);
 base+=ridge*(17+19*abs(c)+6*e)+smooth(68,95,x)*smooth(65,0,abs(z))*(7+6*b);
 if(d>450)base=mix(base,-7,smooth(450,522,d));
 h=mix(h,base,f);
 }
 return h;
}
function tint(x,z,h){
 const n=noise(x*.09,z*.09),dry=smooth(51,92,x+10*n)*smooth(100,33,abs(z)),c=new T.Color;
 if(h<.35)c.set(0x7fcab1);
 else if(h<.63)c.set(0xe1c780);
 else c.set(0x568446).lerp(new T.Color(0x96b359),clamp(.4+.6*n+.3*noise(.34*x,.34*z)));
 if(h>0)c.lerp(new T.Color(0xcf7546),dry);
 c.lerp(new T.Color(0x485268),smooth(10,19,h)).lerp(new T.Color(0xf4faff),smooth(18,25,h-3*n));
 c.multiplyScalar(.88+.15*rand()+.08*n);
 return c;
}
function geology(){
 const g=new T.BufferGeometry(),v=[],colors=[],idx=[],N=288;let lengths=[0];
 for(let r=.65;r<PI*R;r+=r<56?.77:r<154?1.7:3.75)lengths.push(r);lengths.push(PI*R);
 for(let j=0;j<lengths.length;j++){
   for(let i=0;i<N;i++){
   const k=j*N+i,next=j*N+((i+1)%N),ang=(i+(j%2)*.5)*2*PI/N;
   const d=lengths[j],x=sin(ang)*d,z=cos(ang)*d,h=ground(x,z),p=pos(x,z,h);
   v.push(...p.toArray());colors.push(...tint(x,z,h).toArray());
   if(j)idx.push(k-N,k,next,next,next-N,k-N);
   }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 mat.onBeforeCompile=(s)=>{
 s.vertexShader='varying vec3 gp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngp=position;');
 s.fragmentShader='varying vec3 gp;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 q=gp.xz;float blade=fract(sin(dot(floor(q*18.),vec2(127.1,311.7)))*43758.5);
 diffuseColor.rgb*=1.+(.15*(blade-.5)+.042*sin(3.*q.x+sin(4.*q.y)))*(1.-smoothstep(12.,40.,length(cameraPosition-gp)));`);
 };
 const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;return mesh;
}
function ocean(){
 const mat=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:`varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 v;uniform float time;
 void main(){
 vec3 n=normalize(v),V=normalize(cameraPosition-v); float d=distance(cameraPosition,v);
 float l=length((v.xz+vec2(8.,0.))/vec2(26.,20.));
 vec2 q=v.xz;float t=time;
 float w=sin(2.3*q.x+q.y*5.+1.5*sin(q.x+q.y*2.-t)+t)+.55*cos(3.*q.x-q.y*9.+t*1.6);
 float near=1.-smoothstep(35.,115.,d);
 vec3 wave=normalize(n+vec3(.025*sin(q.x*5.+t),0.,w*.053)*near);
 float f=pow(1.-abs(dot(wave,V)),3.);
 float light=max(.0,dot(n,normalize(vec3(-.6,.85,.45))));
 vec3 col=mix(vec3(.007,.062,.17),vec3(.02,.28,.39),.4+.28*sin(dot(n,vec3(10.,-5.,2.)))+.2*sin(dot(n,vec3(23.,9.,13.))));
 float lake=1.-smoothstep(1.,1.7,l);
 col=mix(col,mix(vec3(.012,.21,.33),vec3(.045,.56,.55),smoothstep(.31,1.,l)),lake);
 col*=.29+.84*light;
 col+=.022*w*near+vec3(.42,.46,.66)*f;
 float glint=pow(max(0.,dot(reflect(-V,wave),normalize(vec3(-.57,.47,.56)))),52.);
 col+=vec3(1.,.67,.35)*(glint+.3*near*smoothstep(1.35,1.55,w)*smoothstep(.80,.96,l)*lake);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(new T.SphereGeometry(R,224,144),mat);return mesh
}
export const pathPts=[[0,47],[0,36],[5,27],[12,21],[17,15],[19,8],[21,2]];
function promenade(group){
 let curve=new T.CatmullRomCurve3(pathPts.map(([x,z])=>vec(x,0,z))),pts=curve.getPoints(106),p=[],idx=[],colors=[];
 for(let i=0;i<pts.length;i++){
  let a=pts[i],dir=pts[min(i+1,pts.length-1)].clone().sub(pts[max(0,i-1)]).normalize();
  for(let j=0;j<11;j++){
   let off=(j-5)*.37,x=a.x+dir.z*off,z=a.z-dir.x*off;
   p.push(...pos(x,z,ground(x,z)+.085).toArray());
   let c=new T.Color(j===1||j===9?0x8c8a82:j===0||j===10?0x9b8c6f:0xc6bba5).multiplyScalar(.85+.16*rand());colors.push(...c.toArray());
   let k=i*11+j;if(i&&j)idx.push(k,k-11,k-1,k-1,k-11,k-12);
  }
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
 let m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));m.receiveShadow=true;group.add(m);
 return pts
}
function details(group,obstacles){
 const proto=new T.Object3D(),batches=new Map(),pts=promenade(group);
 const geos={tree:new T.ConeGeometry(1,1,7),foliage:new T.DodecahedronGeometry(1),wood:new T.CylinderGeometry(.64,1,1,5),flower:new T.OctahedronGeometry(.9),rock:new T.IcosahedronGeometry(1),cube:new T.BoxGeometry(),glass:new T.BoxGeometry(),cliff:new T.CylinderGeometry(.94,1.1,1,7)};
 function add(key,x,z,h,w,y,d,c,angle=0){
  let b=batches.get(key);if(!b)batches.set(key,b=[]),b=batches.get(key);
  align(proto,x,z,h,angle);proto.scale.set(w,y,d);proto.updateMatrix();b.push([proto.matrix.clone(),new T.Color(c)])
 }
 function gap(x,z){let best=1e6;for(let i=0;i<pts.length;i+=3)best=min(best,(x-pts[i].x)**2+(z-pts[i].z)**2);return sqrt(best)}
 function tree(x,z,s,kind){
 const h=ground(x,z);if(h<.66||h>16||town(x,z)<1||gap(x,z)<2.3||hypot(x,z-36)<5||abs(x+29)<4&&z<-1&&z>-16)return;
 const c=rand();
 if(hypot(x,z)<80)obstacles.push({x,z,r:.14*s});
 if(kind!==2)add('wood',x,z,h+.85*s,.16*s,2*s,.16*s,0x583b33);
 if(kind===0){
  let base=c>.6?0x145548:0x24603d;
  add('tree',x,z,h+1.58*s,1*s,2.1*s,s,base);
  add('tree',x,z,h+2.51*s,.82*s,2.5*s,.82*s,c>.6?0x2e7961:0x477946);
 }else if(kind===1){
  let red=c<.32;
  for(let i=0;i<3;i++)add('foliage',x+.74*s*cos(i*2),z+.74*s*sin(i*2),h+(1.9+.4*i)*s,1.23*s,.88*s,1.14*s,red?[0xbf4820,0xe46726,0xf38d32][i]:[0x346335,0x548336,0x7caa4f][i],i*.8);
 }else add('tree',x,z,h+1.4*s,s,3.8*s,s,c>.5?0x1a5147:0x3e6637);
 }
 for(let i=0;i<2450;i++){
  let x=(rand()-.5)*156,z=(rand()-.5)*140;
  if(Math.abs(x)<14&&z>17&&z<43&&gap(x,z)<5)continue;
  if(abs(x)<11&&z>17&&z<30)continue;
  if(noise(x*.08,z*.08)>.15||rand()<.15)tree(x,z,.49+rand()*.78,rand()<.3?1:0)
 }
 tree(-6.8,30,.8,1);tree(9,32,1.25,1);tree(-9,26,1.5,0);
 for(let i=0;i<7700;i++){
   let x=rand()*372-186,z=rand()*356-178;if(hypot(x,z)<68)continue;
   if(x>61&&abs(z)<80)continue;
   if(noise(x*.04,z*.04)>-.1)tree(x,z,1.05+rand()*1.35,2)
 }
 for(let i=0;i<680;i++){
   const x=rand()*194-97,z=rand()*160-98,h=ground(x,z);if(town(x,z)<1||h<.46||gap(x,z)<2.45||hypot(x,z-36)<5)continue;
   const s=rand()**3*1.25+.22;
   add('rock',x,z,h,s*1.27,s*.85,s,rand()>.5?0x687789:0x616871,rand()*5);
   if(s>.78)obstacles.push({x,z,r:s*.74});
 }
 for(let i=0;i<2100;i++){
  let x=rand()*27-11,z=rand()*20+21,h=ground(x,z);if(gap(x,z)<1.87||h<0)continue;
  let s=.1+.19*rand();
  add('tree',x,z,h+s*.32,s*.36,s,s*.32,rand()>.5?0x87ac40:0x456c31);
  if(rand()<.24)add('flower',x,z,h+s*.78,.065,.055,.065,rand()>.4?0xffc531:0xfff1bd);
 }
 for(let i=8;i<pts.length-6;i+=13)for(let sign of [-1,1]){
   const q=pts[i],d=pts[i+1].clone().sub(q).normalize(),x=q.x+d.z*2*sign,z=q.z-d.x*2*sign,h=ground(x,z);
   add('cube',x,z,h+.37,.19,.92,.19,0x253647);add('glass',x,z,h+.74,.2,.22,.2,0xffdf96)
 }
 // Layered basalt ledge at the source of the lake.
 for(let i=0;i<74;i++){
  const a=2.96+rand()*1.25,r=1.11+.15*rand(),x=-8+26*r*cos(a),z=20*r*sin(a),h=5.5+2*sin(a*11)+rand()*1.4;
  if(x<-24&&z<-2){add('cliff',x,z,h/2-1,1.9,h+2,1.7,rand()>.5?0x535767:0x676878,i);add('cliff',x,z,h,1.85,.39,1.8,0x648541,i);obstacles.push({x,z,r:1.65})}
 }
 for(let i=0;i<110;i++){
   let x=73+rand()*50,z=rand()*95-52,h=ground(x,z);if(h<.9||noise(x*.1,z*.1)<-.02)continue;
   let s=2+rand()*4;add('cliff',x,z,h+s*.54,s,s*1.9,s,0xa64b32,i);add('cliff',x,z,h+s*1.42,s*.92,1,s*.93,0xe28a4c,i);obstacles.push({x,z,r:s*.85})
 }
 for(let [key,b] of batches){
 let m=new T.InstancedMesh(geos[key],key==='glass'?new T.MeshBasicMaterial():new T.MeshLambertMaterial({flatShading:true}),b.length);
 b.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});m.castShadow=['rock','foliage','tree','cube','cliff'].includes(key);m.receiveShadow=true;group.add(m)
 }
}
function falls(group){
 const geo=new T.BufferGeometry(),p=[],idx=[],uv=[];
 for(let i=0;i<=36;i++)for(let j=0;j<=16;j++){
  let f=i/36,w=(j-8)*.37, x=-32.25+5.35*f+w*.41,z=-11.3+2.5*f-w*.89;
  p.push(...pos(x,z,8.25-8.35*f*f+.08*sin(j*3)).toArray());uv.push(j/16,f);
  let k=i*17+j;if(i&&j)idx.push(k,k-1,k-17,k-17,k-1,k-18);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float t;
 void main(){float m=sin(v.x*82.+sin(v.y*13.-t*6.))+sin(128.*v.x+v.y*3.)+sin(v.y*19.-t*12.+v.x*50.);
 gl_FragColor=vec4(mix(vec3(.13,.5,.73),vec3(.85,1.,1.),.55+.13*m),1.);
 #include <colorspace_fragment>
 }`});group.add(new T.Mesh(geo,mat));return mat;
}
export function makeWorld(scene,obstacles){
 const land=geology(),water=ocean(),detail=new T.Group();scene.add(land,water,detail);
 details(detail,obstacles);const fall=falls(detail);
 const rim=new T.Mesh(new T.SphereGeometry(R+1.7,128,80),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{a:{value:0}},vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 p;uniform float a;void main(){float f=pow(1.-max(0.,dot(normalize(cameraPosition-p),normalize(p))),3.5);gl_FragColor=vec4(.28,.77,1.,a*f*.98);}`}));
 const veil=new T.Mesh(new T.SphereGeometry(590,40,20),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,uniforms:{n:{value:vec(0,1,0)},a:{value:1}},vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 d;uniform vec3 n;uniform float a;
 void main(){vec3 dir=normalize(d);float h=dot(dir,n);
 vec3 color=mix(vec3(1.,.65,.44),vec3(.48,.48,.72),smoothstep(-.11,.16,h));color=mix(color,vec3(.075,.14,.36),smoothstep(.09,.46,h));
 float f=1.-smoothstep(-.18,.23,h);
 float wisps=.5+.24*sin(dir.x*18.+dir.z*25.+2.*sin(dir.z*13.))+ .23*sin(dir.x*41.+dir.z*29.+sin(h*32.));
 color=mix(color,vec3(1.,.68,.58),.38*wisps*exp(-pow(abs(h-.03-.032*wisps)*16.,2.)));
 gl_FragColor=vec4(color,a*(.19+.68*f));}`}));
 veil.renderOrder=-5;scene.add(rim,veil);
 return (t,cam,zoom,n)=>{
  water.material.uniforms.time.value=t;fall.uniforms.t.value=t;
  veil.position.copy(cam.position);veil.material.uniforms.n.value.copy(n);
  veil.material.uniforms.a.value=1-smooth(0,1.21,zoom);veil.visible=zoom<1.22;
  rim.material.uniforms.a.value=smooth(1.12,1.9,zoom);rim.visible=zoom>1.12;
  detail.visible=zoom<2.52;
 }
}
