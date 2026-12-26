// Pioneer settlements. The only moving parts are rigid groups, so the GPU
// and the small software renderer use the same scene and stage transitions.
import * as T from './three.js';
import {align,ground,pos,up,smooth} from './world.js?v=03';

const {PI,sin,cos}=Math,tau=PI*2;
const porcelain=0xfff4e2,silver=0xa6bdd2,slate=0x385370,ink=0x102339;
const windowBlue=0x153d60,amber=0xffdc86,white=0xf6ffff;
const palettes=[{paint:0x149f94,led:0x59ffdc},{paint:0xee722c,led:0xffbf47}];

// Bake each set of fixed fittings into an indexed vertex-colour mesh.
class Kit{
  p=[]; n=[]; c=[]; index=[];
  add(shape,colour,x=0,y=0,z=0,yaw=0){
    const col=new T.Color(colour),first=this.p.length/3;
    shape.translate(x,y,z);
    if(yaw)shape.rotateY(yaw);
    const {position,normal}=shape.attributes;
    for(let i=0;i<position.count;i++){
      this.p.push(position.getX(i),position.getY(i),position.getZ(i));
      this.n.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      this.c.push(col.r,col.g,col.b)
    }
    if(shape.index)for(const k of shape.index.array)this.index.push(k+first);
    else for(let j=0;j<position.count;j++)this.index.push(j+first);
    shape.dispose()
  }
  disc(x,y,z,r,h,c,lower=r,n=12){
    this.add(new T.CylinderGeometry(r,lower,h,n),c,x,y,z)
  }
  box(x,y,z,w,h,d,c,yaw=0){
    this.add(new T.BoxGeometry(w,h,d),c,x,y,z,yaw)
  }
  mount(group,material){
    if(!this.index.length)return;
    const g=new T.BufferGeometry();
    for(const [name,values] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(name,new T.Float32BufferAttribute(values,3));
    g.setIndex(this.index);
    group.add(new T.Mesh(g,material))
  }
}

// Project every marker vertex onto the exact spherical terrain. Pads stay
// below the rover chassis even where a charging point faces downhill.
function band(kit,x,z,c,r0,r1,h,start=0,arc=tau,n=18){
  const g=new T.RingGeometry(r0,r1,n,1,start,arc).rotateX(-PI/2);
  const attr=g.attributes.position;
  for(let i=0;i<attr.count;i++){
    const u=x+attr.getX(i),v=z+attr.getZ(i);
    const p=pos(u,v,ground(u,v)+h);
    attr.setXYZ(i,p.x,p.y,p.z)
  }
  g.computeVertexNormals();
  kit.add(g,c)
}
function markers(site,metal,light,led){
  for(const [x,z] of site.pads){
    band(metal,x,z,ink,.42,.64,.068);
    band(metal,x,z,porcelain,.60,.64,.079);
    for(let k=0;k<3;k++)band(light,x,z,led,.464,.556,.093,k*tau/3+.1,tau/3-.2,6)
  }
}

// A survey instrument and its marked perimeter explain why travellers
// skirt the vacant plot before the builders have even chosen a site.
function survey(root,site,metal){
  const [x,z]=site.center,m=new Kit(),group=new T.Group();
  const frame=align(new T.Group(),x,z);
  frame.updateMatrix();
  const put=(shape,c)=>m.add(shape.applyMatrix4(frame.matrix),c);
  for(let k=0;k<3;k++){
    const a=k*tau/3;
    band(m,x,z,amber,1.41,1.49,.071,a+.14,tau/3-.28,9);
    const u=x+1.45*sin(a),v=z+1.45*cos(a);
    const stake=align(new T.Group(),u,v);
    stake.updateMatrix();
    m.add(new T.CylinderGeometry(.077,.111,.424,6).translate(0,.095,0).applyMatrix4(stake.matrix),ink);
    m.add(new T.CylinderGeometry(.083,.083,.116,6).translate(0,.301,0).applyMatrix4(stake.matrix),amber);
    put(new T.BoxGeometry(.101,1.55,.101).rotateX(-.563).translate(0,.32,.45).rotateY(a),silver)
  }
  put(new T.CylinderGeometry(.215,.24,.236,8).translate(0,1,0),porcelain);
  put(new T.CylinderGeometry(.214,.218,.141,8).translate(0,1.178,0),ink);
  put(new T.CylinderGeometry(.131,.206,.129,8).translate(0,1.31,0),amber);
  m.mount(group,metal);
  group.name='Survey station · '+site.name;
  root.add(group);
  return group
}

function deck(m,l,p,depth,simple){
  m.disc(0,-depth/2,0,1.34,depth,slate,1.39);
  m.disc(0,-.085,0,1.405,.16,porcelain,1.43);
  m.disc(0,.003,0,1.313,.052,ink,1.34);
  if(simple)return;
  m.disc(0,-.225,0,1.399,.128,ink,1.37);
  l.disc(0,-.178,0,1.413,.043,p.led,1.414);
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12;
    m.box(0,-.102,1.348,.182,.288,.138,p.paint,a);
    m.box(0,.035,1.22,.216,.056,.178,silver,a);
    l.box(0,.067,1.216,.138,.018,.081,p.led,a)
  }
  for(let i=0;i<3;i++)m.box(0,.036+i*.035,1.125-i*.11,.556,.084,.136,slate);
  l.box(0,.091,1.135,.41,.022,.046,amber)
}

