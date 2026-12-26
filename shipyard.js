// The same vehicle geometry flies between planets, rests on the landing pad
// and separates into buildable sections in the orbital dry dock.
import * as T from './three.js';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {sin,cos,PI}=Math,TAU=2*PI;
const navy=0x101e36,seal=0x203852,slate=0x415d7f,silver=0xacc2d6,pearl=0xfbf7e8;
const amber=0xffa03b,ice=0x8cffff,white=0xf5ffff,blue=0x199bc0;
const paints=[0x0cb3a7,0xff8a25,0x995bf4];
const panel=new T.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:.11});
const lit=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const Y=v(0,1,0);
class Parts {
  a=[];b=[];c=[];ix=[];
  add(g,hex,x=0,y=0,z=0){
    const first=this.a.length/3,p=g.attributes.position,n=g.attributes.normal,c=new T.Color(hex);
    for(let i=0;i<p.count;i++){
      this.a.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);
      this.b.push(n.getX(i),n.getY(i),n.getZ(i));
      this.c.push(c.r,c.g,c.b)
    }
    if(g.index)for(const j of g.index.array)this.ix.push(first+j);
    else for(let j=0;j<p.count;j++)this.ix.push(first+j);
    g.dispose()
  }
  box(c,x,y,z,w,h,d,ry=0,rz=0,rx=0){
    this.add(new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry),c,x,y,z)
  }
  drum(c,x,y,z,len,r,rr=r,axis='x',sides=12){
    const g=new T.CylinderGeometry(rr,r,len,sides);
    if(axis==='x')g.rotateZ(-PI/2);
    if(axis==='z')g.rotateX(PI/2);
    this.add(g,c,x,y,z)
  }
  brace(c,a,b,r){
    const d=b.clone().sub(a),m=a.clone().lerp(b,.5);
    this.add(new T.CylinderGeometry(r,r,d.length(),6).applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,d.normalize())),c,m.x,m.y,m.z)
  }
  geo(){
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',this.a],['normal',this.b],['color',this.c]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    g.setIndex(this.ix);return g
  }
  place(parent,mat=panel){
    const mesh=new T.Mesh(this.geo(),mat);parent.add(mesh);return mesh
  }
}

