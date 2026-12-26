import * as T from './three.js';
import {pos,up,ground,Y} from './world.js';

const PI=Math.PI, TAU=2*PI, {sin,cos}=Math;
const ivory=0xfffbeb, gun=0x344159, carbon=0x152236, glass=0x07172e;
const silver=0xb8cadd, lens=0x78feff, mint=0x4dffcf;
const unit=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const sides=[-1,1];

// All parts are baked into indexed vertex streams at creation. Moving lights
// share a single separate stream, including the animated wheel and fan marks.
class Batch {
  p=[]; n=[]; c=[]; i=[]; moving=[];
  add(geo,color,x,y,z){
    const start=this.p.length/3, c=new T.Color(color);
    const {position:g,normal:n}=geo.attributes;
    for(let i=0;i<g.count;i++){
      this.p.push(g.getX(i)+x,g.getY(i)+y,g.getZ(i)+z);
      this.n.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(c.r,c.g,c.b);
    }
    if(geo.index)for(const i of geo.index.array)this.i.push(start+i);
    else for(let i=0;i<g.count;i++)this.i.push(start+i);
    geo.dispose();
  }
  box(x,y,z,w,h,d,c,tilt=0){
    this.add(new T.BoxGeometry(w,h,d).rotateZ(tilt),c,x,y,z);
  }
  can(x,y,z,r,h,c,n=9,side=false,r2=r){
    const g=new T.CylinderGeometry(r,r2,h,n);
    if(side)g.rotateZ(PI/2);
    this.add(g,c,x,y,z);
  }
  // Rounded eight-sided front and rear plates with a broad side wall.
  case(x,y,z,w,h,d,r,c){
    const a=w/2,b=h/2;
    const outline=[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]];
    const corners=outline.map(([x,y])=>new T.Vector2(x,y));
    const g=new T.ExtrudeGeometry(new T.Shape(corners),{bevelEnabled:false,depth:d});
    this.add(g.translate(0,0,-d/2),c,x,y,z);
  }
  animate(axis,y,z,x,draw){
    const first=this.p.length;
    draw();
    this.moving.push({axis,y,z,x,first,last:this.p.length});
  }
  geometry(){
    const g=new T.BufferGeometry();
    for(const [attr,arr] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(attr,new T.Float32BufferAttribute(arr,3));
    g.setIndex(this.i);g.computeBoundingSphere();
    return g;
  }
}