function cabins(m,l,p,town,simple){
  // Staggered heights, faceted roof hatches and a shared entry lock.
  for(const side of [-1,1]){
    const x=side*.672,z=.321,high=side===(town?1:-1);
    const h=high?1.08:.83,n=town?8:12;
    m.disc(x,h*.5,z,.499,h,porcelain,.537,n);
    m.disc(x,h-.265,z,.529,.285,windowBlue,.541,n);
    m.disc(x,h+.045,z,.371,.153,p.paint,.562,n);
    if(simple)continue;
    m.disc(x,.147,z,.548,.16,slate,.573,n);
    m.disc(x,h-.128,z,.553,.075,porcelain,.561,n);
    m.disc(x,h-.423,z,.544,.045,p.paint,.557,n);
    m.disc(x,h+.141,z,.272,.05,porcelain,.378,n);
    m.disc(x,h+.174,z,.206,.036,slate,.232,n);
    l.disc(x,h+.202,z,.149,.044,high?p.led:amber,.174,n);
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      m.add(new T.BoxGeometry(.047,.287,.062).rotateY(a),silver,
        x+.529*sin(a),h-.26,z+.529*cos(a));
      const b=a+PI/n,d=.539*cos(PI/n);
      l.add(new T.BoxGeometry(.168,.079,.021).rotateY(b),j%3?amber:p.led,
        x+d*sin(b),h-.266,z+d*cos(b))
    }
  }
  m.box(0,.293,.401,.692,.54,.688,slate);
  m.box(0,.589,.44,.636,.101,.732,porcelain);
  m.box(0,.347,.754,.365,.426,.064,ink);
  if(!simple){
    for(const s of [-1,1])m.box(.079*s,.332,.789,.142,.352,.028,silver);
    l.box(0,.53,.796,.326,.041,.03,p.led);
    for(let i=0;i<4;i++)m.box(0,.65,.168+.12*i,.42,.038,.064,slate)
  }
}

// Folding photovoltaic wings park vertically along the sides of the mast.
function wing(m,p){
  m.box(.49,0,0,.943,.059,.661,porcelain);
  m.box(.161,-.037,0,.322,.056,.138,slate);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)
    m.box(.198+.288*i,.037,(j-.5)*.292,.264,.023,.271,(i+j)%2?0x1a4488:0x345eaf);
  m.box(.954,0,0,.066,.083,.676,p.paint)
}

function tower(m,l,p,simple){
  m.disc(0,.364,0,.325,.716,silver,.512);
  m.disc(0,1.214,0,.136,1.088,ink,.243);
  m.disc(0,1.773,0,.219,.23,p.paint,.24);
  m.disc(0,2.16,0,.166,.594,porcelain,.223);
  l.disc(0,2.346,0,.219,.254,p.led,.22);
  m.disc(0,2.526,0,.162,.163,ink,.28);
  l.disc(0,2.622,0,.097,.07,white,.139);
  if(simple)return;
  m.disc(0,.696,0,.346,.132,slate,.445);
  l.disc(0,.728,0,.393,.062,p.led,.393);
  for(let i=0;i<4;i++){
    const a=(i+.5)*tau/4;
    m.add(new T.BoxGeometry(.12,.937,.102).rotateX(-.148),porcelain,0,1.215,.226,a);
    l.add(new T.BoxGeometry(.051,.544,.024).rotateX(-.148),p.led,0,1.244,.28,a)
  }
  m.disc(0,1.972,0,.277,.122,slate,.244);
  m.disc(0,2.192,0,.246,.068,ink,.239);
  l.add(new T.TorusGeometry(.351,.027,5,20).rotateX(PI/2),p.led,0,2.343)
}

function vane(m,l,p,town){
  // Vertical-axis turbine: three staggered sails on the lake variant,
  // four shorter blades on the forest variant. Each blade has a tangential pitch.
  const n=town?4:3;
  m.disc(0,0,0,.082,.704,slate);
  for(let j=0;j<n;j++){
    const a=tau*j/n,h=town?.448:.56;
    for(const s of [-1,1])m.box(0,s*h*.375,.286,.046,.046,.55,porcelain,a);
    m.add(new T.BoxGeometry(.203,h,.055).rotateY(.853).rotateZ(-.226),p.paint,0,0,.515,a);
    l.add(new T.BoxGeometry(.214,.085,.063).rotateY(.853).rotateZ(-.226),p.led,-.04,h*.362,.515,a)
  }
  l.add(new T.OctahedronGeometry(.122),white,0,.363,0)
}

