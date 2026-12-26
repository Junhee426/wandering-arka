import * as T from './three.js';
import {pos,up,ground,Y,smooth} from './world.js';

const {PI,sin,cos}=Math, sides=[-1,1];
const ivory=0xfffaec, slate=0x38465d, ink=0x112039, visor=0x07162b;
const cyan=0x75faff, mint=0x58ffcf, amber=0xffbc57, light=0xfffbd9;

// One baked shell per detail level. The swept fins, antenna or high ears
// identify each little airframe even when it changes work or carries a load.
function shell(id,gen,color,far){
  const vertices=[],normals=[],colors=[],indices=[];
  function add(g,x,y,z,tint){
    const offset=vertices.length/3,c=new T.Color(tint);
    vertices.push(...g.translate(x,y,z).attributes.position.array);
    normals.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++){
      colors.push(c.r,c.g,c.b);
      if(!g.index)indices.push(offset+i);
    }
    if(g.index)for(const i of g.index.array)indices.push(offset+i);
    g.dispose();
  }
  function bar(x,y,z,w,h,d,tint,angle=0){
    add(new T.BoxGeometry(w,h,d).rotateZ(angle),x,y,z,tint);
  }
  function plate(w,h,d,r,tint){
    if(far)return bar(0,0,0,w,h,d,tint);
    const a=w/2,b=h/2;
    const path=[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]];
    const outline=new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)));
    add(new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:false}),0,0,-d/2,tint);
  }
  plate(.72,.57,.51,.147,color);
  plate(.667,.489,.59,.125,ivory);
  plate(.566,.303,.627,.085,visor);
  if(!far){
    bar(0,.294,.091,.306,.051,.292,slate);
    bar(0,-.255,0,.35,.12,.43,slate);
    bar(0,-.219,-.3,.14,.051,.087,ink);
  }
  const style=(id+gen)%3;
  for(const s of sides){
    const x=s*.492;
    if(far){
      bar(x,-.024,0,.297,.191,.33,color);
      continue;
    }
    add(new T.CylinderGeometry(.178,.124,.211,8),x,-.053,0,color);
    add(new T.CylinderGeometry(.18,.18,.039,8),x,.058,0,ivory);
    add(new T.CylinderGeometry(.144,.144,.019,8),x,.079,0,ink);
    add(new T.CylinderGeometry(.104,.077,.083,7),x,-.185,0,slate);
    bar(.224*s,-.18,-.302,.065,.025,.021,color);
    if(style===0){
      bar(.237*s,.33,.109,.064,.244,.118,ivory,-s*.35);
      bar(.275*s,.433,.109,.072,.061,.127,color,-s*.35);
    }else if(style===1){
      bar(.279*s,.244,.219,.061,.155,.257,slate,-s*.63);
      if(s>0){
        bar(.26,.401,.136,.026,.273,.029,ink);
        add(new T.OctahedronGeometry(.069),.26,.54,.136,color);
      }
    }else{
      bar(.315*s,.251,.071,.153,.112,.285,ivory,-s*.43);
      bar(.381*s,.276,.071,.051,.115,.302,color,-s*.43);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,values] of [['position',vertices],['normal',normals],['color',colors]])
    g.setAttribute(name,new T.Float32BufferAttribute(values,3));
  g.setIndex(indices);
  return g;
}

