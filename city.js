import * as T from './three.js';

// Lake district. All static pieces use vertex-coloured batches, so a new
// neighbourhood adds three draws rather than one draw per window or panel.
export function makeCity({group, pos, up, ground, obstacles}) {
  const lots = [{x:35,z:12},{x:44,z:4},{x:40,z:-14},{x:4,z:-36},{x:-13,z:-26}];
  const built = new Set();
  const pi = Math.PI, tau = pi*2, sin = Math.sin, cos = Math.cos;
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z), Y = V(0,1,0);
  const iso = new T.Quaternion(), origin = V();
  const P = (x,y,z) => V(x,y,z).applyQuaternion(iso).add(origin);
  const at = (x,z,h=.8,yaw=0) => {
    origin.copy(pos(x,z,h));
    iso.setFromUnitVectors(Y,up(x,z));
    if(yaw) iso.multiply(new T.Quaternion().setFromAxisAngle(Y,yaw));
  };
  const ivory=0xfff5dc, trim=0xbdc7d4, bronze=0xea742d, dark=0x29374c, roof=0x7892a0;
  const gold=0xffbb47, white=0xfff9cf, aqua=0x8cfaff, obsidian=0x162135;
  const pane=[0xffb047,0xffda80,0xffd8a7,0x6b94ac,0xffedb8,0x41576d,0xff9b32];
  const colors=new Map();
  function tint(c) { if(!colors.has(c))colors.set(c,new T.Color(c)); return colors.get(c); }
  const opaque = new T.MeshStandardMaterial({vertexColors:true, side:T.DoubleSide, roughness:.64,metalness:.11});
  const shine = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide,toneMapped:false});
  const soft = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false});
  const glass = new T.MeshStandardMaterial({vertexColors:true, transparent:true, opacity:.28, side:T.DoubleSide, depthWrite:false, roughness:.24});
  const pixels=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++){
    const q=Math.max(0,1-Math.hypot((i%32)-15.5, (i>>5)-15.5)/16);
    pixels.set([255,255,255,Math.floor(255*q*q*q)],i*4);
  }
  const glowMap=new T.DataTexture(pixels,32,32); glowMap.magFilter = T.LinearFilter; glowMap.needsUpdate=true;
  const glows = new T.PointsMaterial({size:1.8,map:glowMap, blending:T.AdditiveBlending,transparent:true, depthWrite:false, vertexColors:true, toneMapped:false,opacity:.69});
  const addBatch = () => ({p:[], n:[], c:[], i:[]});
  const hard=addBatch(),lit=addBatch(),clear=addBatch(),lights=addBatch(),shadows=addBatch();
  const d1=V(),d2=V(),n=V();
  function face(a,b,c,d,color,set=hard) {
    const col=tint(color),first=set.p.length/3;
    n.crossVectors(d1.subVectors(b,a),d2.subVectors(c,a)).normalize();
    for(const p of d?[a,b,c,d]:[a,b,c]) {
      set.p.push(p.x,p.y,p.z);
      if(set!==lit)set.n.push(n.x,n.y,n.z);
      set.c.push(col.r,col.g,col.b);
    }
    set.i.push(first,first+1,first+2);
    if(d)set.i.push(first,first+2,first+3);
  }
  function glow(p,color=gold) {
    const col=tint(color); lights.p.push(p.x,p.y,p.z); lights.c.push(col.r,col.g,col.b);
  }
  // Low-cost ground contact with no extra render target. Shadow rings follow
  // the sphere, even at the foot of the spire or on a long station platform.
  function shadow(x,z,r,d=r){
    const start=shadows.p.length/3;
    for(let i=0;i<=12;i++) {
      const a=tau*i/12, mid=start+2*i;
      for(const u of [.78,1.59]){
        const q=pos(x+r*u*cos(a)+.29,z+d*u*sin(a)-.24,.897);
        shadows.p.push(q.x,q.y,q.z);
        shadows.c.push(.014,.024,.053,u<1?.52:0);
      }
      if(i)shadows.i.push(mid-2,mid,mid+1,mid-2,mid+1,mid-1);
    }
  }
  function flush(parent) {
    for (const [batch,mat] of [[hard,opaque],[lit,shine],[clear,glass],[lights,glows],[shadows,soft]]) {
      if(!batch.p.length)continue;
      const g=new T.BufferGeometry();
      for (const [k,v] of [['position',batch.p],['color',batch.c],['normal',batch.n]])
        if(v.length)g.setAttribute(k,new T.Float32BufferAttribute(v,k==='color'&&batch===shadows?4:3));
      if(batch.i.length)g.setIndex(batch.i);
      const obj=batch===lights?new T.Points(g,mat):new T.Mesh(g,mat);
      parent.add(obj);
      batch.p=[];batch.n=[];batch.c=[];batch.i=[];
    }
  }
  function box(x,y,z,w,h,d,col,set=hard){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5,k=z-d*.5;
    const A=P(l,b,f),B=P(r,b,f),C=P(r,t,f),D=P(l,t,f);
    const E=P(l,b,k),F=P(r,b,k),G=P(r,t,k),H=P(l,t,k);
    face(A,B,C,D,col,set);face(F,E,H,G,col,set);face(E,A,D,H,col,set);
    face(B,F,G,C,col,set);face(D,C,G,H,col,set);face(E,F,B,A,col,set);
  }
  function beam(a,b,width,col,set=hard,depth=width){
    const axis=b.clone().sub(a).normalize();
    const across=V().crossVectors(axis,Math.abs(axis.y)>.98?V(1):Y).normalize();
    const normal=V().crossVectors(axis,across).multiplyScalar(depth*.5);
    across.multiplyScalar(width*.5);
    const leg=(p,i,j)=>p.clone().addScaledVector(across,i).addScaledVector(normal,j);
    const A=leg(a,-1,-1),B=leg(a,1,-1),C=leg(a,1,1),D=leg(a,-1,1);
    const E=leg(b,-1,-1),F=leg(b,1,-1),G=leg(b,1,1),H=leg(b,-1,1);
    face(A,B,F,E,col,set);face(B,C,G,F,col,set);face(C,D,H,G,col,set);face(D,A,E,H,col,set);
  }
  function course(x,y,z,w,h,d,r,col,set=hard,steps=2){
    // Rounded cornice. Keep chamfers consistent at every floor.
    const dx=w*.5-r,dz=d*.5-r, center=P(x,y+h,z);
    let first,bottom,top;
    for(let i=0;i<=4*(steps+1);i++){
      const j=Math.floor(i/(steps+1))%4, angle=pi*.5*(j+(i%(steps+1))/steps);
      const u=x+(j===1||j===2?-dx:dx)+r*cos(angle),v=z+(j>1?-dz:dz)+r*sin(angle);
      const a=P(u,y,v), b=P(u,y+h,v);
      if(i) {face(bottom,top,b,a,col,set);face(center,b,top,null,col,set);}
      if(!i)first=a;
      else if(i>1 && i<4*(steps+1)-1)face(first,bottom,a,null,col,set);
      top=b;bottom=a;
    }
  }
  function disc(x,y,z,r1,r2,h,col,count=10,set=hard) {
    const center=P(x,y+h,z);let top,bottom;
    for(let j=0;j<=count;j++) {
      const angle=tau*j/count;
      const a=P(x+r1*cos(angle),y,z+r1*sin(angle));
      const b=P(x+r2*cos(angle),y+h,z+r2*sin(angle));
      if(j){face(bottom,top,b,a,col,set);if(r2)face(center,b,top,null,col,set);}
      bottom=a;top=b;
    }
  }
  let seed=671;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  function shrub(x,y,z,size,col){
    disc(x,y,z,size*.28,size,.5*size,col,6);
    disc(x,y+size*.5,z,size,size*.36,.6*size,col,6);
  }
  function cypress(x,y,z,s=1){
    disc(x,y,z,.11,.095, .55*s,0x593626,5);
    disc(x,y+.33*s,z,.51*s,.09*s,1.12*s,0x125747,7);
    disc(x,y+.78*s,z,.4*s,.02*s,1.12*s,0x3e8652,7);
  }
  function streetlamp(x,z){
    at(x,z);
    box(0,.78,0,.075,1.58,.075,dark);
    box(0,1.65,0,.22,.32,.22,white,lit);
    box(0,1.84,0,.27,.09,.27,dark);
    glow(P(0,1.61,0));
  }
  function home(x,z,levels=2,yaw=0,w=4.8,d=4.3) {
    shadow(x,z,w*.625,d*.625);
    at(x,z,.8,yaw);obstacles.push({x,z,r:Math.min(w,d)*.55});
    course(0,-.34,0,w+.3,.52,d+.34,.86,dark);
    const step=1.53;
    for(let i=0;i<levels;i++) {
      const y=.18+i*step, bw=w-(i===levels-1&&levels>2?.65:0),bd=d-(i===levels-1&&levels>2?.5:0);
      course(0,y,0,bw,step,bd,.78, i%2?0x31445e:0x244361);
      course(0,y+1.055,0,bw+.32,.475,bd+.32,.9,ivory);
      // Bright pane ribbons with visible mullions and unlit sections.
      for(const dir of [-1,1]) {
        const zf=dir*(bd/2+.018),xf=dir*(bw/2+.018),nx=Math.floor(bw-.7),nz=Math.floor(bd-.7);
        const dx=(bw-1.48)/nx,dz=(bd-1.48)/nz;
        for(let j=0;j<nx;j++) {
          const u=(j-.5*nx)*dx+.05,r=u+dx-.1;
          face(P(u,y+.22,zf),P(r,y+.22,zf),P(r,y+.94,zf),P(u,y+.94,zf),pane[Math.floor(rand()*7)],lit);
        }
        for(let j=0;j<nz;j++) {
          const v=(j-.5*nz)*dz+.05,r=v+dz-.1;
          face(P(xf,y+.22,v),P(xf,y+.22,r),P(xf,y+.94,r),P(xf,y+.94,v),pane[Math.floor(rand()*7)],lit);
        }
      }
    }
    const h=.18+levels*step;
    const side=rand()>.5?-1:1;
    box(side*(w*.5-.22),h*.5+.08,.04,.82,h+.19,d*.4,ivory);
    box(side*(w*.5+.199),h*.5+.09,.04,.04,h*.78,.26,bronze);
    box(.2,h+.15,-.52,1.55,.35,1.08,trim);
    box(.2,h+.34,-.53,1.33,.04,.78,roof);
    box(-.19,h+.04,d*.25,w*.56,.1,.79,0x527139);
    for(let i=-1;i<=1;i++)shrub(-.19+i*.65,h+.085,d*.25,.36+rand()*.17,rand()>.55?0x66a342:0x2c7e51);
    cypress(-w*.5,.02,d*.5,1.0+rand()*.4);
  }
  function solar(x,z,w=5.8){
    shadow(x,z,w*.59,3.22);
    at(x,z);obstacles.push({x,z,r:w*.47});
    course(0,-.38,0,w,.9,5.33,.32,trim);
    for(let k=-1;k<=1;k++){
      const z0=k*1.63;
      box(0,.9,z0,.35,.9,.45,dark);
      const q=(a,b)=>P(a,1.2-b*.42,z0+b);
      face(q(-w*.49,.78),q(w*.49,.78),q(w*.49,-.78),q(-w*.49,-.78),ivory);
      const u=(a,b)=>P(a,1.23-b*.42,z0+b);
      for(let i=0;i<7;i++){
        const a=w*(i/7-.5)*.965+.03,b=a+w*.965/7-.06;
        for(const off of [-.74,.02])face(u(a,off),u(b,off),u(b,off+.72),u(a,off+.72),i%2?0x27488d:0x19407e);
      }
    }
  }
  const domeShape=new T.IcosahedronGeometry(1,2).attributes.position;
  function greenhouse(x,z,r){
    shadow(x,z,r*1.12);
    at(x,z);obstacles.push({x,z,r:r*.97});
    disc(0,-.42,0,r+.19,r+.19,.91,ivory,22);
    disc(0,.47,0,r+.24,r+.24,.1,gold,22,lit);
    disc(0,.54,0,r+.16,r+.16,.21,dark,22);
    disc(0,.75,0,r,r,.06,0x607943,22);
    for(let i=0;i<14;i++) {
      const a=tau*i/14,d=r*(.56+rand()*.13);
      shrub(cos(a)*d,.8,sin(a)*d,r*(.16+rand()*.16),i%3?0x7baa38:0xffba46);
      if(i%3===0)glow(P(cos(a)*r*.45,1.52,sin(a)*r*.45),white);
    }
    cypress(0,.79,0,r*.45);
    const worldPt=i=>P(r*domeShape.getX(i),.72+r*domeShape.getY(i),r*domeShape.getZ(i));
    const seen=new Set();
    for(let i=0;i<domeShape.count;i+=3) {
      if(domeShape.getY(i)+domeShape.getY(i+1)+domeShape.getY(i+2)<-.01)continue;
      const a=worldPt(i),b=worldPt(i+1),c=worldPt(i+2);
      face(a,b,c,null,i%4?0xb4eaff:0xffe7c6,clear);
      for(const [p,q] of [[a,b],[b,c],[c,a]]) {
        const key=[p.x+q.x,p.y+q.y,p.z+q.z].map(x=>Math.round(x*100)).join('/');
        if(!seen.has(key)){beam(p,q,.049,ivory);seen.add(key);}
      }
    }
    box(0,1.29,r-.05,1.1,1.6,.56,ivory);
    box(0,1.11,r+.245,.73,1.37,.055,dark);
    box(0,1.75,r+.29,.66,.12,.055,aqua,lit);
  }
  function station() {
    shadow(22,-2,6.6,4.37);
    at(22,-2);
    obstacles.push({x:22,z:-2,r:2.62},{x:18.5,z:-2,r:2.4},{x:25.5,z:-2,r:2.4});
    course(0,-1.21,0,12.2,1.3,7.7,.94,trim);
    course(0,.08,0,11.4,.16,7,.58,ivory);
    box(0,1.35,0,10.3,2.3,5.9,dark);
    for(let j=-5;j<=5;j++){
      box(j*.88,1.28,2.986,.76,1.8,.08,Math.abs(j)<2?0x713f28:(j%2?0xffc957:0xffde94),lit);
      box(j*.88,1.3,3.04,.77,.07,.1,bronze);
    }
    box(0,1.25,3.08,.082,2,.11,ivory);
    box(0,2.48,3.13,3.04,.54,.44,dark);
    for(let line=0;line<3;line++)box(0,2.35+line*.14,3.36,2.55,.045,.02,line===0?aqua:gold,lit);
    // Elevated station platform, vaulted shell and exposed arch supports.
    box(0,2.74,0,11.4,.32,5.94,ivory);
    for(const s of [-1,1]){
      box(0,2.94,s*1.22,10.48,.05,.13,gold,lit);
      box(s*4.61,3.47,2.81,.31,2,.31,trim);
    }
    const pt=(angle,z,r=1)=>P(5.68*r*cos(angle),.16+6.18*r*sin(angle),z);
    for(let i=0;i<26;i++){
      const a=pi*i/26,b=pi*(i+1)/26;
      // Train enters through gaps in the side of the station.
      if(sin(a)>.78||sin(a)<.34){
        face(pt(a,3.14),pt(b,3.14),pt(b,-3.14),pt(a,-3.14),i===12||i===13?roof:ivory);
      }
      for(const z of [-3.2,3.2]) {
        face(pt(a,z),pt(b,z),pt(b,z,.922),pt(a,z,.922),ivory);
        beam(pt(a,z,.918),pt(b,z,.918),.08,white,lit);
      }
      if(sin(a)>.78&&sin(b)>.78) {
        const a1=pt(a,2.76,.92),b1=pt(b,2.76,.92);
        face(a1,b1,P(5.68*.92*cos(b),3,2.76),P(5.68*.92*cos(a),3,2.76),i%3?0xfea539:0xffde9d,lit);
        beam(a1,P(5.68*.92*cos(a),3,2.76),.1,dark);
      }
    }
    for(let i=-2;i<=2;i++)glow(P(1.81*i,2.12,3.44));
  }
  function tower(){
    shadow(16,-19,6.43);
    at(16,-19);
    obstacles.push({x:16,z:-19,r:4.72});
    disc(0,-.9,0,5.91,5.91,1.1,trim,32);
    disc(0,.11,0,5.71,5.22,.48,ivory,32);
    disc(0,.56,0,4,3.74,2.23,obsidian,28);
    disc(0,2.69,0,4.25,4.18,.27,ivory,28);
    for(let i=0;i<24;i++) {
      const a=tau*i/24,b=a+.22;
      face(P(3.99*cos(a),.77,3.99*sin(a)),P(3.99*cos(b),.77,3.99*sin(b)),
           P(3.82*cos(b),2.57,3.82*sin(b)),P(3.82*cos(a),2.57,3.82*sin(a)),i%2?gold:white,lit);
    }
    disc(0,2.9,0,.72,.26,22,dark,12);
    disc(0,24.9,0,.09,.05,4.8,trim,8);
    glow(P(0,29.7,0),0xff5734);
    for(let i=0;i<14;i++){
      const r=.81-i*.032;
      disc(0,3.48+1.58*i,0,r,r,.107,i%3?gold:white,8,lit);
    }
    // Each spine flares outward near ground level and tapers above the halo.
    for(let i=0;i<4;i++){
      at(16,-19,.8,pi/2*i+.38);
      const spine=(s,front,side)=>{
        const f=1-s;
        const radius=1+4.22*f**4;
        const width=.22+.58*f+.43*(1-s**12);
        return P(radius+front*width*.54,.51+26.16*s,side*width);
      };
      for(let j=0;j<19;j++) {
        const a=j/19,b=(j+1)/19;
        for(const side of [-1,1]){
          face(spine(a,-1,side),spine(a,1,side),spine(b,1,side),spine(b,-1,side),side<0?trim:ivory);
          face(spine(a,side,-1),spine(a,side,1),spine(b,side,1),spine(b,side,-1),side<0?roof:ivory);
        }
        beam(spine(a,-1.02,-1.03),spine(b,-1.02,-1.03),.081,white,lit);
      }
      glow(spine(.99,0,0));
    }
    at(16,-19);
    for(let i=0;i<78;i++){
      const a=tau*i/78,b=tau*(i+1)/78;
      const p=P(7.32*cos(a),22.48,7.32*sin(a)),q=P(7.32*cos(b),22.48,7.32*sin(b));
      beam(p,q,.137,0xffb33b,lit);
      beam(p.clone().addScaledVector(up(16,-19),.062),q.clone().addScaledVector(up(16,-19),.062),.08,white,lit);
      glow(p,0xff9932);
    }
  }

  // Surfaces are sampled in planetary coordinates, so even long ribbons
  // remain on the sphere instead of cutting through a hill or floating away.
  const route = (points,closed=false)=>new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z)),closed);
  const shift=(q,t,d,h)=>pos(q.x-d*t.z,q.z+d*t.x,h);
  function boulevard(points,closed=false) {
    const path=route(points,closed),count=Math.ceil(path.getLength()/1.68);
    let prev;
    for(let i=0;i<=count;i++){
      const q=path.getPointAt(i/count),t=path.getTangentAt(i/count);
      const narrow=q.x<34?T.MathUtils.clamp((q.z-6)*.3,0,1):0;
      const scale=1-.55*narrow;
      const cur=[-1.36,-1.13,-1.057,1.057,1.13,1.36].map(s=>shift(q,t,s*scale,.87));
      if(prev) {
        for(let k=0;k<5;k++)
          face(prev[k],prev[k+1],cur[k+1],cur[k],k===2?0x465263:k%2?ivory:0xaeb4aa);
        if(i%2===0)beam(shift(q,t,0,.89),shift(path.getPointAt((i-1)/count),t,0,.89),.066,gold,lit,.026);
      }
      prev=cur;
      if(i%5===1)streetlamp(q.x-1.27*t.z*scale,q.z+1.27*t.x*scale);
    }
  }
  function railroad(){
    const line=route([[22,-2],[29,-2.2],[33.5,-6.4],[34,-19],[34,-31],[30,-38],[20,-41],
      [2,-42],[-17,-42],[-35,-32],[-44,-16],[-45,2],[-38,14],[-29,16.1],[-21,11.1],[-13,4.1],[0,-.3],[13,-2]],true);
    const count=200, deck=[];
    for(let i=0;i<count;i++) {
      const q=line.getPointAt(i/count);
      // Mountain section gradually lifts over the headland.
      const h=Math.max(3.75,ground(q.x,q.z)+2.93);
      deck.push({q,h});
    }
    for(let i=0;i<count;i++){
      let h=3.75;
      for(let j=-30;j<=30;j++)h=Math.max(h,deck[(i+j+count)%count].h-.39*Math.abs(j));
      deck[i].rail=h;
    }
    const path=new T.CatmullRomCurve3(deck.map(({q},i)=>{
      let h=0;
      for(let j=-3;j<=3;j++)h+=deck[(i+j+count)%count].rail/7;
      return pos(q.x,q.z,h);
    }),true);
    const len=path.getLength();
    let prev;
    for(let i=0;i<=count;i++){
      const q=path.getPointAt(i/count),t=path.getTangentAt(i/count),u=q.clone().normalize(),across=t.clone().cross(u).normalize();
      const rail=(a,h)=>q.clone().addScaledVector(u,h).addScaledVector(across,a);
      const cur=[rail(-1.04,-.33),rail(-1.04,.01),rail(1.04,.01),rail(1.04,-.33),rail(-.92,.11),rail(.92,.11)];
      if(prev) {
        for(let k=0;k<4;k++)face(prev[k],cur[k],cur[(k+1)%4],prev[(k+1)%4],k===1?dark:k===3?roof:ivory);
        for(let k=4;k<=5;k++){
          beam(prev[k],cur[k],.105,trim);
          if(i%3===0)glow(cur[k],gold);
          if(i%2===0)beam(prev[k],cur[k],.054,gold,lit);
        }
      }
      prev=cur;
      if(i%7===3) {
        // Legs extend below the waterline. The upper yoke holds both rails.
        const arc=168*Math.atan2(Math.hypot(q.x,q.z),q.y)/(Math.hypot(q.x,q.z)||1);
        const x=q.x*arc,z=q.z*arc;
        if(ground(x,z)>0)obstacles.push({x,z,r:.43});
        const anchor=rail(0,-.32);
        beam(anchor,rail(0,-Math.max(5,q.length()-166)),.69,trim);
        for(const sign of [-1,1])beam(rail(sign*.9,-.27),rail(0,-1.31),.4,ivory);
      }
    }
    return {path,len};
  }

  station();tower();
  greenhouse(23,9,2.74);greenhouse(28.8,6.05,2.76);greenhouse(28.05,12.58,2.57);
  boulevard([[20.8,2.42],[28.4,1.66],[35,1.38],[39.2,.08],[42,-1.35],[49.1,-1.5]]);
  boulevard([[31.42,15.65],[31.5,10.4],[33.04,6.74],[34,-7],[34,-22],[32.3,-31.45],[26,-32.1],[12,-31.13],[0,-31.5],[-12,-31],[-19,-30]]);
  boulevard([[37,8],[46,8.04],[49.1,5],[49.1,-17],[49,-26],[46,-29],[34,-29]]);
  boulevard([[30,-9],[24,-8.7],[19,-12.5],[11,-18.5],[4,-21.7],[-7,-21.9],[-17.1,-23.03]]);
  for(const args of [[27,-6.18,1,-.08,4.35,3.4],[27.93,-13.6,3,.19],[27.58,-21.24,2,-.09,6.4,5.2],[28.7,-27.44,2,.15],
    [21.1,-26.5,3,-.06,6.84,4.58],[13.4,-26.73,1,.16,5.76,4.38],[5.68,-26.25,2,-.17],[-2.96,-26.5,1,.11,5.91,4.69],
    [-3.22,-36.14,2,.16],[12.6,-35.92,3,.07],[21,-36,2,-.07,6.62,4.1],
    [39.81,-6.46,2,-.09],[45.72,-6.7,4,.03,4.48,4.04],[45.79,-14.13,3],[39.32,-22.22,4,.23],
    [45.85,-23.23,2,-.09],[45.86,-33.37,2,-.04,4.44,4.05],[39.04,-33.28,3,.08,4.31,4.22],
    [47.14,12.75,1,.1,4.11,4.39]])home(...args);
  solar(-14,-36.5,8.26);solar(41.44,12.61,5.16);
  for(const [x,z] of [[35.9,6.18],[39,6.2],[37,-3],[42.86,-9.7],[22,-14],[23,-17],[8,-23.62],[-6.5,-23.9],[-17,-35.1],[-6.81,-35],[16.4,-38.62],[31.22,-18.4],[10.4,-28.3],[30.17,15.4]]) {
    at(x,z);cypress(0,0,0,1.42);shrub(.73,0,.22,.78,0x70a94d);
  }
  for (const {x,z} of lots) {
    at(x,z);course(0,-.17,0,5.96,.198,5.96,.69,0x718d75);
    for (const i of [-1,1])for(const j of [-1,1]) {
      box(i*2.49,.068,j*2.8,.72,.038,.07,aqua,lit);
      box(i*2.8,.068,j*2.49,.07,.04,.72,aqua,lit);
    }
  }
  const {path,len}=railroad();
  flush(group);

  // Three cars follow the same arc-length parametrization as the viaduct.
  iso.identity();origin.set(0,0,0);
  const cars=[];
  for(let i=0;i<3;i++){
    const car=new T.Group();car.userData.dynamic=true;cars.push(car);group.add(car);
    course(0,.09,0,3.46,.28,1.35,.29,dark);
    course(0,.3,0,3.6,.43,1.54,.36,ivory);
    course(0,.64,0,3.58,.85,1.58,.36,obsidian);
    course(0,.55,0,3.64,.23,1.595,.39,0xff8819,lit);
    course(0,1.44,0,3.57,.205,1.58,.36,ivory);
    box(.11,1.68,0,1.79,.082,.95,trim);
    for(const s of [-1,1]){
      for(let j=-2;j<=2;j++)box(j*.54,1.09,s*.794,.45,.43,.032,j%2?0xffc361:0xffdd9c,lit);
      if(i===0)box(1.802,.52,s*.38,.055,.15,.29,white,lit);
    }
    if(i!==2)box(-1.8,.87,0,.38,1.06,1.1,dark);
    flush(car);
  }
  const side=V(),normal=V(),direction=V(),basis=new T.Matrix4();
  function update(t){
    const u=.812+t*6.22/len;
    for(let i=0;i<cars.length;i++){
      const f=(u-i*3.79/len+1)%1,car=cars[i];
      path.getPointAt(f,car.position);
      path.getTangentAt(f,direction);
      side.crossVectors(direction,car.position).normalize();
      normal.crossVectors(side,direction).normalize();
      basis.makeBasis(direction,normal,side);
      car.quaternion.setFromRotationMatrix(basis);
    }
  }
  function build(i,type){
    if(!lots[i]||built.has(i))return false;
    const {x,z}=lots[i];
    if(+type===0)home(x,z,3);
    else if(+type===1)solar(x,z);
    else if(+type===2)greenhouse(x,z,2.72);
    else return false;
    flush(group);built.add(i);return true;
  }
  update(0);
  return {update,build,lots};
}
