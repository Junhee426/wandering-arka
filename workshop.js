import * as T from './three.js';
import {pos,up,ground,align} from './world.js';

const {PI,sin,cos,atan2,acos,hypot}=Math, TAU=2*PI;
const milk=0xfff3db, shell=0xe2ebee, edge=0xa4b9cb, steel=0x4e647b;
const night=0x12213a, rubber=0x0a1624, fire=0xf97523, gold=0xffb23c;
const mint=0x50ffce, white=0xeaffff, sky=0x459ab2;
const sides=[-1,1], A=.747, B=.805;

// Each mechanical link is a single rigid mesh. Geometry and materials are
// shared across both villages and the two mirrored arms at each site.
class Batch {
  p=[];n=[];c=[];indices=[];
  add(g,color,x=0,y=0,z=0,spin=0){
    g.translate(x,y,z);
    if(spin)g.rotateY(spin);
    const first=this.p.length/3,shade=new T.Color(color);
    const {position:p,normal:n}=g.attributes;
    for(let i=0;i<p.count;i++){
      this.p.push(p.getX(i),p.getY(i),p.getZ(i));
      this.n.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(shade.r,shade.g,shade.b);
    }
    if(g.index)for(const k of g.index.array)this.indices.push(first+k);
    else for(let i=0;i<p.count;i++)this.indices.push(first+i);
    g.dispose();
  }
  block(x,y,z,w,h,d,c,rx=0,spin=0){
    this.add(new T.BoxGeometry(w,h,d).rotateX(rx),c,x,y,z,spin);
  }
  can(x,y,z,r,h,c,r0=r,n=12,spin=0){
    this.add(new T.CylinderGeometry(r,r0,h,n),c,x,y,z,spin);
  }
  axle(x,y,z,r,h,c,n=12){
    this.add(new T.CylinderGeometry(r,r,h,n).rotateX(PI/2),c,x,y,z);
  }
  ring(x,y,z,r,w,c,flat=true,n=24){
    const shape=new T.TorusGeometry(r,w,5,n);
    if(flat)shape.rotateX(PI/2);
    this.add(shape,c,x,y,z);
  }
  mesh(material){
    const g=new T.BufferGeometry();
    for(const [key,a] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.indices);
    return new T.Mesh(g,material);
  }
}

function foundation(m,l){
  // Closed skirt extends downhill into the meadow. The front remains low.
  m.can(0,-.86,0,1.225,1.39,steel,1.32,16);
  m.can(0,-.252,0,1.348,.172,night,1.28,16);
  m.can(0,-.117,0,1.325,.149,milk,1.382,16);
  m.can(0,-.055,0,1.203,.109,steel,1.238,16);
  m.can(0,-.003,0,1.124,.052,night,1.143,16);
  for(let i=0;i<8;i++){
    const angle=(i+.5)*TAU/8;
    m.block(0,-.157,1.314,.266,.23,.151,fire,0,angle);
    l.block(0,-.059,1.35,.154,.046,.083,gold,0,angle);
    m.block(0,.012,1.157,.177,.052,.18,edge,0,angle);
    m.can(0,.054,1.156,.044,.043,rubber,.044,6,angle);
  }
  // Central turntable and an inset inspection display facing the operator.
  m.can(0,.05,.235,.573,.082,edge,.62,20);
  m.can(0,.107,.235,.486,.064,steel,.491,20);
  l.ring(0,.106,.235,.533,.022,mint);
  m.can(0,.126,.235,.313,.04,rubber,.34);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    l.block(.395*sin(a),.144,.235+.395*cos(a),.053,.014,.055,white);
  }
  m.block(0,.044,.995,.63,.146,.29,milk,-.15);
  m.block(0,.126,.986,.548,.026,.222,night,.15);
  for(let j=0;j<5;j++)l.block((j-2)*.099,.154,.991,.059,.017,.127,j===4?gold:mint,.15);
}

