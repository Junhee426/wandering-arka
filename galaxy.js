// Depth sets the orbital shell, ancestry sets the order along that shell.
// Scene units are schematic. Only real flights receive moving beacons.
import * as T from './three.js';

const {PI,cos,sin,min,max,sqrt}=Math, tau=2*PI;
const color=c=>new T.Color(c);
const unions=['#c59aff','#57e3a9','#ff86bf','#85b9ff','#ffe28d','#eb95fe','#68daf8'];
const palette=unions.map(color);
function tint(id){
 return palette[id-1]??=new T.Color().setHSL((id*.618034+.071)%1,.89,.65,T.SRGBColorSpace)
}
export const unionColor=id=>id?'#'+tint(id).getHexString():'#8797ae';
const rocks=['#ff8048','#74dfff','#44e093','#b190ff','#ffc74b','#fb594a','#299bff'].map(color);
const gold=color('#ffbd59'),teal=color('#65e8da'),white=color('#fbffff'),faint=color('#5b748e');
const basic=(opacity=1)=>new T.MeshBasicMaterial({
 color:0xffffff,side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity===1,opacity,toneMapped:false
});

// The CPU renderer uses the same instanced spheres with the biome colour and
// lighting. The GPU adds cloud bands, oceans, shaded terrain and a rim.
function globeMaterial(){
 const m=new T.MeshPhongMaterial({specular:0x25314c,shininess:16});
 m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 terrain;\n'+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nterrain=position;');
   s.fragmentShader='varying vec3 terrain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 p = normalize(terrain);
     vec3 q = sin(p.zxy*11.0 + 1.3*cos(p*6.0));
     float h = dot(q,vec3(0.39,0.41,0.3)) + 0.18*sin(23.0*p.x+8.0*q.z)+0.09*cos(p.y*35.0);
     vec3 c=diffuseColor.rgb;
     if(c.b>0.9 && c.g<0.55 && c.r<0.1){
       diffuseColor.rgb = mix(c*0.74,vec3(0.11,0.77,0.27)+h*0.17,smoothstep(-0.03,0.04,h));
     } else {
       diffuseColor.rgb *= 0.77 + 0.31*sin(31.0*p.y+6.0*h) + 0.19*h;
     }
     float cap = smoothstep(0.80,0.95,abs(p.y)+0.12*h);
     float cloud = 0.47*smoothstep(0.40,0.81,sin(52.0*p.y + q.x*3.2+8.0*h)*0.4+h);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0),max(cap,cloud));`)
    .replace('#include <opaque_fragment>',`
     float edge = 1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
     outgoingLight += (c+0.22)*(0.1+1.85*pow(edge,3.5));
     #include <opaque_fragment>`)
 };
 return m
}

// Geometric capacity growth avoids allocating a new mesh for each launch.
function batch(scene,name,geometry,material){
 let mesh,used=0;
 function reserve(n){
   used=0;
   if(mesh&&mesh.instanceMatrix.count>=n)return;
   if(mesh){scene.remove(mesh);mesh.dispose()}
   mesh=new T.InstancedMesh(geometry,material,2**Math.ceil(Math.log2(max(8,n))));
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.name=name;mesh.frustumCulled=false;scene.add(mesh)
 }
 function put(matrix,ink){mesh.setMatrixAt(used,matrix);mesh.setColorAt(used++,ink)}
 function end(){
   mesh.count=used;mesh.visible=!!used;
   if(!used)return;
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
 }
 return {reserve,put,end}
}
function glow(){
 return new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`varying vec2 v; varying vec3 shade;
   void main(){
     v=uv*2.0-1.0; shade=instanceColor;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
   }`,
   fragmentShader:`varying vec2 v; varying vec3 shade;
   void main(){
     float r=length(v);
     gl_FragColor=vec4(shade,0.49*pow(max(0.0,1.0-r),2.1));
   }`
 })
}
function dust(scene){
 let seed=17329;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pos=[],looks=[],spectrum=['#aee7ff','#aba1ff','#67baf4','#e7ceff','#ffe3b0'].map(color);
 for(let i=0;i<5500;i++){
   const fog=i%8===0,r=.16+random()*7.8;
   const a=(i%3)*tau/3+.76*r+1.14*(random()+random()-1)*(.32+random());
   pos.push(r*cos(a),r*sin(a),(.5-random())*(.18+r*.22));
   const c=spectrum[i%5];
   looks.push(c.r,c.g,c.b,fog?-(.4+random()):.8+random()*2.3)
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('tint',new T.Float32BufferAttribute(looks,4));
 const mat=new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`attribute vec4 tint; varying vec4 rgba;
     void main(){
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       bool fog=tint.w<0.;
       gl_PointSize=fog?-tint.w*54.:tint.w;
       rgba=vec4(tint.rgb,fog?0.062:0.55);
     }`,
   fragmentShader:`varying vec4 rgba;
     void main(){
       float a=max(0.,1.-length(gl_PointCoord*2.-1.));
       gl_FragColor=vec4(rgba.rgb,rgba.a*a*a);
     }`
 });
 const field=new T.Points(geometry,mat);
 field.name='stellar-dust';field.renderOrder=-5;scene.add(field);
 return field
}

