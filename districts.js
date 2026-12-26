import * as T from './three.js';
import {align, up, pos, vec, ground, clamp, Y} from './world.js';

const {PI,cos,sin,hypot,atan2}=Math, TAU=2*PI;
const milk=0xfff3db, alloy=0xb6cbd4, slate=0x4a6177, hull=0x1d3147, night=0x101e32;
const glass=0x245370, citrus=0xff932f, copper=0xe6662d, mint=0x63ffdc, ice=0x76ebff;
const amber=0xffbf56, cream=0xffefd0, pink=0xf292c3;
const sides=[-1,1];

// One solid batch and one illuminated batch per plot, including the approach.
// Record the vertical span of each part so the printer can reveal a building
// from the floor up on the CPU renderer as well as WebGL.
class Parts {
  p=[]; n=[]; c=[]; indices=[]; pieces=[];
  add(g,color,x=0,y=0,z=0,yaw=0){
    g.translate(x,y,z);
    if(yaw)g.rotateY(yaw);
    const {position:p,normal:n}=g.attributes, first=this.p.length/3;
    const shade=new T.Color(color);
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<p.count;i++){
      const h=p.getY(i);
      this.p.push(p.getX(i),h,p.getZ(i));
      this.n.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(shade.r,shade.g,shade.b);
      lo=Math.min(lo,h);hi=Math.max(hi,h);
    }
    this.pieces.push({start:first*3,end:this.p.length,lo,hi});
    if(g.index)for(const i of g.index.array)this.indices.push(first+i);
    else for(let i=0;i<p.count;i++)this.indices.push(first+i);
    g.dispose();
  }
  box(x,y,z,w,h,d,c,yaw=0,tilt=0){
    this.add(new T.BoxGeometry(w,h,d).rotateX(tilt),c,x,y,z,yaw);
  }
  can(x,y,z,r,h,c,bottom=r,n=12,yaw=0){
    this.add(new T.CylinderGeometry(r,bottom,h,n),c,x,y,z,yaw);
  }
  hoop(y,r,w,c,tilt=0){
    this.add(new T.TorusGeometry(r,w,5,24).rotateX(PI/2+tilt),c,0,y);
  }
  beam(a,b,w,c){
    const axis=b.clone().sub(a),g=new T.BoxGeometry(w,axis.length(),w);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,axis.normalize()));
    this.add(g,c,...a.clone().lerp(b,.5).toArray());
  }
  mesh(mat){
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);
    mesh.receiveShadow=!!mat.isMeshStandardMaterial;
    return mesh;
  }
}

// A raised, level deck set into the uphill edge. The closing skirt extends
// all the way to the low side, including on the steep south shore.
function foundation(m,l,root,x,z,hue){
  const at=pos(x,z,ground(x,z)),normal=up(x,z);
  let low=0,high=0;
  for(let i=0;i<20;i++){
    const a=TAU*i/20,xx=x+1.53*sin(a),zz=z+1.53*cos(a);
    const h=pos(xx,zz,ground(xx,zz)).sub(at).dot(normal);
    high=Math.max(h,high);low=Math.min(h,low);
  }
  root.position.addScaledVector(normal,high+.24);
  const depth=high-low+.42;
  m.can(0,-depth/2,0,1.465,depth,slate,1.57,16);
  m.can(0,-.158,0,1.59,.134,hull,1.49,16);
  m.can(0,-.056,0,1.52,.117,milk,1.58,16);
  m.can(0,.009,0,1.37,.02,slate,1.37,16);
  for(let i=0;i<8;i++){
    const a=(i+.5)*PI/4;
    if(depth>1.2){
      m.box(0,-depth*.5,1.485,.167,depth,.139,hull,a);
      m.box(0,-.386,1.544,.121,.329,.051,copper,a);
    }
    m.box(0,-.11,1.54,.32,.22,.087,hull,a);
    l.box(0,-.066,1.59,.217,.056,.025,hue,a);
  }
}