const designs=[];
function hull(index){
  const paint=paints[index],barge=index===2;
  const frame=new Parts(),nose=new Parts(),fins=new Parts(),drive=new Parts(),finish=new Parts(),lights=new Parts();
  frame.box(navy,-.35,-.21,0,7.55,1.15,1.41);
  frame.drum(slate,-1.31,.19,0,4.83,.77);
  frame.drum(seal,1.61,.05,0,1.96,.91,1.09);
  for(const s of [-1,1]){
    frame.box(silver,-.6,-.36,.74*s,6.98,.15,.15);
    frame.drum(amber,-.22,.14,.71*s,4.2,.091);
    for(let j=0;j<5;j++)frame.box(slate,-2.89+1.08*j,0,.78*s,.2,1.37,.24)
  }
  // Forward pressure hull, wraparound bridge, armoured prow.
  nose.drum(pearl,2.46,0,0,1.75,1.17,1.09);
  nose.drum(paint,1.68,0,0,.26,1.21);
  nose.drum(pearl,4.16,-.15,0,1.68,.946,.32);
  nose.drum(seal,4.94,-.14,0,.12,.329,.30);
  nose.drum(navy,3.45,.45,0,1.07,.852,.624);
  nose.drum(blue,3.59,.474,0,.65,.849,.711);
  nose.drum(navy,3.56,.54,0,.41,.849,.736);
  nose.drum(pearl,2.98,.75,0,.81,.708,.62);
  nose.box(paint,2.87,1.42,0,.88,.057,.31,0,-.104);
  for(const s of [-1,1]){
    nose.box(paint,2.59,.01,1.136*s,1.35,.38,.087);
    lights.box(white,2.95,.01,1.19*s,.4,.144,.031);
    nose.box(silver,3.66,-.221,.879*s,1.48,.25,.208,s*.27)
  }
  for(const s of [-1,1]){
    fins.box(seal,-1.13,-.065,s*1.45,2.8,.32,2.54,-.31*s);
    fins.box(pearl,-.33,.066,s*1.55,1.7,.21,2.23,-.42*s);
    fins.box(paint,.192,.194,s*1.65,.281,.089,2.13,-.42*s);
    fins.box(seal,-2.99,.64,s*2.04,1.72,1.4,.19,0,-.32,.28*s);
    fins.box(paint,-2.83,1.205,s*2.203,1.73,.382,.23,0,-.32,.28*s);
    lights.box(ice,-2.94,.925,s*2.28,.46,.095,.12,0,-.32);
    const z=s*2.48;
    drive.drum(seal,-2.14,.03,z,3.37,.717,.62);
    drive.drum(pearl,-1.56,.03,z,2.47,.765,.68);
    drive.drum(pearl,.14,.03,z,.95,.68,.24);
    drive.drum(paint,-.388,.03,z,.33,.716,.68);
    drive.drum(paint,-2.702,.03,z,.485,.795,.788);
    drive.drum(silver,-3.31,.03,z,.161,.764);
    drive.drum(slate,-3.98,.03,z,.82,.699,.487);
    drive.drum(navy,-4.4,.03,z,.151,.723);
    lights.drum(ice,-4.486,.03,z,.029,.586);
    lights.drum(blue,-4.507,.03,z,.021,.408);
    lights.drum(white,-4.519,.03,z,.012,.263);
    drive.box(navy,-1.52,.761,z,1.26,.065,.39);
    for(let j=0;j<5;j++)drive.box(silver,-1.98+j*.225,.819,z,.073,.061,.413);
    lights.drum(ice,.63,.03,z,.07,.211)
  }
  drive.drum(pearl,-3.24,0,0,1.19,1.076,1.198);
  drive.drum(paint,-3.49,0,0,.29,1.154);
  drive.drum(slate,-4.29,0,0,1.15,1.085,.781);
  drive.drum(navy,-4.85,0,0,.254,1.122);
  lights.drum(ice,-4.981,0,0,.024,.945);
  lights.drum(blue,-4.999,0,0,.014,.67);
  lights.drum(white,-5.01,0,0,.012,.47);
  for(let j=0;j<3;j++){
    const x=-2.01+1.389*j;
    if(barge){
      finish.box(j===1?amber:paint,x,.22,0,1.263,2.12,2.634);
      for(const s of [-1,1])finish.box(silver,x+.467*s,.22,0,.137,2.211,2.7)
    }else{
      finish.drum(j===1?paint:pearl,x,.025,0,1.277,1.181);
      finish.drum(seal,x-.66,.025,0,.141,1.149);
      for(const s of [-1,1]){
        finish.box(seal,x,.23,s*1.152,.79,.353,.115);
        lights.box(ice,x,.231,s*1.221,.54,.113,.017)
      }
    }
  }
  finish.box(seal,-.65,1.211,0,4.221,.21,.652);
  finish.box(paint,-.4,1.337,0,3.46,.051,.285);
  finish.drum(pearl,.44,1.363,0,.213,.411,.411,'y');
  lights.drum(ice,.44,1.478,0,.03,.246,.246,'y');
  return [frame,nose,fins,drive,finish,lights].map(p=>p.geo())
}
const design=i=>designs[i]??=hull(i);
export function craft(index=0){
  const root=new T.Group(),body=new T.Group();
  body.scale.setScalar(.1);
  design(index).forEach((g,i)=>body.add(new T.Mesh(g,i===5?lit:panel)));
  root.add(body);return root
}

// A single uniform is shared by the rail trim, marker lights and the mobile
// fabricator. Removing vertex colours here also gives the CPU path the tint.
function enamel(parts,parent,paint){
  const m=parts.place(parent,paint);
  m.geometry.deleteAttribute('color')
}