function hull(id,color,simple){
  const p=new Batch();
  // The shell and the dark sensor band wrap around both ends of every unit.
  const w=[.91,1.06,.91,.83,1.10,.95][id],h=[.70,.66,.81,.65,.61,.77][id];
  p.case(0,0,0,w,h,.78,h*.29,color);
  p.case(0,-.006,0,w-.065,h-.107,.842,h*.25,ivory);
  p.case(0,-.005,0,.708,.364,.89,.1,glass);
  p.box(0,h/2+.016,0,.41,.064,.42,gun);
  if(!simple){
    p.case(0,-.01,0,.748,.405,.858,.118,gun);
    p.box(0,-h/2+.003,0,.50,.09,.55,gun);
    for(const s of sides){
      p.box(s*.29,h/2-.01,0,.038,.035,.69,ivory);
      for(const j of sides){
        p.box(s*.258,-.208,j*.426,.104,.036,.028,color);
        p.box(s*.286,.107,j*.448,.042,.019,.008,0x567b9c);
      }
    }
  }
  for(const s of sides){
    if(id===0){
      // Scout with twin ducted impellers and swept antennae.
      p.can(s*.607,-.073,0,.214,.24,color,10,false,.172);
      p.can(s*.607,.043,0,.196,.046,ivory,10);
      p.can(s*.607,.067,0,.153,.018,carbon,10);
      if(!simple){
        p.can(s*.607,-.208,0,.116,.067,gun,9,false,.146);
        p.box(s*.349,.376,0,.042,.42,.065,carbon,-.43*s);
        p.can(s*.436,.572,0,.047,.067,color,7);
      }
    }else if(id===1){
      // Four-wheel hauler with raised fenders.
      p.box(s*.527,-.19,0,.279,.178,.99,color);
      for(const j of sides){
        const z=.286*j;
        p.can(s*.534,-.364,z,.217,.232,carbon,simple?6:10,true);
        if(!simple){
          p.can(s*.652,-.364,z,.159,.028,ivory,9,true);
          p.can(s*.673,-.364,z,.108,.026,color,9,true);
        }
      }
      if(!simple){
        p.box(s*.542,-.102,0,.202,.042,.87,ivory);
        p.box(s*.54,.106,.009,.105,.212,.445,gun);
        for(let k=-1;k<2;k++)p.box(s*.595,.111,.119*k,.042,.136,.043,silver);
      }
    }else if(id===2){
      // Gyroscope with a single large roller and side-mounted survey dishes.
      p.can(s*.466,.031,0,.225,.198,ivory,10,true);
      p.can(s*.556,.031,0,.165,.113,color,9,true);
      if(!simple){
        p.can(s*.617,.031,0,.104,.042,gun,10,true);
        p.box(s*.275,-.453,0,.09,.46,.118,gun);
        p.can(s*.305,-.64,0,.129,.082,ivory,9,true);
      }
    }else if(id===3){
      // Tapered solar vanes and an under-body hover engine.
      p.box(s*.532,.046,0,.288,.184,.604,color,s*.53);
      p.box(s*.689,.23,0,.165,.472,.57,ivory,-s*.345);
      p.box(s*.701,.267,0,.146,.335,.597,color,-s*.345);
      if(!simple){
        p.box(s*.776,.222,0,.026,.316,.485,0x294077,-s*.345);
        for(let i=-1;i<=1;i++)p.box(s*.798,.222,.136*i,.01,.304,.012,silver,-s*.345);
      }
    }else if(id===4){
      // Twin crawler tracks, segmented skids and a reinforced bumper.
      p.box(s*.557,-.294,0,.297,.39,1.048,carbon);
      p.box(s*.565,-.136,0,.307,.158,1.06,color);
      if(!simple){
        for(let k=-1;k<2;k++)p.can(s*.706,-.319,k*.326,.136,.043,k?ivory:color,8,true);
        for(let k=-2;k<=2;k++)p.box(s*.565,-.468,k*.195,.313,.074,.102,gun);
        p.box(s*.542,.032,0,.171,.148,.825,ivory);
        p.box(0,-.291,s*.484,.931,.097,.106,silver);
      }
    }else{
      // Orbital courier. Armoured side nacelles with articulated cargo claws.
      p.can(s*.524,-.03,0,.17,.47,color,9,false,.146);
      p.can(s*.524,.222,0,.091,.16,ivory,9,false,.17);
      if(!simple){
        p.can(s*.524,-.267,0,.116,.097,carbon,8);
        p.box(s*.348,-.409,0,.082,.4,.123,ivory,-s*.42);
        p.box(s*.202,-.58,0,.213,.088,.126,gun);
        p.can(s*.405,-.268,0,.110,.119,gun,8,true);
      }
    }
  }
  if(id===2){
    p.can(0,-.637,0,.339,.48,carbon,12,true);
    if(!simple)for(const s of sides)p.can(.23*s,-.637,0,.302,.043,color,12,true);
  }
  if(id===3){
    p.can(0,-.324,0,.345,.223,carbon,10,false,.237);
    if(!simple)p.can(0,-.404,0,.274,.108,ivory,10,false,.175);
  }
  return p.geometry();
}