// Blink, rotors, cargo, tools and the teaching signal share one dynamic mesh.
// Four corners per patch, including folded pairs of triangles on the crystals.
function lights(material){
  const g=new T.BufferGeometry(),max=72;
  const positions=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  const indices=[];
  for(let i=0;i<4*max;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
  g.setAttribute('position',positions);g.setAttribute('color',colors);g.setIndex(indices);
  g.boundingSphere=new T.Sphere(new T.Vector3(),2);
  const mesh=new T.Mesh(g,material),tint=new T.Color();
  let count=0,prev=0;
  function patch(color,a,b,c,d){
    tint.setHex(color);
    for(const v of [a,b,c,d]){
      positions.setXYZ(count,v[0],v[1],v[2]);
      colors.setXYZ(count++,tint.r,tint.g,tint.b);
    }
  }
  function gem(x,y,z,r,h,color,edge=light){
    const top=[x,y+h,z],low=[x,y-h,z],left=[x-r,y,z],right=[x+r,y,z];
    const front=[x,y,z-r],back=[x,y,z+r];
    patch(edge,top,left,front,right);
    patch(color,top,right,back,left);
    patch(color,low,right,front,left);
    patch(edge,low,left,back,right);
  }
  function arc(a,r,y){return [r*cos(a),y,r*sin(a)]}
  function paint(b,t,id,far,focus,floor,mentor){
    count=0;
    const phase=t*3+id*1.8;
    const eyes=.068*(1-.9*Math.pow(Math.max(0,cos(t*1.65+id)),64));
    const signal=b.job==='learn'||b.job==='teach';
    const glow=signal?mint:cyan;
    for(const s of sides){
      const x=s*.108,l=x-.034,r=x+.034;
      patch(glow,[l,-eyes,-.316],[r,-eyes,-.316],[r,eyes,-.316],[l,eyes,-.316]);
      patch(glow,[l,0,.316],[r,0,.316],[r,.056,.316],[l,.056,.316]);
      if(far)continue;
      const hub=s*.492;
      for(let j=0;j<2;j++){
        const a=t*s*13+j*PI/2+id,dx=.13*cos(a),dz=.13*sin(a);
        patch(glow,[hub-dx,.093,-dz],[hub-dz*.23,.093,dx*.23],
                   [hub+dx,.093,dz],[hub+dz*.23,.093,-dx*.23]);
      }
      gem(hub,-.224,0,.074,.061+.019*sin(phase),glow);
    }
    // Each generation adds a small luminous tick across the dorsal plate.
    if(!far)for(let j=0;j<b.gen-1;j++){
      const x=(j-(b.gen-2)*.5)*.041;
      patch(glow,[x-.012,.322,.04],[x+.012,.322,.04],[x+.012,.322,.18],[x-.012,.322,.18]);
    }
    if(b.load){
      const y=.565+.031*sin(phase);
      gem(0,y,.062,.18,.226,b.load>0?amber:cyan,b.load>0?0xf16a35:0x278cdf);
      gem(0,y+.093,.062,.128,.148,light,b.load>0?amber:cyan);
    }
    if(focus||b.spawn<1||signal){
      const radius=(focus?.82:.65)+.044*sin(phase),inner=radius-.054;
      const y=b.spawn<1?floor+1.21*b.spawn:floor+.028;
      for(let i=0;i<12;i++){
        if(i%3===2)continue;
        const a=i*PI/6+t*.84,b=a+PI/6;
        patch(focus?mint:glow,arc(a,radius,y),arc(b,radius,y),arc(b,inner,y),arc(a,inner,y));
      }
    }
    if(b.work&&!signal&&b.job!=='carry'){
      const dig=b.job==='mine',color=dig?amber:mint;
      const x=.23*sin(phase*2.43),y=dig?floor+.046:-.16+.17*sin(phase*1.54);
      const z=-.96+.139*cos(phase*2);
      patch(color,[-.021,-.22,-.344],[.021,-.22,-.344],[x+.014,y,z],[x-.014,y,z]);
      patch(light,[0,-.239,-.344],[0,-.201,-.344],[x,y+.012,z],[x,y-.012,z]);
      gem(x,y,z,.064,.066,color);
      if(!far)for(let j=0;j<3;j++){
        const u=(t*3+j/3)%1;
        gem(x+.18*u*cos(4*j),y+.17*sin(u*PI),z+.161*u*sin(4*j),.023,.034,light,color);
      }
    }
    if(mentor){
      const {x,y,z}=mentor;
      for(let j=0;j<5;j++){
        const u=1-((t*.76+j/5)%1);
        const r=j===0?.069:.038;
        gem(u*x,.42+(y-.42)*u+.38*sin(u*PI),u*z,r,r*1.3,mint,cyan);
      }
    }
    g.boundingSphere.radius=mentor?mentor.length()+1:2;
    // The CPU renderer traverses the full index buffer, including unused patches.
    if(count<prev)positions.array.fill(0,count*3,prev*3);
    g.setDrawRange(0,count/4*6);
    prev=count;positions.needsUpdate=colors.needsUpdate=true;
  }
  return {mesh,paint};
}

export function apprentices(scene){
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.11});
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const shade=new T.MeshBasicMaterial({color:0x071633,opacity:.29,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const disk=new T.CircleGeometry(.535,12).rotateX(-PI/2);
  const parts=Array.from({length:14},(_,i)=>{
    const root=new T.Group(),body=new T.Group(),fx=lights(glow);
    const shadow=new T.Mesh(disk,shade);
    root.name='Arka-apprentice-'+(i+1);root.visible=false;
    root.add(body,shadow);body.add(fx.mesh);scene.add(root);
    return {root,body,shadow,fx};
  });
  const roots=parts.map(p=>p.root),slope=new T.Vector3();
  function update(t,zoom,units,focus=-1){
    const far=zoom>.73,k=1+.89*smooth(.25,.98,zoom);
    for(let i=0;i<parts.length;i++){
      const p=parts[i],{root,body,shadow,fx}=p,b=units[i];
      root.visible=!!b&&zoom<1.56&&b.spawn>0;
      if(!root.visible)continue;
      const {x,z,gen,color}=b;
      if(p.color!==color||p.gen!==gen){
        for(const m of [p.near,p.far])if(m){body.remove(m);m.geometry.dispose()}
        p.near=new T.Mesh(shell(i,gen,color,false),coat);
        p.far=new T.Mesh(shell(i,gen,color,true),coat);
        body.add(p.near,p.far);p.color=color;p.gen=gen;
      }
      p.near.visible=!far;p.far.visible=far;
      const phase=t*3+i*1.8,scale=k*(.25+.75*smooth(0,1,b.spawn));
      const hover=.76+.069*sin(phase)+(b.work?.047*sin(phase*3):0);
      root.position.copy(pos(x,z,Math.max(0,ground(x,z))+.14+hover*scale));
      root.quaternion.setFromUnitVectors(Y,up(x,z));
      root.scale.setScalar(scale);
      shadow.position.y=-hover;
      slope.set(ground(x-.4,z)-ground(x+.4,z),.8,ground(x,z-.4)-ground(x,z+.4)).normalize();
      shadow.quaternion.setFromUnitVectors(Y,slope);
      body.rotation.set(0,-b.yaw,0);
      let mentor=null;
      if(b.job==='learn'&&b.mentor&&b.spawn>=1){
        const {x,z}=b.mentor;
        mentor=body.worldToLocal(pos(x,z,Math.max(0,ground(x,z))+1.22*k));
      }
      fx.paint(b,t,i,far,i===focus,-hover,mentor);
    }
  }
  return {roots,update};
}