// Two parallel rails, with braces below the open centre of the dry dock.
function dock(scene,paint){
  const beams=new Parts(),trim=new Parts(),lights=new Parts(),base=new T.Group();
  base.userData.immovable=true;scene.add(base);
  for(const s of [-1,1]){
    for(const z of [1.12,3.54]){
      beams.box(navy,0,-2.64,z*s,11.95,.58,.66);
      beams.box(slate,0,-2.23,z*s,12.08,.33,.78);
      lights.box(z>3?ice:blue,0,-2.04,z*s,11.68,.041,.066);
      for(let x=-5.43;x<5.55;x+=1.8){
        beams.box(seal,x,-2.39,z*s,.474,.86,.866);
        beams.box(silver,x,-1.97,z*s,.229,.092,.812)
      }
    }
    for(let x=-5.85;x<5.84;x+=1.3){
      beams.brace(slate,v(x,-2.55,1.22*s),v(x+1.3,-2.55,3.51*s),.096);
      beams.brace(silver,v(x,-2.55,3.51*s),v(x+.7,-2.55,2.36*s),.062)
    }
    beams.box(navy,0,-2.99,s*3.6,11.5,.22,.67);
    for(let j=0;j<10;j++){
      const x=-5.33+1.18*j;
      if(j===1||j===8)trim.box(amber,x,-2.57,s*4,1.078,.453,.235);
      else beams.box(slate,x,-2.57,s*4,1.078,.453,.235);
      lights.box(j===1||j===8?amber:ice,x,-2.57,s*4.138,.53,.067,.027)
    }
    for(const e of [-1,1]){
      const x=5.67*e,z=s*3.51;
      beams.box(seal,x,-2.34,z,1.074,1.32,1.31);
      beams.box(silver,x,-1.63,z,.902,.151,1.18);
      trim.box(amber,x,-1.48,z,.33,.156,1.19);
      beams.box(slate,x,-1.23,z,.363,1.09,.44);
      lights.box(amber,x,-.583,z,.265,.287,.274);
      beams.box(silver,x,-2.34,s*2.02,1.056,.829,1.552);
      for(let k=0;k<3;k++)beams.box(navy,x,-1.909,s*(1.5+k*.48),.85,.04,.197,-.38*e*s)
    }
    for(const x of [-2.67,3.09]){
      beams.box(slate,x,-1.742,s*1.18,.75,.58,.55);
      trim.box(amber,x,-1.38,s*1.18,.57,.142,.47)
    }
  }
  for(const x of [-5.57,-2.71,.08,3.15,5.57]){
    beams.box(seal,x,-2.42,0,.77,.556,7.55);
    beams.box(slate,x,-2.069,0,.66,.155,6.61);
    beams.box(navy,x,-1.979,0,.29,.04,5.93)
  }
  beams.place(base);lights.place(base,lit);enamel(trim,scene,paint)
}

// In the vertical plane of each trolley solve the two joints from the target
// position. The outside elbow leaves the loading bay clear for the next hull.
function welder(scene,x,s,paint){
  const bot=new T.Group(),body=new Parts(),fore=new Parts(),tool=new Parts(),glow=new Parts();
  scene.add(bot);
  bot.rotation.y=s===1?0:PI;
  body.drum(navy,0,-.51,0,.48,.646,.646,'y');
  body.drum(amber,0,-.194,0,.18,.617,.527,'y');
  body.drum(slate,0,0,0,.91,.363);
  body.place(bot);
  const shell=new Parts();
  shell.box(amber,0,1.116,0,.526,2.137,.475);
  fore.box(slate,0,.877,.226,.366,1.139,.114);
  fore.drum(seal,0,2.14,0,.718,.393);
  for(const d of [-1,1]){
    fore.drum(pearl,d*.371,2.14,0,.119,.289);
    shell.drum(amber,d*.444,2.14,0,.031,.161);
    fore.drum(silver,d*.291,.883,-.198,1.356,.067,.067,'y')
  }
  const upper=fore.place(bot);enamel(shell,upper,paint);
  tool.box(pearl,0,.74,0,.393,1.36,.333);
  tool.box(amber,0,.481,0,.42,.278,.387);
  tool.drum(seal,0,1.461,0,.541,.28,.224,'y');
  tool.drum(silver,0,1.866,0,.319,.186,.068,'y');
  const lower=tool.place(bot);
  glow.drum(ice,0,1.54,0,.108,.255,.255,'y');
  glow.drum(white,0,2.059,0,.155,.078,.069,'y');
  glow.place(lower,lit);
  const burst=new Parts();
  for(let j=0;j<9;j++){
    const a=j*2.39;
    burst.brace(j%2?white:amber,v(),v(.32*cos(a),.57*sin(a),.24*cos(3*a)),.022)
  }
  const sparks=burst.place(lower,lit);sparks.position.y=2.136;
  return (t,active,done)=>{
    const u=.92*t+x+s,side=x<0?1:0;
    const reach=done?.55:(side?1.162:2.269)+.257*cos(u);
    bot.position.set(x+.818*sin(u*.679),-1.22,s*3.541);
    const lift=done?2.03:1.791+.531*sin(u);
    const angle=Math.atan2(-reach,lift),bend=Math.acos(Math.hypot(reach,lift)/4.28);
    upper.rotation.x=angle+bend;
    lower.position.copy(Y).applyQuaternion(upper.quaternion).multiplyScalar(2.14);
    lower.rotation.x=angle-bend;
    sparks.visible=active&&sin(11*u)>.11;
    sparks.scale.setScalar(.75+.38*cos(t*23+x));sparks.rotation.z=u*4
  }
}

