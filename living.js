import {expedition} from './voyage.js?v=0100';
import {observatory} from './voyage-view.js?v=0100';
import {league,extraPower,knows,townName} from './league.js?v=070';
import {institute,researchPower,samples} from './research.js';
import {discoveryArt} from './discovery-art.js';
import {observer} from './observer.js';
import {freight} from './freight.js';
import {precincts} from './precinct.js';
import {relays} from './relays.js';
import {exchangeView} from './exchange.js?v=070';
import {atlas} from './atlas.js?v=070';
import * as T from './three.js';
import {ground,up,pos,Y,vec,mix,smooth,clamp,proj,R} from './world.js?v=03';
import {populationModels} from './v02/inhabitants.js?v=022';
import {beacons} from './beacons.js';
import {colours,names,villages,thresholds,level,rate,power,interpretation,groups,local,key,legacyKey,restore} from './v02/language.js?v=022';
import {colony,sites,activities,lights} from './colonists.js?v=070';
import {enableGrowth,advance,output as districtPower,plots,plans,kidNames} from './growth.js?v=070';
import {lineage,duties} from './lineage.js?v=070';
import {frontier} from './frontier.js';
import {frontier as territory,plots as clearings} from './ridge.js';
import {homesteads} from './homestead.js';
import {commons} from './commons.js';
import {roles} from './settlements.js';
import {friendships} from './links.js';
import {nodes,shops} from './valley.js?v=05';
import {resources} from './cargo.js';
import {workshops} from './workshop.js';
import {capacity,economyKey,ores,partNames,specialty} from './economy.js';
import {chronicle} from './chronicle.js';
import {$,tone,button} from './hud.js';

const hex=n=>'#'+colours[n].toString(16).padStart(6,'0');

const dot=n=>'<i class="spark" style="--signal:'+hex(n)+'"></i>';
const stations=['①','②','③'];
const surface=([x,z],h=0)=>pos(x,z,h+ground(x,z));

function tag(cls,html){
 const element=document.createElement('div');element.className='signalTag '+cls;
 element.innerHTML=html;$('indicators').appendChild(element);return element
}