// The deck faces the connecting road. Sample both edges of each slab from
// the spherical height field, then convert them into the deck's local frame.
function lane(m,l,root,[x,z],[a,b],hue){
  const dx=a-x,dz=b-z,d=hypot(dx,dz);
  if(d<2.1)return;
  const inverse=root.quaternion.clone().invert(),n=Math.ceil((d-1.9)/.42);
  const point=(dist,w,bed=false)=>{
    const u=x+(dist*dx+w*dz)/d,v=z+(dist*dz-w*dx)/d;
    const floor=ground(u,v);
    const h=bed?floor-.085:Math.max(.223,floor)+.122;
    return pos(u,v,h).sub(root.position).applyQuaternion(inverse);
  };
  const strip=(set,p,q,r,s,tint)=>{
    const i=set.p.length/3,col=new T.Color(tint);
    const norm=q.clone().sub(p).cross(r.clone().sub(p)).normalize();
    for(const v of [p,q,r,s]){
      set.p.push(v.x,v.y,v.z);set.n.push(norm.x,norm.y,norm.z);
      set.c.push(col.r,col.g,col.b);
    }
    set.indices.push(i,i+1,i+2,i,i+2,i+3);
  };
  // A service ladder bridges the last step on the downhill side of a plot.
  const drop=-point(1.65,0).y;
  if(drop>.225){
    for(const k of sides)m.box(k*.323,-drop/2,1.587,.069,drop,.082,citrus);
    for(let h=.134;h<drop;h+=.24)m.box(0,-h,1.599,.645,.058,.082,alloy);
  }
  let last,bed;
  for(let j=0;j<=n;j++){
    const dist=1.2+(d-1.9)*j/n;
    const row=[-.53,-.438,.438,.53].map(w=>point(dist,w));
    const foot=[point(dist,-.53,true),point(dist,.53,true)];
    // Retain the edges to the lake bed where a path crosses shallow water.
    if(last){
      strip(m,row[0],last[0],bed[0],foot[0],slate);
      strip(m,last[3],row[3],foot[1],bed[1],slate);
    }
    if(last)for(let k=0;k<3;k++){
      const lit=k!==1&&j%4===1;
      strip(lit?l:m,last[k],row[k],row[k+1],last[k+1],lit?hue:k===1?(j%2?0x748593:0x8193a0):alloy);
    }
    last=row;bed=foot;
  }
}

function entrance(m,l,hue){
  m.box(0,.5,1.095,.85,1,.35,milk);
  m.box(0,.46,1.282,.64,.91,.058,hull);
  for(const i of sides)m.box(i*.134,.42,1.33,.25,.78,.04,slate);
  l.box(0,.858,1.333,.54,.061,.04,hue);
  m.box(0,.987,1.244,1,.085,.42,copper);
}

function habitat(m,l,seed){
  const floors=3+seed%2;
  m.can(0,.53,0,1.03,1.06,hull,1.19,8);entrance(m,l,amber);
  for(let j=0;j<floors;j++){
    const y=1.05+j*.928;
    m.can(0,y+.39,0,1.147,.8,glass,1.147,8);
    m.can(0,y+.085,0,1.318,.17,milk,1.185,8);
    m.can(0,y+.808,0,1.245,.212,j===1?copper:milk,1.23,8);
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4;
      m.box(.427,y+.449,1.07,.094,.569,.108,alloy,a);
      for(const k of sides){
        const c=[amber,cream,0xff9352,0x59899e,cream][(j*7+seed+i*3+k+1)%5];
        l.box(k*.187,y+.458,1.066,.311,.336,.024,c,a);
      }
      if((i+j+seed)%4===0){
        m.box(0,y+.189,1.205,.836,.12,.41,milk,a);
        m.box(0,y+.334,1.381,.837,.17,.071,copper,a);
      }
    }
  }
  const y=1.05+floors*.928;
  m.can(0,y,0,1.31,.123,milk,1.31,8);
  m.can(0,y+.123,0,.85,.15,slate,.941,8);
  m.box(-.25,y+.336,0,.63,.345,.76,alloy);
  for(const i of sides)m.box(-.25,y+.512,i*.158,.47,.027,.116,hull);
  m.can(.533,y+.42,0,.045,.8,hull,.083,6);
  l.can(.533,y+.854,0,.081,.138,amber,.081,6);
}

