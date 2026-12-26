import * as T from './three.js';
import {starmap} from './starmap.js';
import {shipyard} from './shipyard.js';
import {surface} from './surfaces.js';
import {planets,materials,fleet,hulls,facilities,buildingCosts,equipment,sum} from './voyage.js';
import {$} from './hud.js';

const percent=x=>Math.floor(x*100)+'%';
const clock=t=>Math.floor(t/60)+'분 '+Math.floor(t%60)+'초';
const minmax=(x,a,b)=>Math.max(a,Math.min(x,b));
const colors=['#83efd6','#c5aeff','#ffad76','#88dfff'];
const tags=['궤도 조선소','코발트','메탄 얼음'];
const shipColors=['#89ffe9','#ffc06b','#ceafff'];
const buttonIds=['orbitMap','dockyard','rubel','sera'];
const write=(el,s)=>{if(el.textContent!==s)el.textContent=s};
function node(parent,tag,text){
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=text;
 parent.appendChild(el);return el
}

// Bake the background only on entering the observatory. The projection and all
// travel durations are independent of the backdrop and of the observation rate.
function sky(){
 const c=document.createElement('canvas');c.width=1250;c.height=1400;
 const ctx=c.getContext('2d');
 let seed=1453;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const glow=(x,y,r,color)=>{
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
 };
 ctx.fillStyle='#030817';ctx.fillRect(0,0,c.width,c.height);
 glow(970,280,760,'#18446955');glow(108,400,600,'#59214c55');glow(360,940,650,'#18427377');
 for(let j=0;j<230;j++){
   const x=rnd()*1250,y=950-.65*x+310*(rnd()-rnd());
   glow(x,y,26+rnd()*167,j%3?'#5e53b611':'#2293b417')
 }
 for(let j=0;j<1950;j++){
   const x=rnd()*1250,y=rnd()*1400,r=.4+Math.pow(rnd(),6)*1.8;
   if(r>1.9)glow(x,y,6+rnd()*6,'#94ccff77');
   ctx.fillStyle=j%7?'#c1dfff':'#ffe2ae';ctx.globalAlpha=.18+rnd()*.8;
   ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
function sceneFor(index,background){
 const scene=new T.Scene();
 scene.background=background;
 const sun=new T.DirectionalLight(0xfff1d8,2.35);
 sun.position.set(-6,11,6);
 scene.add(sun,new T.HemisphereLight(0xe6edff,0xa0788d,1.65));
 const view=index===0?starmap(scene):index===1?shipyard(scene):surface(scene,index-2);
 return {scene,...view}
}
function flightTitle(h,t){
 const f=h.flight;
 if(!f)return planets[h.at]+' · '+(h.ready>t?'출항 준비':h.id===2&&h.at===0?'우주항 대기':'정박');
 return planets[f.from]+' → '+planets[f.to]+' · '+(f.qty?materials[f.kind]+' '+f.qty:'탐사')+' · '+Math.ceil(f.end-t)+'초'
}

export function observatory(s,trip,hold,persist){
 const l=s.league,v=s.voyage;
 let current=0,background,auto=false,switchAt=0,tourTime=0;
 const shifts=[0,0];
 const stages=[],buttons=buttonIds.map($);
 const dom=$('journey'),stats=$('cargoStats'),progress=$('spaceProgress').firstElementChild;
 const labels=planets.map((name,i)=>{
   const el=node($('indicators'),'div');
   el.className='worldTag';el.style.setProperty('--accent',colors[i?i+1:0]);el.hidden=true;
   node(el,'b',name+' ›');const detail=node(el,'small',tags[i]);
   return {el,detail,x:0,y:0,r:0}
 });
 const focus=new T.Vector3();
 function show(index){
   current=index;stages[index]??=sceneFor(index,background??=sky());
   dom.style.setProperty('--accent',colors[index]);
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
 }
 function select(i){auto=false;show(i);hold(false)}
 buttons.forEach((b,i)=>b.onclick=()=>select(i));
 $('flightLog').onclick=()=>hold(true);
 $('spaceBack').onclick=()=>hold(false);
 $('spaceTrade').onclick=()=>{v.enabled=!v.enabled;persist();render(false)};
 $('autoTour').onclick=()=>{
   auto=!auto;
   if(auto){switchAt=tourTime+5;show((current+1)%4)}
   render(false)
 };
 function report(title,note,p,details,news){
   write($('phaseTitle'),title);write($('phaseNote'),note);
   progress.style.width=percent(minmax(p,0,1));
   if(stats.childElementCount!==details.length){
     stats.replaceChildren();
     for(const _ of details){
       const el=node(stats,'div');node(el,'small');node(el,'b')
     }
   }
   details.forEach(([heading,value],i)=>{
     const el=stats.children[i];write(el.firstChild,heading);write(el.lastChild,String(value))
   });
   write($('flightNews'),news)
 }
 function preparation(){
   const settlements=l.towns.filter(Boolean).length,industries=l.towns.filter(t=>t?.level>0).length;
   const ports=l.towns.filter(t=>t?.level===3).length;
   const count=sum(l.towns.map(t=>t?.level??0));
   const progress=count+l.towns.filter(t=>t?.pledged>0).length;
   const next=settlements<4?(s.pioneers.teams.some(Boolean)?'새 마을 개척 중':'본마을 성장 중'):
     ports<4?'하늘항 건설 준비':'중계기 공동 제작';
   return {next,progress:progress/16,stats:[['마을',settlements+' / 4'],['산업 시설',industries+' / 4'],['하늘항',ports+' / 4']]}
 }
 function obstacle(){
   if(s.pioneers.allowed.some((ok,i)=>!ok&&!l.towns[i+2]))return '공동체에서 개척을 켜면 새 마을을 세울 수 있어요.';
   if(!l.enabled)return '문명 탭에서 운항을 켜면 부품을 공급할 수 있어요.';
   if(l.towns.some(t=>t&&!t.open))return '수출입이 닫힌 마을이 있어요. 문명에서 확인하세요.';
   if(!v.enabled)return '행성 간 교역 보류 중 · 발송한 화물은 도착합니다.';
   return ''
 }
 function overview(frame){
   const {yard,sites,ships}=frame;
   const warning=obstacle();
   if(!l.beacons){
     const pre=preparation();
     report(pre.next,'항해 준비 · '+clock(l.time),pre.progress,pre.stats,warning||'네 마을이 첫 중계기를 띄우면 조선소가 가동됩니다.');
     return
   }
   const count=sites.filter(a=>a.level>=3).length;
   const lanes=sum(v.routes.flat().map(n=>Number(n>0)))/2;
   const mission=lanes===3?'행성 간 교역':count===2?'직항로 개척':sites.some(a=>a.landed)?'행성 정착':ships.length?'첫 원정':'탐사선 제작';
   const flying=ships.filter(h=>h.flight).sort((a,b)=>a.flight.end-b.flight.end);
   const h=flying[0],f=h?.flight;
   const info=h?fleet[h.id]+' · '+flightTitle(h,l.time):v.events[0]?.text||'네 마을에서 우주선 부품을 모으고 있어요.';
   const p=f?(l.time-f.start)/(f.end-f.start):!ships.length?yard.assembling?yard.progress:sum(yard.parts)/sum(hulls[0]):lanes/3;
   report(mission,h?'운항 중 '+flying.length+'척':lanes===3?'항로 3개':'중계기 '+Math.min(l.beacons,6)+'기',p,
     [['우주선',ships.length+'척'],['정착지',count+'곳'],['화물 도착',v.arrivals+'회']],warning||info)
 }
 function dock({yard}){
   const id=yard.built,recipe=hulls[id];
   if(!recipe){
     report('함대 조립 완료','3척 취역',1,[['코발트',v.stock[0][4]],['메탄 얼음',v.stock[0][5]],['추가 전력',v.power?'12 MW':'0 MW']],
       obstacle()||(v.power?'축전 설비 가동 · 새 항해 시간 20% 단축':'코발트와 메탄 얼음 3개씩 모아 발전합니다.'));
     return
   }
   const missing=recipe.map((n,k)=>yard.parts[k]<n?materials[k]:'').filter(Boolean);
   const status=yard.assembling?'조립 중':l.beacons?'자재 수집':'설계 대기';
   const parts=recipe.map((n,k)=>n?[materials[k],yard.parts[k]+'/'+n]:null).filter(Boolean);
   const hint=!l.beacons?'첫 중계기 가동 후 부품 조달을 시작합니다.':yard.assembling?'로봇이 선체에 추진기와 항법 장치를 장착합니다.':'조달 대기 · '+missing.join(' · ');
   report(fleet[id]+' '+status,yard.assembling?percent(yard.progress):'완성 '+id+' / 3척',
     yard.assembling?yard.progress:sum(yard.parts)/sum(recipe),parts,obstacle()||hint)
 }
 function ground(frame,i){
   const a=frame.sites[i],j=i+1,b=v.stock[j],k=i+4,kit=equipment(i);
   const planet=planets[j],mineral=materials[k],cost=buildingCosts[a.level];
   const h=frame.ships.find(h=>h.flight?.to===j);
   const title=!a.landed?(i?'세라 빙원':'루벨 협곡'):a.survey<100?'지질 조사':
     a.level===4?'우주항 가동':facilities[a.level]+(a.project?' 건설':' 준비');
   let p=0,hint='';
   if(!a.landed){
     if(h)p=(l.time-h.flight.start)/(h.flight.end-h.flight.start);
     hint=h?fleet[h.id]+' · 착륙까지 '+Math.ceil(h.flight.end-l.time)+'초':'탐사선 대기 중 · 착륙 후 광맥을 조사합니다.'
   }else if(a.survey<100){
     p=a.survey/100;hint='탐사 로봇이 시료를 분석하고 있습니다.'
   }else if(a.project){
     p=a.project.progress;hint=['발전 기지 완공 후 채취 속도가 빨라집니다.','정제소에서 채취량이 두 배로 늘어납니다.','주거 모듈을 짓고 로봇 한 대를 더 조립합니다.','두 우주항이 완성되면 직항 교역이 시작됩니다.'][a.level]
   }else if(cost){
     p=(Math.min(b[k],cost[0])+Math.min(b[kit],cost[1]))/sum(cost);
     hint='필요 자재 · '+mineral+' '+cost[0]+(cost[1]?' · '+materials[kit]+' '+cost[1]:'')
   }else{
     p=1;hint=a.boost?(i?'코발트 절삭기':'메탄 발전기')+' 가동 · 채취 가속 '+a.boost+'초':
       '채취 가속 대기 · '+materials[9-k]+' 2개와 '+materials[kit]+' 1개 필요'
   }
   const data=a.survey<100?[['현지 로봇',a.workers+'대'],['지질 조사',a.survey+'%'],['건물',a.level+'동']]:
     [['로봇',a.workers+'대'],[mineral,b[k]],[materials[kit],b[kit]],[a.level===4?materials[9-k]:'누적 채취',a.level===4?b[9-k]:a.mined]];
   report(title,a.level===4?planet+' 정착지':a.landed?percent(p):'미착륙',p,data,hint)
 }
 function diary(){
   const list=$('tripRecords');list.replaceChildren();
   const line=(l,r,accent)=>{
     const row=node(list,'div');node(row,'small',l);
     const text=node(row,'span',r);if(accent)text.style.color=accent
   };
   node(list,'h3','함대 · '+clock(l.time));
   if(!v.ships.length)line('첫 출항',l.beacons?'새벽호 제작 중':preparation().next);
   for(const h of v.ships)line(fleet[h.id],flightTitle(h,l.time),shipColors[h.id]);
   node(list,'h3','노선별 화물 도착');
   for(const [a,b] of [[0,1],[0,2],[1,2]])line(planets[a]+' ↔ '+planets[b],v.routes[a][b]+'회');
   node(list,'h3','행성별 보유 자원');
   v.stock.forEach((items,i)=>{
     const text=items.map((n,k)=>n?materials[k]+' '+n:'').filter(Boolean);
     line(planets[i],text.join(' · ')||'비어 있음',colors[i?i+1:0])
   });
   line('아르카 발전',v.power?'전력 +12 MW · '+v.power+'초 남음':'코발트와 메탄 얼음 각 3개 필요');
   node(list,'h3','개척 기록');
   if(!v.events.length)line('준비 중',obstacle()||'중계기 1호가 가동되면 제작을 시작합니다.');
   for(const e of v.events)line(clock(e.time),e.text,e.major?'#90ffe1':'')
 }
 function render(log){
   $('spaceDiary').hidden=!log;$('spaceLive').hidden=log;
   if(log){diary();return}
   const frame=trip.frame(l.time);
   if(auto){
     if(tourTime>=switchAt){show((current+1)%4);switchAt=tourTime+5}
     else if(frame.yard.assembling&&current===0&&frame.yard.progress<.2){show(1);switchAt=tourTime+5}
   }
   if(!current)overview(frame);else if(current===1)dock(frame);else ground(frame,current-2);
   $('spaceTrade').setAttribute('aria-pressed',String(v.enabled));
   write($('spaceTrade'),v.enabled?'교역 켬':'교역 보류');
   $('autoTour').setAttribute('aria-pressed',String(auto));
   write($('autoTour'),auto?'자동 관찰 중':'자동 관찰');
   labels.forEach(({detail},i)=>{
     const n=i?frame.sites[i-1]:null;
     write(detail,!i?'조선소 · '+frame.yard.built+'척':!n.landed?tags[i]:n.level===4?'우주항':n.level===3?'정착지':n.level===2?'정제소':n.level===1?'발전 기지':n.survey<100?'조사 중':'채취 중')
   })
 }
 function camera(cam,w,h,W,H,dt,speed){
   tourTime+=dt;
   const stage=stages[current],frame=trip.frame(l.time);
   cam.clearViewOffset();
   stage.look(cam,W/H);
   // Keep the exact simulation clock for ships and buildings. At high speed,
   // show a representative mining run so a whole trip doesn't flash by in 3 frames.
   if(!current)stage.update(l.time,frame,tourTime);
   else if(current===1)stage.update(tourTime,frame.yard);
   else{
     const i=current-2,a=frame.sites[i];
     if(speed===1)shifts[i]=a.cycle;
     else if(a.survey===100&&v.stock[i+1][i+4]<48)
       shifts[i]=(shifts[i]+dt*(a.boost ? .55 : .34))%1;
     a.cycle=shifts[i];
     stage.update(tourTime,a)
   }
   cam.fov=360/Math.PI*Math.atan(Math.tan(cam.fov*Math.PI/360)*h/H);
   cam.setViewOffset(w,h,(w-W)/2,(h-H)/2,w,h)
 }
 function mark(cam,visible,w,h,W,H){
   labels.forEach((label,i)=>{
     const {el}=label;el.hidden=!visible||current!==0;
     if(el.hidden)return;
     const globe=stages[0].worlds[i];
     globe.getWorldPosition(focus);
     const r=globe.userData.radius*h*cam.projectionMatrix.elements[5]/(2*cam.position.distanceTo(focus));
     focus.project(cam);
     const x=label.x=(1+focus.x)*w/2,y=label.y=(1-focus.y)*h/2;
     label.r=r;
     if(x+r<0||x-r>W||y+r<0||y-r>H){el.hidden=true;return}
     el.style.left=minmax(x,53,W-53)+'px';
     el.style.top=minmax(i?y-r-28:y+r+28,30,H-27)+'px'
   })
 }
 function pick(x,y){
   if(current!==0)return false;
   return labels.some(({el,x:a,y:b,r},i)=>{
     if(el.hidden)return false;
     const box=el.getBoundingClientRect();
     if(Math.hypot(x-a,y-b)>r+6&&!(x>box.left-4&&x<box.right+4&&y>box.top-4&&y<box.bottom+4))return false;
     select(i+1);return true
   })
 }
 return {select,camera,mark,pick,render,get index(){return current},get scene(){return stages[current]?.scene}}
}
