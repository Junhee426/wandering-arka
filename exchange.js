// The map and the close-up are two views of the same live market. Opening
// the flight manifest temporarily holds the simulation so counts stay legible.
import {$,tone} from './hud.js';
import {colors,goods,techs,effects,knows,era,eras,extraPower,facility,recipe,townName} from './league.js?v=070';
import {fields,inventions,apprentice,donate,effect,samples,benefits,researchPower} from './research.js';
import {villages} from './v02/language.js?v=022';
import {plots} from './ridge.js';
const clock=n=>Math.floor(n/60)+'분 '+String(Math.floor(n%60)).padStart(2,'0')+'초';
const set=(id,str)=>{const el=$(id);if(el.textContent!==str)el.textContent=str};
const glyphs=[
 '<path d="m3 15 3-6 10-4 5 4-2 7-10 4zM3 15l6 2 12-8M9 17v3M6 9l7 2 3-6m-3 6-4 6"/>',
 '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9z"/>',
 '<path d="M13 2 4 14h7l-1 8 10-13h-7z" fill="currentColor"/>',
 '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.5"/><path d="M8.5 12a4 4 0 0 1 4-4"/>',
 '<circle cx="12" cy="12" r="8.5" stroke-dasharray="2 3"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>'
];
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[k]||glyphs[4])+'</svg>';
const tint=k=>colors[k]||'#b7cfe2';
export function exchangeView(s,refresh,persist,visit,labs,record){
 const l=s.league,{towns}=l;
 const name=i=>townName(l,i);
 let selected=-1,mode='map',previous='map',back='map',notice='',expires=0;
 function switchTo(value,i=-1){
   mode=value;selected=i;
   $('lab').scrollTop=0;
   tone(640);refresh(mode==='ledger')
 }
 function select(i){
   if(!towns[i]){visit(i-2);return}
   switchTo('town',i)
 }
 const ports=towns.map((_,i)=>{
   const el=document.createElement('button');
   el.className='portCard';el.onclick=()=>select(i);el.id='port'+i;
   el.innerHTML='<i></i><span><b></b><small></small></span><em>›</em>';
   $('portList').append(el);return el
 });
 function label(i){
   const t=towns[i];
   if(t)return t.kind<0?'원료 조사 중':goods[t.kind]+' · '+['준비','생산','연구','수출'][t.level];
   const n=i-2,c=s.pioneers.camps[n];
   return c?'개척 중 '+Math.floor(100*c.progress)+'%':!s.pioneers.allowed[n]?'개척 보류':s.pioneers.teams[n]?'개척단 결성':'개척 준비'
 }
 function map(){
   const n=era(l),fl=l.flights[0];
   set('eraName',eras[n]);
   set('tradeCount','항로 '+l.routes.flat().filter(Boolean).length/2+'/6 · 교역 '+l.completed+'건');
   [...$('eraScale').children].forEach((el,i)=>el.classList.toggle('lit',i<=n));
   for(const [i,el] of ports.entries()){
     const t=towns[i],k=t?.kind??-1;
     const [symbol,span]=el.children;
     if(symbol.dataset.kind!==String(k)){
       symbol.dataset.kind=k;symbol.innerHTML=icon(k);
       el.style.setProperty('--dye',tint(k))
     }
     el.classList.toggle('undiscovered',!t);
     const title=t?name(i):villages[i-2]+' 팀';
     if(span.firstChild.textContent!==title)span.firstChild.textContent=title;
     const detail=t&&!t.open?'수출입 보류':label(i);
     if(span.lastChild.textContent!==detail)span.lastChild.textContent=detail;
   }
   const goal=!l.enabled?'운항을 켜면 새 거래를 시작합니다.':
     towns.some(t=>t&&!t.open)?'수출입을 보류한 마을이 있어요.':
     towns[0].kind<0?($('pace').textContent==='1×'?'1×를 두 번 눌러 10배속으로 지켜보세요.':'첫 납품을 바탕으로 특산품을 정해요.'):
     !l.completed?'각 마을이 공장을 짓고 수출 물량을 모아요.':
     towns.some(t=>!t)?'개척단을 눌러 새 마을의 준비 상황을 보세요.':
     n<3?'연구소에서 이웃의 기술을 배우고 있어요.':
     '궤도 중계기 '+Math.min(6,l.beacons)+'/6기 · 산업 전력 +'+(extraPower(l)+researchPower(s))+' MW';
   set('flightHint',notice&&l.time<expires?notice:fl?name(fl.a)+'  ↔  '+name(fl.b)+' · '+Math.ceil(fl.end-l.time)+'초 후 도착':goal);
   $('flightHint').classList.toggle('flying',!!fl);
   set('routesEnabled',l.enabled?'운항 켬':'운항 보류');
   $('routesEnabled').setAttribute('aria-pressed',String(l.enabled));
   set('labMap',samples(s,record)&&l.towns.some((v,i)=>v&&!s.research.towns[i].ice)?'표본 연구':'연구실');
   set('orbitalMap','궤도망 '+Math.min(6,l.beacons)+'/6')
 }
 function town(){
   const i=selected,t=towns[i],k=t.kind,plan=recipe(l,i),p=t.project;
   const known=goods.map((_,j)=>knows(l,i,j));
   const qty=i<2?10+s.industry.growth[i].children.length:t.workers;
   set('portName',name(i)+(i<2?' · 주민 ':' · 현지 일꾼 ')+qty+'대');
   set('industryName',k<0?'생산 품목 조사 중':facility(t,0)+' · 누적 '+t.made+'개');
   $('industryName').style.color=tint(k);
   for(const [j,el] of [...$('warehouses').children].entries()){
     el.classList.toggle('native',k===j);el.lastChild.textContent=t.stock[j]
   }
   const stage=t.level<3?['초기 정착','공장 가동','연구소 가동'][t.level]:'하늘항 운영';
   const materials=plan?.cost.map((n,j)=>n&&t.stock[j]<n?goods[j]+' '+(n-t.stock[j]):null).filter(Boolean);
   const idle=t.pledged>l.beacons;
   const msg=!plan?'광석이 모이면 특산품을 정해요.':idle?'다른 마을의 부품을 기다려요.':
      p?'현지 조립 중':!plan.ready?t.level===1?'교역 '+t.research+'/2회 완료':'이웃 기술 '+Math.max(0,known.filter(Boolean).length-1)+'/3종 습득':
      materials.length?materials.join(' · ')+' 필요':'자재 준비 완료';
   const ratio=p?p.done/[80,120,160,120][t.level]:idle?1:plan?
      plan.cost.reduce((n,x,j)=>n+Math.min(t.stock[j],x),0)/plan.cost.reduce((x,y)=>x+y,0):0;
   set('currentProject',idle?'공동 부품 납품 완료':(plan?.title||stage)+(p?' '+Math.floor(100*ratio)+'%':''));
   set('projectNeed',msg);$('projectBar').style.width=100*ratio+'%';
   set('workshopTech','기술 '+known.filter(Boolean).length+'/4 ›');
   set('portToggle',t.open?'수출입 켬':'수출입 보류');$('portToggle').setAttribute('aria-pressed',String(t.open))
 }
 function orbit(){
   const n=Math.min(6,l.beacons);
   set('orbitCount',n+' / 6기');
   set('orbitName',!n?'첫 중계기 준비':n===6?'궤도망 완성':'궤도 중계기 '+n+'호 가동');
   set('orbitImpact',n?'전력 +'+(8+2*n)+' MW · 운송 시간 −'+(4*n)+'%':'네 마을이 하늘항에서 부품을 하나씩 만듭니다.');
   set('orbitStatus',n<6?'다음 중계기':'정비 '+Math.max(0,l.beacons-6)+'회 완료');
   for(const [i,el] of [...$('orbitParts').children].entries()){
     const t=towns[i],ok=t&&t.pledged>l.beacons;
     el.classList.toggle('supplied',!!ok);
     el.firstChild.textContent=t?name(i):villages[i-2]+' 개척지';
     el.lastChild.textContent=!t?'미정착':t.level<3?'산업 '+t.level+'/3':ok?'납품 완료':t.project?'조립 중':'재료 수집'
   }
 }
 function research(i=0){
   back=mode==='town'?'town':'map';switchTo('science',i)
 }
 const paths=fields.map((field,k)=>{
   const btn=document.createElement('button');
   btn.style.setProperty('--dye',tint(k));btn.id='field'+k;
   btn.innerHTML='<span>'+icon(k)+field+'</span><small></small>';
   btn.onclick=()=>{
     const r=s.research.towns[selected];
     labs.prioritize(selected,r.priority===k?-1:k);tone(690);persist();science()
   };
   $('paths').append(btn);return btn
 });
 function science(){
   const i=selected,t=towns[i],r=s.research.towns[i],k=t.kind;
   const {next,options,shortage,reserve}=labs.choices(i);
   const choice=options[r.priority],focus=next?.k??k;
   const help=apprentice(s,i,focus);
   set('labName',name(i)+' 연구실');
   const progress=Math.floor(100*(next?.progress??1));
   $('experiment').style.setProperty('--dye',tint(focus));
   set('trialTitle',k<0?'특산품 조사 중':next?inventions[focus][next.rank]+' · '+progress+'%':'특화 연구 완성');
   set('trialEffect',k<0?'':next?effect(focus,next.rank+1):'발견 6/6');
   $('trialBar').style.width=(k<0?0:progress)+'%';
   const hint=!t.level&&k>=0&&!t.project?goods[k]+' '+t.stock[k]+'/4개 · 생산 시설 준비':shortage?goods[k]+' '+t.stock[k]+'/'+(reserve+1)+'개 · 건설용 '+reserve+'개 확보 후 실험':
     next?.reason||(next?help.name+' · 연구 속도 +'+help.boost+'%':
         inventions[k][2]+' · '+effect(k,3));
   set('trialHint',k<0?'두 본마을이 광석을 4개씩 납품하면 시작해요.':hint);
   for(const o of options){
     const el=paths[o.k],locked=o.rank===o.max;
     const title=fields[o.k]+(o.k===k?' 특화':'')+' '+o.rank+'/'+o.max;
     el.setAttribute('aria-pressed',String(o.k===r.priority));
     el.setAttribute('aria-label',title+(locked?' 완료':' 우선 연구'));
     el.disabled=locked&&o.k!==r.priority;
     el.classList.toggle('active',o.k===next?.k);
     el.lastChild.textContent=(o.k===k?'특화 ':'')+o.rank+'/'+o.max
   }
   const tip=!next?'연구 기록에서 발견 순서와 효과를 확인하세요.':choice?
     fields[r.priority]+' 우선 · '+(choice.reason||'한 번 더 누르면 자동 연구'):
     '자동 연구 · 원하는 분야를 눌러 우선순위를 정하세요.';
   set('labTip',notice&&l.time<expires?notice:tip);
   const n=samples(s,record);
   set('giveIce',r.ice?'생산 +12% · 전력 +5 MW':n?'표본 1개 전달 · 보유 '+n:'우주에서 얼음 표본 채취');
   $('giveIce').disabled=r.ice||!n
 }
 function ledger(){
   const i=selected,t=towns[i],root=$('manifest');
   root.replaceChildren();
   const put=(tag,word,cls='')=>{
     const el=document.createElement(tag);el.textContent=word;el.className=cls;root.append(el);return el
   };
   if(previous==='science'){
     const r=s.research.towns[i],b=benefits(r);
     set('manifestTitle',name(i)+' · 연구 기록');
     const results=[b.production&&'생산 +'+b.production+'%',b.assembly&&'조립 +'+10*b.assembly+'%',b.power&&'전력 +'+b.power+' MW',b.optics&&'운송 −'+b.optics*6+'%'].filter(Boolean);
     if(results.length)put('p',results.join(' · '));
     put('h4','발견한 기술 '+r.history.length+'/6');
     if(!r.history.length)put('p','공장을 가동하고 건설 몫을 남긴 뒤 특산품 1개로 실험합니다.');
     for(const e of r.history.slice().reverse()){
       const row=put('div','','eventRow'),at=document.createElement('time');
       at.textContent=clock(e.at);row.append(at,document.createTextNode(inventions[e.k][e.n-1]+' · '+effect(e.k,e.n)))
     }
     put('h4','연구 조건');
     for(const o of labs.choices(i).options){
       const title=fields[o.k]+(t.kind===o.k?' 특화':'')+' '+o.rank+'/'+o.max;
       const detail=o.reason||Math.floor(100*o.progress)+'% 진행';
       put('div',title+' · '+detail,'routeTotal')
     }
     put('p','실험마다 특산품 1개가 들어갑니다. 이웃 분야는 공동 연구소를 짓고 해당 마을과 두 번 거래하면 연구할 수 있어요. 이웃 기술 1종을 연구하면 특화 2단계, 2종과 중계기를 갖추면 3단계가 열립니다.');
     if(i<2){
       put('h4','세대 전수');
       put('p','후속 로봇 '+r.students.filter(a=>a.known).length+'대가 특화 설계를 배웠습니다. 분야마다 숙련된 제자 한 대가 연구를 돕습니다. 도시 탭의 성장 일지에서 스승과 도서관이 전한 지식을 확인하세요.')
     }
     put('h4','07호의 표본 · '+samples(s,record)+'개 보유');
     put('p',r.ice?'결정 냉각 가동 · 생산 +12%와 전력 +5 MW가 적용됩니다.':'우주 시점에서 얼음 위성을 왕복하세요. 마을마다 표본 하나를 전달하면 결정 냉각을 도입해 생산이 12% 빨라지고 전력이 5 MW 늘어납니다.');
     return
   }
   set('manifestTitle',t?name(i)+' · 기술과 교역':'교역 일지');
   if(t){
     const k=t.kind;
     put('p',k<0?'두 본마을이 각각 원료를 4개 이상 납품하면 구리 비중을 비교합니다.':
       i<2?'초기 납품의 '+(k===0?'구리':'규석')+' 비중 '+t.source+'% · 새 광석을 가공하고 남은 부산물로 '+goods[k]+' 생산':
       plots[t.plot].name+'의 '+(k===2?'일조량':'수정 매장량')+' 지수 '+t.source+' · 현지 시설 '+t.level+'/3동');
     for(let j=0;j<4;j++){
       const has=knows(l,i,j),peer=towns.findIndex(v=>v?.kind===j);
       const status=has?effects[j]:j===k?'공장부터 가동':peer<0?'미발견':t.level<2?'연구소 필요':name(peer)+' 교역 '+l.routes[i][peer]+'/2회';
       const el=put('div','','techLine');el.classList.toggle('learned',has);
       el.style.setProperty('--dye',tint(j));el.innerHTML=icon(j)+'<b>'+techs[j]+'</b><span>'+status+'</span>'
     }
     put('p','연구소가 있으면 거래를 두 번 이상 마친 상대 마을의 기술을 배웁니다.');
     const plan=recipe(l,i);
     if(plan)put('div',plan.title+(t.pledged>l.beacons?' · 납품 완료':t.project?' · 투입 완료':' · 필요 자재')+'\n'+plan.cost.map((n,j)=>n?goods[j]+' '+n:null).filter(Boolean).join(' · '),'cargoSummary')
   }
   put('h4','운송 중');
   const flights=l.flights.filter(f=>!t||f.a===i||f.b===i);
   if(!flights.length)put('p','현재 운항 중인 화물선이 없습니다.');
   for(const f of flights){
     const {a,b}=f;
     put('div',name(a)+' '+goods[towns[a].kind]+' 2 ↔ '+name(b)+' '+goods[towns[b].kind]+' 2\n도착까지 '+Math.ceil(f.end-l.time)+'초','cargoSummary')
   }
   put('h4','항로별 거래');
   for(let a=0;a<3;a++)for(let b=a+1;b<4;b++){
     if(!towns[a]||!towns[b]||t&&a!==i&&b!==i)continue;
     put('div',name(a)+' ↔ '+name(b)+'　'+l.routes[a][b]+'건','routeTotal')
   }
   put('h4','산업과 교역 기록');
   const notes=l.events.filter(ev=>!t||ev.msg.includes(name(i)));
   if(!notes.length)put('p','원료 납품과 산업 선택을 기다리고 있어요.');
   for(const e of notes){
     const row=put('div','','eventRow'),at=document.createElement('time');
     at.textContent=clock(e.time);row.append(at,document.createTextNode(e.msg))
   }
 }
 function read(){
   previous=mode;mode='ledger';ledger();$('manifest').scrollTop=0;$('lab').scrollTop=0;refresh(true)
 }
 $('warehouses').innerHTML=goods.map((name,k)=>'<div style="--dye:'+colors[k]+'">'+icon(k)+'<span>'+name+'</span><b></b></div>').join('');
 $('orbitParts').innerHTML=goods.map(()=>'<div><b></b><small></small></div>').join('');
 $('labMap').onclick=()=>{
   const i=samples(s,record)?towns.findIndex((t,j)=>t&&!s.research.towns[j].ice):0;
   research(Math.max(0,i))
 };
 $('labTown').onclick=()=>research(selected);
 $('labBack').onclick=()=>switchTo(back,back==='town'?selected:-1);
 $('prevLab').onclick=()=>cycle(-1);$('nextLab').onclick=()=>cycle(1);
 $('giveIce').onclick=()=>{
   if(donate(s,record,selected)){tone(1050);persist();science()}
 };
 $('labLog').onclick=$('workshopTech').onclick=$('routeJournal').onclick=read;
 $('manifestClose').onclick=()=>switchTo(previous,selected);
 $('mapBack').onclick=$('orbitBack').onclick=()=>switchTo('map');
 $('orbitalMap').onclick=()=>switchTo('orbit');
 $('routesEnabled').onclick=()=>{l.enabled=!l.enabled;persist();map()};
 $('portToggle').onclick=()=>{const t=towns[selected];t.open=!t.open;persist();town()};
 $('prevPort').onclick=()=>cycle(-1);$('nextPort').onclick=()=>cycle(1);
 function cycle(d){
   let i=selected;do{i=(i+d+4)%4}while(!towns[i]);
   if(mode==='science')switchTo('science',i);else select(i)
 }
 function render(){
   for(const [id,type] of [['civilMap','map'],['science','science'],['civilTown','town'],['orbital','orbit'],['bill','ledger']])$(id).hidden=mode!==type;
   if(mode==='map')map();else if(mode==='science')science();else if(mode==='town')town();else if(mode==='orbit')orbit()
 }
 return {render,select,research,report(msg){notice=msg;expires=l.time+24},get science(){return mode==='science'||mode==='ledger'&&previous==='science'},reset(){mode='map';selected=-1},get focus(){return selected},get orbit(){return mode==='orbit'}}
}
