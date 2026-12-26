import * as T from './three.js';

const PI = Math.PI, TAU = 2 * PI;
const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const Z = vec(0,0,1), Y = vec(0,1,0), X = vec(1,0,0);
const aim = (point, from=Z) => new T.Quaternion().setFromUnitVectors(from,point.clone().normalize());
const rot = (axis,a) => new T.Quaternion().setFromAxisAngle(axis,a);
const white = 0xfffcf4, orange = 0xff710d, steel = 0xaeb5bf, dark = 0x172035, black = 0x0d1120;

// One indexed stream per group of mechanical parts sharing a material.
class Parts {
  p = []; n = []; c = []; i = [];
  v(pos, normal, color) {
    this.p.push(pos.x,pos.y,pos.z);
    this.n.push(normal.x,normal.y,normal.z);
    this.c.push(color.r,color.g,color.b);
    return this.p.length / 3 - 1;
  }
  add(g, rgb, center=vec(), q) {
    const o = this.p.length/3;
    const color = new T.Color(rgb), pos=vec(), n=vec();
    for (let v=0; v<g.attributes.position.count; ++v) {
      pos.fromBufferAttribute(g.attributes.position,v);
      n.fromBufferAttribute(g.attributes.normal,v);
      if(q){ pos.applyQuaternion(q); n.applyQuaternion(q); }
      this.v(pos.add(center),n,color);
    }
    if(g.index) for (const i of g.index.array) this.i.push(o+i);
    else for(let k=0;k<g.attributes.position.count;k++) this.i.push(o+k);
    g.dispose();
  }
  box(x,y,z,w,h,d,color,q) {
    this.add(new T.BoxGeometry(w,h,d),color,vec(x,y,z),q);
  }
  cylinder(center,dir,r,h,color,n=24,base=r) {
    this.add(new T.CylinderGeometry(r,base,h,n),color,center,aim(dir,Y));
  }
  ring(center,dir,r,b,color,n=32) {
    this.add(new T.TorusGeometry(r,b,6,n),color,center,aim(dir));
  }
  mesh(parent,opts={},lit=true) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.i);
    const mat = lit ? new T.MeshStandardMaterial({roughness:.38,metalness:.13,vertexColors:true,...opts})
                    : new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,...opts});
    const m = new T.Mesh(g,mat);
    parent.add(m);
    return m;
  }
}

