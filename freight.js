// Two loaded shuttles depart together for each barter. They follow separate
// lanes and arrive when the simulation posts the delivery to both inventories.
import * as T from './three.js';
import {align,clamp,ground,mix,pos,smooth,vec} from './world.js?v=05';
import {hubs} from './growth.js';
import {plots} from './ridge.js';

const colours=[0xffad6e,0x6be1ff,0xffe572,0xc3a1ff];
const {PI,cos,sin}=Math;
export const port=(i,town)=>i<2?hubs[i]:plots[town.plot].center;
const cargoTint=kind=>colours[kind]??0xd9f2ff; // neutral until a specialty emerges
const lift=5.6;
const ink=0x102238,cream=0xfff6df,gun=0x34506d;
const unlit=(color,opacity=1)=>new T.MeshBasicMaterial({
  color,toneMapped:false,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide
});

// Merge the fuselage, cargo and engine trim to one vertex-coloured mesh.
// The underside is detailed as well for the player looking up from 07.
function shuttle(colour){
  const p=[],indices=[],c=[];
  function add(shape,hex,x,y,z){
    const first=p.length/3,a=shape.attributes.position,n=shape.attributes.normal,m=new T.Color(hex);
    for(let j=0;j<a.count;j++){
      const shade=.64+.36*n.getY(j);
      const k=hex===colour||hex===0xd3ffff?1:shade;
      p.push(x+a.getX(j),y+a.getY(j),z+a.getZ(j));
      c.push(k*m.r,k*m.g,k*m.b)
    }
    if(shape.index)for(const id of shape.index.array)indices.push(first+id);
    else for(let j=0;j<a.count;j++)indices.push(first+j);
    shape.dispose()
  }
  const box=(x,y,z,w,h,d,color,tilt=0)=>add(new T.BoxGeometry(w,h,d).rotateY(tilt),color,x,y,z);
  const pod=(x,y,z,w,h,d,color)=>add(new T.IcosahedronGeometry(1).scale(w,h,d),color,x,y,z);
  // The forward axis of the hull is +Z.
  pod(0,.008,.355,.442,.335,.72,cream);
  pod(0,.163,.521,.366,.25,.465,ink);
  box(0,.308,.697,.292,.052,.071,0xd3ffff);
  box(0,-.116,-.206,.715,.243,1.13,ink);
  box(0,.054,-.32,.694,.468,.84,colour);
  box(0,-.19,-.32,.58,.18,.78,colour);
  for(const z of [-.62,-.062]){
    box(0,.064,z,.723,.49,.073,gun);
    box(0,-.25,z,.629,.077,.073,gun)
  }
  for(const s of [-1,1]){
    box(.557*s,0,-.134,.691,.129,.512,gun,.36*s);
    box(.576*s,.064,.011,.667,.063,.192,cream,.36*s);
    pod(.84*s,.012,-.17,.238,.254,.696,cream);
    box(.84*s,.179,-.195,.143,.086,.41,colour);
    box(.84*s,.028,-.69,.305,.25,.241,ink);
    box(.84*s,.029,-.824,.219,.168,.035,0xd3ffff);
    box(.836*s,.086,.284,.14,.085,.109,0xd3ffff)
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.setIndex(indices);
  return geo
}

// Precompute each lane once. Accommodate the actual hill under the flight,
// including enough headroom for full-grown districts and treetops.
function arc(from,to,side){
  const [x,z]=from,[u,v]=to,dx=u-x,dz=v-z,d=Math.hypot(dx,dz);
  const h0=ground(x,z)+lift,h1=ground(u,v)+lift;
  const offset=f=>side*(.53+sin(f*PI)*Math.min(1.66,d*.071));
  const X=f=>x+f*dx+offset(f)*dz/d,Z=f=>z+f*dz-offset(f)*dx/d;
  // Fast, smooth ascent from a local vertical takeoff pad.
  const arch=f=>1-Math.pow(2*f-1,4);
  let peak=5.4+d*.047;
  for(let i=1;i<64;i++){
    const f=i/64,a=arch(f);
    const target=ground(X(f),Z(f))+mix(4.45,10.3,smooth(0,5,Math.min(f,1-f)*d));
    peak=Math.max(peak,(target-mix(h0,h1,f))/a)
  }
  return f=>pos(X(f),Z(f),mix(h0,h1,f)+arch(f)*peak)
}

// A flat strip has a consistent world width on WebGL and the CPU rasterizer.
// The wide, translucent outer band keeps the lane readable above pale roofs.
function ribbon(path,width,dotted=false){
  const p=[],indices=[],steps=48;
  for(let j=0;j<=steps;j++){
    const f=j/steps,point=path(f);
    const side=path(f+.001).sub(path(f-.001)).cross(point).setLength(width/2);
    p.push(...point.clone().add(side).toArray(),...point.sub(side).toArray());
    if(j&&(!dotted||j%3!==0)){
      const k=j*2;
      indices.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex(indices);
  return geo
}
function corridor(group,from,to){
  const past=new T.Mesh(ribbon(arc(from,to,0),.17,true),unlit(0xe1faff,.48));
  past.name='Established route';
  group.add(past);
  const lanes=[1,-1].map(side=>{
    const path=arc(from,to,side);
    const line=new T.Mesh(ribbon(path,.28),unlit(0xffffff,.92));
    line.name='Active lane';
    const halo=new T.Mesh(ribbon(path,.64),unlit(0x124266,.34));
    halo.renderOrder=1;line.renderOrder=2;
    group.add(line,halo);
    return {path,line,halo}
  });
  return {past,lanes}
}

function terminal(group,xy){
  const [x,z]=xy,ring=new T.Group();
  ring.name='Trade beacon';
  align(ring,x,z,ground(x,z)+lift);
  function band(inner,outer,color,opacity){
    const m=new T.Mesh(new T.RingGeometry(inner,outer,32).rotateX(-PI/2),unlit(color,opacity));
    ring.add(m);return m
  }
  band(.89,1.47,ink,.69);
  const marker=band(1.046,1.315,cream,.99);
  marker.position.y=.026;marker.renderOrder=3;
  group.add(ring);
  return {ring,marker}
}
function vessel(group,body,exhaust){
  const frame=new T.Group(),craft=new T.Mesh(undefined,body);
  frame.name='Cargo lifter';
  const jets=new T.Group();
  for(const x of [-.84,.84]){
    const flame=new T.Mesh(exhaust,unlit(0x92f8ff,.82));
    flame.position.x=x;jets.add(flame)
  }
  jets.position.z=-.86;
  frame.add(craft,jets);group.add(frame);
  return {frame,craft,jets}
}
export function freight(scene){
  const group=new T.Group();group.name='Inter-village freight';scene.add(group);
  const ports=[],edges=[],fleet=[],hulls=[];
  const body=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const exhaust=new T.ConeGeometry(.113,1,6).rotateX(-PI/2).translate(0,0,-.5);
  const tangent=vec(),radial=vec(),lateral=vec(),axes=new T.Matrix4();
  return function update(t,zoom,league,overview,focus=-1){
    group.visible=!!league&&zoom<1.45&&(overview||league.flights.length>0);
    if(!group.visible)return;
    const {towns,flights,routes,time}=league;
    let next=0;
    for(let a=0;a<4;a++){
      const town=towns[a];
      if(ports[a])ports[a].ring.visible=false;
      if(overview&&town){
        const dock=ports[a]??=terminal(group,port(a,town));
        dock.ring.visible=true;dock.marker.material.color.setHex(cargoTint(town.kind));
        dock.ring.scale.setScalar(focus===a?1.29+.07*sin(t*3):1)
      }
      for(let b=a+1;b<4;b++){
        const key=4*a+b;
        const flight=flights.find(s=>(s.a===a&&s.b===b||s.a===b&&s.b===a)&&time>=s.start&&time<s.end);
        const active=!!flight&&!!town&&!!towns[b];
        const known=overview&&!active&&town&&towns[b]&&routes[a][b]>0;
        if(!edges[key]&&!active&&!known)continue;
        const edge=edges[key]??=corridor(group,port(a,town),port(b,towns[b]));
        edge.past.visible=!!known;
        edge.past.material.opacity=(focus<0||a===focus||b===focus)?.57:.25;
        for(let j=0;j<2;j++){
          const {path,line,halo}=edge.lanes[j];
          line.visible=halo.visible=overview&&active;
          if(!active)continue;
          const kind=towns[j?b:a].kind;
          line.material.color.setHex(cargoTint(kind));
          const {frame,craft,jets}=fleet[next]??=vessel(group,body,exhaust);
          next++;
          craft.geometry=hulls[kind]??=shuttle(cargoTint(kind));
          const progress=clamp((time-flight.start)/(flight.end-flight.start));
          const f=j?1-progress:progress;
          frame.visible=true;
          frame.position.copy(path(f));
          // A cargo lifter climbs vertically, keeping its load nearly level.
          radial.copy(frame.position).normalize();
          tangent.subVectors(path(f+.002),path(f-.002)).normalize();
          if(j)tangent.negate();
          tangent.addScaledVector(radial,-.83*tangent.dot(radial)).normalize();
          lateral.crossVectors(radial,tangent).normalize();radial.crossVectors(tangent,lateral);
          frame.quaternion.setFromRotationMatrix(axes.makeBasis(lateral,radial,tangent));
          frame.rotateZ(-.115*sin(f*PI));
          frame.scale.setScalar((overview?1.52:.72)*(.36+.64*smooth(0,.09,Math.min(f,1-f))));
          jets.scale.z=.58+.112*sin(t*15+next)+.32*sin(f*PI)
        }
      }
    }
    for(let j=next;j<fleet.length;j++)fleet[j].frame.visible=false
  }
}
