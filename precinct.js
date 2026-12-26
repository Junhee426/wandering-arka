// Industrial precincts on the far side of the existing survey pads. The
// third village sits on the western shore, so its decks stand on caissons.
import * as T from './three.js';
import {align,ground,pos,up} from './world.js?v=03';
import {plots} from './ridge.js';

export const lots=[
  [[15.55,37],[16.75,42.1],[11.6,44.7]],
  [[3.65,49.98],[8.25,45.1],[-.16,50.62]],
  [[-32.4,4.05],[-28.5,5.72],[-28.75,9.55]],
  [[-43.28,10.6],[-41.45,5.68],[-40.9,13.68]]
];
export const radius=1.3;

const {PI,sin,cos}=Math,TAU=PI*2;
const milk=0xfff6dd,steel=0x98b9ce,slate=0x42627e,dark=0x12263f,black=0x071b30;
const gold=0xffac38,cyan=0x89fff4;
const energy={body:0x11a795,accent:gold,lit:0x6affdb,glass:0x0c5a76};
const optics={body:0x7858bc,accent:0xf470a9,lit:0xffafe5,glass:0x363776};
const shimmer=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.27,side:T.FrontSide,depthWrite:false});
const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.14,roughness:.44,side:T.DoubleSide});

// Bake a rigid assembly into one indexed batch. Both renderers understand
// per-vertex colours, so the inset lights can share one additional draw.
class Batch {
  positions=[];normals=[];colours=[];indices=[];
  add(shape,colour,x=0,y=0,z=0,yaw=0){
    const base=this.positions.length/3,c=new T.Color(colour);
    shape.translate(x,y,z);
    if(yaw)shape.rotateY(yaw);
    const {position:p,normal:n}=shape.attributes;
    for(let j=0;j<p.count;j++){
      this.positions.push(p.getX(j),p.getY(j),p.getZ(j));
      this.normals.push(n.getX(j),n.getY(j),n.getZ(j));
      this.colours.push(c.r,c.g,c.b)
    }
    if(shape.index)for(const i of shape.index.array)this.indices.push(base+i);
    else for(let i=0;i<p.count;i++)this.indices.push(base+i);
    shape.dispose()
  }
  drum(y,r,h,c,bottom=r,n=12){
    this.add(new T.CylinderGeometry(r,bottom,h,n),c,0,y)
  }
  box(x,y,z,w,h,d,c,a=0){
    this.add(new T.BoxGeometry(w,h,d),c,x,y,z,a)
  }
  band(y,r,w,c,n=24){
    this.add(new T.RingGeometry(r-w,r,n).rotateX(-PI/2),c,0,y)
  }
  mesh(parent,material=metal){
    const g=new T.BufferGeometry();
    for(const [key,a] of [['position',this.positions],['normal',this.normals],['color',this.colours]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.indices);
    const part=new T.Mesh(g,material);
    parent.add(part);
    return part
  }
}

// Anchor decks to the local planetary normal. On the steep eastern terrace
// the uphill and downhill edges differ by up to 3 m. Size each pylon from
// the height field instead of burying the equipment or leaving it in midair.
function foundation(m,l,p,x,z){
  const zero=pos(x,z),normal=up(x,z);
  const sample=(a,r)=>{
    const u=x+sin(a)*r,v=z+cos(a)*r;
    return pos(u,v,ground(u,v)).sub(zero).dot(normal)
  };
  let top=Math.max(.16,ground(x,z)),bottom=top;
  for(const r of [.6,1.16])for(let i=0;i<24;i++){
    const y=sample(i*TAU/24,r);
    top=Math.max(top,y);bottom=Math.min(bottom,y)
  }
  const floor=top+.25,depth=floor-bottom+.22;
  m.drum(-depth/2,.854,depth,slate,.936,8);
  m.drum(-.234,1.118,.181,dark,1.021);
  m.drum(-.106,1.18,.122,milk,1.129);
  m.drum(-.019,1.096,.054,slate,1.144);
  m.drum(.02,.994,.033,dark);
  for(let i=0;i<8;i++){
    const a=TAU*(i+.5)/8,h=floor-sample(a,.925)+.19;
    m.box(0,-h/2,.92,.216,h,.196,steel,a);
    m.box(0,-.177,1.115,.265,.206,.102,p.body,a);
    l.box(0,-.149,1.175,.167,.069,.03,p.lit,a)
  }
  return floor
}

// A crown of photoelectric collectors pivots around an induction stack.
function collectors(m,l,moving,p){
  m.drum(.16,.802,.252,p.body,.96);
  m.drum(.4,.553,.256,milk,.785);
  m.drum(1.13,.42,1.32,dark);
  for(let i=0;i<4;i++){
    m.drum(.65+i*.288,.522,.165,steel,.538);
    l.drum(.761+i*.288,.451,.056,p.lit)
  }
  for(let i=0;i<4;i++){
    const a=(i+.5)*PI/2;
    m.box(0,1.143,.564,.157,1.52,.151,p.body,a);
    m.box(0,1.618,.564,.21,.366,.174,gold,a);
    m.box(0,1.17,.642,.075,.365,.035,milk,a)
  }
  m.drum(1.931,.485,.264,milk,.661);
  moving.drum(0,.33,.283,gold,.383,8);
  moving.drum(.193,.228,.137,milk,.313,8);
  moving.drum(.303,.167,.097,cyan,.171,8);
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    moving.box(0,.044,.43,.119,.11,.59,steel,a);
    moving.box(0,.087,.839,.474,.083,.693,gold,a);
    for(const j of [-1,0,1])
      moving.box(0,.145,.839+.205*j,.411,.039,.17,j?0x165084:0x178ba0,a)
  }
  return 2.064
}

