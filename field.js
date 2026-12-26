import * as T from './three.js';
import {ground,up,pos,Y,vec,mix,smooth,clamp,proj,R} from './world.js';
import {populationModels} from './inhabitants.js';
import {beacons} from './beacons.js';
import {colours,names,villages,thresholds,level,rate,power,interpretation,broadcast,successor,finish,key,restore} from './language.js';
import {$,tone,button} from './hud.js';

const sites=[
 {hub:[-2,27],pads:[[0,22],[8,24],[4,31]],watch:[.2,27.1],post:[2.3,29.5],center:[3,26.5]},
 {hub:[-18,24],pads:[[-19,19],[-13,23],[-18,29]],watch:[-16,24.4],post:[-15.5,26.7],center:[-16.5,24.5]}
];
const hex=n=>'#'+colours[n].toString(16).padStart(6,'0');
const lights=['민트','금빛','보라'];
const dot=n=>'<i class="spark" style="--signal:'+hex(n)+'"></i>';
const stations=['①','②','③'];
const surface=([x,z],h=0)=>pos(x,z,h+ground(x,z));
const local=id=>Math.floor(id/3);
function tag(cls,html){
 const element=document.createElement('div');element.className='signalTag '+cls;
 element.innerHTML=html;$('indicators').appendChild(element);return element
}
function angle(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
export function society(scene,obstacles,reset){
 let raw;try{raw=localStorage.getItem(key)}catch{}
 const s=restore(raw),panel=$('lab'),tabs=[$('lakeTab'),$('pineTab')];
 const models=populationModels(scene),stations3d=beacons(scene,sites);
 const pads=stations.map((_,i)=>tag('pad',String(i+1)));
 const marker=tag('bot','');
 const bodies=s.robots.map((_,i)=>{
   const site=sites[local(i)],start=[site.pads[2],site.watch,site.post][i%3];
   return {id:i,x:start[0],z:start[1],yaw:0,color:[0x28cab6,0xff8b43,0x679dec,0xb791f0,0xe1bb51,0x4ec2ec][i]}
 });
 const points=sites.map(d=>d.pads.map(p=>surface(p,.35)));
 for(const {hub:[x,z]} of sites)obstacles.push({x,z,r:1.1});
 const speed=[1,4,10];let multiplier=0,town=0,progress=0,blend=0,move=0,decision='',open=false,dirty=true;
 let levels=s.towns.map(level),targets=s.turns.map(q=>q.target),bonus=power(s);
 let width=0,height=0,roomX=0,roomY=0,tip='',tipTime=0;
 const view=new T.Quaternion(),xAxis=vec(1,0,0),cameraPos=vec();
 function persist(){try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
 function message(str){tip=str;tipTime=4;dirty=true}
 function label(q,outcome=false){
   const success=q.target===q.guess;
   const html=dot(q.light)+names[q.receiver]+(outcome?' '+stations[q.guess]+(success?' ✓':' ×'):'');
   if(marker.dataset.msg===html)return;
   marker.dataset.msg=html;marker.innerHTML=html;
   marker.style.borderColor=hex(q.light);
   marker.style.background=outcome?(success?'#054d49f2':'#76313af5'):'#071426d9'
 }
 function updatePanel(){
   const v=s.towns[town],q=s.turns[town],b=s.robots[q.receiver];
   $('liveCount').textContent='성공 '+(s.towns[0].hits+s.towns[1].hits);
   for(let i=0;i<2;i++){
     const pc=rate(s.towns[i]);
     tabs[i].innerHTML=villages[i]+' <b>'+(pc===null?'–':pc+'%')+'</b>';
     tabs[i].classList.toggle('selected',town===i);tabs[i].setAttribute('aria-pressed',''+(town===i))
   }
   $('pace').textContent=speed[multiplier]+'×';
   $('report').innerHTML=(q.manual?'07호':names[q.speaker])+' '+dot(q.light)+' → '+names[q.receiver];
   $('clock').style.background=hex(q.light);
   $('phaseLabel').textContent=stations[q.target]+' 충전소 호출';
   const recent=[...Array(12-v.recent.length).fill(null),...v.recent];
   $('recent').innerHTML='<span>최근</span>'+recent.map(x=>'<i class="'+(x===null?'':x?'win':'miss')+'"></i>').join('')+
     '<b>'+v.recent.filter(Boolean).length+'/'+v.recent.length+'</b>';
   $('recent').setAttribute('aria-label','최근 '+v.recent.length+'회 중 '+v.recent.filter(Boolean).length+'회 성공');
   const lvl=level(v);
   $('growth').textContent=['기지','중계탑','발전소','통신소'][lvl]+' · '+(lvl===3?'+9 MW':v.hits+'/'+thresholds[lvl+1]+' 성공');
   $('who').textContent=names[q.receiver]+' '+b.gen+'세대 · 신호 해석';
   $('lexicon').innerHTML=lights.map((name,i)=>{
    const n=interpretation(b,i);
    return '<div style="--signal:'+hex(i)+'">'+dot(i)+name+' <b>'+(n<0?'?':stations[n])+'</b></div>'
   }).join('');
   $('explain').textContent=tipTime>0?tip:!v.last?'빛을 보고 어느 충전소로 갈지 배우는 중이에요.':
      '직전 '+(v.last.manual?'직접 교신':v.last.cross?'마을 간 교신':'마을 교신')+' · '+lights[v.last.light]+' → '+stations[v.last.guess]+
      (v.last.ok?' 도착 성공':' 실패 (목표 '+stations[v.last.target]+')');
   $('watch').setAttribute('aria-pressed',String(s.observe));$('link').setAttribute('aria-pressed',String(s.linked));
   $('watch').textContent=s.observe?'관찰 켬':'관찰 끔';$('link').textContent=s.linked?'연결 중':'마을 연결';
   $('transmit').disabled=q.manual;$('transmit').textContent=q.manual?'송신 완료':'직접 교신';
   label(q);
   pads.forEach((el,i)=>el.classList.toggle('active',i===q.target));
   dirty=false;
 }
 function dismiss(){
   panel.classList.remove('guide');$('instructions').hidden=true;decision='';$('decision').hidden=true;$('actions').hidden=false;dirty=true}
 function observe(i){
   reset();dismiss();open=true;town=i;tipTime=0;
   panel.hidden=false;document.body.classList.add('studying');tone(630);updatePanel();
 }
 function close(){
   open=false;dismiss();panel.hidden=true;document.body.classList.remove('studying');
   reset();persist()
 }
 $('signalHelp').onclick=()=>{
   if(decision==='guide'){dismiss();return}
   dismiss();decision='guide';panel.classList.add('guide');$('instructions').hidden=false;panel.scrollTop=0
 };
 $('backToLab').onclick=dismiss;
 $('radio').onclick=()=>observe(town);$('labClose').onclick=close;
 tabs.forEach((b,i)=>b.onclick=()=>{dismiss();town=i;tipTime=0;tone(480);dirty=true});
 $('pace').onclick=()=>{multiplier=(multiplier+1)%speed.length;dirty=true};
 $('watch').onclick=()=>{
   s.observe=!s.observe;message(s.observe?'세 번째 로봇도 성공과 실패를 지켜보고 배워요.':'이제 직접 주고받은 신호만 배워요.');persist()
 };
 $('link').onclick=()=>{
   s.linked=!s.linked;message(s.linked?'다음부터 세 번 중 두 번은 이웃 마을과 교신해요.':'다음 교신부터 각 마을이 따로 배워요.');persist();tone(570)
 };
 function ask(kind){
   decision=kind;$('actions').hidden=true;$('decision').hidden=false;
   const c=$('choices'),q=s.turns[town],name=names[q.receiver];c.replaceChildren();
   button(c,'취소',dismiss);
   if(kind==='send'){
     $('question').textContent='07호가 '+name+'에게 '+stations[q.target]+' 위치를 어떤 빛으로 전할까요?';
     $('question').innerHTML+='<small>'+(s.guided>=3?'고속 충전 활성화 · 직접 교신 '+s.guided+'회 성공':'직접 교신 '+s.guided+'/3회 성공 · 보상은 부스터 충전 속도 +50%')+'</small>';
     lights.forEach((name,i)=>button(c,dot(i)+name,()=>{
       broadcast(s,town,i);progress=0;tipTime=0;multiplier=0;dismiss();persist();tone(620+i*165)
     }))
   }else{
     $('question').textContent=name+'의 기억만 초기화하고 새 로봇으로 교체할까요?';
     button(c,'교체하기',()=>{
       successor(s,town);progress=0;multiplier=0;dismiss();persist();tone(730);message(name+'의 후속기가 첫 신호를 받았어요.')
     },'primary')
   }
   panel.scrollTop=panel.scrollHeight
 }
 $('transmit').onclick=()=>ask('send');$('handoff').onclick=()=>ask('swap');
 function tick(dt,t,z){
   blend=clamp(blend+(open?dt:-dt)*1.8);
   move+=clamp(town-move,-dt*1.8,dt*1.8);
   if(tipTime>0){tipTime-=dt;if(tipTime<=0)dirty=true}
   if(!decision){
     progress+=dt*(open?speed[multiplier]:1)/4.8;
     if(progress>=1){
       progress-=1;const before=s.guided;finish(s);
       levels=s.towns.map(level);targets=s.turns.map(q=>q.target);
       const now=power(s);
       if(open&&now!==bonus){tone(930);message('시설 확장 완료 · 도시 전력 +'+now+' MW')}
       const last=s.towns[town].last;
       if(open&&last.manual){
         tone(last.ok?950:330);
         message(last.ok?(before<3&&s.guided>=3?'고속 충전 활성화! 부스터 충전 속도 +50%':'교신 성공! 07호의 누적 성공 '+s.guided+'회'):'교신 실패 · '+names[last.receiver]+'가 '+stations[last.guess]+'에 도착했어요.')
       }
       bonus=now;dirty=true;persist();
     }
   }
   if(dirty)updatePanel();
   if(open)$('clock').style.transform='scaleX('+progress+')';
   const zoom=mix(z,.46,smooth(0,1,blend));
   for(const b of bodies){
     const i=local(b.id),d=sites[i],q=s.turns[i],rx=q.receiver===b.id,tx=s.turns[q.cross?1-i:i];
     const sending=b.id===tx.speaker&&!tx.manual;
     const goal=rx?d.pads[q.guess]:b.id===q.observer?d.post:d.watch;
     // Stay on the eastern side of each mast while approaching the outer pads.
     let [x,cz]=goal;
     if((b.z-d.hub[1])*(cz-d.hub[1])<0&&b.x<d.hub[0]+1.65&&x<d.hub[0]+1.65)x=d.hub[0]+2.5;
     if(Math.abs(b.z-d.hub[1])<1.55)x=Math.max(x,d.hub[0]+1.75);
     const dx=x-b.x,dz=cz-b.z,l=Math.hypot(dx,dz);
     b.work=l<.24&&rx;b.cargo=b.work&&q.guess===q.target;
     b.light=colours[sending?tx.light:q.light];
     b.exchange=rx||sending?Math.max(0,1-(progress%1)*2.1):0;
     if(!decision&&l>.01){
       const v=dt*(open?speed[multiplier]:1),k=Math.min(1,v*Math.min(3.9/l,6));
       b.x+=dx*k;b.z+=dz*k;b.yaw+=angle(b.yaw,Math.atan2(dx,-dz))*Math.min(1,v*10)
     }
   }
   const focus=open?s.turns[town].receiver:-1;
   models.update(bodies,t,zoom,focus);stations3d(t,zoom,levels,targets,s.linked);
 }
 function camera(cam,w,h){
   if(blend<=0){if(cam.view?.enabled)cam.clearViewOffset();return}
   if(open){
    const r=panel.getBoundingClientRect(),vertical=h>=w;
    width=vertical?0:w-r.x+5;height=vertical?h-r.y+5:0
   }
   const p=smooth(0,1,blend),slide=smooth(0,1,move);
   const x=mix(sites[0].center[0],sites[1].center[0],slide),z=mix(sites[0].center[1],sites[1].center[1],slide);
   roomX=w-width;roomY=h-height;
   const distance=Math.max(16.9*h/Math.max(roomY,140),16.8*h/Math.max(roomX,145));
   view.setFromUnitVectors(Y,up(x,z)).multiply(new T.Quaternion().setFromAxisAngle(xAxis,-.96));
   cameraPos.set(0,0,distance).applyQuaternion(view).add(pos(x,z,ground(x,z)+1.05));
   cam.quaternion.slerp(view,p);cam.position.lerp(cameraPos,p);
   if(p<1){
     const floor=R+Math.max(0,ground(...proj(cam.position.clone().normalize())))+2;
     if(cam.position.length()<floor)cam.position.setLength(floor)
   }
   cam.fov=mix(cam.fov,53,p);cam.near=mix(cam.near,.22,p);
   cam.setViewOffset(w,h,width*p*.5,height*p*.5,w,h);
 }
 function indicators(cam,w,h,z,player){
   function put(el,v,off){
    const a=v.clone().project(cam),x=(a.x+1)*w/2,y=(1-a.y)*h/2-off;
    el.hidden=a.z<0||a.z>1||x<15||x>w-15||y<20||y>h-20;
    el.style.left=x+'px';el.style.top=y+'px'
   }
   const viewing=open&&blend>.7&&Math.abs(move-town)<.15;
   pads.forEach((el,i)=>{if(viewing)put(el,points[town][i],15);else el.hidden=true});
   marker.hidden=true;
   if(viewing){
     const q=s.turns[town],b=bodies[q.receiver];
     put(marker,models.roots[q.receiver].position,b.work?47:26);
     if(b.work)pads[q.guess].hidden=true;
     label(q,b.work)
   }else if(!open&&blend===0&&z<.5){
     const q=s.turns[Math.hypot(player.x+16,player.z-25)<9?1:0];
     const b=bodies[q.receiver];
     if(Math.hypot(b.x-player.x,b.z-player.z)<18){
       put(marker,models.roots[b.id].position,25);
       label(q,false);
       const y=parseFloat(marker.style.top);
       const x=parseFloat(marker.style.left);
       if(y<62||y>h-85||y<155&&(x<218||x>w-147))marker.hidden=true
     }
   }
 }
 function pick(x,y,cam,w,h,z){
   if(z>.96)return false;
   const r=marker.getBoundingClientRect();
   if(!marker.hidden&&x>=r.left-7&&x<=r.right+7&&y>=r.top-7&&y<=r.bottom+7){
     const i=s.turns.findIndex(q=>marker.dataset.msg?.includes(names[q.receiver]));
     if(i>=0){observe(i);return true}
   }
   for(const b of bodies){
    const a=models.roots[b.id].position.clone().project(cam);
    if(a.z>=0&&a.z<1&&Math.hypot((a.x+1)*w*.5-x,(1-a.y)*h*.5-y)<(z<.45?29:17)){
      observe(local(b.id));return true
    }
   }
   return false
 }
 window.addEventListener('pagehide',persist);
 return {tick,camera,indicators,pick,close,get open(){return open},get bonus(){return bonus},get upgraded(){return s.guided>=3}}
}
