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
// The lake, waterfall and cloud layer share a small, tileable noise field.
// Reusing the existing lookup table keeps the world seed and placement intact.
function weatherTexture(){
 const q=new T.DataTexture(Uint8Array.from(tab,v=>(v+1)*127.5),256,256,T.RedFormat);
 q.wrapS=q.wrapT=T.RepeatWrapping;q.minFilter=q.magFilter=T.LinearFilter;
 q.needsUpdate=true;return q;
}
const weatherGLSL=`
 uniform sampler2D field;
 float grain(vec2 p){return texture2D(field,(p+.5)/256.).r;}
 float billow(vec2 p){
  mat2 m=mat2(1.66,1.2,-1.2,1.66);
  return .562*grain(p)+.276*grain(m*p)+.162*grain(2.12*m*p);
 }`;
function ocean(field){
 const g=new T.SphereGeometry(R,224,144),n=g.attributes.normal;
 // The actual height field colours the shallows, even on the far hemisphere.
 // Compute this once per vertex instead of sampling terrain in the render loop.
 const bed=new Float32Array(n.count),dir=vec();
 for(let i=0;i<n.count;i++)bed[i]=ground(...proj(dir.fromBufferAttribute(n,i)));
 g.setAttribute('bed',new T.BufferAttribute(bed,1));
 const mat=new T.ShaderMaterial({uniforms:{time:{value:0},field:{value:field}},
 vertexShader:`attribute float bed;varying vec3 v;varying float bottom;
 void main(){v=position;bottom=bed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:weatherGLSL+`
 varying vec3 v;varying float bottom;uniform float time;
 // Broad, broken streaks below the windows. A higher lamp produces a longer
 // reflection. The sideways displacement follows the capillary waves.
 float glitter(vec2 offset,vec2 axis,float height,float skew){
  float z=dot(offset,axis);
  float w=dot(offset,vec2(-axis.y,axis.x))+skew*(.44+.029*abs(z));
  float cone=.12+.002*z*z;
  return smoothstep(-.35,.75,z)*(cone/(cone+w*w))*(height/(height+z*z));
 }
 void main(){
 vec3 N=normalize(v),V=normalize(cameraPosition-v);
 float d=distance(cameraPosition,v);
 float detail=1.-smoothstep(65.,158.,d);
 vec2 sea=v.xz+v.y*vec2(.29,.57);
 float t=time;
 vec3 L=normalize(vec3(-.65,.69,.33));
 float light=smoothstep(-.36,.9,dot(N,L));
 float a=billow(sea*.096);
 float shelf=1.-smoothstep(.12,9.,-bottom+1.9*(a-.5));
 float coast=1.-smoothstep(.025,.84,abs(bottom+.34*(a-.52)));
 vec3 col=mix(vec3(.003,.032,.116),vec3(.009,.154,.324),a);
 col=mix(col,vec3(.013,.466,.456),shelf*(.59+.35*a));
 col+=coast*vec3(.076,.194,.177);
 vec2 q=v.xz;
 // Correct tangent-plane distortion over the town without a per-pixel atan.
 q*=1.+dot(q,q)/169344.;
 float lakeDist=length((q+vec2(8.,0.))/vec2(26.,20.));
 float lake=step(.91,N.y)*(1.-smoothstep(1.,1.39,lakeDist));
 float ripple=0.,wrinkle=0.;
 if(detail>.001){
  float current=grain(q*.43-vec2(.12,.14)*t);
  vec2 coords=vec2(q.x*.81,q.y*3.3)+current*1.35;
  ripple=grain(coords+vec2(.33,-.88)*t)-.5;
  wrinkle=grain(coords*vec2(3.4,2.)+vec2(-.7,1.29)*t)-.5;
 }
 vec3 wave=normalize(N+detail*vec3(wrinkle*.094,0.,.18*ripple+.076*wrinkle));
 float fresnel=pow(max(0.,1.-abs(dot(wave,V))),3.);
 vec3 reflection=reflect(-V,wave);
 float sparkle=pow(max(0.,dot(reflection,L)),88.);
 if(lake>.001){
  float shallow=smoothstep(.65,.995,lakeDist+.033*(a-.5));
  vec3 lakeColor=mix(vec3(.005,.114,.23),vec3(.015,.50,.44),.23*a+.78*shallow);
  float lip=abs(lakeDist-.978+.012*(a-.5+ripple));
  lakeColor+=vec3(.082,.142,.13)*(1.-smoothstep(.001,.024,lip));
  float track=-.3-.174*q.x+.018*min(q.x,0.)*min(q.x,0.);
  lakeColor*=1.-.37*(1.-smoothstep(.62,2.05,abs(q.y-track+1.26)));
  col=mix(col,lakeColor,lake);
 }
 col*=.2+.89*light;
 col+=vec3(.115,.19,.347)*fresnel;
 col+=vec3(1.,.74,.51)*sparkle*.83;
 if(detail>.001){
  vec3 sky=mix(vec3(.263,.31,.57),vec3(.98,.603,.367),smoothstep(.0,.73,-reflection.x));
  col+=detail*(.073*ripple+.055*wrinkle+.23*fresnel)*sky;
  col+=vec3(.45,.8,.86)*detail*smoothstep(.465,.661,ripple+.51*wrinkle);
  if(lake>.001){
   vec2 axis=normalize(-V.xz+vec2(.00001,.00003));
   float skew=2.36*ripple+wrinkle;
   // Tower, arrival hall, waterfront apartments and four lamps on the viaduct.
   float lights=glitter(vec2(16.,-19.)-q,axis,335.,skew)
     +glitter(vec2(21.,-1.)-q,axis,77.,skew)
     +glitter(vec2(5.6,-25.)-q,axis,95.,skew)
     +glitter(vec2(-2.9,-25.)-q,axis,72.,skew)
     +.67*(glitter(vec2(-13.,4.)-q,axis,36.,skew)
     +glitter(vec2(-6.,1.)-q,axis,36.,skew)
     +glitter(vec2(.7,-.6)-q,axis,36.,skew)
     +glitter(vec2(9.,-1.6)-q,axis,36.,skew));
   float facets=smoothstep(.02,.54,.18+ripple+wrinkle*.83);
   col+=vec3(1.,.472,.107)*lights*lake*(.07+1.31*facets*facets)*detail*(1.-.82*abs(V.y));
   // Elliptical spray footprint and expanding rings at the foot of the falls.
   vec2 df=q+vec2(26.9,8.8);
   float rad=length(vec2(dot(df,vec2(.92,.42)),dot(df,vec2(-.42,.92))*.49));
   float ring=sin(rad*6.4-4.4*t+2.*ripple);
   float spray=(1.-smoothstep(.17,2.25,rad+wrinkle))*(.76+ripple*.46);
   spray+=.34*smoothstep(.66,1.,ring)*(1.-smoothstep(1.45,6.44,rad));
   col=mix(col,vec3(.65,.89,1.),clamp(spray*detail,0.,1.));
  }
 }
 gl_FragColor=vec4(max(col,vec3(.001)),1.);
 #include <colorspace_fragment>
 }`});
 return new T.Mesh(g,mat)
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
function details(group,obstacles,reserved){
 const onLot=(x,z,r)=>reserved.some(([a,b])=>(x-a)**2+(z-b)**2<r*r);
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
 if(onLot(x,z,2.05+.8*s))return;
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
 tree(-6.8,30,.8,1);tree(12.8,32,1.18,1);tree(-9,26,1.5,0);
 for(let i=0;i<7700;i++){
   let x=rand()*372-186,z=rand()*356-178;if(hypot(x,z)<68)continue;
   if(x>61&&abs(z)<80)continue;
   if(noise(x*.04,z*.04)>-.1)tree(x,z,1.05+rand()*1.35,2)
 }
 for(let i=0;i<680;i++){
   const x=rand()*194-97,z=rand()*160-98,h=ground(x,z);if(town(x,z)<1||h<.46||gap(x,z)<2.45||hypot(x,z-36)<5)continue;
   const s=rand()**3*1.25+.22;
   const shade=rand()>.5?0x687789:0x616871,yaw=rand()*5;
   if(onLot(x,z,1.8+s))continue;
   add('rock',x,z,h,s*1.27,s*.85,s,shade,yaw);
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
function falls(group,field){
 const geo=new T.BufferGeometry(),p=[],idx=[],uv=[];
 for(let i=0;i<=36;i++)for(let j=0;j<=16;j++){
  let f=i/36,w=(j-8)*.37, x=-32.25+5.35*f+w*.41,z=-11.3+2.5*f-w*.89;
  p.push(...pos(x,z,8.25-8.35*f*f+.08*sin(j*3)).toArray());uv.push(j/16,f);
  let k=i*17+j;if(i&&j)idx.push(k,k-1,k-17,k-17,k-1,k-18);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:{value:0},field:{value:field}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:weatherGLSL+`
 varying vec2 v;uniform float t;
 void main(){
   float drift=grain(vec2(v.x*7.,v.y*4.-t*1.94));
   float x=v.x+.02*v.y*(drift-.5);
   float stream=billow(vec2(x*20.,v.y*4.-t*4.43));
   float thread=grain(vec2(x*89.,v.y*8.-t*11.72));
   float eddy=grain(vec2(x*38.+drift,v.y*37.-t*21.));
   vec3 water=mix(vec3(.035,.262,.414),vec3(.64,.91,1.),smoothstep(.09,.78,stream*.75+thread*.42));
   float froth=smoothstep(.76,1.,v.y)*(.48+.44*eddy)+.4*smoothstep(.64,.89,thread);
   gl_FragColor=vec4(mix(water,vec3(.96,1.,1.),min(1.,froth)),1.);
   #include <colorspace_fragment>
 }`});
 group.add(new T.Mesh(geo,mat));
 // Ballistic droplets use deterministic phases independent of the city seed.
 // The point shader shares the waterfall clock, but is invisible to the CPU path.
 const mistGeo=new T.BufferGeometry(),spray=[];
 for(let i=0;i<111;i++){
  const across=tab[i+103]*2.84;
  spray.push(...pos(-26.9+.41*across,-8.8-.89*across,.03).toArray());
 }
 mistGeo.setAttribute('position',new T.Float32BufferAttribute(spray,3));
 const mistMat=new T.ShaderMaterial({uniforms:{phase:mat.uniforms.t},
  transparent:true,depthWrite:false,
  vertexShader:`uniform float phase;varying float opacity;
   void main(){
    float id=float(gl_VertexID);
    float cycle=fract(phase*(.67+.28*fract(id*.725))+id*.619);
    float h=.74+.77*fract(id*.837);
    vec3 p=position+vec3(.45+fract(id*.193)*1.72,0.,.33+sin(id*17.3))*cycle;
    p+=normalize(position)*(4.*h*cycle*(1.-cycle));
    opacity=(1.-cycle)*smoothstep(.0,.2,cycle)*.39;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_PointSize=clamp((420.+cycle*490.)/max(.1,-eye.z),1.,72.);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`varying float opacity;void main(){
   vec2 v=gl_PointCoord-.5;
   float alpha=opacity*(1.-smoothstep(0.,.248,dot(v,v)));
   gl_FragColor=vec4(.88,.97,1.,alpha);
  }`});
 group.add(new T.Points(mistGeo,mistMat));return mat;
}
const skyVertex=`varying vec3 p;
  void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
function atmosphere(field){
 // A single transparent shell colours both the limb and thin drifting clouds.
 // Altitude through the sight line avoids a hard blue circle just outside land.
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{field:{value:field},density:{value:0},clock:{value:0}},
  vertexShader:skyVertex,fragmentShader:weatherGLSL+`
   varying vec3 p;uniform float density,clock;
   void main(){
    vec3 N=normalize(p),V=normalize(cameraPosition-p);
    float b=length(cross(V,p))-168.;
    float sun=dot(N,normalize(vec3(-.74,.71,.28)));
    float lit=smoothstep(-.47,.71,sun);
    float outer=exp(-.39*max(0.,b))*(1.-smoothstep(6.,10.,b));
    float halo=outer*exp(.055*min(0.,b));
    vec3 tint=mix(vec3(.114,.31,.67),vec3(.42,.803,1.),lit);
    tint=mix(tint,vec3(1.,.774,.515),smoothstep(.64,.98,sun));
    vec2 uv=vec2(atan(N.z,N.x),asin(clamp(N.y,-1.,1.)));
    // Longitudinal bands drift at subtly different speeds.
    vec2 fieldUV=uv*vec2(5.31,8.42)+vec2(-clock*.021,0.);
    fieldUV.y+=.54*sin(uv.x*3.+.55*fieldUV.y)+.64*grain(fieldUV*.57);
    float large=billow(fieldUV);
    float cloud=large*.73+billow(fieldUV*4.26+vec2(large,clock*.017))*.27;
    float cover=smoothstep(.586,.798,cloud)*(.59+.26*lit);
    cover*=smoothstep(.58,.91,1.-abs(N.y)*.35);
    cover*=smoothstep(.37,.67,length(N-vec3(0.,1.,0.)));
    cover*=1.-smoothstep(3.,9.,b);
    cover*=smoothstep(.0,.04,3.14159265-abs(uv.x));
    float air=halo*(.48+.36*lit);
    float alpha=air+(1.-air)*cover;
    vec3 cloudColor=mix(vec3(.404,.517,.732),vec3(1.,.952,.902),lit);
    cloudColor+=.11*smoothstep(.55,.73,cloud);
    vec3 finalColor=mix(tint,cloudColor,cover/max(.0001,alpha));
    gl_FragColor=vec4(finalColor,density*alpha);
   }`});
 const shell=new T.Mesh(new T.SphereGeometry(R+10,112,64),mat);
 shell.renderOrder=-4;return shell;
}
function twilight(field){
 const veil=new T.Mesh(new T.SphereGeometry(590,40,20),new T.ShaderMaterial({
  side:T.BackSide,transparent:true,depthWrite:false,
  uniforms:{field:{value:field},n:{value:vec(0,1,0)},a:{value:1},clock:{value:0}},
  vertexShader:skyVertex,fragmentShader:weatherGLSL+`
   varying vec3 p;uniform vec3 n;uniform float a,clock;
   void main(){
    vec3 dir=normalize(p);
    float h=dot(dir,n);
    float light=dot(dir,normalize(vec3(-.61,.14,-1.)));
    float warm=smoothstep(.15,1.,light);
    float dusk=1.-smoothstep(-.155,.148,h);
    vec3 color=mix(vec3(.037,.115,.32),vec3(.362,.412,.702),
                   1.-smoothstep(-.024,.29,h));
    color=mix(color,mix(vec3(.897,.565,.526),vec3(1.,.724,.456),warm),dusk*dusk);
    color+=vec3(.23,.107,.033)*warm*pow(max(0.,light),34.);
    float alpha=.265+.675*dusk;
    if(h<.22&&h>-.375){
      vec2 ab=vec2(dir.x-dir.z*.63,dir.z+dir.y*.85)*5.8;
      ab+=vec2(clock*.021,12.7*h);
      float cloud=billow(ab);
      float flecks=billow(3.75*ab+.659*cloud);
      float level=(h+.077)+.088*(cloud-.5);
      float edge=cloud*.88+flecks*.35-.51-abs(level)*2.24;
      float cover=smoothstep(.021,.232,edge)*(1.-smoothstep(.086,.22,abs(h+.067)));
      vec3 peach=mix(vec3(.63,.485,.64),vec3(1.,.795,.618),
                     smoothstep(-.036,.057,level+.12*(flecks-.5))*.87+.13*warm);
      color=mix(color,peach,cover*.84);
      alpha+=cover*(1.-alpha)*.9;
    }
    gl_FragColor=vec4(color,alpha*a);
   }`}));
 veil.renderOrder=-5;return veil;
}
export function makeWorld(scene,obstacles,reserved=[]){
 const field=weatherTexture();
 const land=geology(),water=ocean(field),detail=new T.Group();scene.add(land,water,detail);
 details(detail,obstacles,reserved);const fall=falls(detail,field);
 const rim=atmosphere(field),veil=twilight(field);scene.add(rim,veil);
 return (t,cam,zoom,n)=>{
  water.material.uniforms.time.value=t;fall.uniforms.t.value=t;
  veil.position.copy(cam.position);veil.material.uniforms.n.value.copy(n);
  veil.material.uniforms.a.value=1-smooth(0,1.21,zoom);veil.visible=zoom<1.22;
  rim.material.uniforms.density.value=smooth(1.12,1.9,zoom);rim.visible=zoom>1.12;
  veil.material.uniforms.clock.value=rim.material.uniforms.clock.value=t;
  detail.visible=zoom<2.52;
 }
}