// The shell rotates about X. Angle a runs from the rear over the top of the rover.
function sphere(b,a) {
  return vec(Math.sin(b), Math.cos(b)*Math.sin(a), Math.cos(b)*Math.cos(a));
}
function panel(part,left,right,start,end,r,color,nx,ny,bevel=.009) {
  const base = part.p.length/3, stride = nx + 3, rgb = new T.Color(color);
  for(let j=0;j<=ny+2;j++){
    const v = j===0?0:j===ny+2?1:.017+.966*(j-1)/ny;
    const a = start + (end-start)*v;
    for(let i=0;i<=nx+2;i++){
      const u=i===0?0:i===nx+2?1:.034+.932*(i-1)/nx;
      const b=T.MathUtils.lerp(left(v),right(v),u), dir=sphere(b,a);
      const ix=i===0?-1:i===nx+2?1:0, iy=j===0?-1:j===ny+2?1:0;
      const e=ix||iy;
      const n=dir.clone();
      if(e){
        n.addScaledVector(vec(Math.cos(b),-Math.sin(b)*Math.sin(a),-Math.sin(b)*Math.cos(a)),.53*ix);
        n.addScaledVector(vec(0,Math.cos(a),-Math.sin(a)),.53*iy).normalize();
      }
      const k=part.v(dir.multiplyScalar(r-(e?bevel:0)),n,e?rgb.clone().multiplyScalar(.69):rgb);
      if(k!==base && i&&j) part.i.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
    }
  }
}
// Small surface-printed markings conform to the curvature instead of billboards.
function strip(part,a0,a1,x0,x1,w,r,col,steps=3) {
  const c=new T.Color(col);
  for (let i=0;i<=steps;i++){
    const x=T.MathUtils.lerp(x0,x1,i/steps), a=T.MathUtils.lerp(a0,a1,i/steps);
    for (const s of [-1,1]){
      const n=sphere(x+s*w/2,a);
      const k=part.v(n.clone().multiplyScalar(r),n,c);
      if(i && s===1) part.i.push(k-3,k-2,k,k-3,k,k-1);
    }
  }
}
function number07(part,a) {
  const c = new T.Color(0x243047);
  for(let i=0;i<=24;i++){
    const t = i*TAU/24, x = Math.cos(t), y=Math.sin(t);
    for(const r of [0,1]){
      const n=sphere(.393+x*(.036+.034*r),a+y*(.062+.036*r));
      const k=part.v(n.clone().multiplyScalar(.849),n,c);
      if(i&&r) part.i.push(k-3,k-2,k,k-3,k,k-1);
    }
  }
  strip(part,a+.059,a+.093,.545,.545,.124,.849,dark,1);
  strip(part,a-.092,a+.062,.514,.586,.039,.849,dark,4);
}
function drum() {
  const p = new Parts(), accents = new Parts();
  const group = new T.Group();
  p.add(new T.SphereGeometry(.821,48,28),0x1b2535);
  const sector=TAU/5;
  for(let k=0;k<5;++k) {
    const a=k*sector+.011,b=(k+1)*sector-.011;
    panel(p,()=>-.145,()=>.145,a,b,.847,orange,4,12,.005);
    for(const s of [-1,1]){
      const crease = v=>.619+.135*Math.min(1,Math.max(0,(.31-v)*12))-.138*Math.min(1,Math.max(0,(v-.79)*10));
      const sides = s===1?[()=>.146,crease]:[v=>-crease(v),()=>-.146];
      panel(p,...sides,a,b,.845,white,6,14);
      const side=s===1?[v=>crease(v)+.016,()=>1.017]:[()=>-1.017,v=>-crease(v)-.016];
      panel(p,...side,a,b,.844,k%2===1?0xf3f3f6:0xedeff2,5,14);
      for(const [x,t] of [[.19,.08],[.45,1.15],[.93,.11],[.87,1.11]]) {
        const d=sphere(x*s,t+a);
        p.cylinder(d.clone().multiplyScalar(.843),d,.011,.009,0x3c4859,6);
      }
      strip(p,a+.055,a+.147,.816*s,.816*s,.036,.848,orange);
      strip(p,a+.056,a+.074,.877*s,.877*s,.052,.848,dark);
      for(let j=0;j<3;j++) strip(p,b-.22-j*.059,b-.193-j*.059,.592*s,.592*s,.086,.848,dark,1);
    }
    if(k===0||k===3) number07(p,a+.629);
    if(k===1||k===4) for(let j=0;j<3;j++)
      strip(p,a+.55+j*.059,a+.571+j*.059,-.37,-.37,.22,.848,steel);
    strip(p,b-.133,b-.08,0,0,.205,.85,0xff9f30,1);
  }
  for(const s of [-1,1]){
    const d=vec(s,0,0),at=x=>vec(s*x,0,0);
    // Tread bands and flush, layered axle housings.
    p.cylinder(at(.734),d,.333,.068,black,36,.423);
    p.ring(at(.723),d,.434,.019,0x263243,44);
    for(let i=0;i<28;i++){
      const a=i*TAU/28;
      const mid=sphere(s*1.073,a).multiplyScalar(.839);
      p.box(mid.x,mid.y,mid.z,.085,.064,.017,i%4===0?0x5c6272:0x353b49,aim(mid));
    }
    p.cylinder(at(.785),d,.245,.053,0xd5dae4,40,.329);
    p.ring(at(.797),d,.256,.018,orange,40);
    p.cylinder(at(.81),d,.204,.031,dark,36);
    p.ring(at(.825),d,.182,.008,steel,36);
    p.cylinder(at(.824),d,.132,.029,black,32);
    accents.ring(at(.841),d,.088,.009,0x45f8ff,24);
    for(let j=0;j<5;j++){
      const a=j*TAU/5;
      p.cylinder(vec(s*.806,.281*Math.sin(a),.281*Math.cos(a)),d,.017,.018,dark,6);
    }
  }
  p.mesh(group,{roughness:.31,metalness:.065});
  accents.mesh(group,{},false);
  return group;
}
let halo;
function glow(parent,xyz,color,size,alpha) {
  if(!halo) {
    const n=64, pixels = new Uint8Array(n*n*4);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const d=((i+.5)*2/n-1)**2+((j+.5)*2/n-1)**2;
      pixels.set([255,255,255,Math.round(255*Math.max(0,Math.exp(-5.9*d)-.003))],(j*n+i)*4);
    }
    halo=new T.DataTexture(pixels,n,n,T.RGBAFormat);
    halo.minFilter=halo.magFilter=T.LinearFilter;
    halo.needsUpdate=true;
  }
  const m=new T.SpriteMaterial({map:halo,color,depthWrite:false,blending:T.AdditiveBlending,opacity:alpha,toneMapped:false});
  const s=new T.Sprite(m);
  s.position.copy(xyz); s.scale.set(size,size,1); parent.add(s); return s;
}