// Surface shadow, highlands, weather, atmospheric rim and industrial paint.
// Corresponding to canyon, ice, jungle, amethyst, desert, basalt and Arka.
const skies=[
  [0x8c313a,0xee7040,0xffc896,0xff955e,0xff6732],
  [0x165db0,0x79caff,0xf3ffff,0x90f5ff,0x3bbffb],
  [0x064858,0x12b56e,0xbdebad,0x6affc0,0x35dc94],
  [0x381563,0x9057ee,0xffbadd,0xe0a2ff,0xc77afd],
  [0xbb6228,0xffba49,0xffefb8,0xffdb78,0xffce42],
  [0x171729,0x522a44,0xff6d15,0xff4629,0xf74651],
  [0x135391,0x359f98,0xa2e2fa,0x84ecff,amber]
].map(row=>row.map(code=>new T.Color(code)));

// The backdrop has one set of vertices per dock. It is fixed in the camera
// frame but repainted when the player selects a new world. Use a dynamic
// parent so the software renderer never reuses the last world's colours.
function horizon(scene){
  const g=new T.RingGeometry(0,1.11,150,68,-PI*.8,PI*1.26),p=g.attributes.position;
  const colors=new T.BufferAttribute(new Float32Array(p.count*3),3);
  const c=new T.Color(),night=new T.Color(0x060e21);
  const globe=new T.Mesh(g,lit),backdrop=new T.Group();
  g.setAttribute('color',colors);
  globe.userData.immovable=true;backdrop.add(globe);scene.add(backdrop);
  function recolor(biome){
    const [sea,land,cloud,rim]=skies[biome],clamp=T.MathUtils.clamp;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),r=Math.hypot(x,y),z=Math.sqrt(Math.max(0,1-r*r));
      if(r>1)c.copy(night).lerp(rim,Math.exp((1-r)*57));
      else{
        const f=sin(15*x+3*sin(8*y))+cos(23*y+4*cos(17*z))+sin(34*z-36*x)+.55*cos(63*y+71*z);
        const w=sin(30*y+9*sin(5*x)+12*z)+.64*cos(61*z+3*x)+.5*cos(98*x-72*y);
        let stratum=clamp(f,0,1),vapor=clamp(w-.71,0,.83);
        if(biome===1)stratum=clamp(1.14-.45*Math.abs(f),0,1);
        if(biome===4)vapor=clamp(.52*sin(43*y+12*x+5*z)+w*.16,0,.8);
        if(biome===5)vapor=clamp(1.4-3.7*Math.abs(f),0,1);
        c.copy(sea).lerp(land,stratum).lerp(cloud,vapor);
        c.multiplyScalar(.32+.49*Math.max(0,x+.41*y));
        c.lerp(rim,Math.pow(r,28)*.82)
      }
      colors.setXYZ(i,c.r,c.g,c.b)
    }
    colors.needsUpdate=true
  }
  function look(cam,aspect){
    const h=64*Math.tan(cam.fov*PI/360);
    globe.position.set(-h*(aspect+.57),h*1.89,-64).applyQuaternion(cam.quaternion).add(cam.position);
    globe.scale.setScalar(1.74*h);globe.quaternion.copy(cam.quaternion)
  }
  return {look,recolor}
}

