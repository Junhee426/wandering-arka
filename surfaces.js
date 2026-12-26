// Expedition sites. Static geology is batched separately so the software
// renderer can cache the landscape while the rovers and machinery move.
import * as T from './three.js';
import {craft} from './shipyard.js?v=090';

const {sin,cos,PI,hypot}=Math, tau=PI*2;
const bone=0xfff4d6,steel=0x87a9ca,hull=0x314c70,ink=0x0c1c3d,orange=0xff842d,
      amber=0xffbf38,mint=0x74fff3,white=0xf7ffff,teal=0x0fa397;
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.12,side:T.DoubleSide});
const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const group=(parent,x=0,y=0,z=0)=>{
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
};
class Batch {
  p=[];n=[];c=[];i=[];
  add(geo,color,x=0,y=0,z=0,angle=0){
    const {position:p,normal:n}=geo.attributes,c=new T.Color(color),start=this.p.length/3;
    if(angle)geo.rotateY(angle);
    for(let i=0;i<p.count;i++){
      this.p.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
      this.n.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(c.r,c.g,c.b);
    }
    if(geo.index)for(const j of geo.index.array)this.i.push(start+j);
    else for(let j=0;j<p.count;j++)this.i.push(start+j);
    geo.dispose();
  }
  box(x,y,z,w,h,d,c,a=0){this.add(new T.BoxGeometry(w,h,d),c,x,y,z,a)}
  drum(x,y,z,r,h,c,b=r,n=12,a=0){this.add(new T.CylinderGeometry(r,b,h,n),c,x,y,z,a)}
  ring(x,y,z,r,w,c,n=32){this.add(new T.RingGeometry(r-w,r,n).rotateX(-PI/2),c,x,y,z)}
  // Ground contact and the footprint of the shadow cast by a vertical feature.
  shade(x,z,r,h,c,y=.009){
    const len=.77*h;
    this.add(new T.CircleGeometry(r,10).rotateX(-PI/2),c,x+.54*h,y,z-.54*h);
    if(len>0)this.add(new T.PlaneGeometry(2*r,len).rotateX(-PI/2),c,x+.27*h,y,z-.27*h,-PI/4);
  }
  emit(parent,material=metal){
    const g=new T.BufferGeometry();
    for(const [key,a] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.i);
    const mesh=new T.Mesh(g,material);parent.add(mesh);return mesh;
  }
}
const palette=[
  {floor:0xec8a55,shade:0x9d483f,stone:0x98394a,ridge:0xcd5731,cap:0xffa762,accent:teal,
   ore:0x1542dc,vein:0x009fff,flare:0x6afaff},
  {floor:0xa3d6f2,shade:0x557fc1,stone:0x28568d,ridge:0x37add4,cap:0xe3ffff,accent:orange,
   ore:0x5a9c0f,vein:0xc6fb1f,flare:0xfaffa1},
  {floor:0x69bc81,shade:0x267060,stone:0x095c59,ridge:0x009f75,cap:0x9ee65c,accent:0x479c41,
   ore:0xaf2c60,vein:0xff4857,flare:0xffeb9d},
  {floor:0x9d8ece,shade:0x513578,stone:0x332356,ridge:0x7759b9,cap:0xc7b7fb,accent:0x976ccc,
   ore:0x720ec2,vein:0xd93afa,flare:0xffb5f5},
  {floor:0xf5cf7e,shade:0xb2723e,stone:0xbd643b,ridge:0xe49439,cap:0xffedb2,accent:0xbf4828,
   ore:0xc15203,vein:0xffbf09,flare:0xfffc92},
  {floor:0x605772,shade:0x2d213d,stone:0x2c1c30,ridge:0x603245,cap:0xac4653,accent:0xff5122,
   ore:0x080d25,vein:0x292469,flare:0x9fceff}
];
function geology(scene,biome,p){
  const root=group(scene),land=new Batch(),ore=new Batch(),shine=new Batch();
  root.userData.immovable=true;
  let seed=1943+biome;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Flat landing plain with irregular patches of sediment. The distant
  // mountain ridges are lower in contrast than the near basalt and ice.
  const grid=new T.PlaneGeometry(64,64,46,46).rotateX(-PI/2).toNonIndexed();
  const points=grid.attributes.position;
  const base=new T.Color(p.floor),shade=new T.Color(p.shade),cap=new T.Color(p.cap);
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    points.setXYZ(i,x+.29*sin(x*1.4+z*5),0,z+.36*cos(z*2+x*7));
  }
  const colors=[];
  for(let i=0;i<points.count;i+=3){
    const x=points.getX(i),z=points.getZ(i);
    const c=base.clone().lerp(shade,Math.min(.85,Math.max(0,(hypot(x,z)-4)*.06)))
      .lerp(cap,.11+.1*sin(x+z*.62)+rnd()*.095).multiplyScalar(.87+.14*rnd());
    for(let k=0;k<3;k++)colors.push(c.r,c.g,c.b);
  }
  grid.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  root.add(new T.Mesh(grid,metal));
  function ridge(x,z,r,h){
    const a=rnd()*tau,n=5+Math.floor(rnd()*3);
    const taper=.84;
    land.shade(x,z,r*1.11,0,p.shade);
    land.shade(x,z,r*.82,h,p.shade);
    if(biome===2){
      // Staggered crowns over a mossy terrace.
      const y=.28*h;
      land.drum(x,y*.41,z,r*.86,y,p.stone,r*1.19,n,a);
      land.drum(x,y,z,r*.84,.14*h,p.ridge,r*.89,n,a);
      land.drum(x,.55*h,z,r*.11,.56*h,0x844934,r*.23,6,a);
      for(let j=0;j<3;j++){
        const w=r*(.9-j*.19),offset=j===1?.31:0;
        land.add(new T.IcosahedronGeometry(1).scale(w,h*.23,w),
          [0x0f7356,0x39b75d,p.cap][j],x-offset*r,h*(.63+j*.167),z,a);
      }
      land.drum(x,.84*h,z,r*.57,.05*h,0x5ad67a,r*.71,6,a);
      return
    }
    if(biome===3){
      // Pale facets on the tips of angled basalt needles.
      const angle=.18*sin(a*4);
      const facet=(t,b,l,y,c)=>land.add(new T.CylinderGeometry(r*t,r*b,h*l,6)
        .translate(0,y*h,0).rotateZ(angle),c,x,0,z,a);
      facet(.55,.92,.72,.33,p.stone);
      facet(.49,.56,.08,.73,p.ridge);
      facet(.47,.49,.12,.83,0x806eca);
      facet(.02,.48,.24,1.01,p.cap);
      land.add(new T.OctahedronGeometry(.33*r).scale(1,1.47,1),p.ridge,x+.64*r,.18*h,z-.24*r,a);
      return
    }
    if(biome===4){
      // Long windswept banks and eroded sandstone plinths.
      const y=.22*h;
      land.add(new T.DodecahedronGeometry(1).scale(r*1.33,y*1.7,r),p.ridge,x,.3*y,z,.51);
      if(h<1.7)return;
      land.drum(x,1.8*y,z,r*.6,y*2.2,p.stone,r*.85,5,a);
      land.drum(x,2.93*y,z,r*.55,y*.34,0xf9bd5a,r*.64,5,a);
      land.drum(x,3.34*y,z,r*.45,y*.49,p.stone,r*.52,5,a);
      land.drum(x,3.91*y,z,r*.72,y*.69,p.ridge,r*.51,5,a);
      land.drum(x,4.33*y,z,r*.77,y*.15,p.cap,r*.73,5,a);
      return
    }
    if(biome===5){
      // Dark lava chimneys, with a hot inner rim.
      land.drum(x,.22*h,z,.75*r,.53*h,p.stone,1.28*r,n,a);
      land.drum(x,.51*h,z,.72*r,.14*h,p.ridge,.76*r,n,a);
      land.drum(x,.75*h,z,.45*r,.39*h,p.stone,.72*r,n,a);
      land.drum(x,.948*h,z,.45*r,.055*h,p.cap,.47*r,n,a);
      shine.drum(x,.98*h,z,.31*r,.04*h,0xff7832,.3*r,n,a);
      return
    }
    if(biome===1){
      // Split glacier fins tilted in the prevailing wind.
      for(let j=-1;j<=1;j++){
        const h1=h*(j?.66:1),w=r*(j?.49:.69),xx=x+j*r*.62;
        land.add(new T.CylinderGeometry(.33*w,w,h1,5).translate(0,h1*.46,0).rotateZ(.23),
          j?0x3e94c4:p.stone,xx,0,z,a);
        land.add(new T.CylinderGeometry(.37*w,.48*w,h1*.17,5).translate(0,h1*.82,0).rotateZ(.23),
          p.ridge,xx,0,z,a);
        land.add(new T.CylinderGeometry(.24*w,.39*w,h1*.12,5).translate(0,h1*.95,0).rotateZ(.23),
          p.cap,xx,0,z,a);
      }
      return;
    }
    land.drum(x,h*.19,z,r*.87,h*.44,p.stone,r*1.15,n,a);
    land.drum(x,h*.46,z,r*.83,h*.12,p.ridge,r*.87,n,a);
    land.drum(x,h*.69,z,r*taper,h*.35,p.stone,r*.83,n,a);
    land.drum(x,h*.9,z,r*taper*.94,h*.12,p.ridge,r*taper*1.04,n,a);
    land.drum(x,h*.983,z,r*taper*.85,h*.087,p.cap,r*taper,n,a);
  }
  for(let i=0;i<48;i++){
    const a=tau*i/48,d=12+rnd()*6;
    ridge(d*sin(a),d*cos(a),.8+rnd()*2.8,(2+rnd()*5)*(cos(a)>.3?.23:1));
  }
  for(let i=0;i<25;i++){
    const a=tau*i/25,d=9+rnd()*1.2;
    ridge(d*sin(a),d*cos(a),.52+rnd()*1.13,(1+rnd()*2.8)*(cos(a)>.18?.31:1));
  }
  // Keep the landing apron clear for the full industrial district.
  for(let i=0;i<300;i++){
    const a=rnd()*tau,d=6.8+rnd()*6,x=d*sin(a),z=d*cos(a),r=(.04+rnd()**3*.43)*(d<7.5?.35:1);

    land.shade(x,z,r*1.16,.13,p.shade);
    land.add(new T.IcosahedronGeometry(r).scale(1,.48+rnd()*.8,.8),[p.stone,p.ridge,p.cap][i%3],x,.08*r,z,a);
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24,d=7.55+rnd(),x=d*sin(a),z=d*cos(a);
    if(biome===2){
      for(let j=0;j<5;j++){
        const h=.25+rnd()*.67;
        land.add(new T.OctahedronGeometry(1).scale(.17,h,.22).rotateX(.71),
          j%2?p.cap:p.ridge,x+sin(j)*.5,.14,z+cos(j)*.51,j);
      }
      land.add(new T.IcosahedronGeometry(.19),0xfacc33,x,.38,z);
    }else if(biome===3){
      const h=.56+.25*rnd();
      land.add(new T.OctahedronGeometry(.43).scale(1,2,1).rotateZ(.22),p.ridge,x,h,z,a);
      shine.ring(x,h*.17,z,.57,.037,0x7ddafa,6);
    }else if(biome===4&&i%4===3){
      const arc=new T.TorusGeometry(.84,.22,5,9,PI).scale(1,1.32,1);
      land.add(arc,0xfde3ab,x,0,z,a);
    }
  }
  if(biome===5){
    // Irregular lava forks run along the foot of the caldera. Keep their
    // branch tips outside the industrial pads and the robot paths.
    for(const [start,sweep] of [[.18,1.91],[2.27,1.37],[4.03,1.14],[5.26,.75]]){
      let x=sin(start)*9,z=cos(start)*9;
      for(let j=1;j<=12;j++){
        const a=start+sweep*j/12,d=7.45+rnd()*1.7;
        const xx=d*sin(a),zz=d*cos(a);
        const len=hypot(xx-x,zz-z)+.14,angle=Math.atan2(xx-x,zz-z);
        shine.box((x+xx)/2,.021,(z+zz)/2,.33,.03,len,0xee320d,angle);
        shine.box((x+xx)/2,.044,(z+zz)/2,.092,.014,len,0xffb12d,angle);
        if(j%3===1)shine.box(x,.034,z,.093,.023,.78+rnd(),0xff6831,a-.43);
        x=xx;z=zz;
      }
    }
  }
  function crystals(x,z,s,count){
    land.shade(x,z,1.39*s,0,p.shade);
    land.drum(x,.1*s,z,1.06*s,.21*s,p.stone,1.35*s,8);
    for(let i=0;i<count;i++){
      const a=i*2.4,d=i?s*(.37+rnd()*.7):0,xx=x+sin(a)*d,zz=z+cos(a)*d;
      const h=i?s*(.43+rnd()*.98):s*1.94,r=h*.21,lean=i?.29+rnd()*.46:.14;
      const cut=(b,t,y,l,c,batch=ore)=>{
        batch.add(new T.CylinderGeometry(t*r,b*r,l*h,5).translate(0,h*y,0).rotateX(lean),c,xx,.09*s,zz,a);
      };
      if(biome===2){
        ore.add(new T.OctahedronGeometry(1).scale(r*.99,h*.71,r*.42).translate(0,.39*h,0)
          .rotateX(lean),i%2?p.ridge:p.cap,xx,0,zz,a);
        const dx=h*.82*sin(lean);
        ore.add(new T.IcosahedronGeometry(r*1.03),i%2?p.ore:p.vein,
          xx+sin(a)*dx,h*.82*cos(lean),zz+cos(a)*dx);
        continue;
      }
      if(biome===4){
        ore.add(new T.DodecahedronGeometry(h*.31),i%2?p.ore:p.vein,xx,h*.31,zz,a);
        shine.drum(xx,h*.552,zz,h*.11,.075*h,p.flare,h*.18,6,a);
        continue;
      }
      cut(.83,1,.355,.71,i%2?p.ore:p.vein);
      cut(1.01,.94,.73,.04,p.flare,shine);
      cut(.94,0,.875,.25,i%2?p.vein:p.flare);
    }
  }
  // Loose fragments at the seams are kept outside the work areas.
  let fragment=0;
  function seam(x,z,s,count){
    crystals(x,z,s,count);
    for(let i=0;i<10;i++){
      const a=rnd()*tau,d=s*(1.32+.53*rnd()),radius=s*(.048+.102*rnd());
      const xx=x+sin(a)*d,zz=z+cos(a)*d;
      land.add(new T.IcosahedronGeometry(radius).scale(1,.76,1),
        [p.stone,p.ore,p.vein][fragment++%3],xx,.029,zz,a);
    }
  }
  seam(-2.47,3.6,1,12);
  seam(-5.44,1.92,.72,9);
  seam(5.13,-4.14,.71,7);
  seam(5.73,3.56,.52,7);
  seam(-.46,-6.21,.51,6);
  land.emit(root);ore.emit(root);shine.emit(root,glow);
}
const sites=[
  [2.72,-1.86,1.47,2.57],[-.58,-3.18,1.65,3.1],[-3.67,-.55,1.52,2.2],[2.49,2.55,1.76,.55],
  [-4.46,-4.16,1.47,2.39],[5.58,.65,1.44,2.32],[2.31,-5.83,1.37,3.11],[-.04,5.91,1.88,1.57]
];
function structure(scene,i,p){
  const [x,z,r,h]=sites[i],root=group(scene,x,0,z);
  const m=new Batch(),l=new Batch(),rotor=new Batch();
  m.shade(0,0,r*1.12,0,p.shade);
  m.shade(0,0,r*.63,h,p.shade);
  m.drum(0,.13,0,r,.25,ink,r*1.05);
  m.drum(0,.28,0,r,.12,steel);
  m.drum(0,.35,0,r*.91,.055,hull);
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    l.box(r*.94*sin(a),.359,r*.94*cos(a),.26,.06,.08,k%2?mint:white,a);
  }
  if(i===0){
    m.drum(0,.73,0,.59,.72,teal,.77);
    m.drum(0,1.25,0,.44,.52,ink,.59);
    l.drum(0,1.16,0,.56,.13,mint);
    m.drum(0,1.55,0,.44,.28,bone,.59);
    m.drum(0,2,0,.16,.87,hull);
    m.drum(0,2.42,0,.29,.17,amber,.42);
    l.drum(0,2.55,0,.14,.12,mint);
    rotor.box(0,0,0,3.04,.12,.13,steel);
    for(const j of [-1,1]){
      rotor.box(j*1.14,0,0,1.23,.11,1.72,bone);
      for(let a=-1;a<=1;a++)for(let k=-2;k<=2;k++)
        rotor.box(j*1.14+a*.375,.07,k*.316,.334,.07,.28,k%2?0x2354bc:0x183b92);
      for(let k=-1;k<=1;k++){
        m.drum(j*.92,.64,k*.49,.215,.54,bone);
        m.drum(j*.92,.96,k*.49,.145,.13,amber,.214);
      }
    }
  }else if(i===1){
    m.drum(0,.96,0,1.12,1.18,hull,1.27,8);
    m.drum(0,1.44,0,1.2,.43,bone,1.22,8);
    m.drum(0,1.74,0,.96,.21,p.accent,1.22,8);
    for(const j of [-1,1]){
      m.drum(j*.69,2,-.32,.44,1.1,ink,.48);
      for(let k=0;k<3;k++)l.drum(j*.69,2.01+k*.17,-.32,.45,.078,p.flare);
      m.drum(j*.69,2.63,-.32,.47,.29,bone,.53);
      m.drum(j*.69,2.86,-.32,.31,.21,hull,.4);
      m.drum(j*.69,2.98,-.32,.33,.1,ink);
      m.box(j*.83,.97,.85,.235,1.19,.36,orange);
    }
    m.box(0,.78,1.18,1.21,.89,.34,ink);
    l.box(0,1.07,1.365,.98,.098,.05,p.flare);
    m.box(0,.391,1.42,1.06,.1,.74,steel);
    for(let k=-1;k<=1;k++)m.box(k*.34,.61,1.42,.28,.32,.36,p.ore);
    for(let k=0;k<6;k++)rotor.box(.45*sin(k*PI/3),0,.45*cos(k*PI/3),.24,.08,.59,steel,k*PI/3+.4);
  }else if(i===2){
    m.drum(0,.76,0,1.23,.84,bone,1.1);
    m.drum(0,1.21,0,1.23,.48,ink);
    m.drum(0,1.51,0,1.08,.21,p.accent,1.29);
    m.add(new T.SphereGeometry(.99,14,6,0,tau,0,PI/2).scale(1,.73,1),0x2a97bb,0,1.6,0);
    for(let k=0;k<12;k++){
      let a=k*PI/6;
      m.box(1.21*sin(a),1.21,1.21*cos(a),.073,.47,.095,bone,a);
      l.box(1.19*sin(a+.26),1.18,1.19*cos(a+.26),.45,.19,.048,0xffdf81,a+.26);
    }
    m.box(.58,.71,1.08,.74,.77,.52,hull,.42);
    m.box(.67,.7,1.29,.44,.66,.17,mint,.42);
    m.drum(-.92,2,-.38,.054,1.26,bone);
    rotor.add(new T.CylinderGeometry(.44,.11,.25,12).rotateX(.73),bone,0,.06,0);
    rotor.box(0,.29,.19,.068,.09,.14,orange);
  }else if(i===3){
    m.drum(0,.401,0,1.43,.071,ink);
    l.ring(0,.447,0,1.33,.074,amber);
    for(let k=0;k<4;k++){
      let a=k*PI/2+.63;
      m.box(1.59*sin(a),.55,1.59*cos(a),.52,.49,.32,bone,a);
      l.box(1.59*sin(a),.82,1.59*cos(a),.38,.086,.21,mint,a);
    }
    for(let j of [-1,1])m.box(j*.36,.45,0,.14,.02,1.16,bone);
    m.box(0,.45,0,.67,.02,.14,bone);
    m.drum(-1.58,1,-.96,.1,2.01,steel);
    m.drum(-1.58,1.86,-.96,.23,.31,orange,.29);
    rotor.box(0,0,0,.63,.14,.17,mint);
  }else if(i===4){
    // Tooling workshop. An exposed brass gear sits on the machining gantry.
    m.box(0,.58,0,1.98,.5,1.7,hull);
    m.box(-.19,1.19,-.39,1.82,.82,1.36,orange);
    m.box(-.19,1.63,-.39,1.82,.16,1.36,bone);
    m.drum(-.19,1.74,-.39,.62,.14,ink);
    rotor.drum(0,0,0,.42,.15,amber);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      rotor.box(.5*sin(a),0,.5*cos(a),.185,.15,.26,amber,a);
    }
    rotor.drum(0,.08,0,.22,.16,hull,.22,8);
    m.box(-.19,1.15,.32,1.42,.45,.18,ink);
    l.box(-.19,1.23,.43,1.25,.1,.07,p.flare);
    for(const j of [-1,1]){
      m.drum(.93,1.02,-.37+j*.355,.23,1.18,steel);
      m.drum(.93,1.63,-.37+j*.355,.24,.12,teal);
    }
    for(let j=-1;j<=1;j++)m.box(-.19+j*.42,.83,.82,.35,.35,.46,steel);
  }else if(i===5){
    // Twin robot assembly towers with an automated press above the workbench.
    m.box(0,.47,.06,1.92,.22,1.82,hull);
    m.box(0,.9,-.44,1.27,.82,.93,ink);
    for(const j of [-1,1]){
      const x=.81*j;
      m.box(x,1.15,.11,.44,1.39,1.65,bone);
      m.box(x,1.86,.11,.44,.16,1.66,0x398dc1);
      m.box(x,1.27,.97,.43,.87,.13,hull);
      l.box(x,1.54,1.04,.27,.12,.06,mint);
      m.drum(x,2.08,-.24,.135,.36,hull);
      l.drum(x,2.3,-.24,.126,.1,amber);
    }
    m.box(0,1.82,-.06,1.39,.23,1.27,0x377bc6);
    m.box(0,1.97,-.06,.96,.09,.79,bone);
    for(let j=-1;j<=1;j++)m.box(j*.25,2.04,-.06,.12,.086,.66,ink);
    rotor.box(0,.32,-.21,.15,.72,.15,steel);
    rotor.box(0,0,0,.86,.45,.54,amber);
    rotor.box(0,.04,.29,.73,.25,.094,ink);
    for(const side of [-1,1])rotor.box(side*.165,.04,.348,.11,.114,.03,mint);
  }else if(i===6){
    // Observatory with a gimballed parabolic reflector.
    m.drum(0,.73,0,.87,.73,hull,1.21);
    m.drum(0,1.18,0,.84,.21,bone,.91);
    m.drum(0,1.49,0,.64,.36,p.accent,.85);
    l.drum(0,1.69,0,.55,.078,mint);
    m.drum(0,1.97,0,.19,.55,ink,.48);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      l.box(1.03*sin(a),.81,1.03*cos(a),.4,.158,.117,0xffcf8e,a);
    }
    const tilted=(g,y,c)=>rotor.add(g.translate(0,y,0).rotateX(.54),c);
    tilted(new T.CylinderGeometry(1.11,.38,.45,16),.26,steel);
    tilted(new T.CylinderGeometry(1.145,1.125,.113,16),.528,bone);
    tilted(new T.CylinderGeometry(.956,.91,.083,16),.61,0x298eb1);
    tilted(new T.CylinderGeometry(.094,.255,.53,10),.91,bone);
    tilted(new T.OctahedronGeometry(.187),1.24,orange);
  }else{
    // Surface dry dock, distinct from the circular landing pad.
    m.box(0,.437,0,2.99,.14,1.94,ink);
    for(const side of [-1,1]){
      const z=side*.99;
      m.box(0,.53,z,3.17,.32,.27,steel);
      l.box(0,.697,z,2.87,.03,.102,mint);
      for(let j=-2;j<=2;j++){
        m.box(j*.66,.59,z,.24,.47,.32,hull);
        m.box(j*.66,.81,z,.25,.12,.32,orange);
      }
      m.box(0,.57,side*.34,2.61,.16,.17,steel);
      rotor.box(0,1.26,z,.17,.99,.21,bone);
      rotor.box(0,1.72,z,.26,.26,.32,amber);
    }
    rotor.box(0,1.73,0,.132,.104,2.03,hull);
    rotor.box(0,1.66,0,.13,.04,1.76,mint);
  }
  m.emit(root);l.emit(root,glow);
  const top=rotor.emit(root,i===3?glow:metal);
  top.position.set(...[[0,1.92,0],[0,1.91,.46],[-.92,2.64,-.38],[-1.58,2.13,-.96],
    [-.19,1.83,-.39],[0,1.05,.73],[0,2.25,0],[0,0,0]][i]);
  const scan=new Batch();scan.ring(0,0,0,r*1.06,.07,amber,12);
  const build=scan.emit(root,glow);
  return (t,level,project)=>{
    const building=project?.stage===i&&level<=i;
    root.visible=level>i||building;
    if(!root.visible)return;
    const phase=building?.08+.92*project.progress:1;
    root.scale.y=phase;
    build.visible=building;
    build.position.y=h+.12*sin(t*4);
    top.rotation.y=i===0?.3*sin(t*.38):i===2?t*.82:i===6?1.54*sin(t*.31):i===4?t*1.7:i>=5?0:t*3;
    if(i===5)top.position.y=1.05+.21*sin(t*2.48);
    if(i===7)top.position.x=1.31*sin(t*2.42);
    if(!i)top.rotation.x=.32;
  };
}
// A full work cycle consists of driving out, cutting, turning and hauling.
// The three additional workers shuttle parts between the industrial yards.
function rover(scene,k,p){
  const base=group(scene),body=group(base),m=new Batch(),l=new Batch();
  const [sx,sz,ex,ez]=[
    [-.05,-.81,-1.47,2.03],[1.5,.08,3.73,.11],[-1.35,-1,-3.78,1.91],
    [-3.11,-2.72,-2.15,-1.78],[4.86,2.47,3.82,4.95],[-.55,2.38,.27,3.51]
  ][k];
  const color=[amber,teal,orange,0xf96d99,0x3550cb,0xc1fa39][k];
  m.shade(0,0,.54,0,p.shade,.018);
  for(const j of [-1,1]){
    for(let f=-1;f<=1;f++){
      m.add(new T.CylinderGeometry(.161,.161,.17,9).rotateZ(PI/2),ink,j*.364,.166,f*.333);
      m.add(new T.CylinderGeometry(.087,.087,.034,9).rotateZ(PI/2),steel,j*.46,.166,f*.333);
    }
    m.box(j*.31,.39,0,.18,.082,.84,color);
  }
  m.box(0,.29,0,.62,.29,.86,hull);
  m.box(0,.48,0,.58,.18,.84,bone);
  m.box(0,.69,.178,.61,.33,.416,color);
  m.box(0,.7,.361,.65,.245,.135,ink);
  m.box(0,.6,-.22,.55,.11,.34,hull);
  m.drum(.2,.99,.15,.027,.32,hull);
  l.drum(.2,1.16,.15,.061,.08,mint);
  for(const j of [-1,1])l.box(j*.148,.713,.438,.103,.136,.036,mint);
  m.emit(body);l.emit(body,glow);
  const drill=new Batch(),cargo=new Batch(),spark=new Batch();
  drill.add(new T.CylinderGeometry(.052,.153,.39,8).rotateX(PI/2),steel,0,0,.17);
  drill.add(new T.CylinderGeometry(.123,.13,.13,8).rotateX(PI/2),orange);
  const head=drill.emit(body);
  const hauler=k===1||k>=3;
  if(hauler){
    cargo.box(0,.78,-.28,.65,.41,.47,hull);
    for(const side of [-1,1])cargo.box(side*.17,.78,-.28,.072,.444,.49,amber);
  }else for(let j=-1;j<=1;j++)cargo.add(new T.OctahedronGeometry(.163).scale(.85,1.3,1),j?p.vein:p.flare,j*.176,.744,-.26);
  const load=cargo.emit(body);
  for(let j=0;j<7;j++)spark.box(.17*sin(j*7),.17*cos(j*7),.04*sin(j),.05,.087,.046,j%2?white:amber);
  const sparks=spark.emit(head,glow);sparks.position.z=.43;
  if(k)base.scale.setScalar(k===3?.68:.81);
  const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  return (t,site)=>{
    base.visible=k<site.workers;
    if(!base.visible)return;
    const surveying=site.survey<100;
    const c=surveying?site.survey/100:k?(site.cycle+[0,.43,.16,.64,.32,.85][k])%1:site.cycle;
    const u=ease(c,0,.36)-ease(c,.64,.95);
    const dig=!hauler&&!surveying&&c>.36&&c<.56;
    base.position.set(sx+(k===2?u*u:u)*(ex-sx),0,sz+u*(ez-sz));
    base.rotation.y=Math.atan2((ex-sx)*(k===2?2*u:1),ez-sz)+PI*(ease(c,.56,.64)+ease(c,.95,1));
    body.position.y=dig?.009*sin(39*t):0;
    head.position.set(0,.31,.434+(dig?.091+.087*sin(t*28):0));
    head.rotation.z=t*8;head.visible=!hauler;
    load.visible=!surveying&&c>=.53&&c<.98;
    sparks.visible=dig;
    sparks.scale.setScalar(.85+.35*cos(22*t));
  };
}