// A lens-grinding drum with a tracking optical head. Tilt the tube around
// its trunnions. The concentric rings and glint rotate with the objective.
function telescope(m,l,moving,p){
  m.drum(.381,.845,.74,p.body,.927,10);
  m.drum(.536,.883,.314,p.glass,.917,10);
  m.drum(.769,.897,.134,milk,.931,10);
  m.drum(.961,.53,.268,steel,.802,10);
  m.drum(1.1,.618,.129,dark);
  l.drum(1.179,.558,.061,p.lit);
  for(let i=0;i<10;i++){
    const a=(i+.5)*TAU/10;
    m.box(0,.47,.857,.108,.536,.113,milk,a);
    l.box(.249,.652,.855,.225,.055,.041,p.lit,a)
  }
  moving.drum(-.51,.53,.123,milk);
  for(const s of [-1,1]){
    moving.box(s*.477,-.192,0,.143,.711,.3,p.body);
    moving.add(new T.CylinderGeometry(.16,.16,.073,8).rotateZ(PI/2),gold,s*.56,.04,0)
  }
  function lens(y,r,h,c,lo=r,x=0,z=0){
    const g=new T.CylinderGeometry(r,lo,h,16).translate(x,y,z).rotateX(.813);
    moving.add(g,c)
  }
  lens(-.316,.353,.389,dark,.255);
  lens(.175,.46,.762,milk,.341);
  lens(.512,.515,.199,p.accent,.463);
  lens(.65,.492,.135,dark,.508);
  lens(.72,.421,.057,0x749ce9);
  lens(.765,.362,.057,0x1d498a);
  lens(.799,.227,.046,0x463b9e);
  lens(.834,.09,.026,cyan,.099,-.148,.115);
  return 1.782
}

