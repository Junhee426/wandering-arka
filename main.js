import * as T from './three.js';
import {makeWorld,vec,Y,ground,pos,up,proj,PI,R,clamp,smooth,mix} from './world.js?v=05';
import {makeCity} from './city.js';
import {makeSpace} from './space.js';
import {player,relay} from './gameplay.js?v=02';
import {society} from './living.js?v=090';
import {plots} from './growth.js?v=070';
import {controls} from './controls.js?v=070';
import {$,tone,toast,button,mark,icon,mapDraw,mapPlayer} from './hud.js';

const distantSky={giant:{position:new T.Vector3(),scale:new T.Vector3()},moon:{visible:false}};
let previousScene;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,1,.11,8000),canvas=$('game');
const opts={antialias:true,powerPreference:'high-performance',alpha:false};
const gl=canvas.getContext('webgl2',opts);
const renderer=gl?new T.WebGLRenderer({canvas,context:gl,...opts}):(await import('./software.js')).software(canvas);
renderer.setClearColor(0x07182b);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
let W,H,ar,scale;
function resize(){
 W=innerWidth;H=innerHeight;ar=W/H;cam.aspect=ar;
 scale=Math.min(devicePixelRatio||1,2,Math.sqrt(1850000/(W*H)));
 renderer.setPixelRatio(scale);renderer.setSize(W,H,false);cam.updateProjectionMatrix()
}
resize();addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{last=performance.now()});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('load').classList.remove('out');$('loading').textContent='그래픽 연결을 복원하고 있어요'});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
const sun=new T.DirectionalLight(0xffdda3,2.54);sun.target.position.set(0,R,0);sun.position.set(-77,R+78,42);sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-72,right:72,top:72,bottom:-72,near:2,far:234});sun.shadow.bias=-.00019;sun.shadow.normalBias=.071;
sun.shadow.camera.updateProjectionMatrix();
const hemi=new T.HemisphereLight(0xe6edff,0x77659d,1.65);
const rimLight=new T.DirectionalLight(0x8acaff,.55);rimLight.position.set(1,.25,-.94);
scene.add(sun,sun.target,hemi,rimLight);
const obstacles=[],world=makeWorld(scene,obstacles,plots.flat()),district=new T.Group();scene.add(district);district.userData.immovable=true;
const city=makeCity({group:district,pos,up,ground,obstacles});
for(const obj of scene.children) if(obj.isMesh||obj.isGroup) obj.userData.immovable=true;
const robot=player(scene,obstacles),space=makeSpace(scene),satellites=relay(scene);
function cast(){renderer.invalidate?.();district.children.forEach(o=>{if(o.material?.isMeshStandardMaterial&&!o.material.transparent){o.castShadow=o.receiveShadow=true}});renderer.shadowMap.needsUpdate=true}
cast();
const saveKey='wandering.world.arka.1';
let record={built:[-1,-1,-1,-1,-1],station:false,signal:false,samples:0};
try{
 const old=JSON.parse(localStorage.getItem(saveKey));
 if(old&&old.built?.length===5&&old.built.every(i=>[-1,0,1,2].includes(i)))Object.assign(record,old)
}catch{}
record.built.forEach((j,i)=>{if(j>=0)city.build(i,j)});cast();
function save(){try{localStorage.setItem(saveKey,JSON.stringify(record))}catch{}}
let z=0,goal=0,changing=false,mode=-1,t=0,last=performance.now(),fly=0,trip=0,phase=0,sel=-1,type=0;
let panX=0,panY=0,orbitX=0,orbitY=0,spaceX=0,spaceY=0;
let inGame=true;
const station=pos(21,2,5.1),step=pos(21,2,1.1),spot={x:-37,z:78};
const signalPos=pos(spot.x,spot.z,Math.max(.2,ground(spot.x,spot.z))+4),homepos=pos(14,-15,13);
const nav=['bot','city','globe','orbit'].map((name,i)=>button($('dock'),icon(name)+'<span>'+['로봇','도시','행성','우주'][i]+'</span>',()=>zoomTo(i,true),'',['로봇 시점','도시 시점','행성 시점','우주 시점'][i]));
function zoomTo(v,stationary=false,anchor){
 if(culture.open)return stationary?undefined:culture.lens.zoomTo(v,anchor);
 goal=clamp(v,0,3);changing=stationary;
 if(stationary){
  tone(390+v*65);
  if(v===1)panX=panY=0;
  if(v===2)orbitX=orbitY=0;
  if(v===3)spaceX=spaceY=0;
  if(v===0&&mode===0){robot.yaw=stationDist()>36?.10:Math.atan2(21-robot.x,robot.z-2);robot.tilt=0}
 }
 if(goal>.5)robot.v.multiplyScalar(.65);
}
function pan(dx,dy){
 if(culture.open)return culture.lens.pan(dx,dy);
 if(z<.54){
  robot.yaw-=dx*.005;robot.tilt=clamp(robot.tilt+dy*.004,-.24,.65);
 }else if(z<1.5){
  const k=2*Math.tan(cam.fov*PI/360)*cam.position.distanceTo(pos(8,-7,1))/H;
  panX=clamp(panX-dx*k,-47,48);panY=clamp(panY-dy*k*1.16,-44,48);
 }else if(z<2.59){orbitX-=dx*3.6/H;orbitY=clamp(orbitY-dy*3.6/H,-1.52,1.52)}
 else{spaceX=clamp(spaceX-dx*2.3,-370,370);spaceY=clamp(spaceY+dy*2.3,-250,250)}
}
function pause(){
 if(culture.open){culture.close();return}
 if($('tips').open)return;
 ctl.reset();$('tips').showModal();inGame=false;
}
$('tips').onclose=()=>{inGame=true;last=performance.now()};
$('help').onclick=pause;$('resume').onclick=$('close').onclick=()=>$('tips').close();
$('home').onclick=()=>{robot.go(0,36,.10);panX=panY=orbitX=orbitY=spaceX=spaceY=0;zoomTo(0);$('tips').close();toast('호숫가 언덕으로 돌아왔어요')};
$('map').onclick=()=>zoomTo(1,true);
function stationDist(){return Math.hypot(robot.x-21,robot.z-2)}
function land(){
 if(!record.station){
  record.station=true;save();tone(890);toast('호숫가 역 도착  ·  도시에서 빈 부지를 골라 보세요',3200);refresh()
 }
}
function scan(){
 if(mode!==0||culture.open)return;
 robot.scan();tone(860);
 if(stationDist()<6)land();
 if(!record.station){
  robot.yaw=Math.atan2(21-robot.x,robot.z-2);robot.tilt=0;
  toast('역 방향으로 정렬했어요  ·  '+Math.ceil(stationDist())+' m');
 }else toast('가까운 신호  ·  '+(record.signal?'얼음 위성':'남쪽 해역'))
}
function boost(){if(!culture.open&&mode===0){if(robot.boost())tone(220);else if(!robot.hot)toast('부스터 충전 중')}}
$('scan').onclick=scan;$('boost').onclick=boost;
function tap(x,y){
 if(culture.pick(x,y,cam,W,H,z)||culture.open)return;
 if(mode===0&&target&&target.style.display!=='none'){
  const r=target.getBoundingClientRect();
  if(Math.hypot(x-r.x-r.width*.5,y-r.y-r.height*.5)<44)autoTravel=true;
 }
 if(mode===3&&phase===0){
  let q=space.moon.position.clone().project(cam);
  if(Math.hypot(x-W*(q.x+1)/2,y-H*(1-q.y)/2)<Math.max(36,H*.13))flight()
 }
}
const ctl=controls({zoomTo,getZoom:()=>culture.open?culture.lens.zoom:goal,isObserving:()=>culture.open,pan,scan,boost,pause,tap});
let autoTravel=false;
const culture=society(scene,obstacles,()=>{ctl.reset();autoTravel=false},record);
const preview=new T.Group();scene.add(preview);
const hologram=new T.MeshBasicMaterial({color:0x51ffd0,opacity:.5,transparent:true,depthWrite:false});
const wire=new T.LineBasicMaterial({color:0xc5fff0,transparent:true,opacity:.95});
const types=['주택','발전소','온실'];
function plan(i){
 sel=i;tone(500);
 for(const mesh of preview.children)mesh.geometry.dispose();preview.clear();
 const d=city.lots[sel];alignPreview(d);
 function block(g,h){const m=new T.Mesh(g,hologram);m.position.y=h;preview.add(m);const lines=new T.LineSegments(new T.EdgesGeometry(g),wire);lines.position.y=h;preview.add(lines)}
 if(type===0){block(new T.BoxGeometry(4.6,4,4.6),2);block(new T.BoxGeometry(3,1.5,3),4.75)}
 if(type===1)block(new T.BoxGeometry(5,.32,4).rotateX(.25),1.2);
 if(type===2)block(new T.SphereGeometry(2.65,10,8,0,2*PI,0,PI*.5),.18);
 buildUI()
}
function alignPreview(d){preview.position.copy(pos(d.x,d.z,1));preview.quaternion.setFromUnitVectors(Y,up(d.x,d.z))}
function finishBuild(){
 if(sel<0)return;
 if(city.build(sel,type)){
  cast();record.built[sel]=type;save();tone(930);
  toast(types[type]+' 완공  ·  '+['주민 64명 증가','전력 18 MW 증가','식량 생산 12 증가'][type])
 }
 sel=-1;refresh()
}
let pins=[],target,charge,percent,mainAction;
function put(el,v,off=0,test=false){
 const a=v.clone().project(cam);
 const hide=a.z>1||a.z<0||Math.abs(a.x)>1.08||Math.abs(a.y)>1.08||(test&&cam.position.clone().sub(v).dot(v)<0);
 el.style.display=hide?'none':'flex';
 if(hide)return;
 const edge=el.classList.contains('pin')?20:Math.min(W*.24,el===target?40:56);
 el.style.left=clamp((a.x+1)*W*.5,edge,W-edge)+'px';el.style.top=clamp((1-a.y)*H*.5+off,22,H-22)+'px'
}
function buildUI(){
 $('goal').textContent=goalText();
 $('prompt').replaceChildren();mainAction=null;
 if(mode===0)return;
 if(mode===1){
  pins.forEach(({el,i})=>el.classList.toggle('active',sel===i));
  if(sel<0)return;
  const tray=document.createElement('div');tray.className='buildPanel';$('prompt').append(tray);
  button(tray,icon('close'),()=>{sel=-1;buildUI()},'no','건설 취소');
  types.forEach((label,i)=>button(tray,icon(['house','bolt','leaf'][i])+label,()=>{type=i;plan(sel)},type===i?'sel':''));
  button(tray,icon('ok'),finishBuild,'yes','건설 확정');return
 }
 if(mode===2)mainAction=button($('prompt'),record.signal?icon('orbit')+'항로 보기':icon('scan')+'신호 조사',record.signal?()=>zoomTo(3,true):signal,'cta');
 if(mode===3){
  if(!phase&&culture.samples&&culture.accepting)button($('prompt'),icon('crystal')+'표본 연구',()=>culture.research(),'cta sample');
  mainAction=button($('prompt'),icon('ship')+'탐사 출발',flight,'cta')
 }
}
function signal(){
 if(record.signal){zoomTo(3,true);return}
 record.signal=true;save();tone(730);orbitX=orbitY=0;
 toast('신호 발신지 발견  ·  얼음 위성',2800);refresh()
}
function flight(){
 if(phase===0){phase=1;trip=0;tone(470);toast('탐사선 07  ·  얼음 위성으로 출발');refresh()}
 else if(phase===2){phase=3;trip=0;tone(710);toast('얼음 표본 확보  ·  아르카로 귀환');refresh()}
}
function travel(dt){
 if(phase===1||phase===3){
  trip=clamp(trip+dt/8);
  fly=phase===1?smooth(0,1,trip):1-smooth(0,1,trip);
  if(trip>=1){
   if(phase===1){phase=2;tone(780);toast('얼음 위성 도착  ·  표본을 채취하세요')}
   else{phase=0;record.samples++;save();tone(980);toast('탐사 완료  ·  얼음 결정 +1',3000)}
   refresh()
  }
 }
}
function goalText(){
 if(mode===0)return !record.station?'호숫가 역으로 이동':record.built.includes(-1)?'도시에서 시설 건설':'행성으로 이동';
 if(mode===1)return sel>=0?'시설 선택 후 ✓로 건설':record.built.includes(-1)?'＋ 부지를 선택해 건설':'호숫가 지구 완성';
 if(mode===2)return record.signal?'얼음 위성 항로 확인':'남쪽 해역의 신호 조사';
 return ['얼음 위성 탐사','얼음 위성으로 이동 중','표본 채취 후 귀환','아르카로 귀환 중'][phase]
}
$('mission').onclick=()=>{
 if(mode===0&&!record.station){autoTravel=!autoTravel;toast(autoTravel?'역으로 자동 이동  ·  조이스틱으로 해제':'자동 이동 중지');return}
 if(mode===1&&record.built.includes(-1)){if(sel===-1){panX=panY=0;plan(record.built.indexOf(-1))}else finishBuild();return}
 if(mode===2){signal();return}
 if(mode===3){flight();return}
 zoomTo(mode+1,true)
};
function refresh(){
 $('marks').replaceChildren();pins=[];target=null;mainAction=null;
 document.body.dataset.mode=''+mode;
 nav.forEach((d,i)=>{d.classList.toggle('on',i===mode);d.setAttribute('aria-pressed',String(i===mode))});
 const count=i=>record.built.filter(j=>j===i).length;
 const pop=2486+64*count(0),power=42+18*count(1),food=12*count(2);
 let status='';
 if(mode===0){
  status=icon('power')+'<b><i id="bar"></i></b><span id="pct">100%</span>';
  target=mark('<span class="gem"></span><span id="dist"></span>',()=>{},'tag');target.id='target'
 }else if(mode===1||mode===2){
  status='<span class="short">'+icon(mode===1?'city':'globe')+(mode===1?'호숫가 도시':'아르카')+'</span><span>'+icon('people')+pop.toLocaleString('en-US')+'</span><span class="teal">'+icon('bolt')+'<span id="networkPower" data-base="'+power+'">+'+(power+culture.bonus)+' MW</span></span>'+(food?'<span>'+icon('leaf')+'+'+food+'</span>':'');
  if(mode===1)city.lots.forEach(({x,z},i)=>{
    if(record.built[i]===-1)pins.push({el:mark('+',()=>plan(i),'pin','빈 부지 '+(i+1)),v:pos(x,z,2.25),i})
  });
  else {
   pins.push({el:mark('호숫가 도시',()=>zoomTo(1,true),'tag line'),v:homepos,off:-24});
   pins.push({el:mark(record.signal?'발신지 확인':'<span class="gem"></span>미확인 신호',signal,'tag line'),v:signalPos,off:-17});
  }
 }else{
  status=icon('orbit')+'항로 설정 <span class="teal">'+icon('crystal')+'<span id="sampleCount">'+culture.samples+'</span></span>';
  pins.push({el:mark('아르카',()=>zoomTo(2,true)),v:vec(0,-187,0),off:18});
  pins.push({el:mark('얼음 위성',flight,'tag active'),v:vec(1870,671,-150),off:-10})
 }
 $('status').innerHTML=status;
 charge=$('bar');percent=$('pct');$('goal').textContent=goalText();
 buildUI()
}
function hud(){
 culture.indicators(cam,W,H,z,robot);
 if(culture.open){preview.visible=false;return}
 const output=$('networkPower');
 if(output){
   const str='+'+(Number(output.dataset.base)+culture.bonus)+' MW';
   if(output.textContent!==str)output.textContent=str
 }
 preview.visible=mode===1&&sel>=0;
 if(mode===0){
  $('status').classList.toggle('quick',culture.upgraded);
  charge.style.width=Math.round(robot.charge*100)+'%';percent.textContent=charge.style.width;
  $('boost').classList.toggle('hot',robot.hot);$('scan').classList.toggle('hot',robot.scanning);
  if(!record.station){put(target,station,-7,stationDist()>55);$('dist').textContent=Math.round(stationDist())+' m'}
  else target.style.display='none';
  mapPlayer(robot.x,robot.z,robot.yaw)
 }
 for(const p of pins)put(p.el,p.v,p.off||0,mode===2);
 if(mode===3&&mainAction){
  if($('sampleCount').textContent!==String(culture.samples)||!!$('prompt').querySelector('.sample')!==Boolean(!phase&&culture.samples&&culture.accepting))refresh();
  let s=phase===0?'탐사 출발':phase===2?'채취 후 귀환':(phase===1?'항해 중 ':'귀환 중 ')+Math.round(trip*100)+'%';
  if(mainAction.textContent!==s)mainAction.innerHTML=icon('ship')+s;
  mainAction.disabled=phase===1||phase===3
 }
}
const axes=new T.Quaternion(),ident=new T.Quaternion(),X=vec(1,0,0),Z=vec(0,0,1);
function camera(){
 cam.far=8000;cam.up.copy(Y);
 const cityBlend=smooth(0,1,z),planetBlend=smooth(1,2,z),spaceBlend=smooth(2,3,z);
 const portrait=clamp((1.2-ar)/.73);
 const hFov=53+portrait*20;
 const cfov=54+portrait*27, pfov=53+portrait*29,sfov=41+portrait*34;
 cam.fov=mix(mix(mix(hFov,cfov,cityBlend),pfov,planetBlend),sfov,spaceBlend);
 const tang=Math.tan(cam.fov*PI/360);
 const roof=R+robot.h+.85;
 const home=robot.n.clone().multiplyScalar(roof+1.36);
 const districtFocus=pos(8+panX,-6+panY,2.5);
 const focus=home.lerp(districtFocus,cityBlend);
 if(z<1){
  const turn=new T.Quaternion().setFromUnitVectors(robot.n,districtFocus.clone().normalize());
  const lift=42*smooth(60,180,Math.hypot(robot.x,robot.z))*Math.sin(PI*cityBlend);
  focus.copy(robot.n).applyQuaternion(new T.Quaternion().slerp(turn,cityBlend)).multiplyScalar(R+mix(robot.h+2.21,2.5,cityBlend)+lift)
 }
 const start=6.96+portrait*.4,cd=mix(ar>1.83?72:81,77,portrait)*Math.max(1,.77/Math.max(.37,ar));
 const pd=R*Math.sqrt(1+1/Math.pow(.796*tang*Math.min(1,ar),2));
 const sd=Math.max(2250,1395/(tang*ar));
 let d;
 if(z<=1)d=start*Math.pow(cd/start,z);
 else if(z<=2)d=cd*Math.pow((pd-R)/cd,z-1);
 else d=pd*Math.pow(sd/pd,z-2)-R;
 let pitch=mix(.272+robot.tilt,1.02,cityBlend);
 pitch=mix(pitch,PI/2,planetBlend);pitch=mix(pitch,0,spaceBlend);
 axes.setFromUnitVectors(Y,robot.n).slerp(ident,cityBlend);
 axes.multiply(new T.Quaternion().setFromAxisAngle(Y,-robot.yaw*(1-cityBlend)));
 axes.multiply(new T.Quaternion().setFromAxisAngle(X,-pitch));
 cam.quaternion.copy(axes);
 cam.position.copy(focus).lerp(vec(0,0,0),planetBlend).addScaledVector(Z.clone().applyQuaternion(cam.quaternion),d+R*planetBlend);
 if(planetBlend>0){
  let f=planetBlend*(1-spaceBlend);
  let q=new T.Quaternion().setFromAxisAngle(Z,-orbitX*f).multiply(new T.Quaternion().setFromAxisAngle(X,-orbitY*f));
  cam.quaternion.premultiply(q);cam.position.applyQuaternion(q)
 }
 cam.position.addScaledVector(vec(800+spaceX,320+spaceY,0),spaceBlend);
 cam.near=mix(.095,1.5,cityBlend)+planetBlend*7;
 if(z<1){
  const floor=R+Math.max(0,ground(...proj(cam.position.clone().normalize())))+1.25+cam.near;
  if(cam.position.length()<floor){cam.position.setLength(floor);cam.up.copy(Y).applyQuaternion(axes);cam.lookAt(focus)}
 }
 culture.camera(cam,W,H);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 if(culture.stage)return;
 world(t,cam,culture.zoom,robot.n);
 satellites(t,culture.orbital?0:culture.zoom,cam);
 space.update(t,cam,smooth(2,3,culture.zoom),fly);
}
function smartDrive(){
 if(culture.open)return [0,0];
 let [a,b]=ctl.read();
 if(z>.55||goal>.65){autoTravel=false;return [0,0]}
 if(Math.hypot(a,b)>.09)autoTravel=false;
 if(!autoTravel)return [a,b];
 const x=robot.x,sz=robot.z;
 let dest=sz>27?[6,26]:sz>20?[13.4,19.7]:sz>13?[17.7,13]:sz>8?[19.8,7.4]:[21,2];
 const q=Math.atan2(dest[0]-x,sz-dest[1]),d=q-robot.yaw;
 robot.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*.05;
 return [Math.sin(d),-Math.cos(d)]
}
let frames=0,cost=0;
function loop(now){
 let elapsed=Math.max(0,(now-last)*.001),dt=Math.min(gl ? .09 : .155,elapsed);last=now;
 if(!inGame||document.hidden)return;
 t+=dt;
 const maxStep=changing?dt*1.72:1;
 z+=clamp((goal-z)*(1-Math.exp(-dt*(changing?6.4:13))),-maxStep,maxStep);if(Math.abs(goal-z)<.00055)z=goal;
 let next=z<.55?0:z<1.51?1:z<2.61?2:3;
 if(next!==mode){
  if(mode===0){ctl.resetStick();autoTravel=false}
  mode=next;sel=-1;refresh()
 }
 robot.quickCharge=culture.upgraded;
 robot.update(dt,t,smartDrive(),z);
 if(stationDist()<4.1){autoTravel=false;land()}
 travel(Math.min(.4,elapsed));city.update(t);culture.tick(Math.min(.28,elapsed),t,z);camera();hud();
 const stage=culture.stage,visibleScene=stage||scene;
 if(visibleScene!==previousScene){renderer.invalidate?.();renderer.shadowMap.needsUpdate=true;previousScene=visibleScene}
 if(gl)renderer.render(visibleScene,cam);
 else renderer.render(visibleScene,cam,stage?distantSky:space,stage?2:culture.zoom,t);
 if(!frames){$('load').classList.add('out');$('load').setAttribute('aria-hidden','true')}
 frames++;if(frames>10&&frames<71)cost+=elapsed;
 if(frames===71&&cost>2.1&&scale>1){scale=Math.max(1,scale*.7);renderer.setPixelRatio(scale)}
}
mapDraw();renderer.setAnimationLoop(loop);
const options=new URLSearchParams(location.search),viewName=options.get('view');
if(viewName==='research')culture.research(options.get('speed')==='10');
if(viewName==='community')culture.community();
if(viewName==='civilization')culture.civilization(options.get('speed')==='10');
if(viewName==='space'||viewName==='frontier')culture.explore(Number(options.get('speed')),viewName==='frontier');
