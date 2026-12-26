// CPU triangle renderer for devices without a WebGL2 context. Uses the same
// geometries, camera, rigid transforms, picking and simulation as the GPU path.
import * as T from './three.js';
import {drawSky} from './softsky.js';
export function software(canvas){
 const ctx=canvas.getContext('2d',{alpha:false}),layer=document.createElement('canvas'),lc=layer.getContext('2d');
 let cached=false,oldVP=new T.Matrix4(),back,backZ,W,H,img,buf,dep,px,py,pz,clip,capacity=0;
 const view=new T.Matrix4(),vp=new T.Matrix4(),normal=new T.Matrix3(),matrix=new T.Matrix4(),model=new T.Matrix4(),identity=new T.Matrix4(),ins=new T.Color();
 const lut=new Uint8Array(4096);
 for(let i=0;i<4096;i++)lut[i]=Math.max(0,Math.min(255,255*(1.055*Math.pow(i/2048,1/2.4)-.055)+.5));
 function size(w,h){
  const k=Math.min(1.5,Math.sqrt(1050000/(w*h)));
  W=canvas.width=layer.width=Math.round(w*k);H=canvas.height=layer.height=Math.round(h*k);
  img=lc.createImageData(W,H);buf=new Uint32Array(img.data.buffer);dep=new Float32Array(W*H);back=new Uint32Array(W*H);backZ=new Float32Array(W*H);cached=false
 }
 function project(g,m){
  let p=g.attributes.position.array,n=p.length/3;
  if(n>capacity){capacity=Math.max(n,80000);px=new Float32Array(capacity);py=new Float32Array(capacity);pz=new Float32Array(capacity);clip=new Uint8Array(capacity)}
  let mask=31;
  for(let j=0,i=0;j<n;j++,i+=3){
    let a=p[i],b=p[i+1],c=p[i+2];
    let z=m[3]*a+m[7]*b+m[11]*c+m[15];
    const k=1/z;
    let x=(m[0]*a+m[4]*b+m[8]*c+m[12])*k;
    let y=(m[1]*a+m[5]*b+m[9]*c+m[13])*k;
    px[j]=(x*.5+.5)*W;py[j]=(.5-y*.5)*H;pz[j]=k;
    clip[j]=z<.08?16:((x<-1?1:x>1?2:0)|(y<-1?4:y>1?8:0));mask&=clip[j]
  }
  return !mask
 }
 function tri(a,b,c,color,opacity){
   const ax=px[a],ay=py[a],bx=px[b],by=py[b],cx=px[c],cy=py[c];
   let x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),
    x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)-.5)),y1=Math.min(H-1,Math.floor(Math.max(ay,by,cy)-.5));
   if(x0>x1||y0>y1)return;
   const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
   if(Math.abs(d)<.018)return;
   let dx1=(by-cy)/d,dy1=(cx-bx)/d,dx2=(cy-ay)/d,dy2=(ax-cx)/d;
   let z3=pz[c],z1=pz[a]-z3,z2=pz[b]-z3;
   let s=(x0+.5-cx)*dx1+(y0+.5-cy)*dy1,t=(x0+.5-cx)*dx2+(y0+.5-cy)*dy2;
   for(let y=y0;y<=y1;y++,s+=dy1,t+=dy2){
    let u=s,v=t,j=y*W+x0;
    for(let x=x0;x<=x1;x++,j++,u+=dx1,v+=dx2){
     if(u<-.00001||v<-.00001||u+v>1.00001)continue;
     let z=z3+z1*u+z2*v;
     if(z<=dep[j])continue;
     if(opacity>.98){buf[j]=color;dep[j]=z}
     else{const q=buf[j],w=opacity*256|0,r=256-w;buf[j]=0xff000000|((((q&0xff00ff)*r+(color&0xff00ff)*w)>>>8)&0xff00ff)|((((q&0xff00)*r+(color&0xff00)*w)>>>8)&0xff00)}
    }
   }
 }
 function draw(obj,model,base,kind){
  let g=obj.geometry,mat=obj.material;
  matrix.multiplyMatrices(vp,model);
  if(!project(g,matrix.elements))return;
  let indices=g.index?.array,n=indices?.length||g.attributes.position.count,colors=g.attributes.color?.array,norm=g.attributes.normal?.array;
  const m=normal.getNormalMatrix(model).elements;
  const unlit=mat.isMeshBasicMaterial||kind===2||kind===4,opacity=kind===3?.46:g.attributes.color?.itemSize===4?.26:(mat.opacity??1);
  for(let i=0;i<n;i+=3){
    let a=indices?indices[i]:i,b=indices?indices[i+1]:i+1,c=indices?indices[i+2]:i+2;
    if((clip[a]&clip[b]&clip[c])||((clip[a]|clip[b]|clip[c])&16))continue;
    let j=3*a;
    let r=colors?colors[j]:base.r,gr=colors?colors[j+1]:base.g,bl=colors?colors[j+2]:base.b;
    if(kind===1){
     const h=norm[j+1],shallows=.45+.37*h+.06*Math.sin(norm[j]*24+norm[j+2]*22);
     r=.006;gr=.037+.39*shallows;bl=.184+.315*shallows
    }
    if(kind===2){r=.42+.32*Math.sin(a*13);gr=.78+.12*Math.sin(a*13);bl=.97}
    if(kind===3){r=.005;gr=.012;bl=.027}
    if(g.attributes.color?.itemSize===4){r=.014;gr=.024;bl=.053}
    if(kind===4){r=.18;gr=.95;bl=1}
    let L=1;
    if(!unlit&&norm){
      const A=norm[j],B=norm[j+1],C=norm[j+2];
      let nx=m[0]*A+m[3]*B+m[6]*C,ny=m[1]*A+m[4]*B+m[7]*C,nz=m[2]*A+m[5]*B+m[8]*C;
      let k=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=k;ny*=k;nz*=k;
      let v=Math.max(0,-.67*nx+.66*ny+.34*nz);
      L=.37+.13*ny+v*.78;
      r*=L-.08+.17*v;gr*=L;bl*=L+.18-.38*v
    }
    let color=0xff000000|lut[Math.min(4095,(2048*r)|0)]|lut[Math.min(4095,(2048*gr)|0)]<<8|lut[Math.min(4095,(2048*bl)|0)]<<16;
    tri(a,b,c,color,opacity)
  }
 }
 const clear=[],fallbackColor=new T.Color(0xffffff);
 function render(scene,cam,space,z,t){
  scene.updateMatrixWorld();cam.updateMatrixWorld();vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  drawSky(ctx,cam,space,z,t,W,H);
  const still=cached&&vp.equals(oldVP);
  if(still){buf.set(back);dep.set(backZ)}else{buf.fill(0);dep.fill(0)}
  clear.length=0;
  function mesh(o){
   if(!o.isMesh||o.material.visible===false)return;
   const mat=o.material;
   let kind=0;
   if(mat.isShaderMaterial){
    if(mat.uniforms?.time)kind=1;
    else if(mat.uniforms?.t)kind=2;
    else if(mat.vertexShader.includes('vec2 tex'))kind=3;
    else if(o.parent===space.ship)kind=4;
    else return
   }
   if(o.isInstancedMesh){
    let ms=o.instanceMatrix.array;
    for(let i=0;i<o.count;i++){
     let j=i*16,x=ms[j+12],y=ms[j+13],w=ms[j+14];
     if(o.count>170&&z<.7&&Math.abs(x)>108)continue;
     if(o.count>170&&z>2.2&&i%3!==0)continue;
     o.getMatrixAt(i,model);model.premultiply(o.matrixWorld);
     if(o.instanceColor)o.getColorAt(i,ins);else ins.copy(mat.color);
     draw(o,model,ins,kind);
    }
   }else if((mat.transparent&&!kind)||kind===3)clear.push([o,o.matrixWorld,mat.color||fallbackColor,kind]);
   else draw(o,o.matrixWorld,mat.color||fallbackColor,kind)
  }
  if(!still){
    for(const node of scene.children)if(node.userData.immovable)node.traverseVisible(o=>{if(!o.parent.userData.dynamic)mesh(o)});
    for(const q of clear)draw(...q);clear.length=0;
    const done=z===0||z===1||z===2||z===3;
    if(done){back.set(buf);backZ.set(dep);oldVP.copy(vp)}cached=done
  }
  for(const node of scene.children){
    if(!node.userData.immovable)node.traverseVisible(mesh);
    else for(const child of node.children)if(child.userData.dynamic)child.traverseVisible(mesh)
  }
  for(const q of clear)draw(...q);
  lc.putImageData(img,0,0);ctx.drawImage(layer,0,0);
  scene.traverseVisible(o=>{
   if(!o.isLineLoop||!o.material.opacity)return;
   ctx.beginPath();ctx.strokeStyle='rgba(115,216,255,'+o.material.opacity+')';
   let skip=true;
   let q=new T.Vector3(),w=new T.Vector3();
   let p=o.geometry.attributes.position;
   for(let i=0;i<=p.count;i++){
    q.fromBufferAttribute(p,i%p.count).applyMatrix4(o.matrixWorld);
    w.subVectors(q,cam.position);
    if(w.clone().normalize().dot(q)>0&&w.cross(q).length()/cam.position.distanceTo(q)<168){skip=true;continue}
    q.project(cam);ctx[skip?'moveTo':'lineTo']((1+q.x)*W*.5,(1-q.y)*H*.5);skip=false
   }
   ctx.stroke()
  })
 }
 return {render,invalidate(){cached=false},setSize:size,shadowMap:{},setClearColor(){},setPixelRatio(){},setAnimationLoop(fn){function run(t){fn(t);requestAnimationFrame(run)}requestAnimationFrame(run)}}
}