// A segmented inspection gate rides two trolleys. It advances with actual
// fabrication progress, including on a restored assembly.
function inspection(scene,paint){
  const gate=new T.Group(),chassis=new Parts(),sensors=new Parts(),bars=new Parts();
  for(const s of [-1,1]){
    chassis.box(seal,0,-2.24,4.84*s,.88,.35,1.57);
    chassis.box(silver,0,-.74,5.47*s,.37,2.73,.32);
    bars.box(amber,0,.57,5.47*s,.54,.39,.49);
    sensors.box(white,0,.57,5.73*s,.35,.12,.04)
  }
  const point=a=>v(0,.57+2.58*sin(a),5.47*cos(a));
  for(let i=0;i<18;i++){
    const a=point(PI*i/18),b=point(PI*(i+1)/18);
    chassis.brace(slate,a,b,.088);
    sensors.brace(ice,a.clone().multiplyScalar(.946),b.clone().multiplyScalar(.946),.032);
    if(i%3===0)bars.box(amber,a.x,a.y,a.z,.28,.24,.27)
  }
  chassis.place(gate);sensors.place(gate,lit);enamel(bars,gate,paint);
  scene.add(gate);
  return (active,p)=>{gate.visible=active;gate.position.x=4.51-9.02*p}
}

export function shipyard(scene){
  const earth=horizon(scene);
  const paint=new T.MeshStandardMaterial({roughness:.51,metalness:.14});
  dock(scene,paint);
  const scan=inspection(scene,paint);
  const bots=[welder(scene,-3.94,-1,paint),welder(scene,2.35,-1,paint),
    welder(scene,-2.52,1,paint),welder(scene,4.07,1,paint)];
  const ship=new T.Group(),ghost=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.55});
  const edge=new T.LineBasicMaterial({color:ice,transparent:true,opacity:.61});
  const ships=[];
  scene.add(ship);
  function assemble(i){
    return design(i).map((g,j)=>{
      const part=new T.Mesh(g,j===5?lit:panel),wire=new T.LineSegments(new T.EdgesGeometry(g,25),edge);
      // Shared outlines and an alternate paint layer for the projected view.
      const hologram=g.clone(),colors=hologram.attributes.color;
      for(let k=0;k<colors.count;k++){
        const luma=colors.getX(k)*.2+colors.getY(k)*.6+colors.getZ(k)*.2;
        colors.setXYZ(k,.006+.063*luma,.064+.55*luma,.162+.81*luma)
      }
      part.add(wire);ship.add(part);return {part,wire,g,hologram}
    })
  }
  let last=-1,world=-1;
  function update(time,yard){
    const local=yard.local===true,biome=local?yard.biome:6;
    const done=yard.built>=(local?2:3),index=local?yard.design:Math.min(2,yard.built);
    const p=done?1:yard.progress;
    if(world!==biome){
      earth.recolor(biome);
      paint.color.copy(skies[biome][4]);
      edge.color.set(local?skies[biome][3]:ice);
      world=biome
    }
    scan(local&&yard.assembling&&!done,p);
    if(last!==index){
      if(last>=0)ships[last].forEach(({part})=>part.visible=false);
      ships[index]??=assemble(index);
      last=index
    }
    ship.position.y=.143+.06*sin(time*.93);
    ghost.opacity=.62+.049*sin(3*time);
    ships[index].forEach(({part,wire,g,hologram},i)=>{
      const installed=p>=[.013,.192,.358,.561,.799,.965][i];
      part.visible=true;
      part.material=installed?(i===5?lit:panel):ghost;
      part.geometry=installed?g:hologram;
      wire.visible=!installed
    });
    bots.forEach(work=>work(time,yard.assembling&&!done,done))
  }
  function look(cam,aspect){
    cam.aspect=aspect;cam.fov=32;cam.near=.25;cam.far=150;
    cam.position.set(-.62,.85,.96).setLength(Math.max(13.4,16.35/aspect)/(2*Math.tan(cam.fov*PI/360)));
    cam.lookAt(0,-1.68,0);cam.updateProjectionMatrix();
    earth.look(cam,aspect)
  }
  update(0,{built:0,progress:0,assembling:false});
  return {update,look}
}
