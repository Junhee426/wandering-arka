import {galaxy} from './galaxy.js';
import {galaxyView} from './galaxy-view.js';
import {unionName} from './accords.js';
import {neighborhood} from './neighborhood.js';
import {ores,terrains,colors as hues,facilities as localBuildings,plans,workersAt,specialties,effects,jobIndex,worldName,design} from './colonies.js?v=0100';
import * as T from './three.js';
import {starmap} from './starmap.js';
import {shipyard} from './shipyard.js?v=090';
import {surface} from './surfaces.js?v=090';
import {planets,materials,fleet,hulls,facilities,buildingCosts,equipment,sum} from './voyage.js?v=0100';
import {$} from './hud.js';

const percent=x=>Math.floor(x*100)+'%';
const clock=t=>Math.floor(t/60)+'분 '+Math.floor(t%60)+'초';
const minmax=(x,a,b)=>Math.max(a,Math.min(x,b));
const colors=['#83efd6','#c5aeff','#ffad76','#88dfff'];
const tags=['궤도 조선소','코발트','메탄 얼음'];
const shipColors=['#89ffe9','#ffc06b','#ceafff'];
const buttonIds=['orbitMap','dockyard','groundView','nearby'];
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
 const view=index===9?galaxy(scene):index===0?starmap(scene):index===1?shipyard(scene):index===2?neighborhood(scene):surface(scene,index-3);
 return {scene,...view}
}
function flightTitle(h,t){
 const f=h.flight;
 if(!f)return planets[h.at]+' · '+(h.ready>t?'출항 준비':h.id===2&&h.at===0?'우주항 대기':'정박');
 return planets[f.from]+' → '+planets[f.to]+' · '+(f.qty?materials[f.kind]+' '+f.qty:'탐사')+' · '+Math.ceil(f.end-t)+'초'
}