function storage(m,l){
  // Three banks of replaceable charge cartridges. The recessed bars are
  // visible on the front and the caps still read as cells from above.
  m.block(0,.142,-.724,1.743,.264,.627,steel);
  m.block(0,.28,-.724,1.75,.07,.652,milk);
  for(let j=-1;j<=1;j++){
    const x=j*.557;
    m.can(x,.626,-.732,.22,.684,night,.252,10);
    for(let i=0;i<3;i++){
      const y=.398+i*.193;
      m.can(x,y,-.732,.232,.136,j?milk:fire,.244,10);
      l.can(x,y+.081,-.732,.224,.027,i===2?gold:mint,.224,10);
    }
    m.can(x,.952,-.732,.205,.084,edge,.246,10);
    m.can(x,1.006,-.732,.15,.048,night,.17,10);
    l.can(x,1.038,-.732,.091,.027,mint,.095,10);
    m.block(x,.647,-.482,.152,.541,.065,night);
    for(let k=0;k<3;k++)l.block(x,.504+k*.148,-.447,.091,.066,.022,k>1?gold:mint);
  }
  for(const s of sides){
    m.block(s*.861,.56,-.675,.09,.881,.47,milk);
    m.block(s*.865,.83,-.675,.105,.135,.49,fire);
    m.can(s*.909,.136,.235,.228,.204,edge,.286);
    m.can(s*.909,.26,.235,.197,.073,fire,.23);
    m.can(s*.909,.312,.235,.131,.054,night,.152);
  }
}

// Shoulder and elbow rotate about the local Z axis. Both tool tips trace a
// small transfer path between the outer cartridge trays and the turntable.
function armMeshes(material){
  const upper=new Batch(),lower=new Batch();
  function joint(p,x,y,r){
    p.axle(x,y,0,r,.28,night,10);
    for(const sign of sides){
      p.axle(x,y,sign*.143,r*.81,.051,milk,10);
      p.axle(x,y,sign*.176,r*.49,.043,fire,8);
      p.axle(x,y,sign*.202,r*.243,.021,steel,6);
    }
  }
  upper.block(A/2,0,0,A,.22,.197,fire);
  upper.block(A/2,.136,0,.426,.055,.127,milk);
  upper.block(A/2,-.142,0,.48,.054,.103,steel);
  for(const s of sides){
    upper.block(.331,0,s*.102,.254,.131,.022,milk);
    upper.block(.354,0,s*.118,.163,.048,.016,steel);
  }
  joint(upper,0,0,.189);
  lower.block(.287,0,0,.547,.172,.166,milk);
  lower.block(.413,0,0,.126,.204,.197,fire);
  lower.block(.575,0,0,.214,.107,.122,steel);
  joint(lower,0,0,.157);
  lower.axle(.642,0,0,.113,.209,night,9);
  for(const s of sides){
    lower.axle(.642,0,s*.108,.068,.028,fire,8);
    lower.block(.724,0,s*.079,.176,.076,.043,edge);
    lower.block(.792,0,s*.064,.045,.051,.036,mint);
  }
  return [upper.mesh(material),lower.mesh(material)];
}

function product(material){
  const p=new Batch();
  p.block(0,0,0,.283,.24,.28,0x12667b);
  for(const s of sides){
    p.block(0,s*.106,0,.305,.044,.293,gold);
    p.block(0,0,.135*s,.21,.096,.024,mint);
    p.block(.138*s,0,0,.027,.134,.204,white);
  }
  return p.mesh(material);
}

function generator(m,l){
  // The annulus is pitched toward the player. A solid rim, illuminated track,
  // and a separate rotor make the silhouette clear from the overhead camera.
  m.ring(0,0,0,.656,.116,milk,false,28);
  m.ring(0,0,.039,.557,.069,night,false);
  l.ring(0,0,.105,.539,.026,mint,false);
  for(let j=0;j<8;j++){
    const a=j*TAU/8, x=.679*sin(a),y=.679*cos(a);
    m.add(new T.BoxGeometry(.17,.207,.196).rotateZ(-a),j%2?fire:steel,x,y,.037);
    l.add(new T.BoxGeometry(.089,.056,.026).rotateZ(-a),j%2?gold:white,x,y,.139);
  }
  for(const s of sides){
    // Counter-rotate the struts so that their feet meet the outer batteries.
    m.block(.529*s,-.73,-.237,.149,.88,.18,milk,.335);
    m.block(.529*s,-.841,-.268,.17,.116,.212,fire,.335);
  }
}
function turbine(material){
  const p=new Batch();
  p.add(new T.IcosahedronGeometry(.198,0),mint,0,0,.086);
  p.ring(0,0,.08,.283,.023,white,false,18);
  for(let i=0;i<3;i++){
    const phi=i*TAU/3;
    p.add(new T.RingGeometry(.35,.422,8,1,phi,1.31),mint,0,0,.066);
    p.add(new T.RingGeometry(.36,.448,3,1,phi+.021,.26),white,0,0,.07);
  }
  return p.mesh(material);
}

