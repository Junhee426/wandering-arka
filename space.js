import * as T from './three.js';

// All procedural surfaces use a single repeatable noise lookup table.
// No background panoramas, textures or network access are required.
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const mix = T.MathUtils.lerp;
const header = `
uniform sampler2D uNoise;
uniform float uTime;
uniform float fade;
varying vec3 p;
varying vec3 eye;
varying vec3 world;
varying vec3 sun;
float n(vec2 q){
  vec2 d=fract(q); d=d*d*(3.-2.*d);
  return texture2D(uNoise,(floor(q)+d+0.5)/256.).x;
}
float fb(vec2 q){
  mat2 m=mat2(1.6,-1.2,1.2,1.6);
  return .52*n(q)+.26*n(m*q)+.14*n(2.*m*q)+.08*n(4.*m*q);
}
float sq(float x){ return x*x; }
`;
const vertex = `
uniform vec3 starDir;
varying vec3 p;
varying vec3 eye;
varying vec3 world;
varying vec3 sun;
void main(){
 p=position;
 vec4 w=modelMatrix*vec4(position,1.);
 world=w.xyz;
 eye=(vec4(cameraPosition-world,0.)*modelMatrix).xyz;
 sun=(vec4(starDir,0.)*modelMatrix).xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const skyFragment = header+`