export function observatory(s,trip,hold,persist){
 const l=s.league,v=s.voyage;
 const {net,get,ore,totals}=trip.frontier,list=net.worlds;
 let current=0,selected=0,background,auto=false,switchAt=0,tourTime=0,cycle=0,stage,logPage=0,round=0;
 const stages=[],buttons=buttonIds.map($),pages=['localLog','pioneerLog','homeLog','unionLog'].map($);
 const dom=$('journey'),stats=$('cargoStats'),progress=$('spaceProgress').firstElementChild;
 const labels=Array.from({length:4},()=>{
   const el=node($('indicators'),'div');el.className='worldTag';el.hidden=true;
   return {el,name:node(el,'b'),detail:node(el,'small'),x:0,y:0,r:0}
 });
 const focus=new T.Vector3(),picker=$('worldList');
 const map=galaxyView(s,trip,{hold:()=>{auto=false;hold(false)},select,report,preparation,obstacle});
 function show(index,id=selected){
   if(index!==5)map.end();
   if(index===0)id=0;
   if((index===2||index===3)&&!id)id=1;
   if(selected!==id)cycle=0;
   selected=id;current=index;
   const key=index===5?9:index<2?index:index===3?2:3+get(id).biome;
   stage=stages[key]??=sceneFor(key,background??=sky());
   dom.style.setProperty('--accent',id?hues[get(id).biome]:colors[index]);
   $('galaxyMap').setAttribute('aria-pressed',String(index===5));
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
 }
 function select(i,id=selected){
   auto=i===4;
   if(auto){
     round=0;switchAt=tourTime+3;
     if(totals.ships)show(3,get(list.length-1).parent);
     else show(0)
   }else show(i,id);
   hold(false)
 }
 function navigate(id){
   if(current===5)select(5,id);
   else if(!id)select(current===1?1:0,0);
   else select(current||2,id)
 }
 $('prevPlanet').onclick=()=>navigate((selected+picker.length-1)%picker.length);
 $('nextPlanet').onclick=()=>navigate((selected+1)%picker.length);
 $('galaxyMap').onclick=()=>select(5);
 picker.onchange=()=>navigate(Number(picker.value));
 $('latestPlanet').onclick=()=>current===5?select(5,map.front):select(2,totals.front);
 buttons.forEach((b,i)=>b.onclick=()=>select(i));
 $('flightLog').onclick=()=>{map.end();logPage=current===5?3:selected?0:totals.ships?1:2;hold(true)};
 pages.forEach((b,i)=>b.onclick=()=>{logPage=i;$('lab').scrollTop=0;diary()});
 $('spaceBack').onclick=()=>hold(false);
 $('spaceTrade').onclick=()=>{v.enabled=!v.enabled;persist();render(false)};
 $('expandToggle').onclick=()=>{net.enabled=!net.enabled;persist();render(false)};
 $('autoTour').onclick=()=>{
   auto=!auto;
   if(auto){round=0;switchAt=tourTime+3;direct()}
   render(false)
 };
 function direct(){
   const step=round++%(list.length>3?5:4);
   if(step===4){show(5,0);return}
   if(list.length===3){
     const yard=list.slice(1).find(m=>m.project?.stage>=8);
     if(yard)show(1,yard.id);
     else if(v.yard.start!==null)show(1,0);
     else if(step===0)show(0);
     else if(!v.ships.length)show(step===2?1:0,0);
     else if(step===2)show(3,totals.front);
     else show(2,step===1?1:2);
     return
   }
   const last=list.at(-1),base=get(last.parent);
   if(!step)show(3,base.id);
   else if(step===1)show(2,totals.front);
   else if(step===2)show(1,list.find(m=>m?.project?.stage>=8&&!m.ready)?.id||base.id);
   else show(2,base.id)
 }
 function describe(id){
   if(!id)return {id:0,seed:0,landed:true,level:8,biome:2};
   const m=get(id),a=v.sites[id-1];
   const landed=a?a.landed:m.ship.flight?.qty!==0;
   return {id,seed:m.seed,biome:m.biome,landed,level:m.level||a?.level||0}
 }
 function group(){
   const m=get(selected);
   return [selected,m.parent,...m.children]
 }
 function lane(id,outward){
   const m=get(id);
   const home=id<3,ship=home?v.ships.find(h=>h.target===id&&h.id<2):m.ship;
   if(!ship)return null;
   const f=ship.flight;
   const trade=home?v.routes[0][id]:ship.trips;
   if(!f)return {trade,progress:null};
   const duration=home?f.end-f.start:ship.travel;
   const u=minmax((l.time-f.start)/duration,0,1);
   const returning=outward?ship.at===id:ship.at!==id;
   return {progress:returning?1-u:u,returning,trade,founder:!f.qty,shipId:home?ship.id:ship.design}
 }
 function system(){
   const ids=group(),nodes=ids.map(describe),lanes=[lane(selected,false),...ids.slice(2).map(id=>lane(id,true))];
   return {nodes,lanes}
 }
 function hardware(m){
   const project=m.project;
   return {local:true,biome:m.biome,design:design(m),built:m.children.length,
     assembling:!!project&&m.level===8,progress:project&&m.level===8?project.done/(10*plans[project.stage][2]):0}
 }
 function surfaceState(frame,m){
   const base=frame.sites[m.id-1],a=describe(m.id);
   if(base&&base.level<4)return base;
   const yard=hardware(m),p=m.project;
   const dock=[m.id,...m.children].map(id=>get(id).ship).find(h=>h&&!h.flight&&h.at===m.id);
   return {...a,workers:a.landed?workersAt(a.level):0,survey:base?base.survey:m.survey,mined:base?base.mined:m.mined,
     cycle:base?base.cycle:m.drill/100,project:p&&p.stage<8?{stage:p.stage,progress:p.done/(10*plans[p.stage][2])}:null,
     docked:!!dock||!!base?.docked,shipId:dock?.design??base?.shipId??-1,
     boost:m.boost||base?.boost,assembling:yard.assembling,hull:yard.progress,design:yard.design}
 }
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
   const count=totals.settled;
   const lanes=sum(v.routes.flat().map(n=>Number(n>0)))/2;
   const mission=totals.ships?'성간 문명':lanes===3?'행성 간 교역':count===2?'직항로 개척':sites.some(a=>a.landed)?'행성 정착':ships.length?'첫 원정':'탐사선 제작';
   const flying=ships.filter(h=>h.flight).sort((a,b)=>a.flight.end-b.flight.end);
   const h=flying[0],f=h?.flight;
   const info=h?fleet[h.id]+' · '+flightTitle(h,l.time):v.events[0]?.text||'네 마을에서 우주선 부품을 모으고 있어요.';
   const p=f?(l.time-f.start)/(f.end-f.start):!ships.length?yard.assembling?yard.progress:sum(yard.parts)/sum(hulls[0]):lanes/3;
   if(totals.ships){
     const news=net.events[0];
     report(mission,totals.depth+'세대 개척',1,[['우주선',ships.length+totals.ships+'척'],['정착지',count+'곳'],['화물 도착',v.arrivals+totals.deliveries+2*trip.frontier.diplomacy.stats.deliveries+'회']],
       warning||news?.text||info);
     return
   }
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
 function early(frame,i){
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
     if(a.wait)hint=materials[kit]+' 현지 제작 중 · '+mineral+' 6개 사용 · '+(55-a.wait)+'초 남음'
   }else{
     p=1;hint=a.boost?(i?'코발트 절삭기':'메탄 발전기')+' 가동 · 채취 가속 '+a.boost+'초':
       '채취 가속 대기 · '+materials[9-k]+' 2개와 '+materials[kit]+' 1개 필요'
   }
   const data=a.survey<100?[['현지 로봇',a.workers+'대'],['지질 조사',a.survey+'%'],['건물',a.level+'동']]:
     [['로봇',a.workers+'대'],[mineral,b[k]],[materials[kit],b[kit]],[a.level===4?materials[9-k]:'누적 채취',a.level===4?b[9-k]:a.mined]];
   report(title,a.level===4?planet+' 정착지':a.landed?percent(p):'미착륙',p,data,hint)
 }
 function homeDiary(){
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
 function status(a){
   if(!a.id)return '모행성';
   if(!a.landed)return a.id<=2?'미착륙':'탐사 중';
   if(a.level===8)return '조선소';
   if(a.level>=4)return localBuildings[a.level-1];
   return a.level===3?'정착지':a.level===2?'정제소':a.level===1?'발전 기지':'탐사 기지'
 }
 function job(m){
   const j=jobIndex(m),p=m.project;
   if(!plans[j])return {title:'개척선 2척 취역',note:v.enabled?'조립 완료':'교역 보류',ratio:1,hint:'개척지 · '+m.children.map(worldName).join(' / ')};
   const [raw,parts,work]=plans[j],bill=ores[m.biome]+' '+raw+(parts?' · 부품 '+parts:'');
   const title=j<8?localBuildings[j]+(p?' 건설':' 준비'):(j-7)+'호 개척선 '+(m.ready?'완성':p?'조립':'준비');
   const ratio=m.ready?1:p?p.done/(10*work):(Math.min(raw,ore(m))+Math.min(parts,m.parts))/(raw+parts);
   const hint=m.ready?(net.enabled?'새 항로 배정 대기 · 최대 6곳 동시 개척':'개척 보류 중 · 켜면 출항합니다.'):
     p?(j>=8?'로봇이 개척선과 탐사 로봇을 함께 조립합니다.':'건설에 투입 · '+bill):'필요 자재 · '+bill;
   return {title,ratio,note:m.ready?'출항 대기':percent(ratio),hint}
 }
 function district(frame,m){
   const id=m.id,b=describe(id);
   if(current===3){
     const totalsLine=[['정착지',totals.settled+'곳'],['현지 조선소',totals.ports+'곳'],['개척선',totals.ships+'척']];
     const name=worldName(id);
     const active=m.children.map(get).find(w=>w.ship.flight?.qty===0);
     let hint='상단은 출발지, 하단은 다음 개척지입니다.';
     if(m.children.length)hint=name+' → '+m.children.map(worldName).join(' · ')+'　행성을 눌러 이동';
     if(m.level===8&&!m.children.length)hint=job(m).hint;
     if(!totals.ships&&m.level<8)hint=b.landed?'현지 조선소를 세우면 다음 행성으로 출발합니다.':'먼저 아르카에서 두 탐사선을 제작합니다.';
     if(active)hint=name+' → '+worldName(active.id)+' · 착륙까지 '+Math.ceil(active.ship.flight.start+active.ship.travel-l.time)+'초';
     report(name+' 주변 항로',totals.depth?totals.depth+'세대 정착':'첫 정착 준비',active?lane(active.id,true).progress:b.level/8,totalsLine,
       !net.enabled?'개척 보류 중 · 이미 출발한 우주선은 계속 이동합니다.':hint);
     return
   }
   if(current===2&&id<3&&b.level<4){early(frame,id-1);return}
   const local=surfaceState(frame,m),mineral=ores[m.biome];
   const info=[['로봇',local.workers+'대'],[mineral,ore(m)],['부품',m.parts],['개척선',m.children.length+'척']];
   if(current===1&&b.level<8){
     report('조선소 건설 전',b.level+' / 8단계',b.level/8,info,
       b.landed?'다음 시설 · '+localBuildings[b.level]+'　지표에서 건설을 확인하세요.':'착륙 후 현지 자원을 모아 조선소를 건설합니다.');
     return
   }
   if(!b.landed){
     const h=m.ship,seconds=Math.ceil(h.flight.start+h.travel-l.time);
     report('탐사선 항해 중',seconds+'초 남음',lane(id,true).progress,info,worldName(m.parent)+' 출발 · 착륙 후 지질 조사 시작');
     return
   }
   if(m.id>2&&m.survey<100){
     report('지질 조사',m.survey+'%',m.survey/100,info,terrains[m.biome]+'에서 로봇이 광맥을 조사하고 있습니다.');
     return
   }
   const next=job(m);
   if(current===2&&m.level===8&&m.children.length===2){
     report(terrains[m.biome]+' 도시','8단계',1,info,specialties[m.biome]+' · '+effects[m.biome]+'　수출 '+m.sent+'개');
     return
   }
   report(next.title,next.note,next.ratio,info,next.hint)
 }
 function diary(){
   const m=get(selected);
   if(!m&&logPage===0)logPage=2;
   pages[0].disabled=!m;
   pages.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===logPage)));
   if(logPage===2){homeDiary();return}
   const listEl=$('tripRecords');listEl.replaceChildren();
   function line(l,r,color){
     const row=node(listEl,'div');node(row,'small',l);
     const val=node(row,'span',r);if(color)val.style.color=color
   }
   if(logPage===3){map.journal(selected,listEl,line,node,clock);return}
   if(logPage===1){
     node(listEl,'h3','개척 연표 · '+clock(l.time));
     line('정착 완료',totals.settled+'곳 · '+totals.depth+'세대');
     line('현지 제작',totals.ships+'척 · 화물 도착 '+totals.deliveries+'회');
     if(!net.events.length)line('준비 중','우주항을 지으면 현지 산업이 시작됩니다.');
     for(const e of net.events)line(clock(e.time),e.text);
     return
   }
   const a=describe(m.id),h=m.ship;
   node(listEl,'h3',worldName(m.id)+' · '+terrains[m.biome]);
   line('출발지',worldName(m.parent)+' → '+worldName(m.id)+' · '+m.depth+'세대');
   line('성장',status(a)+' · '+a.level+' / 8단계');
   line('원료',ores[m.biome]+' '+ore(m)+'개 · 누적 채취 '+(v.sites[m.id-1]?.mined??m.mined)+'개');
   line('부품',m.parts+'개 보유 · 누적 생산 '+m.forged+'개');
   if(!h)line('보급 대체','현지 제작 장비 '+v.sites[m.id-1].printed+'개');
   if(a.level>=4&&jobIndex(m)<10){
     const next=job(m);line('현지 사업',next.title+' · '+next.note);line('진행 상황',next.hint)
   }
   node(listEl,'h3','기술과 물자');
   if(m.lesson>=0)line('전수 기술',specialties[m.lesson]+' · '+(a.level>=5?effects[m.lesson]:'공방 건설 후 적용'));
   line('계보와 연합',worldName(m.root)+'계 · '+unionName(m.alliance));
   if(m.learned)line('공유받은 기술',specialties.filter((_,i)=>m.learned&(1<<i)).join(' · '),'#9bf5da');
   line('현지 연구',specialties[m.biome]+' · '+(a.level>=7?effects[m.biome]:'연구소 건설 후 적용'));
   line('새 항로 수출입','수출 '+m.sent+'개 · 수입 '+(m.imports+m.consumed)+'개');
   line('수입 원료',m.imports+'개 보유 · '+(m.boost?'생산 가속 '+m.boost+'초':'3개당 60초 가속'));
   node(listEl,'h3','개척선 운항');
   if(!m.children.length&&!h)line('현지 제작','조선소에서 우주선을 최대 두 척 제작합니다.');
   for(const id of [m.id,...m.children]){
     const c=get(id),ship=c.ship;if(!ship)continue;
     const target=ship.at===id?c.parent:id,f=ship.flight;
     line(worldName(c.parent)+' '+(get(c.parent).children.indexOf(id)+1)+'호',worldName(c.parent)+' ↔ '+worldName(id)+' · 인도 '+ship.trips+'회');
     line('현재 위치',!f?worldName(ship.at)+' 정박':worldName(ship.at)+' → '+worldName(target)+' · '+Math.ceil(f.start+ship.travel-l.time)+'초');
     if(f)line('수송 중',f.qty?ores[get(ship.at).biome]+' '+f.qty+'개':'개척 로봇 1대')
   }
   for(const n of m.children){
     const btn=node(listEl,'button',worldName(n)+' 현장 보기 ›');btn.onclick=()=>select(2,n)
   }
 }
 function render(log){
   $('spaceDiary').hidden=!log;$('spaceLive').hidden=log;
   if(log){diary();return}
   const frame=trip.frame(l.time);
   if(auto&&tourTime>=switchAt){direct();switchAt=tourTime+3.7}
   const galaxyOpen=current===5;
   $('galTimeline').hidden=!galaxyOpen;
   $('spaceProgress').hidden=galaxyOpen;
   const length=galaxyOpen?map.count:list.length;
   if(galaxyOpen)selected=map.visibleId(selected);
   if(picker.length>length)picker.length=length;
   const m=get(selected);
   while(picker.options.length<length){
     const id=picker.options.length;
     node(picker,'option',worldName(id)+(id?' · '+get(id).depth+'세대':' · 모행성')).value=id
   }
   picker.value=String(selected);
   write($('focusName'),worldName(selected)+(m?' · '+m.depth+'세대':' · 모행성'));
   $('latestPlanet').disabled=!v.sites.some(a=>a.landed);
   if(galaxyOpen)map.summary(selected);
   else if(!current)overview(frame);else if(!selected)dock(frame);else district(frame,m);
   for(const [id,flag,on,off] of [['spaceTrade',v.enabled,'교역 켬','교역 보류'],['expandToggle',net.enabled,'개척 켬','개척 보류'],['autoTour',auto,'관찰 중','자동 관찰']]){
     $(id).disabled=map.past&&id!=='autoTour';
     $(id).setAttribute('aria-pressed',String(flag));write($(id),flag?on:off)
   }
   const ids=current===3?group():current===0?[0,1,2]:[];
   labels.forEach((label,i)=>{
     const id=ids[i],{el,name,detail}=label;
     label.id=id;if(id===undefined){el.hidden=true;return}
     el.style.setProperty('--accent',id?hues[get(id).biome]:colors[0]);
     write(name,worldName(id)+' ›');
     write(detail,!id?(current===0?'조선소 · '+v.yard.built+'척':'모행성'):
       !current&&!describe(id).landed?tags[id]:status(describe(id)))
   })
 }
 function camera(cam,w,h,W,H,dt,speed){
   tourTime+=dt;
   const frame=trip.frame(l.time),m=get(selected);
   cam.clearViewOffset();
   if(current!==5)stage.look(cam,W/H);
   if(current===5)map.draw(stage,tourTime,cam,W/H);
   else if(!current)stage.update(l.time,frame,tourTime);
   else if(current===3)stage.update(tourTime,system());
   else if(current===1)stage.update(tourTime,m?hardware(m):frame.yard);
   else{
     const a=surfaceState(frame,m);
     if(speed===1)cycle=a.cycle;
     else if(a.survey===100&&ore(m)<48)cycle=(cycle+dt*(a.boost ? .55 : .34))%1;
     a.cycle=cycle;
     stage.update(tourTime,a)
   }
   cam.fov=360/Math.PI*Math.atan(Math.tan(cam.fov*Math.PI/360)*h/H);
   cam.setViewOffset(w,h,(w-W)/2,(h-H)/2,w,h)
 }
 function mark(cam,visible,w,h,W,H){
   map.place(cam,stage,w,h,W,H,visible&&current===5&&!$('spaceLive').hidden&&!$('lab').classList.contains('guide'));
   labels.forEach((label,i)=>{
     const {el}=label;
     el.hidden=!visible||!stage?.worlds||label.id===undefined;
     if(el.hidden)return;
     const globe=stage.worlds[i];
     if(!globe?.visible){el.hidden=true;return}
     globe.getWorldPosition(focus);
     const r=globe.userData.radius*h*cam.projectionMatrix.elements[5]/(2*cam.position.distanceTo(focus));
     focus.project(cam);
     const x=label.x=(1+focus.x)*w/2,y=label.y=(1-focus.y)*h/2;
     label.r=r;
     if(x+r<0||x-r>W||y+r<0||y-r>H){el.hidden=true;return}
     const above=current===3?i===1:i>0;
     el.style.left=minmax(x,46,W-46)+'px';
     el.style.top=minmax(above?y-r-27:y+r+27,28,H-23)+'px'
   })
 }
 function pick(x,y){
   if(current===5)return map.pick(x,y);
   if(current!==0&&current!==3)return false;
   return labels.some(({el,x:a,y:b,r,id},i)=>{
     if(el.hidden)return false;
     const box=el.getBoundingClientRect();
     if(Math.hypot(x-a,y-b)>r+6&&!(x>box.left-4&&x<box.right+4&&y>box.top-4&&y<box.bottom+4))return false;
     if(current===3)select(!id?0:i?3:2,id);
     else select(id?2:1,id);
     return true
   })
 }
 return {select,camera,mark,pick,render,advance:map.advance,rotate:map.rotate,resetView:map.resetView,
   get galactic(){return current===5},get browsing(){return current===5&&map.past},
   get index(){return current===5?'galaxy':current+'-'+selected},get scene(){return stage?.scene}}
}