function emitters(id){
  const p=new Batch();
  for(const s of sides){
    for(const j of sides){
      p.animate('blink',.006,0,0,()=>{
        p.case(s*.137,.006,j*.454,.087,.174,.012,.031,lens);
      });
      p.box(s*.266,.011,j*.45,.038,.037,.012,0x4c91ba);
    }
    if(id===0){
      p.animate('fan',0,0,.607*s,()=>{
        p.box(.607*s,.082,0,.268,.015,.045,lens);
        p.box(.607*s,.082,0,.045,.015,.268,lens);
      });
      p.can(.607*s,-.235,0,.111,.064,lens,7);
    }else if(id===1||id===4){
      const x=s*(id===1?.69:.738),y=id===1?-.364:-.319;
      for(const j of sides){
        const z=j*(id===1?.286:.326);
        p.animate('roll',y,z,0,()=>p.box(x,y,z,.016,.162,.036,id===1?ivory:gun));
      }
    }else if(id===2){
      p.can(s*.645,.031,0,.061,.022,lens,8,true);
      p.animate('roll',-.637,0,0,()=>p.box(s*.258,-.637,0,.012,.538,.048,ivory));
    }else if(id===3){
      p.box(0,-.423,.137*s,.266,.052,.086,lens);
    }else{
      p.can(s*.524,-.318,0,.098,.041,lens,8);
    }
  }
  const g=p.geometry(), attr=g.attributes.position, buf=attr.array;
  attr.setUsage(T.DynamicDrawUsage);
  function move(t,roll){
    const blink=1-.93*Math.pow(Math.max(0,cos(t*1.55+id*1.13)),76);
    for(const q of p.moving){
      const a=q.axis==='fan'?t*19*Math.sign(q.x):roll, c=cos(a),s=sin(a);
      for(let k=q.first;k<q.last;k+=3){
        const x=p.p[k]-q.x,y=p.p[k+1]-q.y,z=p.p[k+2]-q.z;
        if(q.axis==='blink') buf[k+1]=q.y+y*blink;
        else if(q.axis==='fan'){buf[k]=x*c-z*s+q.x;buf[k+2]=z*c+x*s+q.z}
        else{buf[k+1]=q.y+y*c-z*s;buf[k+2]=q.z+z*c+y*s}
      }
    }
    attr.needsUpdate=true;
  }
  return {g,move};
}

