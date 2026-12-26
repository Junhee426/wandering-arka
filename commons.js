import {$,tone} from './hud.js';
import {names,groups,local,villages} from './v02/language.js?v=022';
import {activities} from './colonists.js?v=051';
import {plots} from './ridge.js';

const clock=n=>Math.floor(n/60)+'분 '+String(n%60).padStart(2,'0')+'초';
const text=(id,word)=>{if($(id).textContent!==word)$(id).textContent=word};

export function commons(s,simulation,choose,persist){
 const {data,ties,surveyed}=simulation.pioneers;
 const {camps,teams,allowed,logs}=data;
 const bodies=simulation.bots;
 let t=0,away=true,view='live',group=[],selected=0;
 const crew=Array.from({length:3},(_,k)=>{
   const btn=document.createElement('button');
   btn.innerHTML='<i></i><b></b><small></small>';
   btn.onclick=()=>{if(Number.isInteger(group[k]))choose(group[k])};
   $('crew').append(btn);return btn
 });
 function close(){
   view='live';$('socialLive').hidden=false;$('socialDetails').hidden=true;
   $('lab').scrollTop=0
 }
 function show(page,town,id){
   view=page;t=town;selected=id;
   $('socialLive').hidden=true;$('socialDetails').hidden=false;
   $('lab').scrollTop=0;
   if(page==='log')renderLog();else renderFriends()
 }
 function renderLog(){
   const main=$('socialContent');main.replaceChildren();
   text('socialTitle',villages[t]+' · 공동체 일지');
   const c=camps[t];
   const box=document.createElement('p');
   box.textContent=c?.level?plots[c.plot].name+' 창립 '+clock(c.founded)+' · 교대 '+c.shifts+'회':
     '개척단 결성과 에너지 지원, 마을 건설을 기록합니다.';
   main.append(box);
   for(const e of logs[t]){
     const row=document.createElement('div'),time=document.createElement('time');
     row.className='eventRow';time.textContent=clock(e.time);row.append(time,document.createTextNode(e.msg));main.append(row)
   }
   if(!logs[t].length)main.append('아직 첫 사건을 기다리고 있어요.')
 }
 function renderFriends(){
   const id=selected,peers=ties.friends(id);
   text('socialTitle',names[id]+'의 관계 · '+peers.length+'대');
   const roster=groups[t].map(j=>'<button data-pick="'+j+'" aria-pressed="'+(j===id)+'">'+names[j]+'</button>').join('');
   const entries=peers.map(j=>{
     const a=ties.stats(id,j),f=ties.affinity(id,j),trust=ties.trust(id,j),reverse=ties.trust(j,id);
     const facts=[];
     if(a.trades)facts.push('교환 '+a.trades);
     if(a.wins+a.misses)facts.push('교신 성공 '+a.wins+'/'+(a.wins+a.misses));
     if(a.given)facts.push('지원 '+a.given);
     if(a.received)facts.push('도움 받음 '+a.received);
     return '<button class="bondRow" data-follow="'+j+'"><span><b>'+names[j]+'</b><small>'+villages[local(j)]+'</small></span>'+
       '<span><span class="meters"><i>친밀 '+f+'</i><i>신뢰 '+trust+'</i><i>상대 신뢰 '+reverse+'</i></span>'+
       '<span class="bondScale"><i style="width:'+f+'%"></i><i style="width:'+trust+'%"></i></span>'+
       '<small>'+facts.join(' · ')+'</small></span></button>'
   }).join('');
   $('socialContent').innerHTML='<div class="crewList">'+roster+'</div><p>'+names[id]+'의 신뢰와 상대가 느끼는 신뢰는 다를 수 있어요. 아래 이름을 누르면 해당 로봇을 따라갑니다.</p>'+
     (entries||'<p>교신과 교환을 시작하면 관계가 여기에 나타납니다.</p>');
   $('lab').scrollTop=0
 }
 $('socialContent').onclick=ev=>{
   const btn=ev.target.closest('button');if(!btn)return;
   if(btn.dataset.pick!==undefined){selected=Number(btn.dataset.pick);renderFriends()}
   else if(btn.dataset.follow!==undefined)choose(Number(btn.dataset.follow))
 };
 // Before departure, surface a real pair with the strongest mutual confidence.
 function contacts(town){
   const scores=[];
   const ids=groups[town];
   for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
     const a=ids[i],b=ids[j],f=ties.affinity(a,b);
     if(!f)continue;
     scores.push({a,b,score:f+Math.min(ties.trust(a,b),ties.trust(b,a))})
   }
   scores.sort((a,b)=>b.score-a.score);
   const pair=scores[0];
   if(!pair)return [];
   const ids2=[pair.a,pair.b],third=scores.find(x=>ids2.includes(x.a)!==ids2.includes(x.b));
   if(third)ids2.push(ids2.includes(third.a)?third.b:third.a);
   return ids2
 }
 function display(town){
   t=town;
   const c=camps[t],v=s.industry.towns[t],team=teams[t],site=c?plots[c.plot]:null;
   const step=c?.level?3:c?2:team?1:0;
   group=team||contacts(t);
   const built=c?.level>0,arrivals=group.filter(id=>bodies[id].state==='construct').length;
   const title=built?site.name+(c.level===2?' · 발전소 가동':' · 새 마을'):c?site.name+' 개척 중':team?'개척단 결성':group.length?'교류한 이웃':'첫 만남을 기다리는 중';
   text('crewTitle',title);
   text('giftCount','에너지 지원 '+data.aid[t]+'회');
   for(const [i,el] of [...$('milestones').children].entries()){
     el.className=i<step||built?'done':i===step?'active':''
   }
   $('crew').hidden=!group.length;$('firstBond').hidden=!!group.length;
   for(let k=0;k<crew.length;k++){
     const btn=crew[k],id=group[k];btn.disabled=id===undefined;
     btn.classList.toggle('captain',id!==undefined&&c?.keeper===id);
     const name=id===undefined?'모집 중':names[id],task=id===undefined?'동료 찾기':activities[bodies[id].state];
     if(btn.children[1].textContent!==name)btn.children[1].textContent=name;
     if(btn.lastChild.textContent!==task)btn.lastChild.textContent=task;
     btn.style.setProperty('--tint',['#8df3dc','#ffc87c','#b9c6ff'][k]);
     btn.setAttribute('aria-label',name+' '+task)
   }
   let msg;
   if(built)msg='관리자 '+names[c.keeper]+' · 교대 '+c.shifts+'회 · 도시 전력 +'+(c.level*2)+' MW';
   else if(c)msg=arrivals===3?'전지 6개 도착 · 공동 건설 '+Math.floor(c.progress*100)+'%':'건설 전지 '+2*arrivals+'/6개 도착 · 대원 '+arrivals+'/3대';
   else if(!team)msg=group.length?names[group[0]]+' ↔ '+names[group[1]]+'　친밀 '+ties.affinity(group[0],group[1])+' · 신뢰 '+Math.min(ties.trust(group[0],group[1]),ties.trust(group[1],group[0])):'1×를 두 번 누르면 10배속으로 관찰합니다.';
   else if(!allowed[t])msg='개척 보류 중 · 기존 마을에서 일하고 있어요.';
   else if(!surveyed(t).length)msg='개척단이 새 마을 후보지를 직접 조사합니다.';
   else msg=v.level<2?'현지 조사 완료 · 조립 공방을 기다려요.':'개척 준비 · 공용 전지 '+Math.min(6,v.bank)+'/6개';
   text('crewNote',msg);
   text('switchCamp',c?(away?'본마을 보기':'개척지 보기'):allowed[t]?'개척 켬':'개척 보류');
   $('switchCamp').setAttribute('aria-pressed',String(c?away:allowed[t]));
   $('switchCamp').setAttribute('aria-label',c?(away?'본마을 보기':'개척지 보기'):'새 마을 개척 '+(allowed[t]?'켜짐':'보류 중'))
 }
 $('switchCamp').onclick=()=>{
   if(camps[t])away=!away;
   else{allowed[t]=!allowed[t];persist()}
   display(t);tone(620)
 };
 function best(town){return (teams[town]||contacts(town))[0]??groups[town][0]}
 function camera(town){
   const c=camps[town];if(!c||!away)return null;
   const site=plots[c.plot];
   if(!c.level&&!c.progress){
     const lead=teams[town].map(id=>bodies[id]).find(b=>b.state==='pioneer');
     if(lead)return {xy:[lead.x,lead.z],yaw:0,focus:lead.id};
     if(!teams[town].some(id=>bodies[id].state==='construct'))return null
   }
   return {xy:site.center,yaw:town?0:-1.12,focus:c.keeper}
 }
 function memory(id){
   const f=ties.friends(id)[0];
   text('bestFriend',f===undefined?'첫 협력을 기다리는 중':names[f]+' · 친밀도 '+ties.affinity(id,f)+' · 신뢰도 '+ties.trust(id,f)+'  ›')
 }
 function reset(){away=true;close()}
 return {display,show,close,reset,best,camera,memory,get group(){return group},get detail(){return view!=='live'}}
}