// Adapt the deck height to the uphill edge. On the far side the shell and
// skirt continue below ground, so the workshop never appears to float.
function deckHeight(x,z){
  const base=pos(x,z,ground(x,z)),normal=up(x,z);
  let y=.34;
  for(let j=0;j<16;j++){
    const a=j*TAU/16, px=x+1.31*cos(a), pz=z+1.31*sin(a);
    const edge=pos(px,pz,ground(px,pz)).sub(base).dot(normal);
    y=Math.max(y,edge+.128);
  }
  return Math.min(.788,y);
}

export function workshops(scene,centers){
  const coat=new T.MeshStandardMaterial({vertexColors:true,metalness:.13,roughness:.496});
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const section=(draw)=>{
    const m=new Batch(),l=new Batch(),group=new T.Group();
    draw(m,l);group.add(m.mesh(coat),l.mesh(glow));
    return group;
  };
  const base=section(foundation),battery=section(storage),ring=section(generator);
  const [upper,lower]=armMeshes(coat),cell=product(glow),core=turbine(glow);
  const network=new T.Group();network.name='Assembly workshops';scene.add(network);
  const groups=centers.map(([x,z],i)=>{
    const root=align(new T.Group(),x,z,ground(x,z)+deckHeight(x,z));
    root.name='Workshop '+(i+1);network.add(root);
    const rack=battery.clone(),line=new T.Group(),power=new T.Group();
    const stages=[base.clone(),rack,line,power];
    root.add(...stages);
    const work=cell.clone();line.add(work);
    const arms=sides.map((sign)=>{
      const stand=new T.Group(),shoulder=upper.clone(),elbow=lower.clone();
      stand.position.set(sign*.909,.361,.235);
      stand.rotation.y=sign===1?PI:0;
      elbow.position.set(A,0,0);
      shoulder.add(elbow);stand.add(shoulder);line.add(stand);
      return {shoulder,elbow,sign};
    });
    const frame=ring.clone(),fan=core.clone();
    frame.position.set(0,1.869,-.624);frame.rotation.x=-.335;
    frame.add(fan);power.add(frame);
    return {stages,arms,work,fan,level:-1,start:0};
  });
  function update(t,zoom,levels,activity){
    network.visible=zoom<1.72;
    if(!network.visible)return;
    for(let i=0;i<groups.length;i++){
      const g=groups[i],level=levels[i]|0;
      if(level!==g.level){
        g.start=g.level<0||t<.01?t-1:t;
        g.level=level;
      }
      for(let j=1;j<4;j++){
        const stage=g.stages[j];
        stage.visible=level>=j;
        if(stage.visible)stage.scale.y=level===j?.015+.985*T.MathUtils.smoothstep(t-g.start,0,.48):1;
      }
      if(level<2)continue;
      const active=T.MathUtils.clamp(activity[i]||0,0,1),phase=t*2.13+i*1.41;
      for(const arm of g.arms){
        const a=phase+arm.sign*1.571;
        const x=.583+.061*sin(a)+.105*active;
        const y=.317+.176*cos(a)+active*(.12*sin(a*2.0)-.146);
        const distance=hypot(x,y);
        // Two-link inverse kinematics keep the clamp in reach as it descends.
        const shoulder=atan2(y,x)+acos((A*A+distance*distance-B*B)/(2*A*distance));
        arm.shoulder.rotation.z=shoulder;
        arm.elbow.rotation.z=-acos((distance*distance-A*A-B*B)/(2*A*B));
      }
      g.work.position.set(0,.282+active*.169,.235);
      g.work.rotation.y=.18+.19*sin(phase)+.77*active;
      g.work.scale.setScalar(.82+.17*active);
      if(level===3){
        g.fan.rotation.z=-t*1.32-.95*active;
        g.fan.scale.setScalar(.945+.032*sin(t*3.7)+.085*active);
      }
    }
  }
  update(0,0,centers.map(()=>0),centers.map(()=>0));
  return update;
}