void main(){
 vec3 d=normalize(p);
 vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
 q.y-=.29*q.x;
 vec2 v=q*6.2+vec2(4.52,9.79);
 float a=fb(v);
 float b=fb(v*4.+a*2.5);
 float mist=exp(-abs(q.y+.32+a*.19)*10.5);
 float filament=pow(max(0.,a*.68+b*.73-.4),2.);
 float swirls=pow(b,3.)*n(v*55.);
 vec3 c=mix(vec3(.009,.023,.068),vec3(.032,.075,.156),a*a);
 c+=vec3(.12,.28,.48)*(mist+.018)*(filament*1.5+swirls);
 c+=vec3(.13,.056,.09)*pow(1.-clamp(d.x+.5,0.,1.),3.)*a*.23;
 float s=length(d-normalize(vec3(-.592,.185,-1.)));
 c+=vec3(1.,.54,.22)*fade*(.002/max(.0001,s)+.46*exp(-s*18.)+.82*exp(-s*200.));
 c+=vec3(1.,.7,.38)*fade*.64*exp(-abs(d.y-.1572+.055*(d.x+.503))*550.-s*18.);
 gl_FragColor=vec4(c,1.);
}`;
const jupiter = header+`
void main(){
 vec3 N=normalize(p), E=normalize(eye), L=normalize(sun);
 float limb=1.-max(0.,dot(N,E));
 float day=dot(N,L);
 float lat=asin(clamp(N.y,-1.,1.));
 float lon=atan(N.x,N.z);
 vec2 st=vec2(lon*3.7+uTime*.018,lat*10.);
 float v=fb(st);
 float eddies=fb(st*vec2(3.,1.4)+v*2.);
 st+=vec2(.37*sin(st.y*3.+v*1.7),(.44*v+.31*eddies)-.35);
 float y=st.y+sin(st.x*3.1+st.y*1.7)*.065;
 float fst=fb(st*vec2(4.,7.));
 float belts=.34*sin(y*2.)+.2*sin(y*6.28+fst)+.14*sin(y*10.+2.)+.08*sin(y*22.);
 float mask=clamp(.48+belts+(.35*v+.12*eddies+.54*fst-.48),0.,1.);
 vec3 a=vec3(.135,.105,.245), b=vec3(.93,.405,.235);
 vec3 c=mix(a,b,smoothstep(.07,.58,mask));
 c=mix(c,vec3(1.,.858,.716),smoothstep(.35,.96,mask));
 c+=.09*(fst-.5)+.025*sin(y*60.+v*1.3);
 float shadow=0.;
 if(N.y*L.y<0.){
  vec3 hit=N-L*N.y/L.y;
  shadow=.28*smoothstep(1.28,1.44,length(hit))*(1.-smoothstep(2.17,2.46,length(hit)));
 }
 float lit=pow(smoothstep(-.38,.96,day),.68)*(1.-shadow);
 vec3 outC=mix(vec3(.011,.028,.077)+c*.074,c*vec3(1.25,1.12,.99)+vec3(.11,.04,.016),lit);
 outC+=vec3(.34,.47,.83)*pow(limb,2.7)*.27;
 outC+=vec3(1.,.59,.235)*pow(limb,2.1)*smoothstep(.2,1.,day);
 outC+=vec3(1.,.53,.21)*pow(max(0.,day),7.)*.31;
 gl_FragColor=vec4(outC,1.);
}`;
const ringFrag = header+`
void main(){
 float r=length(p.xz);
 vec3 l=normalize(sun);
 float w=max(.001,fwidth(r));
 float a=n(vec2(r*36.,0.));
 float b=n(vec2(r*145.,.15));
 float g=(.64+.12*sin(r*102.)+.055*sin(r*275.)+.17*b)*(.47+.53*a);
 float gap1=smoothstep(.012,.021,abs(r-1.866));
 float gap2=smoothstep(.009,.016,abs(r-2.26));
 float band=smoothstep(1.215,1.5,r)*(1.-smoothstep(2.34,2.56,r));
 float thin=1.-smoothstep(.004,w+.007,abs(r-2.596));
 float alpha=clamp((g+.1)*gap1*gap2*band+.45*thin,0.,1.);
 float shadow=smoothstep(.92,1.06,length(p+l*max(0.,-dot(p,l))));
 vec3 c=mix(vec3(.345,.193,.208),vec3(1.,.795,.65),clamp(.27*a+.38*b+.58*g,0.,1.));
 c*=.86-.32*normalize(p).x;
 c+=vec3(.24,.08,.02)*smoothstep(.82,1.,-normalize(p).x);
 gl_FragColor=vec4(mix(vec3(.081,.076,.13),c,shadow),alpha);
}`;
const halo = header+`
uniform vec3 tint;
uniform float haloSize;
void main(){
 float en=dot(normalize(p),normalize(eye));
 float h=max(0.,sqrt(max(0.,1.-en*en))*haloSize-1.);
 float side=smoothstep(-.54,1.,dot(normalize(sun),normalize(p)));
 float a=(.13+.87*side)*exp(-h*31.)*(1.-smoothstep(.07,.16,h));
 gl_FragColor=vec4(mix(vec3(.29,.51,.91),tint,side),a*.82);
}`;
const ice = header+`
float edge(vec2 q){
 vec2 i=floor(q),d=fract(q);
 float nearest=9.,second=9.;
 for (int x=-1; x<=1; x++){
  for (int y=-1; y<=1; y++){
   vec2 j=vec2(float(x),float(y));
   vec2 a=texture2D(uNoise,(i+j+.5)/256.).xy;
   float ds=length(j-d+.82*(a-.5)+.5);
   second=min(second,max(nearest,ds)); nearest=min(nearest,ds);
  }
 }
 return second-nearest;
}
void main(){
 vec3 N=normalize(p),L=normalize(sun),E=normalize(eye);
 vec2 q=vec2(atan(N.x,N.z),asin(clamp(N.y,-1.,1.)));
 float a=fb(q*3.);
 float b=fb(q*17.);
 float c=fb(q*44.);
 vec2 k=q+vec2(a,b)*.095+.026*c;
 float cracks=edge(k*4.5);
 float depth=abs(q.x-.55*q.y-.21*sin(q.y*3.6)-.13*sin(q.y*7.)-a*.41-.137*b-.06*c+.3);
 depth=min(depth,.052+abs(q.y-.16*q.x-.06-.28*a+.22*b));
 float h=.29*smoothstep(.076,.155,depth)+.13*b+.046*c+.058*smoothstep(.055,.17,cracks);
 vec3 perturbed=normalize(N+vec3(-dFdx(h)*3.2,-dFdy(h)*3.2,0.));
 float diffuse=dot(perturbed,L);
 vec3 snow=mix(vec3(.145,.275,.44),vec3(.836,.925,1.),.54*b+.36*c+.51*pow(cracks,.34));
 snow+=vec3(.15,.1,.075)*smoothstep(.04,.052,depth)*(1.-smoothstep(.10,.145,depth));
 vec3 light=vec3(.08,.135,.24)+vec3(1.16,1.1,1.02)*smoothstep(-.4,.89,diffuse);
 vec3 water=mix(vec3(.03,.095,.17),vec3(.015,.91,.98),pow(1.-smoothstep(0.,.119,depth),1.55));
 vec3 result=mix(water,snow*light,smoothstep(.081,.119,depth));
 result+=vec3(.04,.51,.65)*exp(-cracks*105.)*smoothstep(.045,.12,depth);
 result+=vec3(.34,.62,.85)*pow(1.-max(0.,dot(N,E)),3.);
 gl_FragColor=vec4(result,1.);
}`;
function makeCraft(){
 const ship=new T.Group();
 const white=0xfff6e9, carbon=0x172838, gold=0xe57928, steel=0x516379, blue=0x1a4569;
 // Merge the shell, cockpit, fins and thrusters into a single solid draw.
 const vertices=[],normals=[],colors=[];
 function part(geo,color,x,y,z,rx=0,ry=0,rz=0){
  const g=geo.index?geo.toNonIndexed():geo;
  g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
  const col=new T.Color(color);
  vertices.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
  for(let i=0;i<g.attributes.position.count;i++) colors.push(col.r,col.g,col.b);
  g.dispose();geo.dispose();
 }
 function hull(x,r1,r2,w,color,y=0,z=0){
  part(new T.CylinderGeometry(r2,r1,w,12),color,x,y,z,0,0,-Math.PI/2);
 }
 hull(-17,11,16,38,white);hull(16,16,10,28,white);hull(38,10,4.2,17,white);hull(48,4.2,.6,4,gold);
 hull(-15,14.5,15,4,carbon);hull(-11,14.5,15,4,gold);
 part(new T.SphereGeometry(1,18,10).scale(15,6,9),blue,11,11,0,0,0,-.12);
 part(new T.SphereGeometry(1,14,8).scale(9,4,5),white,2,15,0);
 for(const s of [-1,1]){
  part(new T.BoxGeometry(25,2.9,24),white,-10,-3,s*17,0,s*.57);
  part(new T.BoxGeometry(6,3.1,22),gold,-5,-3,s*17,0,s*.57);
  part(new T.BoxGeometry(25,4.2,4.3),carbon,-20,-2,s*27);
  part(new T.BoxGeometry(16,9,2.7),gold,-22,2,s*27,0,0,-.35);
  hull(-22,6.2,4.8,32,steel,1,s*14);
  hull(-22,6.5,6.2,6,gold,1,s*14);
  hull(-35,4.1,6.2,6,carbon,1,s*14);
 }
 hull(-37,12,10.8,10,carbon);hull(-38,12.5,12.5,2.6,gold);
 const body=new T.BufferGeometry();
 for(const [key,data] of [['position',vertices],['normal',normals],['color',colors]])body.setAttribute(key,new T.Float32BufferAttribute(data,3));
 const shell=new T.Mesh(body,new T.MeshStandardMaterial({vertexColors:true,fog:false,metalness:.23,roughness:.42}));
 shell.rotation.x=.49;ship.add(shell);
 const thrusters=[];
 for(const side of [0,-1,1]){
  const engine=new T.Mesh(new T.ConeGeometry(side?4.4:9.2,1,12,1,true).translate(0,.5,0).rotateZ(Math.PI/2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`varying float f; void main(){f=-position.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying float f;void main(){gl_FragColor=vec4(mix(vec3(.02,.78,1.),vec3(.92,1.,1.),exp(-f*6.)),pow(1.-f,2.2));}`
  }));
  engine.position.set(side?-38:-42,side?1:0,side*14).applyAxisAngle(V(1,0,0),.49);
  ship.add(engine);thrusters.push(engine);
 }
 return {ship,thrusters};
}
export function makeSpace(scene){
 let seed=523982;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const noise=new T.DataTexture(Uint8Array.from({length:256*256*2},()=>rand()*256),256,256,T.RGFormat);
 noise.wrapS=noise.wrapT=T.RepeatWrapping;
 noise.minFilter=noise.magFilter=T.LinearFilter;
 noise.needsUpdate=true;
 const uniforms={uNoise:{value:noise},uTime:{value:0},starDir:{value:V(-.98,.33,.12)},fade:{value:0}};
 const shader=(fs,options={})=>new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fs,...options});
 const sky=new T.Mesh(new T.SphereGeometry(1,32,18),shader(skyFragment,{
   side:T.BackSide,depthWrite:false,
   vertexShader:vertex.replace('projectionMatrix*viewMatrix*w;','projectionMatrix*viewMatrix*w;gl_Position.z=gl_Position.w;')
 }));
 sky.renderOrder=500;
 sky.frustumCulled=false;
 scene.add(sky);
 // A sparse brighter layer adds tiny diffraction glints above the sky.
 const starData=[],sizes=[];
 for(let i=0;i<10000;i++){
  let y=rand()*2-1,xz=Math.sqrt(1-y*y),az=rand()*Math.PI*2;
  starData.push(Math.sin(az)*xz,y,Math.cos(az)*xz);
  sizes.push(rand()**4);
 }
 const starGeom=new T.BufferGeometry();
 starGeom.setAttribute('position',new T.Float32BufferAttribute(starData,3));
 starGeom.setAttribute('lum',new T.Float32BufferAttribute(sizes,1));
 const stars=new T.Points(starGeom,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms,vertexShader:`
    attribute float lum;uniform float uTime; varying float f; varying float k;
    void main(){
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_Position.z=gl_Position.w;
     k=lum; f=(.90+.1*sin(1.5*uTime+lum*310.))*(.49+.5*lum);
     gl_PointSize=2.+4.*lum;
    }`,
   fragmentShader:`
    varying float f; varying float k;
    void main(){
     float d=distance(gl_PointCoord,vec2(.5));
     vec3 c=mix(vec3(.5,.7,1.),vec3(1.,.9,.8),fract(k*73.));
     gl_FragColor=vec4(c,f*(exp(-d*d*10.)*.27+exp(-d*d*110.)*1.32));
    }`
 }));
 stars.frustumCulled=false;stars.renderOrder=-102;
 sky.add(stars);
 const ball=new T.SphereGeometry(1,80,52);
 const giant=new T.Group(),moon=new T.Group();
 scene.add(giant,moon);
 giant.add(new T.Mesh(ball,shader(jupiter)));
 const rings=new T.Mesh(new T.RingGeometry(1.21,2.61,196,1).rotateX(-Math.PI/2),
  shader(ringFrag,{side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true}));
 giant.add(rings);
 moon.add(new T.Mesh(ball,shader(ice)));
 moon.position.set(1870,430,-150);
 moon.scale.setScalar(212);
 function atmosphere(group,tint){
  const glow=new T.Mesh(ball,shader(halo,{
    side:T.BackSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{...uniforms,tint:{value:tint},haloSize:{value:1.16}}
  }));
  glow.scale.setScalar(1.16);glow.renderOrder=-100;group.add(glow);
 }
 atmosphere(giant,V(1,.46,.15));atmosphere(moon,V(.46,.83,1));
 const route=new T.CubicBezierCurve3(V(160,10,36),V(620,18,80),V(1190,57,280),V(1710,316,-46));
 const marks=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:0x35f9f4,fog:false,toneMapped:false,transparent:true,depthWrite:false}),84);
 const mat=new T.Matrix4(),dot=V();
 for(let i=0;i<84;i++){
   route.getPointAt(i/83,dot);
   const r=i===0||i===83?7.3:3.3;
   marks.setMatrixAt(i,mat.makeScale(r,r,r).setPosition(dot));
 }
 const {ship,thrusters}=makeCraft();
 scene.add(marks,ship);
 const spinAxis=V(),Y=V(0,1,0),X=V(1,0,0),tangent=V();
 const nearAxis=V(-.18,.88,.445),farAxis=V(-.285,.92,.258);
 const shipStart=.061,shipEnd=.934;
 const boulders=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:0x554d51,metalness:.3,roughness:.75,fog:false}),95);
 const boulderTransform=new T.Object3D();
 for(let i=0;i<boulders.count;i++){
   const z=rand()*800;
   const x=rand()*4200-2100;
   boulderTransform.position.set(800+x,320-(.386+.159*rand()-.035*x/2000)*(2250-z),z);
   const r=4+rand()**4*89;
   boulderTransform.scale.set(r*1.3,r*.73,r);
   boulderTransform.rotation.set(rand()*1.9,rand()*6.2,rand()*3.);
   boulderTransform.updateMatrix();
   boulders.setMatrixAt(i,boulderTransform.matrix);
 }
 scene.add(boulders);
 let prevProgress=0,heading=1;
 function update(t,camera,amount=0,progress=0){
   const a=T.MathUtils.clamp(amount,0,1);
   sky.position.copy(camera.position);sky.scale.setScalar(Math.min(5500,camera.far*.93));
   uniforms.uTime.value=t;uniforms.fade.value=a;
   uniforms.starDir.value.set(-.94,.31,mix(.53,.14,a));
   const portrait=T.MathUtils.smoothstep(1-camera.aspect,0,.54);
   giant.position.set(mix(-412+284*portrait,470,a),mix(582+156*portrait,660,a),mix(-1700,-1650,a));
   giant.scale.setScalar(mix(191,550,a));
   giant.quaternion.setFromUnitVectors(Y,spinAxis.lerpVectors(nearAxis,farAxis,a).normalize());
   moon.visible=marks.visible=ship.visible=boulders.visible=a>.005;
   if(!moon.visible)return;
   moon.scale.setScalar(212*Math.min(1,a*2.2));
   moon.rotation.y=.28*Math.sin(t*.023)-.29;
   const halfView=Math.tan(camera.fov*Math.PI/360);
   boulders.position.y=-1800*(1-a)-a*(halfView*(camera.position.z-440)-811);
   marks.material.opacity=.9*a;
   const f=mix(shipStart,shipEnd,T.MathUtils.clamp(progress,0,1));
   route.getPointAt(f,ship.position);
   ship.position.y+=Math.sin(2.1*t)*2;
   route.getTangentAt(f,tangent);
   if(progress!==prevProgress)heading=progress<prevProgress?-1:1;
   if(progress===0)heading=1;
   prevProgress=progress;
   if(heading<0)tangent.negate();
   ship.quaternion.setFromUnitVectors(X,tangent);
   ship.scale.setScalar(1.35*a);
   for(let i=0;i<thrusters.length;i++)
    thrusters[i].scale.x=(i?77:148)*(1+.11*Math.sin(31*t+i))*(progress>0&&progress<1?1:.24);
 }
 return {update,moon,giant,ship};
}
