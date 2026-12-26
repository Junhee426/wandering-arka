import * as T from './three.js';
import {ground,align} from './world.js?v=03';

const PI=Math.PI,TAU=2*PI,{sin,cos}=Math;
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=vec(0,1,0),ivory=0xfff1da,gun=0x27364d,iron=0x52627b;
const light=[0xff8430,0x35eaff],hot=[0xffe994,0xcaffff];

// Indexed batches work in WebGL and the software rasterizer. All matrices are
// in the planet's coordinate frame, so beams follow the curvature of the land.
class Batch {
  p=[]; n=[]; c=[]; i=[];
  add(g,hex,x=0,y=0,z=0,angle=0){
    g.translate(x,y,z);
    if(angle)g.rotateY(angle);
    const first=this.p.length/3,{position:p,normal:n}=g.attributes;
    const col=new T.Color(hex);
    for(let i=0;i<p.count;i++){
      this.p.push(p.getX(i),p.getY(i),p.getZ(i));
      this.n.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(col.r,col.g,col.b);
    }
    if(g.index)for(const k of g.index.array)this.i.push(first+k);
    else for(let i=0;i<p.count;i++)this.i.push(first+i);
    g.dispose();
  }
  face(a,b,c,hex){
    const n=vec().crossVectors(vec().subVectors(b,a),vec().subVectors(c,a)).normalize();
    const col=new T.Color(hex);
    for(const v of [a,b,c]){
      this.i.push(this.p.length/3);
      this.p.push(v.x,v.y,v.z);
      this.n.push(n.x,n.y,n.z);
      this.c.push(col.r,col.g,col.b);
    }
  }
  cap(y,r,h,col,r2=r,n=12){
    this.add(new T.CylinderGeometry(r,r2,h,n),col,0,y);
  }
  box(y,r,w,h,d,col,angle=0,lean=0){
    this.add(new T.BoxGeometry(w,h,d).rotateX(lean),col,0,y,r,angle);
  }
  geometry(){
    const g=new T.BufferGeometry();
    for(const [key,data] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3));
    g.setIndex(this.i);
    return g;
  }
}

function support(){
  const p=new Batch();
  p.cap(-.113,.829,.654,gun,.904);
  p.cap(.169,.901,.099,iron,.918);
  p.cap(.205,.866,.078,ivory,.905);
  p.cap(.237,.807,.045,gun);
  p.cap(.267,.661,.048,iron,.699);
  for(let i=0;i<4;i++){
    const a=i*PI*.5;
    p.box(.076,.823,.287,.418,.166,ivory,a,-.222);
    p.box(.157,.868,.186,.074,.103,gun,a,-.222);
    p.box(.282,.754,.184,.099,.139,iron,a);
    p.box(.332,.743,.116,.026,.088,ivory,a);
  }
  return p.geometry();
}

// The copper is broken into angular nodules with hot seams. Use deterministic
// variation so the mineral does not change shape when a session is restored.
function copper(){
  const p=new Batch(),side=[0xa44322,0xc35020,0xe5671a,0x9b3b24,0xff8326];
  const cap=[0xffa73f,0xffcb6b,0xff8632,0xec5c16,0xffdd79];
  function ore(x,z,r,h,phase){
    const low=[],belt=[],top=[];
    for(let i=0;i<7;i++){
      const a=phase+i*TAU/7,dx=cos(a)*r,dz=sin(a)*r,k=1+.147*sin(i*16+phase);
      low.push(vec(x+dx*.84,.001,z+dz*.84));
      belt.push(vec(x+dx*k,h*(.43+.113*cos(i*5+phase)),z+dz*k));
      top.push(vec(x+dx*.68+h*.065,h*(.80+.127*sin(phase+i*4)),z+dz*.67));
    }
    const center=vec(x+.066*r,h,z-.12*r);
    for(let i=0;i<7;i++){
      const j=(i+1)%7;
      p.face(low[i],belt[i],belt[j],side[i%5]);
      p.face(low[i],belt[j],low[j],side[(i+2)%5]);
      p.face(belt[i],top[i],top[j],cap[(i+1)%5]);
      p.face(belt[i],top[j],belt[j],i%3?side[(i+3)%5]:0xffae27);
      p.face(top[i],center,top[j],cap[(i+2)%5]);
      if(i%3===0){
        const k=top[i].clone().lerp(top[j],.23);
        const q=top[i].clone().lerp(center,.85);
        k.y+=.009;q.y+=.012;
        p.face(top[i],q,k,0xfff5a5);
      }
    }
  }
  p.cap(.085,.575,.168,0xff8223,.649,10);
  ore(-.073,-.063,.392,1.117,.22);
  for(let i=0;i<7;i++){
    const a=i*TAU/7+.327;
    ore(.405*cos(a),.401*sin(a),.211+.048*sin(a*3),.549+.18*cos(i*4.5),a);
  }
  for(let i=0;i<9;i++){
    const a=i*TAU/9;
    p.add(new T.OctahedronGeometry(.087).scale(1,.89,.82),i%3?0xffbf31:0xfff3a3,0,.133,.566,a);
  }
  return p.geometry();
}