function fab(m,l,arm){
  m.can(0,.67,0,1.215,1.288,hull,1.27);
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    m.box(0,.586,1.155,.753,.934,.243,i%2?milk:copper,a);
    m.box(0,1.155,1.17,.548,.214,.146,night,a);
    l.box(0,1.159,1.249,.472,.103,.031,ice,a);
  }
  entrance(m,l,ice);
  m.can(0,1.341,0,1.39,.163,alloy,1.31);
  m.can(0,1.55,0,.855,.33,slate,1);
  m.can(0,2,0,.643,.848,glass,.654);
  for(let i=0;i<3;i++)l.hoop(1.778+i*.254,.672,.063,ice);
  m.can(0,2.455,0,.746,.149,milk,.814);
  m.can(0,2.622,0,.502,.234,slate,.69);
  l.can(0,2.788,0,.42,.126,mint,.493);
  // A rotary assembly head reaches over the illuminated coil.
  for(const k of sides){
    arm.box(k*1.1,2.21,0,.26,1.546,.413,copper);
    arm.box(k*1.1,2.99,0,.34,.452,.462,hull);
    arm.beam(vec(k*1.106,3.1,0),vec(k*.468,3.51,0),.226,milk);
  }
  arm.box(0,3.483,0,1.057,.298,.38,citrus);
  arm.can(0,3.206,0,.269,.35,hull,.126,8);
}

function school(m,l){
  m.can(0,.658,0,1.215,1.277,glass,1.305,16);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    m.box(0,.655,1.23,.145,1.173,.167,milk,a);
    l.box(0,.85,1.234,.343,.399,.034,i%3?ice:cream,a+PI/12);
  }
  entrance(m,l,mint);
  m.can(0,1.29,0,1.453,.197,milk,1.34,16);
  l.can(0,1.413,0,1.346,.059,mint,1.346,16);
  m.add(new T.SphereGeometry(1.264,16,7,0,TAU,0,PI/2),0x358faf,0,1.411);
  for(let i=0;i<4;i++)
    m.add(new T.TorusGeometry(1.271,.038,4,14,PI),alloy,0,1.41,0,i*PI/4);
  m.can(0,2.659,0,.306,.164,milk,.38);
  l.add(new T.OctahedronGeometry(.333),mint,0,3.114);
  l.hoop(3.092,.555,.026,cream,.387);
}

function solar(m,l){
  m.can(0,.555,0,.628,1.031,milk,.826,8);
  m.can(0,1.39,0,.213,.781,hull,.29,8);
  for(const i of sides){
    m.beam(vec(0,.707,0),vec(i*.743,1.659,0),.121,alloy);
    const x=i*.669,tilt=.432;
    m.box(x,1.635,0,1.23,.102,2.32,milk,0,tilt);
    for(let j=0;j<5;j++)for(const k of sides){
      const offset=(j-2)*.45;
      m.box(x+k*.287,1.69-offset*sin(tilt),offset*cos(tilt),.542,.041,.414,
            j%2?0x214691:0x2c5aad,0,tilt);
    }
    l.box(x,1.177,1.074,1.177,.045,.05,ice,0,tilt);
  }
  m.box(0,.38,.859,.979,.677,.516,copper);
  l.box(0,.5,1.129,.668,.167,.024,mint);
}

function depot(m,l){
  for(const i of sides){
    m.box(i*1.094,1.429,-.22,.249,2.809,.339,citrus);
    m.box(i*1.094,.397,-.22,.409,.741,.498,hull);
    m.beam(vec(i*1.094,2.076,-.22),vec(i*.457,2.826,-.22),.168,alloy);
    l.box(i*1.094,3,-.22,.147,.172,.154,amber);
  }
  m.box(0,2.81,-.22,2.758,.244,.462,copper);
  m.box(.335,2.577,-.22,.512,.305,.401,hull);
  for(const i of sides)m.box(.335+i*.171,2.138,-.22,.029,.694,.029,slate);
  const crate=(x,y,z,c)=>{
    m.box(x,y,z,.78,.527,.597,c);
    for(const k of sides)m.box(x+k*.235,y,z,.059,.551,.626,alloy);
    l.box(x,y,z+.304,.228,.083,.016,cream);
  };
  crate(.335,1.564,-.22,citrus);
  crate(-.511,.296,-.45,slate);crate(-.511,.86,-.45,copper);
  crate(-.511,.296,.539,citrus);crate(.401,.296,.539,glass);
}

function spire(m,l,orbit){
  m.can(0,.69,0,.855,1.378,hull,1.275);entrance(m,l,pink);
  m.can(0,3.399,0,.345,4.31,glass,.837,8);
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    const point=(r,y)=>vec(sin(a)*r,y,cos(a)*r);
    m.beam(point(1.196,.25),point(.416,5.522),.201,milk);
    l.beam(point(1.229,.9),point(.572,5.344),.07,mint);
  }
  m.can(0,5.595,0,1.028,.375,milk,.391);
  m.can(0,5.981,0,1.004,.422,night,1.025);
  l.can(0,5.974,0,1.044,.176,ice,1.044);
  m.can(0,6.311,0,.764,.257,copper,1.139);
  m.can(0,6.978,0,.151,1.159,alloy,.659);
  l.add(new T.OctahedronGeometry(.319),cream,0,7.811);
  orbit.hoop(7.125,1.123,.052,ice,.704);
  orbit.hoop(7.125,.939,.035,pink,-.709);
}

