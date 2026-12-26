import {workshops} from './workshop.js';
import {resources} from './resources.js';
import {navigator} from './routes.js';
import {community,speaker} from './community.js';
import {economyKey,restoreEconomy,settle,retrain,ores,capacity,loads} from './economy.js';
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
const shops=[[2.65,24.45],[-15.75,21.1]];
const nodes=[[-2.1,30.8],[9.6,28.4],[-20.2,26.1],[-10.7,26.9]];
const docks=[[[.55,26.2],[2.65,26.7],[4.75,26.2]],[[-17.55,22.46],[-15.75,23.34],[-13.95,22.46]]];
const pits=nodes.map(([x,z],i)=>{
 const [a,b]=shops[Math.floor(i/2)],base=Math.atan2(b-z,a-x);
 return [-1.14,0,1.14].map(offset=>[x+Math.cos(base+offset)*1.78,z+Math.sin(base+offset)*1.78])
});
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
 let data;try{data=localStorage.getItem(economyKey)}catch{}
 const industry=restoreEconomy(data),models=populationModels(scene),stations3d=beacons(scene,sites);
 const plant=workshops(scene,shops),deposits=resources(scene,nodes);
 const life=community(industry,s,inspect);
 const jobs=Array.from({length:3},()=>tag('job',''));
 const industryPower=()=>industry.towns.reduce((a,b)=>a+2*b.level,0);
 let signalMode=false,paused=false,worktime=0,committed=false,expected=loads(industry);
 let siteLevels=industry.towns.map(v=>v.level);
 let focusRobot=-1;

 const pads=stations.map((_,i)=>tag('pad',String(i+1)));
 const marker=tag('bot','');
 const bodies=s.robots.map((_,i)=>{
   const start=docks[local(i)][i%3];
   return {id:i,x:start[0],z:start[1],yaw:0,color:[0x28cab6,0xff8b43,0x679dec,0xb791f0,0xe1bb51,0x4ec2ec][i]}
 });
 const points=sites.map(d=>d.pads.map(p=>surface(p,.35)));
 for(const {hub:[x,z]} of sites)obstacles.push({x,z,r:1.1});
 for(const [x,z] of shops)obstacles.push({x,z,r:1.38});
 for(const [x,z] of nodes)obstacles.push({x,z,r:.9});
 const steer=sites.map(d=>navigator(d.center,obstacles));
 const speed=[1,4,10];let multiplier=0,town=0,progress=0,blend=0,move=0,decision='',open=false,dirty=true;
 let levels=s.towns.map(level),targets=s.turns.map(q=>q.target),bonus=power(s);
 let width=0,height=0,roomX=0,roomY=0,tip='',tipTime=0;
 const view=new T.Quaternion(),xAxis=vec(1,0,0),cameraPos=vec();
 function persist(){try{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem(economyKey,JSON.stringify(industry))}catch{}}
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
   $('liveCount').textContent='전지 '+(industry.towns[0].cells+industry.towns[1].cells);
   $('signals').hidden=!signalMode;$('village').hidden=signalMode||decision==='record';
   $('lifeTab').setAttribute('aria-pressed',String(!signalMode));$('signalTab').setAttribute('aria-pressed',String(signalMode));
   $('freeze').setAttribute('aria-pressed',String(paused));
   $('freeze').setAttribute('aria-label',paused?'계속 관찰':'일시 정지');
   $('freeze').innerHTML='<span class="'+(paused?'playSign':'pauseSign')+'"></span>';
   $('lifeHelp').hidden=signalMode;$('signalHelpText').hidden=!signalMode;
   $('switchTown').hidden=decision==='record';
   if(!signalMode&&open&&decision!=='record')life.update(town,tipTime>0?tip:'');
   for(let i=0;i<2;i++){
     const pc=rate(s.towns[i]);
     tabs[i].innerHTML=villages[i]+' <b>'+(signalMode?(pc===null?'–':pc+'%'):'전지 '+industry.towns[i].cells)+'</b>';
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
   focusRobot=-1;$('archive').hidden=true;panel.scrollTop=0;
   panel.classList.remove('guide');$('instructions').hidden=true;decision='';$('decision').hidden=true;$('actions').hidden=false;dirty=true}
 function inspect(k){
    dismiss();decision='record';$('archive').hidden=false;focusRobot=k<0?-1:town*3+k;
    life.archive(town,k);updatePanel()
 }
 $('history').onclick=()=>inspect(-1);$('returnLive').onclick=dismiss;
 function channel(signal){
    dismiss();signalMode=signal;tipTime=0;updatePanel();tone(550)
 }
 $('lifeTab').onclick=()=>channel(false);$('signalTab').onclick=()=>channel(true);
 $('freeze').onclick=()=>{if(decision)dismiss();paused=!paused;dirty=true};
 $('allowTrade').onclick=()=>{
   industry.trade=!industry.trade;
   message(industry.trade?'부품이 서로 남으면 하나씩 교환합니다.':'교환을 멈췄어요. 각자 두 부품을 모아야 해요.');
   persist();tone(520)
 };
 function observe(i){
   signalMode=false;paused=false;
   reset();dismiss();open=true;town=i;tipTime=0;
   panel.hidden=false;document.body.classList.add('studying');tone(630);updatePanel();
 }
 function close(){
   open=false;signalMode=false;paused=false;dismiss();panel.hidden=true;document.body.classList.remove('studying');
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
 $('connect').onclick=$('link').onclick=()=>{
   s.linked=!s.linked;message(s.linked?(signalMode?'다음부터 세 번 중 두 번은 이웃 마을과 교신해요.':'연결 완료 · 양쪽 교신이 성공하면 마을 간 거래가 열려요.'):'각 마을 안에서만 교신하고 거래합니다.');persist();tone(570)
 };
 function ask(kind){
   decision=kind;$('actions').hidden=true;$('decision').hidden=false;
   const c=$('choices'),q=s.turns[town],name=names[q.receiver];c.replaceChildren();
   button(c,'취소',dismiss);
   if(kind==='send'){
     $('question').textContent='07호가 '+name+'에게 '+stations[q.target]+' 위치를 어떤 빛으로 전할까요?';
     $('question').innerHTML+='<small>'+(s.guided>=3?'고속 충전 활성화 · 직접 교신 '+s.guided+'회 성공':'직접 교신 '+s.guided+'/3회 성공 · 보상은 부스터 충전 속도 +50%')+'</small>';
     lights.forEach((name,i)=>button(c,dot(i)+name,()=>{
       broadcast(s,town,i);paused=false;progress=0;tipTime=0;multiplier=0;dismiss();persist();tone(620+i*165)
     }))
   }else{
     $('question').textContent=name+'의 신호 기억과 숙련도를 초기화할까요? 재고와 누적 실적은 유지돼요.';
     button(c,'교체하기',()=>{
       retrain(industry,successor(s,town));expected=loads(industry);paused=false;progress=0;multiplier=0;dismiss();persist();tone(730);message(name+'의 후속기가 첫 신호를 받았어요.')
     },'primary')
   }
   panel.scrollTop=panel.scrollHeight
 }
 $('transmit').onclick=()=>ask('send');$('handoff').onclick=()=>ask('swap');
 function resolveSignal(){
   const before=s.guided;finish(s);
   levels=s.towns.map(level);targets=s.turns.map(q=>q.target);
   const now=power(s);
   if(open&&signalMode&&now!==bonus){tone(930);message('시설 확장 완료 · 통신 시설 전력 +'+now+' MW')}
   const last=s.towns[town].last;
   if(open&&signalMode&&last.manual){
     tone(last.ok?950:330);
     message(last.ok?(before<3&&s.guided>=3?'고속 충전 활성화! 부스터 충전 속도 +50%':'교신 성공! 07호의 누적 성공 '+s.guided+'회'):'교신 실패 · '+names[last.receiver]+'가 '+stations[last.guess]+'에 도착했어요.')
   }
   bonus=now;dirty=true
 }
 function relayTick(dt){
   progress+=dt/4.8;
   if(progress>=1){progress-=1;resolveSignal();persist()}
   for(const b of bodies){
     const i=local(b.id),d=sites[i],q=s.turns[i],rx=q.receiver===b.id,tx=s.turns[q.cross?1-i:i];
     const sending=b.id===tx.speaker&&!tx.manual;
     const goal=rx?d.pads[q.guess]:b.id===q.observer?d.post:d.watch;
     b.work=steer[i](b,goal,dt)&&rx;b.cargo=b.work&&q.guess===q.target;
     b.mine=b.load=-1;b.light=colours[sending?tx.light:q.light];
     b.exchange=rx||sending?Math.max(0,1-progress*2.1):0
   }
 }
 function workTick(dt){
   const next=worktime+dt/7;
   const out=worktime<.5;
   let arrived=true;
   for(const b of bodies){
     const id=b.id,i=local(id),k=industry.orders[id],node=2*i+k;
     const dest=out?pits[node][id%3]:docks[i][id%3];
     const at=steer[i](b,dest,dt);
     arrived=arrived&&at;
     b.work=out&&at&&expected[id]>0;b.cargo=false;
     b.mine=b.work?node:-1;
     b.load=!out&&!committed&&expected[id]?k:-1;
     b.exchange=committed&&industry.swaps.some(q=>q.a===id||q.b===id)?Math.max(0,1-(worktime-.78)/.22):0;
     b.light=b.color;
     if(at){
       const [x,z]=out?nodes[node]:shops[i];
       b.yaw+=angle(b.yaw,Math.atan2(x-b.x,b.z-z))*Math.min(1,dt*10)
     }
   }
   // Wait at the edge of each phase for real travel. No remote pickup or sale.
   if(!arrived&&!committed&&next>=(out?.42:.78))return;
   worktime=next;
   if(!committed&&worktime>=.78){
     resolveSignal();progress=0;
     settle(industry,{linked:s.linked,signals:s.towns.map(v=>v.last.ok)});
     siteLevels=industry.towns.map(v=>v.level);
     if(open&&industry.events.find(e=>e.town===town)?.stage)tone(890);
     committed=true;persist();dirty=true
   }
   if(worktime>=1){worktime-=1;committed=false;expected=loads(industry)}
 }
 function tick(dt,t,z){
   blend=clamp(blend+(open?dt:-dt)*1.8);
   move+=clamp(town-move,-dt*1.8,dt*1.8);
   if(!paused&&!decision){
     if(tipTime>0){tipTime-=dt;if(tipTime<=0)dirty=true}
     let left=dt*(open?speed[multiplier]:1);
     while(left>1e-7){
       const h=Math.min(.067,left);left-=h;
       if(signalMode)relayTick(h);else workTick(h)
     }
   }
   if(dirty)updatePanel();
   if(open&&signalMode)$('clock').style.transform='scaleX('+progress+')';
   const zoom=mix(z,.41,smooth(0,1,blend));
   const phase=!signalMode&&committed?clamp((worktime-.78)/.22):0;
   const focus=open&&signalMode?s.turns[town].receiver:focusRobot;
   models.update(bodies,t,zoom,focus);stations3d(t,zoom,levels,targets,s.linked);
   plant(t,zoom,siteLevels,industry.towns.map((v,i)=>industry.events[1-i]?.made?Math.sin(phase*Math.PI):0));
   const amounts=industry.nodes.map(n=>n/capacity);
   if(!signalMode&&!committed&&worktime>=.42){
     for(let id=0;id<6;id++)amounts[2*local(id)+industry.orders[id]]-=expected[id]/capacity*smooth(.42,.5,worktime)
   }
   deposits(t,zoom,amounts,bodies,industry.swaps,phase)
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
   const distance=Math.max(18*h/Math.max(roomY,140),19*h/Math.max(roomX,145));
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
   const inTown=open&&blend>.8&&Math.abs(move-town)<.12;
   const viewing=inTown&&signalMode;
   const seen=[];
   jobs.forEach((el,k)=>{
     el.hidden=true;
     if(!inTown||signalMode||focusRobot>=0&&focusRobot!==town*3+k)return;
     const id=town*3+k,b=bodies[id];
     const task=committed?(b.exchange?'교환':industry.events[1-town]?.made?'조립':'대기'):worktime<.5?ores[industry.orders[id]]:b.load>=0?'운반':'복귀';
     const content=speaker(id)+'<b>'+task+'</b>';
     if(el.dataset.msg!==content){el.dataset.msg=content;el.innerHTML=content}
     put(el,models.roots[id].position,Math.min(64,roomY*.098));
     const x=parseFloat(el.style.left),y=parseFloat(el.style.top);
     if(x<45||x>roomX-45||y>roomY-4||y<32||seen.some(a=>Math.abs(x-a[0])<90&&Math.abs(y-a[1])<29))el.hidden=true;
     if(!el.hidden)seen.push([x,y])
   });
   pads.forEach((el,i)=>{if(viewing)put(el,points[town][i],15);else el.hidden=true});
   marker.hidden=true;
   if(viewing){
     const q=s.turns[town],b=bodies[q.receiver];
     put(marker,models.roots[q.receiver].position,b.work?47:26);
     if(b.work)pads[q.guess].hidden=true;
     label(q,b.work)
   }else if(!open&&blend===0&&z<.5){
     let best=16,near=null;
     for(const b of bodies){
       const d=Math.hypot(b.x-player.x,b.z-player.z);
       if(d>=best)continue;
       const v=models.roots[b.id].position.clone().project(cam);
       if(v.z<0||v.z>=1||Math.abs(v.x)>.74||Math.abs(v.y)>.72)continue;
       best=d;near=b
     }
     if(near){
       const id=near.id;
       put(marker,models.roots[id].position,Math.max(22,Math.min(63,h/(best+5))));
       const html=speaker(id)+' '+(committed?'작업장':worktime<.5?ores[industry.orders[id]]+' 채취':'복귀 중');
       if(marker.dataset.msg!==html){marker.dataset.msg=html;marker.innerHTML=html;marker.style.background='#0a2034ee';marker.style.borderColor='#a7dfef99'}
       const y=parseFloat(marker.style.top),x=parseFloat(marker.style.left);
       if(y<60||y>h-96||y<156&&(x<219||x>w-143))marker.hidden=true
     }
   }
 }
 function pick(x,y,cam,w,h,z){
   if(open){
     if(signalMode||decision)return false;
     for(let k=0;k<3;k++){
       const r=jobs[k].getBoundingClientRect(),id=town*3+k;
       const a=models.roots[id].position.clone().project(cam);
       if(!jobs[k].hidden&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom||
          Math.hypot((a.x+1)*w*.5-x,(1-a.y)*h*.5-y)<24){inspect(k);return true}
     }
     return false
   }
   if(z>.96)return false;
   const r=marker.getBoundingClientRect();
   if(!marker.hidden&&x>=r.left-7&&x<=r.right+7&&y>=r.top-7&&y<=r.bottom+7){
     const id=names.findIndex(name=>marker.dataset.msg?.includes(name));
     if(id>=0){observe(local(id));return true}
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
 return {tick,camera,indicators,pick,close,get open(){return open},get bonus(){return bonus+industryPower()},get upgraded(){return s.guided>=3}}
}