function silica(){
  const p=new Batch();
  const facets=[0x158bcf,0x37f3fa,0x098fd9,0x51dffe,0x537ecf,0x0bc6f3];
  const tips=[0x9affff,0x38dcff,0x7cffff,0xddffff,0x6de2ff,0x418fee];
  function crystal(x,z,r,h,offset,lean){
    const base=[],rim=[],tip=vec(x+lean*cos(offset),h,z+lean*sin(offset));
    for(let i=0;i<6;i++){
      const a=i*TAU/6+offset+.14,dx=r*cos(a),dz=r*sin(a);
      base.push(vec(x+.86*dx,0,z+.86*dz));
      rim.push(vec(x+dx+.68*lean*cos(offset),h*(.723+.042*cos(a*2)),z+dz+.68*lean*sin(offset)));
    }
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      p.face(base[i],rim[i],rim[j],facets[i]);
      p.face(base[i],rim[j],base[j],i%2?0x1dc8ee:0x2264ba);
      p.face(rim[i],tip,rim[j],tips[i]);
      if(i%2){
        const a=base[i].clone().lerp(rim[i],.32);
        const b=rim[i].clone().lerp(rim[j],.12);
        b.y+=.01;
        p.face(a,rim[i],b,0xd3ffff);
      }
    }
  }
  p.cap(.049,.588,.113,0x2e89ba,.628,9);
  crystal(0,-.05,.239,1.18,1.82,.074);
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.49;
    crystal(.313*cos(a),.313*sin(a),.152+.019*cos(i*4),.715+.176*cos(i*2.9),a,.214);
    crystal(.489*cos(a+.52),.489*sin(a+.52),.096,.278+.074*cos(a),a+.52,.103);
  }
  return p.geometry();
}

function payload(kind){
  const p=new Batch();
  p.box(-.15,0,.519,.099,.486,gun);
  if(kind===0){
    // Three copper electrode bars with insulating end caps.
    for(const j of [-1,0,1]){
      const z=.155*j;
      p.box(.011,z,.513,.242,.132,j?0xff7725:0xffb827);
      p.box(.134,z,.437,.013,.084,0xffd158);
    }
    for(const s of [-1,1]){
      p.add(new T.BoxGeometry(.057,.281,.458),0x87301f,.173*s,.012,0);
      p.add(new T.BoxGeometry(.045,.011,.45),ivory,.173*s,.157,0);
    }
  }else{
    // A silica enclosure with a recessed hexagonal socket.
    p.cap(-.035,.297,.164,0x077bc9,.276,6);
    p.cap(.069,.299,.068,0x4feeff,.291,6);
    p.cap(.116,.204,.039,0x1f6cb9,.237,6);
    p.cap(.145,.133,.032,0xb6ffff,.138,6);
    for(let j=0;j<3;j++)p.box(.025,.253,.079,.214,.041,ivory,TAU*j/3);
  }
  return p.geometry();
}

// Six chassis repeated across the 20 residents, following v02/inhabitants.js.
// The height table is only needed if the scene has no live robot meshes.
const chassis=[0,1,2,3,4,5, 2,4,3,0, 1,5,4,2,0,3, 5,1,3,2];
const floorY=[.88,.58,.976,.97,.505,1.08];
const count=chassis.length;