export function makeRover(){
  const root = new T.Group(), shell=drum(), optics=new T.Group();
  root.add(shell,optics);
  root.name='Rover 07'; optics.rotation.x=-.132;
  const rim=new Parts(),glass=new Parts(), light=new Parts(),z=v=>vec(0,0,v);
  // Stabilized optical pod and pressure seals.
  rim.cylinder(z(.804),Z,.308,.071,black,56,.35);
  rim.ring(z(.807),Z,.319,.017,0x59606a,48);
  rim.ring(z(.827),Z,.294,.022,0x212934,48);
  rim.cylinder(z(.842),Z,.279,.049,0x384452,52,.293);
  rim.ring(z(.864),Z,.253,.008,0x101625,48);
  rim.ring(z(.862),Z,.235,.015,black,48);
  rim.cylinder(z(.865),Z,.219,.019,0x081421,44);
  for(let j=0;j<8;j++){
    const a=j*TAU/8;
    rim.cylinder(vec(.269*Math.cos(a),.269*Math.sin(a),.867),Z,.007,.004,steel,6);
  }
  glass.add(new T.SphereGeometry(1,34,14).scale(.217,.217,.047),0x0c2942,z(.873));
  glass.cylinder(z(.916),Z,.096,.014,0x092035,36);
  glass.add(new T.SphereGeometry(1,24,10).scale(.087,.087,.015),0x007b9e,z(.92));
  light.ring(z(.913),Z,.107,.012,0x4efcff,42);
  light.ring(z(.921),Z,.107,.006,0xe4ffff,40);
  light.add(new T.SphereGeometry(.012,10,6),0xb3f8ff,vec(-.109,.124,.904));
  light.add(new T.SphereGeometry(.007,8,5),0x9ce8ff,vec(-.084,.146,.905));
  rim.mesh(optics,{metalness:.39,roughness:.27});
  glass.mesh(optics,{metalness:.16,roughness:.12,emissive:0x032131,emissiveIntensity:.28});
  light.mesh(optics,{},false);
  const lensGlow=glow(optics,z(.952),0x00e6ff,.62,.60);
  const thrusters=new T.Group(); root.add(thrusters);
  const flame = new Parts(), ports = new Parts();
  for(const s of [-1,1]){
    const base=vec(.672*s,-.085,.495), dir=vec(.19*s,-.03,1).normalize();
    ports.cylinder(base,dir,.063,.165,0x364052,16,.089);
    ports.ring(base.clone().addScaledVector(dir,.084),dir,.056,.011,orange,16);
    ports.cylinder(base.clone().addScaledVector(dir,.09),dir,.045,.021,black,16);
    // Tapered exhaust with a bright core. RGB fades to black under additive blending.
    for(const w of [1,.48]){
      for(let i=0;i<=10;i++){
        const a=i*TAU/10;
        for(let j=0;j<2;j++){
          const d=vec(Math.cos(a)*.048*w,Math.sin(a)*.048*w,0);
          const v=base.clone().addScaledVector(dir,j?1.16*w+.22:.101).addScaledVector(d,j?.2:1);
          const k=flame.v(v,d.normalize(),new T.Color(j?0x000000:w<1?0xe0ffff:0x00cbfa));
          if(i&&j)flame.i.push(k-3,k-2,k,k-3,k,k-1);
        }
      }
    }
  }
  ports.mesh(root);
  const jet=flame.mesh(thrusters,{transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending},false);
  thrusters.visible=false;
  let energy=0;
  function update(dt,t,speed,boost){
    shell.rotation.x=(shell.rotation.x-speed*dt/.85)%TAU;
    energy=T.MathUtils.lerp(energy,boost?1:0,1-Math.exp(-17*dt));
    optics.rotation.x=-.132-.014*Math.sin(t*1.7)-.022*energy;
    lensGlow.material.opacity=.42+.08*Math.sin(t*2.5)+.34*energy;
    thrusters.visible=energy>.04;
    jet.material.opacity=energy*(.86+.14*Math.cos(51*t));
  }
  return {root,update};
}