// Research hall. Twinned white lab wings flank a view into the test
// chamber. Its two inclined frames turn with the demonstration specimen.
function laboratory(m,l,moving,p){
  m.drum(.261,.905,.448,milk,.975);
  m.drum(.778,.842,.641,p.glass,.901);
  m.drum(1.141,.941,.14,milk,.931);
  m.drum(1.305,.561,.223,p.body,.944);
  m.drum(1.434,.515,.106,black);
  l.band(1.495,.49,.078,p.lit);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    m.box(0,.718,.854,.162,.849,.136,steel,a);
    if(i%2===0){
      m.box(0,.585,.97,.462,1.069,.364,p.body,a);
      m.box(0,1.114,.97,.515,.133,.399,milk,a);
      m.box(0,.568,1.159,.327,.724,.048,dark,a);
      l.box(0,.849,1.189,.239,.057,.021,p.lit,a)
    }
  }
  moving.add(new T.OctahedronGeometry(.438).scale(.86,1.35,.86),p.accent);
  for(const s of [-1,1]){
    moving.add(new T.TorusGeometry(.632,.047,5,24).rotateX(s*.832),s>0?milk:p.lit);
    moving.add(new T.OctahedronGeometry(.103),gold,s*.631)
  }
  return 2.098
}

// Recessed circular landing pad with signal beacons and container racks.
function port(m,l,moving,p){
  m.drum(.23,.922,.4,p.body,.873);
  m.drum(.384,1.037,.152,milk,.871);
  m.drum(.514,1.122,.148,slate,1.084);
  m.drum(.596,.841,.061,dark);
  l.band(.643,.791,.061,p.lit);
  l.band(.643,.596,.023,milk);
  for(const s of [-1,1]){
    l.box(s*.191,.646,0,.095,.024,.57,milk);
    for(const j of [-1,1]){
      const a=s*PI/4+j*PI/2;
      m.box(0,.756,.959,.194,.419,.192,p.body,a);
      l.box(0,1.01,.959,.161,.108,.16,gold,a)
    }
    for(let j=-1;j<=1;j++)m.box(.234*j,.694,s*.937,.186,.239,.202,j===0?steel:p.accent)
  }
  l.box(0,.646,0,.377,.024,.09,milk);
  for(let i=0;i<3;i++)
    moving.add(new T.RingGeometry(.847,.93,8,1,i*TAU/3,1.09).rotateX(-PI/2),p.lit);
  return .665
}

function drone(p){
  const m=new Batch(),g=new T.Group();
  m.drum(.034,.264,.245,milk,.303,8);
  m.drum(.156,.165,.099,p.body,.276,8);
  m.drum(-.12,.235,.097,dark,.168,8);
  m.drum(-.178,.179,.041,cyan,.118,8);
  m.box(0,.058,.271,.319,.163,.095,black);
  for(const s of [-1,1]){
    m.box(.078*s,.072,.321,.046,.085,.03,cyan);
    m.box(.267*s,.034,0,.174,.159,.257,p.accent);
    m.add(new T.CylinderGeometry(.133,.097,.12,8),dark,.347*s,.009,0);
    m.add(new T.CylinderGeometry(.108,.122,.049,8),p.lit,.347*s,-.067,0)
  }
  m.mesh(g);
  return g
}

// Short insulated service runs descend the slope between facilities. The
// shoreline uses floats rather than burying a cable beneath the water shader.
// These are low surface details, like the markers on the original landing pads.
function service(g,plot,k,p){
  const previous=[[-1,-1,-1],[-1,-1,0],[-1,0,1],[-1,-1,0]][plot][k];
  const [x,z]=lots[plot][k],[a,b]=lots[plot][previous]||plots[plot].center;
  const dx=a-x,dz=b-z,d=Math.hypot(dx,dz),len=d-.71-(previous===-1?1.18:.71);
  const cable=new Batch(),frame=new T.Group(),m=new T.Matrix4();
  g.updateMatrix();
  const inverse=g.matrix.clone().invert();
  const n=Math.ceil(len/.28);
  function point(j,w){
    const u=x+((.71+len*j/n)*dx-w*dz)/d;
    const v=z+((.71+len*j/n)*dz+w*dx)/d;
    return pos(u,v,Math.max(.035,ground(u,v))+.148)
  }
  const axis=new T.Vector3(0,0,1),dir=new T.Vector3();
  for(let j=0;j<n;j++){
    for(const side of [-1,1]){
      const a=point(j,side*.095),b=point(j+1,side*.095);
      frame.position.copy(a).lerp(b,.5);
      frame.quaternion.setFromUnitVectors(axis,dir.subVectors(b,a).normalize());
      frame.updateMatrix();m.multiplyMatrices(inverse,frame.matrix);
      const ring=j%4===2,r=ring?.087:.067;
      const part=new T.CylinderGeometry(r,r,a.distanceTo(b)+.055,6).rotateX(PI/2);
      cable.add(part.applyMatrix4(m),ring?p.accent:side===1?steel:dark)
    }
  }
  const connection=new T.Group();
  cable.mesh(connection);g.add(connection);return connection
}

