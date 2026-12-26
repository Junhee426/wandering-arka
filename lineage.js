import {$,icon} from './hud.js';
import {names,groups} from './v02/language.js?v=022';
import {plans,skillNames,kidNames,capacityFor,output,nextType} from './growth.js?v=070';
import {inventions} from './research.js';

const symbols={fab:'city',habitat:'house',robot:'bot',school:'people',depot:'crystal',solar:'bolt',spire:'orbit'};
export const duties={maintain:'시설 점검',learn:'학습',teach:'지도',mine:'잔석 회수',carry:'운반',build:'건설',assemble:'조립'};
const percent=n=>Math.round(100*n)+'%';
function tutor(i,b){return b.mentor<10?names[groups[i][b.mentor]]:kidNames[i][b.mentor-10]}
function lessons(b){
 if(!b.mentorKnowledge)return '전수 · '+(b.inherited.join(' · ')||'기초 실습');
 return '스승 · '+(b.mentorKnowledge.join(' · ')||'기초 실습')+(b.libraryKnowledge.length?'<br>도서관 · '+b.libraryKnowledge.join(' · '):'')
}
export function lineage(s,world){
 function practice(i,j){
   const lab=world?.research?.towns[i],a=lab?.students[j];
   return a?.known?'<br>연구 설계 · '+inventions[lab.path][a.known-1]+(a.atBirth?' (탄생 시 '+a.atBirth+'단계)':' (실습)'):''
 }
 let cursor=-1;
 function index(i){
   const n=s.growth[i].children.length;
   return cursor<0||cursor>=n?n-1:cursor
 }
 function select(i,k){
   const n=s.growth[i].children.length;
   cursor=n&&k!==-1?(k+n)%n:-1;
   display(i)
 }
 function profile(i,t){
   const j=index(i),n=t.children.length,b=t.children[j];
   $('prevChild').disabled=$('nextChild').disabled=n<2;
   $('prevChild').onclick=()=>select(i,(j+n-1)%n);
   $('nextChild').onclick=()=>select(i,(j+1)%n);
   if(!b){
     $('succession').innerHTML='<strong>첫 세대</strong> · 탐사 로봇 10대';
     $('inheritance').innerHTML='<div class="waiting">'+(t.project?.type==='robot'?'공장에서 첫 제자를 조립하고 있어요.':!t.buildings.length?'광석을 캐면서 집을 지을 자재도 모아요.':'공장과 주거동을 갖추면 첫 제자를 만들어요.')+'<br>새 로봇이 태어나면 스승과 배운 기술이 표시돼요.</div>';
     return
   }
   $('succession').innerHTML='<strong>'+kidNames[i][j]+'</strong> <b>'+b.gen+'세대</b> · '+duties[b.job]+' <small>'+(j+1)+'/'+n+'</small>';
   const k=['build','assemble','maintain'].includes(b.job)?2:['mine','carry'].includes(b.job)?b.ore:b.learned.indexOf(Math.max(...b.learned));
   $('inheritance').innerHTML='<div class="growthLine"><span>스승 <b>'+tutor(i,b)+' '+(b.mentorGen??b.gen-1)+'세대</b></span><span>'+skillNames[k]+' <b>'+percent(b.learned[k])+' → '+percent(b.skill[k])+'</b></span></div>'+
    '<div class="legacyWords">'+lessons(b)+practice(i,j)+'</div>'
 }
 function progress(i,project){
   if(!project)return;
   const rate=Math.floor(100*project.progress)+'%';
   if($('planRate').textContent!==rate){$('planRate').textContent=rate;$('buildFill').style.width=rate}
 }
 function display(i){
   const v=s.towns[i],t=s.growth[i],p=t.project;
   const type=p?.type||nextType(t,v),cost=plans[type],locked=!v.level;
   $('cityDay').textContent=Math.max(1,s.round)+'회차';
   $('supply').innerHTML='<span>'+icon('crystal')+'자재 <b>'+t.material+'</b></span><span>'+icon('bolt')+'전지 <b>'+v.bank+'</b></span>';
   $('lots').textContent='건물 '+t.buildings.length+'/8동 · 정원 '+capacityFor(t)+'대';
   $('planIcon').innerHTML=icon(symbols[type]||'orbit');
   $('planName').textContent=!cost?'자립 도시 완성':locked?'공동 창고 준비':cost.name+(p?(type==='robot'?' 조립':' 건설'):' 준비');
   const amount=locked?v.bank/4:cost?Math.min(v.bank/cost.cells,t.material/cost.material):1;
   const waiting=p?.type==='robot'&&p.progress===.99&&groups[i].every(id=>{const c=s.workers[id].succession;return c&&s.round-c.born<4})&&!t.children.some(b=>s.round-b.born>=4);
   const label=locked?'전지 '+v.bank+'/4개':cost?'자재 '+cost.material+' · 전지 '+cost.cells:'도시 전력 +'+output(t)+' MW';
   $('planCost').textContent=waiting?'스승의 실습 대기 · 재료 투입 완료':locked?label+' 모으면 건설 시작':cost?label+(p?' 투입 완료':' 필요'):label+' · 기술 '+t.library.length+'종 보존';
   $('planRate').textContent=p?'':cost?'수집 중':'100%';
   $('buildFill').style.width=percent(Math.min(amount,1));
   $('blueprint').classList.toggle('waitingPlan',!p&&!!cost);
   progress(i,p);
   profile(i,t)
 }
 function journal(i){
   const t=s.growth[i];
   const rows=t.buildings.map(b=>({day:b.day,type:b.type,title:plans[b.type].name+' 완공',
     note:(b.builder===undefined?'':names[groups[i][b.builder]]+' 시공 · ')+(b.type==='habitat'?'충전 공간 확장':plans[b.type].effect)}));
   t.children.forEach((b,j)=>{
     const name=kidNames[i][j];
     rows.push({day:b.born,type:'robot',title:name+' · '+b.gen+'세대 탄생',
       note:'스승 '+tutor(i,b)+' '+(b.mentorGen??b.gen-1)+'세대<br>'+lessons(b)+practice(i,j)+
       '<div class="skillRows">'+skillNames.map((s,k)=>'<span>'+s+'<b>'+percent(b.learned[k])+' → '+percent(b.skill[k])+'</b></span>').join('')+'</div>'+
       (b.knowledge.length>b.inherited.length?'추가 습득 · '+b.knowledge.filter(k=>!b.inherited.includes(k)).join(' · '):'')})
   });
   $('chronicle').innerHTML='<p>지금까지 자재 '+t.used+'개와 전지 '+s.towns[i].invested+'개를 투입했어요.'+(t.children.length?' 숙련도는 전수 당시와 현재를 비교해요.':'')+'</p>'+
   rows.sort((a,b)=>b.day-a.day).map(r=>'<article>'+icon(symbols[r.type])+'<div><strong>'+r.title+'</strong><small>'+r.day+'회차</small><div>'+r.note+'</div></div></article>').join('')+
   '<article>'+icon('bot')+'<div><strong>첫 정착</strong><div>'+groups[i].map(id=>names[id]).join(' · ')+'</div></div></article>'
 }
 return {display,select,progress,journal,index,reset(){cursor=-1}}
}