export function resources(scene,nodes){
  const layer=new T.Group();
  layer.name='Mineral works';layer.visible=false;scene.add(layer);
  const temp=new T.Object3D(),col=new T.Color();
  const steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.25});
  const bright=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const stars=new T.MeshBasicMaterial({toneMapped:false});
  // One draw per geometry even when all 20 units are carrying or drilling.
  function pool(name,geometry,material,capacity){
    const m=new T.InstancedMesh(geometry,material,capacity);
    m.name=name;m.count=0;m.frustumCulled=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    layer.add(m);return m;
  }
  function emit(m,point,q,x,y=x,z=x,c){
    temp.matrix.compose(point,q,temp.scale.set(x,y,z));
    if(c!==undefined)m.setColorAt(m.count,col.setHex(c));
    m.setMatrixAt(m.count++,temp.matrix);
  }
  const bases=pool('Bases',support(),steel,nodes.length);
  const minerals=[pool('Copper',copper(),bright,2),pool('Silica',silica(),bright,2)];
  const loads=[pool('Electrodes',payload(0),bright,count),pool('Casings',payload(1),bright,count)];
  const meter=pool('Ore gauges',new T.RingGeometry(.725,.797,5,1,.13,PI/2-.26).rotateX(-PI/2),stars,4*nodes.length);
  const beams=pool('Drills',new T.CylinderGeometry(1,1,1,5,1,true),stars,2*count);
  // At most 10 trail dots + 6 arrival sparks per cargo, or 9 drill sparks.
  const flecks=pool('Sparks',new T.OctahedronGeometry(1),stars,16*count+nodes.length);
  const moving=[...loads,beams,flecks];
  const locations=nodes.map(([x,z],i)=>{
    const obj=align(new T.Object3D(),x,z,Math.max(0,ground(x,z))+.015,i<2?.38:-.235);
    const v=obj.position,q=obj.quaternion,n=v.clone().normalize();
    emit(bases,v,q,1);
    const pivot=v.clone().addScaledVector(n,.27);
    for(let j=0;j<4;j++){
      const arc=q.clone().multiply(new T.Quaternion().setFromAxisAngle(Y,j*PI/2));
      emit(meter,pivot,arc,1,1,1,light[i%2]);
    }
    return {q,pivot,amount:-1,width:1,height:1};
  });
  function upload(m){
    m.visible=m.count>0;
    if(!m.visible)return;
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
  const mounts=chassis.map(()=>({p:vec(),q:new T.Quaternion(),body:null}));
  const trading=new Uint8Array(count);
  const a=vec(),b=vec(),c=vec(),direction=vec(),normal=vec(),side=vec(),rot=new T.Quaternion();
  const at=vec(),spark=vec(),idle=new T.Quaternion(),yaw=new T.Quaternion();
  function drillBeam(start,end,radius,tint){
    direction.subVectors(end,start);
    const length=direction.length();
    if(length<.0001)return;
    rot.setFromUnitVectors(Y,direction.divideScalar(length));
    emit(beams,at.lerpVectors(start,end,.5),rot,radius,length,radius,tint);
  }
  function dot(point,r,tint){if(r>.0001)emit(flecks,point,idle,r,r,r,tint)}
  function drill(id,k,t,scale,far){
    const here=locations[k],type=k%2,m=mounts[id];
    const alpha=id*1.57+t*4.27,r=.157*here.width;
    // Work from the forward edge of the tilted chassis to the shrinking rock.
    a.set(0,-.38,-.43).multiplyScalar(scale).applyQuaternion(m.q).add(m.p);
    b.set(r*cos(alpha),.78*here.height,r*sin(alpha)).applyQuaternion(here.q).add(here.pivot);
    drillBeam(a,b,.033*scale,light[type]);
    dot(b,.117*scale,hot[type]);
    if(far)return;
    const f=(t*2.7+id*.17)%1;
    drillBeam(c.lerpVectors(b,a,f),spark.lerpVectors(b,a,Math.min(1,f+.218)),.048*scale,hot[type]);
    for(let i=0;i<8;i++){
      const j=(t*1.88+i*.344+id*.17)%1,angle=i*2.399+alpha*.19;
      spark.set(cos(angle)*.524*j,1.63*j*(1-j),sin(angle)*.524*j).applyQuaternion(here.q).add(b);
      dot(spark,(.078-.053*j)*scale,i%2?hot[type]:light[type]);
    }
  }
  function arc(source,target,u,rise,bend){
    const h=4*u*(1-u);
    return at.lerpVectors(source.p,target.p,u).addScaledVector(normal,h*rise).addScaledVector(side,h*bend);
  }
  function send(from,to,kind,u,scale,far){
    const source=mounts[from],target=mounts[to];
    const span=direction.subVectors(target.p,source.p).length();
    normal.addVectors(source.p,target.p).normalize();
    side.crossVectors(normal,direction).normalize();
    // Reversing the route also reverses its lateral offset.
    const rise=1.41+span*.088+(kind===0?.39:0);
    const bend=.72+Math.min(.86,span*.056);
    rot.copy(source.q).slerp(target.q,u).multiply(yaw.setFromAxisAngle(Y,TAU*u));
    emit(loads[kind],arc(source,target,u,rise,bend),rot,scale*(1+.53*sin(PI*u)));
    const gap=Math.min(.031,.46/(span+1));
    for(let j=1;j<=(far?4:10)&&j*gap<u;j++)
      dot(arc(source,target,u-j*gap,rise,bend),(.117-.009*j)*scale,j<=2?hot[kind]:light[kind]);
    if(!far&&(u<.08||u>.92)){
      const w=u<.08?u/.08:(1-u)/.08;
      if(w<=0)return;
      for(let j=0;j<6;j++){
        const q=j*TAU/6;
        spark.set(.65*w*cos(q),w*.27,.65*w*sin(q)).applyQuaternion(rot).add(u<.08?source.p:target.p);
        dot(spark,.066*scale,hot[kind]);
      }
    }
  }
  return function update(t,zoom,amounts,bots,swaps=[],phase=0){
    layer.visible=zoom<1.56;
    if(!layer.visible)return;
    const scale=1+.52*T.MathUtils.smoothstep(zoom,.25,.98),far=zoom>.73;
    for(const m of moving)m.count=0;
    let changed=false;
    for(let i=0;i<locations.length;i++){
      const node=locations[i],kind=i%2;
      const supply=T.MathUtils.clamp(amounts[i]??1,0,1);
      if(node.amount!==supply){
        changed=true;
        node.amount=supply;
        const size=Math.sqrt(supply);
        node.width=.43+.57*size;
        node.height=.13+.87*size;
        for(let j=0;j<4;j++)meter.setColorAt(i*4+j,col.setHex(supply>j*.25?light[kind]:0x3f4a60));
      }
      if(supply>0&&!far){
        const f=(.58*t+.37*i)%1;
        spark.set(.215*cos(t+2*i),1.14*node.height+f*.39,.231*sin(t*.7+i)).applyQuaternion(node.q).add(node.pivot);
        dot(spark,.053*sin(PI*f),hot[kind]);
      }
    }
    // Empty deposits retain the platform and gauge, but no ore, fire or sparks.
    if(changed){
      meter.instanceColor.needsUpdate=true;
      for(const m of minerals)m.count=0;
      for(let i=0;i<locations.length;i++){
        const n=locations[i];
        if(n.amount>0)emit(minerals[i%2],n.pivot,n.q,n.width,n.height,n.width);
      }
      for(const m of minerals)upload(m);
    }
    const exchange=phase>0&&phase<=1&&swaps.length>0;
    trading.fill(0);
    if(exchange)for(const pair of swaps)trading[pair.a]=trading[pair.b]=1;
    for(const bot of bots){
      const {id,load,mine}=bot,m=mounts[id];
      if(!m)continue;
      const mining=mine>=0&&locations[mine]?.amount>0;
      if(!trading[id]&&!mining&&load!==0&&load!==1)continue;
      // Match suspension, yaw, work animation and terrain pitch after the
      // population update. No world matrix traversal for unladen explorers.
      m.body??=scene.getObjectByName('Arka-'+(id+1))?.children.find(o=>o.isGroup);
      if(m.body){
        m.body.updateWorldMatrix(true,false);
        m.p.set(0,.663,0).applyMatrix4(m.body.matrixWorld);
        m.q.setFromRotationMatrix(temp.matrix.extractRotation(m.body.matrixWorld));
      }else{
        align(temp,bot.x,bot.z,Math.max(0,ground(bot.x,bot.z))+.142+scale*(floorY[chassis[id]]+.663),-(bot.yaw||0));
        m.p.copy(temp.position);m.q.copy(temp.quaternion);
      }
      if(trading[id])continue;
      if(load===0||load===1)emit(loads[load],m.p,m.q,scale);
      if(mining)drill(id,mine,t,scale,far);
    }
    if(exchange){
      const u=phase*phase*(3-2*phase);
      for(const {a,b} of swaps){send(a,b,0,u,scale,far);send(b,a,1,u,scale,far)}
    }
    for(const m of moving)upload(m);
  };
}