function energyCell(){
  const p=new Batch();
  p.case(0,0,0,.391,.399,.39,.058,0x1767a2);
  p.case(0,0,0,.34,.356,.405,.05,0x28dfff);
  for(const s of sides){
    p.box(0,.17*s,0,.431,.047,.432,0xffbe53);
    p.box(.202*s,0,0,.037,.318,.343,0x44ebff);
    p.box(0,0,.21*s,.083,.217,.012,0xfff8d2,.45);
  }
  return p.geometry();
}
function shadow(){
  // Fade a contact disc to the surface using vertex alpha on WebGL.
  const points=[0,0,0],rgba=[.006,.015,.044,.56],idx=[];
  for(let j=0;j<2;j++)for(let i=0;i<18;i++){
    const a=i*TAU/18,r=j?1:.65,k=1+i,l=1+(i+1)%18;
    points.push(r*cos(a),0,r*sin(a));rgba.push(.004,.012,.045,j?0:.38);
    if(j)idx.push(k,l,l+18,k,l+18,k+18);else idx.push(0,l,k);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  g.setIndex(idx);
  return g;
}
// A segmented arc reads clearly from overhead while leaving the silhouette clear.
function beacon(){
  const p=new Batch();
  for(let i=0;i<4;i++){
    const a=i*PI*.5;
    p.add(new T.RingGeometry(.897,.986,9,1,a+.08,1.22).rotateX(-PI/2),0xffffff,0,0,0);
    p.box(Math.cos(a)*1.022,.028,-Math.sin(a)*1.022,.098,.064,.098,0xffffff);
  }
  return p.geometry();
}

export function populationModels(scene){
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.105});
  const neon=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const shadeGeo=shadow(),cellGeo=energyCell(),signalGeo=beacon();
  const roots=[],parts=[];
  const hover=[true,false,false,true,false,true],height=[.88,.58,.976,.97,.505,1.08];
  for(let i=0;i<6;i++){
    const root=new T.Group(),body=new T.Group(),e=emitters(i);
    root.name='Arka-'+(i+1);root.visible=false;
    const contact=new T.Mesh(shadeGeo,shade);
    const beaconMat=new T.MeshBasicMaterial({toneMapped:false,side:T.DoubleSide});
    const ring=new T.Mesh(signalGeo,beaconMat);
    const eyes=new T.Mesh(e.g,neon),box=new T.Mesh(cellGeo,neon);
    box.rotation.y=PI/4;
    body.add(eyes,box);
    root.add(contact,ring,body);
    scene.add(root);roots.push(root);
    parts.push({root,body,ring,contact,eyes,box,emit:e.move,color:null,roll:0,x:NaN,z:NaN});
  }

  const localN=unit(),axis=new T.Quaternion(),bright=new T.Color();
  function update(bots,t,zoom,focus=-1){
    const city=T.MathUtils.smoothstep(zoom,.25,.98);
    const far=zoom>.73;
    for(const p of parts)p.root.visible=false;
    if(zoom>=1.56)return;
    for(const b of bots){
      const i=b.id,part=parts[i];
      if(!part)continue;
      const {root,body,contact,ring,box}=part;
      const {x,z}=b, air=hover[i],active=focus===i;
      const color=b.color??0x29cee1;
      if(color!==part.color){
        if(part.near){part.near.geometry.dispose();part.far.geometry.dispose();body.remove(part.near,part.far)}
        part.near=new T.Mesh(hull(i,color,false),coat);
        part.far=new T.Mesh(hull(i,color,true),coat);
        body.add(part.near,part.far);part.color=color;
      }
      part.near.visible=!far;
      part.far.visible=far;
      root.visible=true;
      const phase=t*(b.work?4.7:2.25)+i*1.72;
      const k=1+.78*city, floor=Math.max(0,ground(x,z))+.142;
      const lift=(height[i]+(air?.097*sin(phase):0))*k;
      const n=up(x,z);
      root.position.copy(pos(x,z,floor+lift));
      root.quaternion.setFromUnitVectors(Y,n);
      root.scale.setScalar(k);
      const slopeX=Math.max(0,ground(x-.42,z))-Math.max(0,ground(x+.42,z));
      const slopeZ=Math.max(0,ground(x,z-.42))-Math.max(0,ground(x,z+.42));
      localN.set(slopeX,.84,slopeZ).normalize();
      axis.setFromUnitVectors(Y,localN);
      contact.position.y=-lift/k;
      contact.quaternion.copy(axis);
      contact.scale.set(.869,1,.787).multiplyScalar(air?.94-.063*sin(phase):1);
      if(air)body.quaternion.identity();else body.quaternion.copy(axis);
      body.rotateY(-(b.yaw||0));
      if(air)body.rotateZ(.068*sin(phase*.68));
      if(b.work)body.rotateX(.11+.11*sin(phase*1.82));
      body.position.y=b.work?.029*sin(phase):0;
      if(Number.isFinite(part.x)){
        const d=Math.hypot(x-part.x,z-part.z);
        part.roll=(part.roll-Math.min(d,.84)/(i===2?.34:.209))%TAU;
      }
      part.x=x;part.z=z;
      part.emit(t,part.roll);
      box.visible=!!b.cargo;
      box.position.y=.683+.022*sin(phase);
      const exchange=T.MathUtils.clamp(b.exchange||0,0,1);
      ring.visible=active||exchange>0||!!b.work;
      if(ring.visible){
        const flash=exchange>0;
        const f=flash?1.05+.67*(1-exchange):active?1.09:.919;
        ring.position.y=-lift/k+.032+(flash?(.46+sin(PI*exchange)*.893):0);
        ring.quaternion.copy(axis);ring.rotateY((b.work?1.7:.77)*t+i);
        ring.scale.setScalar(f*(1+.048*sin(phase*1.33)));
        ring.material.color.copy(bright.setHex(flash?(b.light??color):active?mint:color));
        if(flash)ring.material.color.lerp(new T.Color(0xffffff),.43*exchange);
      }
    }
  }
  return {update,roots};
}