export function society(scene,obstacles,reset,record){
 const saveKey='wandering.world.arka.living.100';
 let raw,legacy,oldTrade,first;
 try{
   const saved=localStorage.getItem(saveKey);
   first=!saved;legacy=localStorage.getItem(legacyKey);
   raw=saved??localStorage.getItem('wandering.world.arka.living.90')??localStorage.getItem('wandering.world.arka.living.80')??localStorage.getItem('wandering.world.arka.living.70')??localStorage.getItem('wandering.world.arka.living.60')??localStorage.getItem('wandering.world.arka.living.51')??localStorage.getItem('wandering.world.arka.living.5')??localStorage.getItem('wandering.world.arka.living.4')??localStorage.getItem(key)??legacy;
   oldTrade=localStorage.getItem(economyKey)
 }catch{}
 const s=restore(raw),panel=$('lab'),tabs=[$('lakeTab'),$('pineTab')];
 if(first&&legacy&&raw!==legacy){
   const old=restore(legacy);
   s.guided=Math.max(s.guided,old.guided);
   for(let i=0;i<2;i++)s.towns[i].hits=Math.max(s.towns[i].hits,old.towns[i].hits)
 }
 const lens=observer(panel),art=discoveryArt(scene);
 const models=populationModels(scene),stations3d=beacons(scene,sites);
 const pads=stations.map((_,i)=>tag('pad',String(i+1)));
 const marker=tag('bot','');
 const goalTag=tag('goal','');
 // Protect all future sites in the residents' route graph. The rover only
 // collides with lots that have actually broken ground.
 const reservations=plots.flat().map(([x,z])=>({x,z,r:1.69}));
 const start=obstacles.length;
 obstacles.push(...reservations);
 const nav=territory(obstacles);
 obstacles.splice(start,reservations.length);
 const sim=colony(s,nav,oldTrade),bodies=sim.bots;
 if(!s.life.districtPaths){
   for(const b of bodies){
     const pad=sites[local(b.id)].pads[0];
     if(!nav.route(b.x,b.z,...pad).length&&Math.hypot(b.x-pad[0],b.z-pad[1])>.1){
       [b.x,b.z]=pad
     }
     if(b.path.length)b.path=nav.route(b.x,b.z,...b.end)
   }
   s.life.districtPaths=true
 }
 const e=s.industry,life=chronicle(s,choose);
 const towns=enableGrowth(e),family=lineage(e,s);
 const social=commons(s,sim,choose,persist),pioneers=sim.pioneers.data;
 const homes=homesteads(scene,clearings),relations=friendships(scene,sim.pioneers.ties);
 let peopleMode=false,yaw=0,civilMode=false,spaceMode=false;
 const network=league(s),l=s.league;
 const trip=expedition(s);
 const voyage=observatory(s,trip,held=>{history=held;panel.scrollTop=0;updatePanel()},persist);
 const labs=institute(s,knows,(i,title)=>{
   if(open&&civilMode){
     board.report(townName(l,i)+' · '+title+' 개발');
     if(board.focus===i)tone(1040)
   }
 });
 const board=exchangeView(s,held=>{history=held;updatePanel()},()=>{bonus=output();persist()},i=>{town=i;community()},labs,record);
 const map=atlas(l,board,Array.from({length:4},()=>tag('harbor','')),s);
 const convoys=freight(scene),factories=precincts(scene,obstacles),orbit=relays(scene);
 const isOrbit=()=>civilMode&&open&&board.orbit;
 const locationTag=tag('village','');
 const city=frontier(scene,towns,obstacles,bodies,nodes);
 const banner=tag('site',''),apprentice=tag('site','');
 let cityMode=false,spread=0,frameCity=0,detailZoom=0;
 const population=()=>20+trip.frontier.totals.workers+towns[0].children.length+towns[1].children.length+(l.towns[2]?.workers||0)+(l.towns[3]?.workers||0);
 function census(){const label=population()+'대';if($('liveCount').textContent!==label)$('liveCount').textContent=label}
 census();
 const plant=workshops(scene,shops),deposits=resources(scene,nodes);
 const labels=[tag('ore','구리'),tag('rock','규석'),tag('shop','작업장')];
 const output=()=>(s.voyage.power?12:0)+researchPower(s)+extraPower(l)+power(s)+pioneers.camps.reduce((n,c)=>n+(c?.level||0)*2,0)+districtPower(towns[0])+districtPower(towns[1])+e.towns.reduce((n,t)=>n+t.level*2,0);
 const renderBots=bodies.map(b=>({id:b.id,x:b.x,z:b.z,yaw:b.yaw}));
 let townView=false,follow=false,paused=false,history=false,chosen=[0,3],clock=0,refreshTime=0,lastWrite=0;
 let panX=3,panZ=26.5,approach=0,frameStep=0;
 const track=()=>chosen[town];
 const trailBuffer=new T.BufferGeometry(),trailXYZ=new T.BufferAttribute(new Float32Array(3*128),3);
 trailBuffer.setAttribute('position',trailXYZ);
 const line=new T.Line(trailBuffer,new T.LineBasicMaterial({color:0xa0ffe0,transparent:true,opacity:.86,depthWrite:false}));
 line.frustumCulled=false;scene.add(line);
 function plot(b){
   let n=0,x=b.x,z=b.z;
   const add=(u,v)=>{const pt=pos(u,v,ground(u,v)+.25);trailXYZ.setXYZ(n++,pt.x,pt.y,pt.z)};
   add(x,z);
   for(const [u,v] of b.path){
     const steps=Math.ceil(Math.hypot(u-x,v-z)/.65);
     for(let k=1;k<=steps&&n<128;k++)add(mix(x,u,k/steps),mix(z,v,k/steps));
     x=u;z=v
   }
   trailXYZ.needsUpdate=true;trailBuffer.setDrawRange(0,n)
 }
 const points=sites.map(d=>d.pads.map(p=>surface(p,.35)));

 const speed=[1,4,10,20,40];let multiplier=0,town=0,progress=0,blend=0,move=0,decision='',open=false,dirty=true;
 let levels=s.towns.map(level),targets=s.turns.map(q=>q.target),bonus=output();
 let width=0,height=0,roomX=0,roomY=0,tip='',tipTime=0;
 const view=new T.Quaternion(),xAxis=vec(1,0,0),cameraPos=vec();
 function persist(){
   lastWrite=s.life.time;
   try{localStorage.setItem(saveKey,JSON.stringify(s))}
   catch{$('liveCount').textContent='저장 불가'}
 }
 function message(str){tip=str;tipTime=4;dirty=true}
 function label(q,outcome=false){
   const success=q.target===q.guess;
   const html=dot(q.light)+names[q.receiver]+(outcome?' '+stations[q.guess]+(success?' ✓':' ×'):'');
   if(marker.dataset.msg===html)return;
   marker.dataset.msg=html;marker.innerHTML=html;
   marker.style.borderColor=hex(q.light);
   marker.style.background=outcome?(success?'#054d49f2':'#76313af5'):'#071426d9'
 }
 const buttons=Array.from({length:10},(_,k)=>{
   const el=button($('roster'),'<span></span><i><span></span></i>',()=>choose(groups[town][k]));
   return el
 });
 function destination(b){
   if(b.state==='outfit')return '본마을 작업장';
   if(Object.hasOwn(roles,b.state))return clearings[pioneers.camps[local(b.id)].plot].name;
   if(b.state==='build'||b.state==='install')return '공사 현장';
   if(b.state==='seek'||b.state==='drill')return ores[b.mine%2]+' 광맥';
   if(b.state==='deliver')return '마을 작업장';
   if(b.state==='explore'||b.state==='rest')return nav.spots[local(b.id)][b.goal]?.name||'주변 조사';
   if(b.state==='watch')return '관측 지점';
   if(b.state==='signal')return '마을 중계탑';
   if(b.state==='solar')return '태양광으로 복구 중';
   return (b.goal+1)+'번 충전소'
 }
 function choose(id){
   spaceMode=civilMode=peopleMode=false;cityMode=false;town=local(id);chosen[town]=id;townView=false;follow=true;history=false;
   dismiss();panel.scrollTop=0;tone(540);updatePanel()
 }
 function personal(){
   const id=track(),b=bodies[id],r=s.robots[id],n=b.memory.filter(Boolean).length;
   buttons.forEach((el,j)=>{
     const i=groups[town][j],a=bodies[i],pct=Math.ceil(a.energy);
     el.firstChild.textContent=names[i];el.dataset.role=specialty(e.workers[i]);
     el.setAttribute('aria-pressed',String(i===id));
     el.setAttribute('aria-label',names[i]+' '+activities[a.state]+' '+pct+'%');
     el.classList.toggle('low',a.energy<30);el.classList.toggle('plug',a.state==='charging');
     el.lastChild.firstChild.style.width=pct+'%';
   });
   $('subject').textContent=names[id]+' · '+r.gen+'세대';
   $('state').textContent=activities[b.state];
   $('battery').textContent=Math.ceil(b.energy)+'%';
   $('battery').parentElement.style.color=b.energy<30?'#ffad78':'var(--mint)';
   const dest=destination(b);
   life.personal(id);
   const info={outfit:'건설 전지 받기',pioneer:'건설 전지 2개 운반',construct:'세 대가 모여 마을 건설',relieve:'관리자 교대',keeper:'충전소 관리',replenish:'현지에서 충전',build:b.reason,install:b.reason,seek:b.reason,drill:partNames[b.mine%2]+' 재료 채취',deliver:ores[b.load]+' '+b.units+'개 운반',return:'귀환 여유 확보',charging:'완충 후 탐사',explore:b.memory[b.goal]?'다시 조사':'미탐사 지역',
       signal:'동료에게 위치 전달',watch:s.observe?'교신 결과 학습':'관찰 학습 꺼짐',
       solar:'비상 전력',rest:'다음 활동 선택',courier:b.path.length?'빛을 따라 이동':'도착 · 결과 확인'};
   $('intent').textContent=dest+' · '+info[b.state];
   $('discovered').textContent='탐사지 '+n+'/8';
   $('lessons').textContent='신호 학습 '+r.seen+'회';
   $('recentNote').textContent='최근  ·  '+b.notes[0];
   if(history){
     social.memory(id);
     $('memoryTitle').textContent=names[id]+'의 기억 · 완충 '+b.charges+'회';
     $('known').innerHTML=nav.spots[town].map(({name},i)=>{
       const m=b.memory[i];return m?'<div>'+name+'<b>'+m.count+'회</b></div>':'<div class="unknown">미탐사</div>'
     }).join('');
     $('personalLex').innerHTML=lights.map((name,k)=>dot(k)+name+' '+(stations[interpretation(r,k)]||'?')).map(str=>'<span>'+str+'</span>').join('');
     $('diary').replaceChildren(...b.notes.map(note=>{const el=document.createElement('li');el.textContent=note;return el}))
   }
 }
 function updatePanel(){
   const v=s.towns[town],q=s.turns[town],b=s.robots[q.receiver];
   const signals=!spaceMode&&!civilMode&&!peopleMode&&!cityMode&&!townView&&!follow;
   $('civilTab').setAttribute('aria-pressed',String(civilMode));
   $('civil').hidden=!civilMode;$('villageSwitch').hidden=civilMode||spaceMode;
   $('spaceTab').setAttribute('aria-pressed',String(spaceMode));
   $('journey').hidden=!spaceMode;
   if(spaceMode)voyage.render(history);
   if(civilMode)board.render();
   $('socialTab').setAttribute('aria-pressed',String(peopleMode));
   $('social').hidden=!peopleMode;
   if(peopleMode&&!history)social.display(town);
   $('cityTab').setAttribute('aria-pressed',String(cityMode));
   $('expansion').hidden=!cityMode||history;$('cityJournal').hidden=!cityMode||!history;
   if(cityMode&&!history)family.display(town);
   $('townTab').setAttribute('aria-pressed',String(townView));
   $('townLife').hidden=!townView||history;$('ledger').hidden=!townView||!history;
   if(townView&&!history)life.update(town);
   $('fleetTab').setAttribute('aria-pressed',String(follow));$('signalTab').setAttribute('aria-pressed',String(signals));
   panel.classList.toggle('survey',history);
   $('residents').hidden=!follow||history;$('memory').hidden=!follow||!history;$('signals').hidden=!signals;
   $('journal').setAttribute('aria-expanded',String(history));
   if(follow)personal();
   for(let i=0;i<2;i++){
     const pc=rate(s.towns[i]);
     tabs[i].innerHTML=villages[i]+' <b>'+(cityMode?(10+towns[i].children.length)+'대':peopleMode?(pioneers.camps[i]?.level?'정착':pioneers.teams[i]?'개척단':'탐사'):follow||townView?'10대':pc===null?'–':pc+'%')+'</b>';
     tabs[i].classList.toggle('selected',town===i);tabs[i].setAttribute('aria-pressed',''+(town===i))
   }
   const viewingPast=spaceMode&&voyage.browsing;
   $('pause').hidden=history||!!decision||viewingPast;
   $('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-pressed',String(paused));
   $('pause').setAttribute('aria-label',paused?'시간 재개':'시간 정지');
   $('pace').disabled=history||!!decision||viewingPast;
   $('pace').textContent=viewingPast?'기록':history||decision?'정지':speed[multiplier]+'×';
   if(!signals){dirty=false;return}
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
   reset();lens.reset();dismiss();spaceMode=civilMode=peopleMode=false;open=true;town=i;tipTime=0;history=false;townView=false;follow=false;cityMode=true;family.reset();panel.scrollTop=0;
   panel.hidden=false;document.body.classList.add('studying');tone(630);updatePanel();
 }
 function close(){
   lens.reset();multiplier=0;open=false;spaceMode=civilMode=peopleMode=false;paused=false;history=false;cityMode=false;dismiss();panel.hidden=true;document.body.classList.remove('studying');
   reset();persist()
 }
 function community(){
   if(!open)observe(town);
   dismiss();spaceMode=false;civilMode=false;peopleMode=true;cityMode=townView=follow=history=false;social.reset();updatePanel()
 }
 function civilization(fast=false){
   if(fast===true)multiplier=2;
   if(!open)observe(town);
   dismiss();spaceMode=false;civilMode=true;peopleMode=cityMode=townView=follow=history=false;
   board.reset();map.reset();panel.scrollTop=0;updatePanel()
 }
 const availableLab=()=>l.towns.findIndex((v,i)=>v&&!s.research.towns[i].ice);
 function research(fast=false){
   civilization(fast);
   board.research(samples(s,record)?Math.max(0,availableLab()):0)
 }
 function explore(pace,view){
   if(!open)observe(town);
   if(speed.includes(pace))multiplier=speed.indexOf(pace);
   dismiss();spaceMode=true;civilMode=peopleMode=cityMode=townView=follow=history=false;
   voyage.select(view==='frontier'?4:view==='galaxy'?5:0,0)
 }
 function pan(dx,dy){
   if(spaceMode&&voyage.galactic)voyage.rotate(dx,dy);
   else lens.pan(dx,dy)
 }
 $('observerHome').addEventListener('click',()=>{if(spaceMode&&voyage.galactic)voyage.resetView()});
 $('spaceTab').onclick=explore;
 $('civilTab').onclick=civilization;
 $('socialTab').onclick=$('backSocial').onclick=community;
 function detail(page,id){
   if(!peopleMode)community();
   history=true;social.show(page,town,id);updatePanel()
 }
 $('friends').onclick=()=>detail('friends',social.best(town));
 $('annals').onclick=()=>detail('log',-1);
 $('bestFriend').onclick=()=>detail('friends',track());
 $('cityTab').onclick=()=>{dismiss();spaceMode=civilMode=peopleMode=false;cityMode=true;townView=false;follow=false;history=false;panel.scrollTop=0;updatePanel()};
 $('cityHistory').onclick=()=>{history=true;panel.scrollTop=0;family.journal(town);$('chronicle').scrollTop=0;updatePanel()};
 $('journalClose').onclick=$('cityTab').onclick;
 $('townTab').onclick=()=>{dismiss();spaceMode=civilMode=peopleMode=false;cityMode=false;townView=true;follow=false;history=false;panel.scrollTop=0;updatePanel()};
 $('backTown').onclick=$('townTab').onclick;
 for(const id of ['archive','division'])$(id).onclick=()=>{
   history=true;panel.scrollTop=0;life[id](town);updatePanel()
 };
 $('pause').onclick=()=>{paused=!paused;updatePanel()};
 $('trackJob').onclick=()=>{
   const ids=groups[town],active=ids.map(i=>bodies[i]);
   const target=active.find(b=>b.state==='build'||b.state==='install')||active.find(b=>b.state==='deliver')||active.find(b=>b.mine>=0)||active.find(b=>b.state==='explore');
   choose(target?.id??track())
 };
 $('allowTrade').onclick=()=>{e.trade=!e.trade;persist();tone(490);updatePanel()};
 $('connect').onclick=()=>{$('link').onclick();updatePanel()};
 $('fleetTab').onclick=()=>choose(track());
 $('signalTab').onclick=()=>{dismiss();spaceMode=civilMode=peopleMode=false;cityMode=false;townView=false;follow=false;history=false;panel.scrollTop=0;tipTime=0;updatePanel()};
 $('journal').onclick=()=>{history=true;panel.scrollTop=0;updatePanel()};
 $('backFleet').onclick=()=>choose(track());
 $('signalHelp').onclick=()=>{
   if(decision==='guide'){dismiss();return}
   dismiss();decision='guide';dirty=true;panel.classList.add('guide');$('instructions').hidden=false;panel.scrollTop=0
 };
 $('backToLab').onclick=()=>{dismiss();panel.scrollTop=0};
 $('radio').onclick=civilization;$('labClose').onclick=close;
 tabs.forEach((b,i)=>b.onclick=()=>{dismiss();social.reset();family.reset();town=i;tipTime=0;tone(480);dirty=true});
 $('pace').onclick=()=>{multiplier=(multiplier+1)%speed.length;dirty=true};
 $('watch').onclick=()=>{
   s.observe=!s.observe;message(s.observe?'세 번째 로봇도 성공과 실패를 지켜보고 배워요.':'이제 직접 주고받은 신호만 배워요.');persist()
 };
 $('link').onclick=()=>{
   s.linked=!s.linked;message(s.linked?'다음부터 세 번 중 두 번은 이웃 마을과 교신해요.':'다음 교신부터 각 마을이 따로 배워요.');persist();tone(570)
 };
 function ask(kind){
   decision=kind;dirty=true;$('actions').hidden=true;$('decision').hidden=false;
   const c=$('choices'),q=s.turns[town],name=names[q.receiver];c.replaceChildren();
   button(c,'취소',dismiss);
   if(kind==='send'){
     $('question').textContent='07호가 '+name+'에게 '+stations[q.target]+' 위치를 어떤 빛으로 전할까요?';
     $('question').innerHTML+='<small>'+(s.guided>=3?'고속 충전 활성화 · 직접 교신 '+s.guided+'회 성공':'직접 교신 '+s.guided+'/3회 성공 · 보상은 부스터 충전 속도 +50%')+'</small>';
     lights.forEach((name,i)=>button(c,dot(i)+name,()=>{
       sim.command(town,i);progress=0;tipTime=0;multiplier=0;dismiss();persist();tone(620+i*165)
     }))
   }else{
     $('question').textContent=name+'의 탐사·신호 기억과 숙련도, 거래 관계를 초기화할까요? 재고와 누적 생산량은 남습니다.';
     button(c,'교체하기',()=>{
       sim.turnover(town);progress=0;multiplier=0;dismiss();persist();tone(730);message(name+'의 후속기가 첫 신호를 받았어요.')
     },'primary')
   }
   panel.scrollTop=panel.scrollHeight
 }
 $('transmit').onclick=()=>ask('send');$('handoff').onclick=()=>ask('swap');
 function tick(dt,t,z){
   blend=clamp(blend+(open?dt:-dt)*1.8);
   move+=clamp(town-move,-dt*1.8,dt*1.8);
   if(tipTime>0){tipTime-=dt;if(tipTime<=0)dirty=true}
   frameStep=dt;
   refreshTime+=dt;
   const archive=open&&spaceMode&&voyage.browsing;
   if(archive&&!history&&!decision&&voyage.advance(dt))dirty=true;
   if(!decision&&!history&&!paused&&!archive){
     clock+=dt*(open?speed[multiplier]:1);
     while(clock>=.1){
       clock-=.1;
       const before=s.guided;
       const ready=city.step(s.life.elapsed<2.2,.1);
       const completed=sim.step(ready);
       if(completed){advance(e);city.sync()}
       const count=l.beacons,headcount=population();
       network.step();labs.step();
       const launches=s.voyage.yard.launches;
       trip.step();
       if(open&&spaceMode&&launches!==s.voyage.yard.launches)tone(850);
       if(open&&civilMode&&count<6&&count!==l.beacons)tone(1280);
       if(headcount!==population()||completed)census();
       if(!completed)continue;
       persist();
       if(open&&cityMode){
         if(towns[town].children.at(-1)?.born===e.round)tone(1175);
         else if(towns[town].buildings.at(-1)?.day===e.round)tone(880)
       }
       levels=s.towns.map(level);targets=s.turns.map(q=>q.target);
       const now=output();
       if(open&&!spaceMode&&!civilMode&&!peopleMode&&!cityMode&&!follow&&!townView&&now!==bonus){tone(930);message('시설 확장 완료 · 도시 전력 +'+now+' MW')}
       const last=s.towns[town].last;
       if(open&&!spaceMode&&!civilMode&&!peopleMode&&!cityMode&&!follow&&!townView&&last.manual){
         tone(last.ok?950:330);
         message(last.ok?(before<3&&s.guided>=3?'고속 충전 활성화! 부스터 충전 속도 +50%':'교신 성공! 누적 성공 '+s.guided+'회'):'교신 실패 · '+names[last.receiver]+' → '+stations[last.guess]+' 도착')
       }
       bonus=now;dirty=true;
     }
     bonus=output();
     if(s.life.time-lastWrite>7)persist();
   }
   const district=towns[town];
   spread+=clamp(Math.min(1,(district.buildings.length+Number(!!district.project))/3)-spread,-dt*.55,dt*.55);
   frameCity+=clamp(Number(cityMode&&open)-frameCity,-dt*2,dt*2);
   progress=clamp(s.life.elapsed/4.8);
   if(open&&(dirty||(follow||townView||cityMode||peopleMode||civilMode||spaceMode)&&!history&&refreshTime>.21)){updatePanel();refreshTime=0}
   if(open&&!spaceMode&&!civilMode&&!peopleMode&&!cityMode&&!follow&&!townView)$('clock').style.transform='scaleX('+progress+')';
   const zoom=detailZoom=isOrbit()?2:mix(z,.46,smooth(0,1,blend));
   const overview=open&&civilMode&&!board.orbit&&board.focus<0;
   factories(l.time,zoom,l);art(t,zoom,s);convoys(t,zoom,l,overview,board.focus);orbit(t,zoom,l,isOrbit());
   sim.display();
   const fade=1-Math.exp(-dt*18);
   for(const b of bodies){
     const r=renderBots[b.id];
     r.x=mix(r.x,b.x,fade);r.z=mix(r.z,b.z,fade);
     r.yaw+=Math.atan2(Math.sin(b.yaw-r.yaw),Math.cos(b.yaw-r.yaw))*fade;
     r.load=b.load;r.mine=b.state==='drill'?b.mine:-1;r.work=b.work;r.cargo=b.cargo;r.light=b.light;r.energy=b.energy;r.state=b.state;r.exchange=b.exchange;
   }
   const target=peopleMode?social.camera(town):null;
   const focus=target?target.focus:open&&!spaceMode&&!civilMode&&!peopleMode&&!cityMode&&!townView?(follow?track():s.turns[town].receiver):-1;
   line.visible=open&&follow&&bodies[focus].path.length>0;
   if(line.visible)plot(bodies[focus]);
   models.update(renderBots,t,zoom,focus);stations3d(t,zoom,levels,targets,s.linked);
   plant(t,zoom,e.towns.map(v=>v.level),sim.glow);
   const phase=s.life.elapsed<2.2?s.life.elapsed/2.2:0;
   deposits(t,zoom,e.nodes.map(n=>n/capacity),renderBots,e.swaps,phase);
   homes(t,zoom,pioneers.camps);
   relations(renderBots,open&&peopleMode&&!target?social.group:[],t);
   const selected=cityMode&&open?family.index(town):-1;
   city.update(t,zoom,progress,selected<0?-1:town*7+selected);
   if(cityMode&&open)family.progress(town,city.rendered[town].project);
 }
 function camera(cam,w,h){
   if(blend<=0){if(cam.view?.enabled)cam.clearViewOffset();return}
   if(open){
    const r=panel.getBoundingClientRect(),vertical=h>=w||lens.folded;
    width=vertical?0:w-r.x+5;height=vertical?h-r.y+5:0
   }
   const p=smooth(0,1,blend);
   if(open&&spaceMode){
     roomX=w-width;roomY=h-height;
     voyage.camera(cam,w,h,roomX,roomY,paused||history||decision?0:frameStep,speed[multiplier]);
     lens.apply(cam,w,h,1,frameStep,'space'+voyage.index);return
   }
   if(open&&civilMode){
     roomX=w-width;roomY=h-height;
     map.look(cam,w,h,roomX,roomY,frameStep,p);
     lens.apply(cam,w,h,p,frameStep,'civil'+board.focus+board.orbit+board.science);
     return
   }
   const active=renderBots[track()],k=1-Math.exp(-frameStep*7);
   const region=peopleMode?social.camera(town):null;
   const center=region?.xy||sites[town].center;
   yaw=mix(yaw,region?.yaw||0,k);
   panX=mix(panX,follow?active.x:center[0],k);
   panZ=mix(panZ,follow?active.z:center[1],k);
   approach=mix(approach,follow?1:region?1.04:townView||peopleMode?-.32:0,k);
   const fc=smooth(0,1,frameCity),slide=smooth(0,1,move);
   const x=mix(panX,mix(4+7*spread,-16.6-1.4*spread,slide),fc);
   const z=mix(panZ,mix(27.4,25.1,slide),fc);
   roomX=w-width;roomY=h-height;
   const distance=mix(mix(1,.66,approach)*Math.max(16.9*h/Math.max(roomY,140),16.8*h/Math.max(roomX,145)),
     Math.max((19+9*spread)*h/Math.max(roomY,140),(20+12*spread)*h/Math.max(roomX,145)),fc);
   view.setFromUnitVectors(Y,up(x,z)).multiply(new T.Quaternion().setFromAxisAngle(Y,yaw)).multiply(new T.Quaternion().setFromAxisAngle(xAxis,mix(-.96-.21*approach,-1.13,fc)));
   cameraPos.set(0,0,distance).applyQuaternion(view).add(pos(x,z,ground(x,z)+1.05));
   cam.quaternion.slerp(view,p);cam.position.lerp(cameraPos,p);
   if(p<1){
     const floor=R+Math.max(0,ground(...proj(cam.position.clone().normalize())))+2;
     if(cam.position.length()<floor)cam.position.setLength(floor)
   }
   cam.fov=mix(cam.fov,53,p);cam.near=mix(cam.near,.22,p);
   cam.setViewOffset(w,h,width*p*.5,height*p*.5,w,h);
   lens.apply(cam,w,h,p,frameStep,[town,peopleMode,cityMode,townView,follow?track():-1].join('/'));
 }
 function indicators(cam,w,h,z,player){
   function put(el,v,off){
    const a=v.clone().project(cam),x=(a.x+1)*w/2,y=(1-a.y)*h/2-off;
    el.hidden=a.z<0||a.z>1||x<15||x>w-15||y<20||y>h-20;
    el.style.left=x+'px';el.style.top=y+'px'
   }
   const viewing=open&&blend>.7&&Math.abs(move-town)<.15;
   voyage.mark(cam,spaceMode&&open,w,h,roomX,roomY);
   map.mark(cam,civilMode&&open&&blend>.75,w,h,roomX,roomY);
   locationTag.hidden=true;
   if(viewing&&peopleMode){
     const focus=social.camera(town),camp=pioneers.camps[town];
     if(focus&&camp){
       const agent=focus.focus;
       if(agent>=0){
         locationTag.textContent=names[agent]+' · '+activities[bodies[agent].state];
         put(locationTag,models.roots[agent].position,32)
       }else{
         locationTag.textContent=clearings[camp.plot].name+' · '+Math.floor(100*camp.progress)+'%';
         put(locationTag,surface(focus.xy,2.2),4)
       }
       const rect=locationTag.getBoundingClientRect();
       if(rect.left<3||rect.top<3||rect.right>roomX-3||rect.bottom>roomY-3)locationTag.hidden=true
     }
   }
   banner.hidden=apprentice.hidden=true;
   if(viewing&&cityMode&&frameCity>.89){
     const t=towns[town],p=city.rendered[town].project,b=p||t.buildings.at(-1);
     const j=family.index(town),worker=bodies.find(b=>local(b.id)===town&&['build','install'].includes(b.state));
     let ax=-200,ay=-200;
     if(b){
       const type=b.type==='robot'?'fab':b.type;
       const lift={fab:3.8,habitat:5.6,solar:3,spire:9.6,school:4.7,depot:5.2}[type];
       const h=b.type==='robot'?lift:1.6+(lift-1.6)*(p?p.progress:1);
       const txt=p?plans[p.type].name+' <b>'+Math.floor(100*p.progress)+'%</b>':plans[b.type].name;
       if(banner.dataset.msg!==txt){banner.dataset.msg=txt;banner.innerHTML=txt}
       put(banner,surface(plots[town][b.slot],h),12);
       ax=clamp(parseFloat(banner.style.left),65,roomX-65);
       ay=clamp(parseFloat(banner.style.top),36,roomY-10);
       banner.style.left=ax+'px';banner.style.top=ay+'px';
     }
     if(j<0&&worker){
       apprentice.textContent=names[worker.id]+' · '+activities[worker.state];apprentice.dataset.msg='';
       put(apprentice,models.roots[worker.id].position,20);
       const x=parseFloat(apprentice.style.left),y=parseFloat(apprentice.style.top);
       if(Math.abs(x-ax)<114&&Math.abs(y-ay)<32||x<52||x>roomX-52||y>roomY-8)apprentice.hidden=true
     }
     if(j>=0){
       const text=kidNames[town][j]+' <b>'+duties[t.children[j].job]+'</b>';
       if(apprentice.dataset.msg!==text){apprentice.dataset.msg=text;apprentice.innerHTML=text}
       put(apprentice,city.roots[town*7+j].position,22);
       const x=clamp(parseFloat(apprentice.style.left),55,roomX-55),y=clamp(parseFloat(apprentice.style.top),35,roomY-10);
       apprentice.style.left=x+'px';apprentice.style.top=y+'px';
       if(Math.abs(x-ax)<116&&Math.abs(y-ay)<33)banner.hidden=true
     }
   }
   goalTag.hidden=true;
   pads.forEach((el,i)=>{if(viewing&&!spaceMode&&!civilMode&&!peopleMode&&!cityMode&&!follow&&!townView)put(el,points[town][i],15);else el.hidden=true});
   marker.hidden=true;
   labels.forEach(el=>el.hidden=true);
   if(viewing&&townView){
     labels.forEach((el,i)=>{
       const pt=i<2?nodes[2*town+i]:shops[town];
       el.textContent=i<2?ores[i]+' '+e.nodes[2*town+i]:'작업장';
       put(el,surface(pt,i<2?1.5:2),6);
       const r=el.getBoundingClientRect();
       if(r.left<3||r.top<3||r.right>roomX-3||r.bottom>roomY-3)el.hidden=true
     });
   }else if(viewing&&follow){
     const id=track(),b=bodies[id];
     marker.classList.add('track');marker.style.cssText='';marker.dataset.msg='';
     marker.textContent=names[id]+'  '+Math.ceil(b.energy)+'%';
     if(!history&&$('battery').textContent!==Math.ceil(b.energy)+'%')$('battery').textContent=Math.ceil(b.energy)+'%';
     put(marker,models.roots[id].position,32);
     if(Math.hypot(b.end[0]-b.x,b.end[1]-b.z)>3&&b.path.length){
       goalTag.textContent=destination(b);put(goalTag,surface(b.end,1),6);
       const r=goalTag.getBoundingClientRect();
       if(r.left<4||r.right>roomX-4||r.bottom>roomY-4||r.top<4)goalTag.hidden=true
     }
   }else if(viewing&&!spaceMode&&!civilMode&&!peopleMode&&!cityMode){
     marker.classList.remove('track');
     const q=s.turns[town],b=bodies[q.receiver];
     put(marker,models.roots[q.receiver].position,b.work?47:26);
     if(b.work)pads[q.guess].hidden=true;
     label(q,b.work)
   }else if(!open&&blend===0&&z<.5){
     marker.classList.remove('track');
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
   if((z>1.15&&!open)||decision||history)return false;
   if(open&&spaceMode)return voyage.pick(x,y);
   if(open&&civilMode)return map.pick(x,y);
   if(cityMode||!open&&z<.96){
     let near=-1,distance=cityMode?22:18;
     for(let n=0;n<14;n++){
       if(!city.units[n]||cityMode&&Math.floor(n/7)!==town)continue;
       const a=city.roots[n].position.clone().project(cam),d=Math.hypot((a.x+1)*w*.5-x,(1-a.y)*h*.5-y);
       if(a.z>0&&a.z<1&&d<distance){distance=d;near=n}
     }
     if(near>=0){
       if(!open)observe(Math.floor(near/7));
       family.select(town,near%7);return true
     }
   }

   const r=marker.getBoundingClientRect();
   if(!marker.hidden&&x>=r.left-7&&x<=r.right+7&&y>=r.top-7&&y<=r.bottom+7){
     const i=s.turns.findIndex(q=>marker.dataset.msg?.includes(names[q.receiver]));
     if(i>=0){if(!open)observe(i);choose(s.turns[i].receiver);return true}
   }
   let best=open||z<.45?30:17,selected=-1;
   for(const b of bodies){
    const a=models.roots[b.id].position.clone().project(cam);
    const dist=Math.hypot((a.x+1)*w*.5-x,(1-a.y)*h*.5-y);
    if(a.z>=0&&a.z<1&&dist<best){best=dist;selected=b.id}
   }
   if(selected>=0){
     if(!open)observe(local(selected));
     choose(selected);return true
   }
   return false
 }
 if(first)persist();
 window.addEventListener('pagehide',persist);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
 return {tick,camera,indicators,pick,pan,close,community,civilization,research,lens,explore,get stage(){return open&&spaceMode?voyage.scene:null},get samples(){return samples(s,record)},get accepting(){return availableLab()>=0},get zoom(){return detailZoom},get orbital(){return isOrbit()},get open(){return open},get bonus(){return bonus},get upgraded(){return s.guided>=3}}
}