function outpost(scene,site,metal,bright){
  const p=palettes[site.town], [x,z]=site.center;
  const root=new T.Group();scene.add(root);root.name=site.name;
  const base=pos(x,z,ground(x,z)),normal=up(x,z);
  let low=0,high=0;
  for(let k=0;k<24;k++){
    const a=tau*k/24,u=x+1.433*cos(a),v=z+1.433*sin(a);
    const h=pos(u,v,ground(u,v)).sub(base).dot(normal);
    low=Math.min(low,h);high=Math.max(high,h)
  }
  const lift=Math.max(.349,high+.154),depth=lift-low+.14;
  const platform=align(new T.Group(),x,z,ground(x,z)+lift,site.town?0:-1.12);
  root.add(platform);
  function part(parent,draw){
    const group=new T.Group(),m=new Kit(),l=new Kit();
    draw(m,l);m.mount(group,metal);l.mount(group,bright);
    parent.add(group);return group
  }
  const pads=part(root,(m,l)=>markers(site,m,l,p.led));
  const details=[false,true].map(simple=>{
    const lod=new T.Group();platform.add(lod);
    const floor=part(lod,(m,l)=>deck(m,l,p,depth,simple));
    const huts=part(lod,(m,l)=>cabins(m,l,p,site.town,simple));
    const mast=part(lod,(m,l)=>tower(m,l,p,simple));mast.position.z=-.72;
    return {lod,floor,huts,mast}
  });
  const mast=details[0].mast;
  const right=part(mast,m=>wing(m,p)),left=right.clone();
  mast.add(left);
  right.position.set(.178,1.783,0);left.position.set(-.178,1.783,0);
  left.rotation.y=PI;
  const rotor=part(mast,(m,l)=>vane(m,l,p,site.town));
  const silhouette=part(details[1].mast,m=>{
    for(const sign of [-1,1])m.box(sign*.662,1.763,0,.922,.075,.638,0x2a5599)
  });
  const lowRotor=part(details[1].mast,m=>{
    m.disc(0,2.913,0,.08,.672,slate,.08,6);
    for(let k=0;k<3;k++){
      m.box(0,2.926,.265,.054,.054,.53,porcelain,k*tau/3);
      m.box(0,2.926,.52,.179,.557,.086,p.paint,k*tau/3)
    }
  });
  const halo=part(mast,(_m,l)=>{
    for(let k=0;k<3;k++)
      l.add(new T.RingGeometry(.574,.623,6,1,k*tau/3,1.253).rotateX(-PI/2),p.led)
  });
  halo.position.y=2.343;
  let level=-1,start=0;
  return {root,update(t,far,camp){
    const progress=camp.level>0?1:camp.progress;
    if(level!==camp.level){start=level<0?t-1:t;level=camp.level}
    pads.visible=!far;
    details[0].lod.visible=!far;details[1].lod.visible=far;
    const g=details[far?1:0];
    g.floor.position.y=-lift*(1-smooth(0,.25,progress))*.7;
    g.huts.visible=progress>.18;
    g.huts.position.y=-1.31*(1-smooth(.18,.681,progress));
    g.mast.visible=progress>.417;
    g.mast.position.y=-2.66*(1-smooth(.417,.966,progress));
    if(far){
      silhouette.visible=progress>.855;
      lowRotor.visible=level>=2;
      return
    }
    const unfolded=smooth(.725,.986,progress);
    left.visible=right.visible=progress>.725;
    // Yaw reverses the hinge axis, keeping both panels pitched to the same sky.
    left.rotation.set(-.246,PI,-1.489*(1-unfolded));
    right.rotation.set(-.246,0,-1.489*(1-unfolded));
    rotor.visible=level>=2;
    if(rotor.visible){
      const rise=smooth(0,.729,t-start);
      rotor.scale.setScalar(.015+.985*rise);
      rotor.position.y=2.645+.342*rise;
      rotor.rotation.y=t*(site.town?2.19:-1.78)
    }
    halo.visible=level>0;
    if(halo.visible){
      halo.rotation.y=t*1.78;
      halo.scale.setScalar(.876+.114*sin(t*3.144+site.town))
    }
  }}
}

export function homesteads(scene,plots){
  const root=new T.Group();root.name='Pioneer settlements';scene.add(root);
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.14,side:T.DoubleSide});
  const led=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  // Each vacant site is a single batch. Build and retain the more detailed
  // settlement only once a project is launched, never in the steady-state loop.
  const cache=[],rigs=plots.map(site=>survey(root,site,metal));
  return function update(t,zoom,camps){
    root.visible=zoom<1.74;
    if(!root.visible)return;
    for(const rig of rigs)rig.visible=zoom<=.83;
    for(const g of cache)if(g)g.root.visible=false;
    for(const camp of camps){
      if(!camp||!plots[camp.plot])continue;
      const i=camp.plot;
      rigs[i].visible=false;
      const g=cache[i]??=outpost(root,plots[i],metal,led);
      g.root.visible=true;g.update(t,zoom>.83,camp)
    }
  }
}