// A camera-facing strip for each curve. Only a single draw is needed for
// hundreds of paths. Unused triangles collapse for the software fallback.
function ribbons(scene){
 const steps=28;
 let cap=0,line,points,ink,used,previous=0;
 const material=basic(.88);material.vertexColors=true;
 function reserve(n){
   used=0;
   if(cap>=n&&line)return;
   if(line){scene.remove(line);line.geometry.dispose()}
   cap=2**Math.ceil(Math.log2(max(n,8)));
   const g=new T.BufferGeometry(),count=cap*(steps+1)*2,indices=[];
   points=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
   ink=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
   for(let j=0;j<count;j+=2)if((j/2)%(steps+1)!==steps)
     indices.push(j,j+1,j+2,j+1,j+2,j+3);
   g.setAttribute('position',points);g.setAttribute('color',ink);g.setIndex(indices);
   line=new T.Mesh(g,material);line.name='corridors';line.frustumCulled=false;line.renderOrder=1;
   scene.add(line);previous=0
 }
 function add(a,b,bend,z,c,half,dashed){
   const vx=b.x-a.x,vy=b.y-a.y,vz=b.z-a.z;
   const start=used*2*(steps+1);
   for(let k=0;k<=steps;k++){
     const u=k/steps,v=4*u*(1-u),q=4*(1-2*u)*bend;
     const x=a.x+vx*u-vy*bend*v,y=a.y+vy*u+vx*bend*v;
     const dx=vx-vy*q,dy=vy+vx*q,depth=a.z+vz*u+v*z;
     const s=(dashed&&k%4<2?0:half)/(sqrt(dx*dx+dy*dy)||1);
     const i=start+2*k;
     points.setXYZ(i,x+s*dy,y-s*dx,depth);
     points.setXYZ(i+1,x-s*dy,y+s*dx,depth);
     ink.setXYZ(i,c.r,c.g,c.b);ink.setXYZ(i+1,c.r,c.g,c.b)
   }
   used++
 }
 function end(){
   if(previous>used)points.array.fill(0,used*6*(steps+1),previous*6*(steps+1));
   previous=used;line.visible=!!used;
   line.geometry.setDrawRange(0,used*6*steps);
   points.needsUpdate=true;ink.needsUpdate=true
 }
 return {reserve,add,end}
}

function guides(scene){
 const n=180,g=new T.RingGeometry(.995,1.005,n);
 const index=[];
 for(let i=0;i<n;i+=2)index.push(...g.index.array.subarray(6*i,6*i+6));
 g.setIndex(index);
 return batch(scene,'generations',g,basic(.23))
}

function reticle(scene){
 const g=new T.RingGeometry(1,1.04,112);
 const index=[];
 for(let i=0;i<112;i++)if(i%28<18)index.push(...g.index.array.subarray(6*i,6*i+6));
 g.setIndex(index);
 const m=basic(.98);m.color.set(0xf5ffff);
 const circle=new T.Mesh(g,m);circle.name='target';scene.add(circle);
 return circle
}