function facility(root,plot,k,kind){
  const [x,z]=lots[plot][k],p=kind===2?energy:optics;
  const body=new Batch(),lamps=new Batch(),rotor=new Batch();
  const height=foundation(body,lamps,p,x,z);
  const [a,b]=plots[plot].center,yaw=Math.atan2(a-x,b-z);
  const g=align(new T.Group(),x,z,height,yaw);
  root.add(g);
  const draw=[kind===2?collectors:telescope,laboratory,port][k];
  const spindle=draw(body,lamps,rotor,p);
  const hull=body.mesh(g),lights=lamps.mesh(g,light),motion=rotor.mesh(g,k===2?light:metal);
  const worker=drone(p);worker.name='Local worker';g.add(worker);
  const wire=service(g,plot,k,p);
  const print=new Batch();
  print.band(0,1.25,.079,p.lit);
  for(let i=0;i<6;i++)print.box(0,0,1.215,.313,.137,.086,gold,i*PI/3);
  const nozzle=print.mesh(g,light);
  motion.position.y=spindle;
  const phase=plot*.982+k*2.262;
  function update(t,far,active,progress){
    // The projection is intangible until the town pays for and assembles
    // the whole project. Its scan plane follows the saved work counter.
    const done=progress>=1;
    wire.visible=done&&!far;
    nozzle.visible=!far&&!done;
    if(!done){
      nozzle.position.y=progress*(k===2?1.06:2.69);
      nozzle.rotation.y=t*1.15
    }
    hull.material=done?metal:shimmer;
    motion.visible=done;
    lights.visible=!far&&done;
    worker.visible=active&&!far&&done;
    if(far)return;
    motion.rotation.y=k===0&&kind===3?.91*sin(.63*t+phase):phase+t*[.453,1.08,-1.042][k];
    if(!worker.visible)return;
    // Survey the rim and occasionally hover over a port for inspection.
    const angle=phase+t*.817+.37*sin(2*t),reach=1.23+.066*sin(.75*t);
    const altitude=k===2?1.62:k===1?1.9:kind===2?2.95:2.08;
    worker.position.set(sin(angle)*reach,altitude+.231*cos(1.74*t+phase),cos(angle)*reach);
    worker.rotation.set(.118*sin(t*3),PI+angle+.657*cos(.53*t),.166*cos(1.53*t))
  }
  return {g,update}
}

export function precincts(scene,obstacles){
  const root=new T.Group(),cache=[];
  root.name='Outpost industries';
  scene.add(root);

  return function update(time,zoom,league){
    root.visible=zoom<1.74;
    for(const id of [2,3]){
      const town=league.towns[id];
      if(!town)continue;
      const count=Math.min(3,town.level+Number(!!town.project));
      for(let k=0;k<count;k++){
        const index=3*town.plot+k;
        const unit=cache[index]??=facility(root,town.plot,k,town.kind);
        const done=k<town.level;
        if(done&&!unit.solid){
          const [x,z]=lots[town.plot][k];
          obstacles.push({x,z,r:radius});
          unit.solid=true
        }
        const progress=done?1:town.project.done/(80+40*k);
        if(root.visible)unit.update(time,zoom>.84,k<town.workers,progress)
      }
    }
  }
}