const designs={habitat,fab,school,solar,depot,spire};

function assembly(root,parts,mat,light){
  const cage=new Parts(),gantry=new Parts();
  for(let i=0;i<4;i++){
    const a=i*PI/2+PI/4;
    cage.box(0,.5,1.697,.066,1,.079,citrus,a);
    gantry.box(0,0,1.697,.261,.165,.173,amber,a);
    gantry.box(0,-.099,1.697,.118,.061,.08,cream,a);
  }
  gantry.hoop(0,1.697,.041,ice);
  const rails=cage.mesh(mat),head=gantry.mesh(light);
  root.add(rails,head);
  const layers=parts.map(({mesh,batch})=>{
    const p=mesh.geometry.attributes.position;
    p.setUsage(T.DynamicDrawUsage);
    return {p,master:p.array.slice(),pieces:batch.pieces};
  });
  const height=Math.max(...layers.flatMap(layer=>layer.pieces.map(v=>v.hi)));
  let last=-1;
  return function show(t,ratio,done){
    const h=height*ratio;
    // Preserve each completed floor at its proper height. Future parts
    // collapse to a point until the lifting head reaches their lower edge.
    if(last!==ratio){
      last=ratio;
      for(const {p,master,pieces} of layers){
        for(const {start,end,lo,hi} of pieces){
          if(hi<=0)continue;
          if(h<=lo){p.array.fill(0,start,end);continue}
          p.array.set(master.subarray(start,end),start);
          if(h<hi)for(let i=start+1;i<end;i+=3)p.array[i]=Math.min(h,master[i]);
        }
        p.needsUpdate=true;
      }
    }
    rails.scale.y=h+.414;
    head.position.y=h+.163+.038*sin(t*6);
    if(done){
      root.remove(rails,head);
      rails.geometry.dispose();head.geometry.dispose();
    }
  };
}

export function districts(scene,plots,hubs){
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.12,roughness:.56});
  const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const all=new T.Group();all.name='Autonomous districts';scene.add(all);
  const sites=plots.map(row=>row.map(()=>null));

  function create(town,{type,slot,parent},building){
    const place=plots[town][slot],from=plots[town][parent]||hubs[town];
    const [x,z]=place, yaw=atan2(from[0]-x,from[1]-z);
    const root=align(new T.Group(),x,z,ground(x,z),yaw);
    root.name=type+' '+town+'/'+slot;all.add(root);
    const m=new Parts(),l=new Parts(),moving=new Parts();
    const hue=town?amber:mint;
    foundation(m,l,root,x,z,hue);
    lane(m,l,root,place,from,hue);
    designs[type](m,l,type==='habitat'?slot+town:moving);
    const parts=[{mesh:m.mesh(mat),batch:m},{mesh:l.mesh(light),batch:l}];
    const rotor=moving.p.length?moving.mesh(type==='spire'?light:mat):null;
    if(rotor)parts.push({mesh:rotor,batch:moving});
    for(const {mesh} of parts)root.add(mesh);
    const build=building?assembly(root,parts,mat,light):null;
    return {type,parent,root,rotor,build};
  }
  return function update(t,zoom,towns){
    all.visible=zoom<1.72;
    if(!all.visible)return;
    for(let i=0;i<sites.length;i++){
      const {buildings,project}=towns[i],printing=project?.type==='robot';
      for(let j=0;j<sites[i].length;j++){
        const active=!printing&&project?.slot===j;
        const plan=active?project:buildings.find(b=>b.slot===j);
        let site=sites[i][j];
        if(site&&(plan?.type!==site.type||plan.parent!==site.parent||(active&&!site.build))){
          all.remove(site.root);site.root.traverse(o=>o.geometry?.dispose());
          site=sites[i][j]=null;
        }
        if(!plan||!designs[plan.type])continue;
        if(!site)site=sites[i][j]=create(i,plan,active);
        if(site.build){
          site.build(t,active?clamp(project.progress):1,!active);
          if(!active)site.build=null;
        }
        if(site.rotor)site.rotor.rotation.y=site.type==='spire'?t*.71:
          printing?sin(t*3.7)*1.14:sin(t*.82)*.37;
      }
    }
  };
}