export function galaxy(scene){
 const positions=[],pool=[],radii=[],coords=[],shells=[],children=[],sectors=[];
 const field=dust(scene),target=reticle(scene),paths=ribbons(scene),guidesByDepth=guides(scene);
 const globes=batch(scene,'worlds',new T.SphereGeometry(1,20,14),globeMaterial());
 const rings=batch(scene,'orbits',new T.RingGeometry(1.22,1.53,52),basic(.65));
 const borders=batch(scene,'alliances',new T.RingGeometry(1,1.10,44),basic(.92));
 const flares=batch(scene,'aura',new T.PlaneGeometry(2,2),glow());
 const beacons=batch(scene,'cargo',new T.IcosahedronGeometry(1,0),basic());
 const obj=new T.Object3D(),ink=color(0),beaconTint=color(0),at=new T.Vector3(),orient=new T.Euler();
 let lastWorlds=0,lastThrough,outer=0,base,span=12;
 function layout(worlds,through){
   lastWorlds=worlds.length;lastThrough=through;
   positions.length=radii.length=worlds.length;
   for(const row of shells)row.length=0;
   for(const w of worlds){
     const id=w.id;
     (children[id]??=[]).length=0;
     if(w.depth>through){positions[id]=undefined;radii[id]=0;continue}
     if(id)children[w.parent].push(id);
     positions[id]=pool[id]??=new T.Vector3();
     coords[id]??=new T.Vector3()
   }
   outer=0;
   function order(id){
     const d=worlds[id].depth;
     (shells[d]??=[]).push(id);outer=max(outer,d);
     for(const child of children[id])order(child)
   }
   order(0);
   let unit=0;
   for(let d=1;d<=outer;d++)unit+=max(1,.045*shells[d].length);
   unit=4.70/max(1,unit);
   let r=0;
   base=unit;
   for(let d=0;d<=outer;d++){
     const row=shells[d],n=row.length;
     if(d)r+=unit*max(1,.045*n);
     if(d&&n>1)base=min(base,tau*r/n);
     for(let k=0;k<n;k++){
       // Anchor each branch to its parent's sector, including space for
       // a future sibling. Deep sparse shells use consecutive slots.
       const id=row[k],parent=worlds[id].parent;
       const slot=d>0?2*sectors[parent]+Number(children[parent][1]===id):0;
       sectors[id]=slot;
       const fraction=d>0&&2**d<=max(128,2*n)?(slot+.5)/2**d:(k+.5)/n;
       const offset=d===1?(outer<2?.54:.19):0;
       const a=PI/2+fraction*tau+.53*(sqrt(d)-1)-.18+(k===0?-offset:offset);
       const h=d?sin(2*a+1.43*d)*.19*unit:0;
       coords[row[k]].set(r*cos(a),r*sin(a),h)
     }
   }
   base=min(.83,base*.238)
 }
 function stamp(batch,p,r,c,x=0,y=0,z=0){
   obj.position.copy(p);obj.rotation.set(x,y,z,'ZXY');obj.scale.setScalar(r);
   obj.updateMatrix();batch.put(obj.matrix,c)
 }
 function update(t,{worlds,links,selected=0,mode='all',angle=0,tilt=0,through=Infinity}){
   if(worlds.length!==lastWorlds||lastThrough!==through)layout(worlds,through);
   const n=worlds.length,m=links.length;
   globes.reserve(n);rings.reserve(n);borders.reserve(n);
   paths.reserve(m);beacons.reserve(2*m);flares.reserve(n+2*m);
   const roll=angle+.019*sin(t*.25),incline=tilt-.42;
   orient.set(incline,.08,roll,'YXZ');
   field.rotation.set(incline-.08,.08,roll+t*.008,'YXZ');
   field.position.z=-1.45;
   guidesByDepth.reserve(outer);
   if(mode==='tree'){
     obj.position.set(0,0,0);obj.rotation.copy(orient);
     for(let d=1;d<=outer;d++){
       const first=coords[shells[d][0]];
       obj.scale.setScalar(Math.hypot(first.x,first.y));
       obj.updateMatrix();guidesByDepth.put(obj.matrix,teal)
     }
   }
   guidesByDepth.end();
   const size=min(.041,max(.018,base*.11));
   const chosen=mode==='union'?worlds[selected]?.alliance:0;
   const isolate=selected>0&&worlds.length>7;
   for(const w of worlds){
     const i=w.id,p=positions[i];
     if(!p)continue;
     p.copy(coords[i]).applyEuler(orient);
     const r=radii[i]=base*(i===0?1.38:i<=2?1.11:w.level>=8?.93:w.landed?.79:.61);
     const member=w.alliance&&(mode==='all'||mode==='union');
     const c=member?tint(w.alliance):null;
     ink.copy(rocks[i?w.biome:6]);
     if(!w.landed&&i)ink.lerp(faint,.42);
     if(mode==='union'&&(!member||chosen&&chosen!==w.alliance)&&i)ink.multiplyScalar(.24);
     stamp(globes,p,r,ink,.19,i*2.17+t*.055,.3*sin(i));
     if(member&&(!chosen||chosen===w.alliance))stamp(borders,p,r*1.23,c);
     if((i===2||i>2&&i%5===1)&&!member&&mode!=='union')
       stamp(rings,p,r,ink.lerp(white,.35),1.28,0,.37);
     stamp(flares,p,r*(member?2.68:2.19),c||ink);
     if(i===selected){
       target.position.copy(p);target.scale.setScalar(r*(member?1.65:1.47));
       target.rotation.z=.19*t
     }
   }
   target.visible=!!positions[selected];
   for(const l of links){
     const a=positions[l.a],b=positions[l.b],trade=l.kind==='trade';
     if(!a||!b||trade&&mode==='tree'||!trade&&mode==='trade'&&!l.trade||mode==='union'&&!l.allied)continue;
     const active=Number.isFinite(l.progress)||Number.isFinite(l.progressBack);
     const familyFreight=mode==='trade'&&!trade;
     const founding=!trade&&(!worlds[l.a].landed||!worlds[l.b].landed);
     const focus=selected>0&&(l.a===selected||l.b===selected);
     // Send long exchange corridors around the galactic centre.
     // The same pair always follows one curve in both directions.
     const side=trade&&min(l.a,l.b)>2&&(l.a+l.b)%2?-1:1;
     const bend=(l.a<l.b?1:-1)*(trade?.15*side:.085);
     const z=trade?min(.32,base*.59):base*.18;
     ink.copy(mode==='union'&&l.alliance?tint(l.alliance):trade||familyFreight?gold:teal);
     if(chosen&&l.alliance!==chosen)continue;
     const muted=isolate&&!focus&&mode!=='union';
     if(focus)ink.lerp(white,.42);
     else if(muted)ink.multiplyScalar(.075);
     else if(mode==='all'&&n>38&&trade)ink.multiplyScalar(active?.48:.23);
     else if(familyFreight)ink.multiplyScalar(.37);
     else if(founding&&!active)ink.multiplyScalar(.32);
     else if(mode==='all'&&outer>3)ink.multiplyScalar(trade?.75:.42);
     else if(!active&&mode!=='union')ink.multiplyScalar(.67);
     paths.add(a,b,bend,z,ink,size*(focus?1.64:muted?.44:trade?.83:.62),founding);
     if(muted)ink.multiplyScalar(.48);
     for(let dir=0;dir<2;dir++){
       const progress=dir?l.progressBack:l.progress;
       if(!Number.isFinite(progress))continue;
       const u=dir?1-progress:progress,v=4*u*(1-u);
       at.lerpVectors(a,b,u);
       at.x-=(b.y-a.y)*bend*v;at.y+=(b.x-a.x)*bend*v;at.z+=z*v;
       stamp(flares,at,size*(muted?3:8),ink);
       stamp(beacons,at,size*(muted?1.4:trade?2.8:2.2),beaconTint.copy(ink).lerp(white,muted?.07:.73))
     }
   }
   paths.end();
   globes.end();rings.end();borders.end();beacons.end();flares.end();
   span=outer<=1?13.8:outer===2?12.6:11.75
 }
 function look(cam,aspect){
   cam.position.set(0,0,29);cam.quaternion.identity();
   cam.near=.1;cam.far=1500;cam.aspect=aspect;
   cam.fov=360/PI*Math.atan(span*max(1,1/aspect)/58);
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 return {update,look,positions,radii}
}