let satellitePrototype;
export function makeSatellite(){
  if(satellitePrototype) return satellitePrototype.clone();
  const sat=new T.Group(), p=new Parts(), lamps=new Parts();
  const foil=0xf39b32;
  sat.name='Relay';
  p.box(0,0,0,3.8,2.9,2.84,white);
  p.box(0,0,1.46,3.22,2.32,.14,0x484d57);
  p.box(0,.17,1.58,2.85,1.64,.18,foil);
  for(let j=0;j<6;j++)p.box(-1.22+.49*j,.17,1.685,.08,1.53,.045,0xc36312);
  p.box(0,-.93,1.56,2.88,.29,.15,dark);
  for(let i=0;i<3;i++) lamps.box(-1.19+.43*i,-.91,1.655,.21,.115,.078,0x73f4ff);
  for(const s of [-1,1]){
    p.box(s*1.92,0,0,.21,2.42,2.61,foil);
    p.cylinder(vec(2.48*s,0,0),X,.206,1.32,steel,12);
    p.box(2.98*s,0,0,.28,1.74,.37,dark);
    for(let i=0;i<3;i++){
      const x=s*(4.36+i*2.64);
      p.box(x,0,0,2.585,3.21,.121,0xe8cf9d);
      for(const f of [-1,1]){
        p.box(x,0,.07*f,2.41,3.025,.046,0x25468d);
        p.box(x,0,.102*f,.044,3,.025,0xa8bbeb);
        for(let j=-2;j<=2;j++)p.box(x,j*.52,.102*f,2.37,.038,.025,0x607cbb);
      }
    }
  }
  p.cylinder(vec(0,1.53,0),Y,.88,.22,steel,24);
  p.cylinder(vec(0,1.98,0),Y,.26,.9,0x444956,16);
  const normal=vec(.31,.72,.62).normalize(), origin=vec(0,2.54,0);
  const dish=new T.LatheGeometry([new T.Vector2(.018,-.14),new T.Vector2(.55,-.045),
    new T.Vector2(1.05,.1),new T.Vector2(1.44,.41),new T.Vector2(1.44,.49),
    new T.Vector2(1.05,.204),new T.Vector2(.55,.04),new T.Vector2(.018,-.025)],24);
  p.add(dish,white,origin,aim(normal,Y));
  p.ring(origin.clone().addScaledVector(normal,.46),normal,1.44,.061,steel,26);
  p.cylinder(origin.clone().addScaledVector(normal,.54),normal,.053,1.16,steel,10);
  p.cylinder(origin.clone().addScaledVector(normal,1.08),normal,.16,.39,foil,10);
  p.cylinder(vec(0,-1.6,0),Y,.27,.45,dark,16,.43);
  lamps.cylinder(vec(0,-1.86,0),Y,.274,.16,0xffdc78,16);
  p.mesh(sat,{roughness:.34,metalness:.19});
  lamps.mesh(sat,{},false);
  glow(sat,vec(0,-1.99,.08),0xff9c40,3.4,.91);
  satellitePrototype=sat;
  return sat;
}