export function surface(scene,index){
  const p=palette[index];
  geology(scene,index,p);
  const buildings=sites.map((_,i)=>structure(scene,i,p));
  const workers=[0,1,2,3,4,5].map(k=>rover(scene,k,p));
  const pad=group(scene,sites[3][0],0,sites[3][1]);
  const marker=new Batch();
  marker.ring(0,.02,0,1.63,.046,bone);
  for(let j=0;j<8;j++)marker.box(1.68*sin(j*PI/4),.13,1.68*cos(j*PI/4),.093,.25,.093,amber);
  const beacon=marker.emit(pad,glow);
  const dock=group(pad),ships=[0,1,2].map(n=>craft(n));
  dock.add(...ships);dock.rotation.y=.24;
  for(const ship of ships){ship.scale.setScalar(3.03);ship.position.y=.434}
  const mask=new Batch();
  mask.add(new T.CircleGeometry(1,18).scale(1.47,.76,1).rotateX(-PI/2),p.shade,0,.019);
  const footprint=mask.emit(dock);
  const survey=new Batch();
  survey.ring(0,.03,0,1,.014,p.flare);
  const sweep=survey.emit(scene,glow);
  // Reuse the fleet design geometry. Install each section when its real
  // construction threshold is reached, exactly as in the orbital shipyard.
  const bay=group(scene,sites[7][0],.96,sites[7][1]),hulls=[0,1,2].map(n=>craft(n));
  bay.add(...hulls);
  for(const ship of hulls)ship.scale.setScalar(2.84);
  const phases=[.013,.192,.358,.561,.799,.965];
  function update(time,site){
    bay.visible=site.level>=8&&!!site.assembling;
    if(bay.visible){
      for(let i=0;i<3;i++){
        const ship=hulls[i];ship.visible=i===(site.design??0);
        if(ship.visible)ship.children[0].children.forEach((part,j)=>part.visible=site.hull>=phases[j]);
      }
    }
    for(const change of buildings)change(time,site.level,site.project);
    for(const move of workers)move(time,site);
    sweep.visible=site.landed&&site.survey<100;
    sweep.scale.setScalar(.1+(time*1.75)%5.2);
    pad.visible=Boolean(site.landed||site.docked||site.level);
    const progress=site.project?.stage===3?.08+.92*site.project.progress:0;
    beacon.visible=site.level<4&&!progress;
    dock.visible=site.docked;
    dock.position.y=.445*(site.level>=4?1:progress);
    footprint.visible=beacon.visible;
    const selected=site.shipId??(site.level>=4?2:index%2);
    for(let n=0;n<ships.length;n++)ships[n].visible=n===selected;
  }
  function look(cam,aspect){
    cam.fov=33;cam.near=.1;cam.far=180;cam.aspect=aspect;
    cam.position.set(.16,.84,.66).normalize().multiplyScalar(Math.max(26.85,26.2/aspect));
    cam.position.y+=.32;cam.lookAt(0,.32,0);cam.updateProjectionMatrix();
  }
  return {update,look};
}
