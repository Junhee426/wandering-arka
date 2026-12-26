import {$} from './hud.js';
import {names,villages,groups,local} from './v02/language.js?v=022';
import {specialty,stages,costs,partNames,ores} from './economy.js';

const line=(id,msg,k=2)=>'<div><button class="by '+['','blue','green'][k]+'" data-id="'+id+'">'+names[id]+'</button><span>'+msg+'</span></div>';
const role=w=>specialty(w)<0?(w.recent.length<8?'기술 습득 중':'다품목 제작'):partNames[specialty(w)]+' 전문';
const other=(town,id)=>groups[town][(groups[town].indexOf(id)+1)%10];
function conversation(x){
 const {town,stage,specialist,robot:id,resource:k,count,made,swaps,round}=x;
 const peer=other(town,id);
 const deal=swaps.find(p=>local(p.a)!==local(p.b))||swaps[0];
 if(stage)return line(id,'전지 '+costs[stage-1]+'개를 모았어!')+
   line(peer,['','공동 창고에 부품을 맡기자.','이제 공방에서 더 많이 만들자.','충전 시간이 짧아졌어!'][stage]);
 if(deal){
   const {a,b}=deal;
   if(local(a)!==local(b))return line(a,villages[local(a)]+'에서 전극 보냈어.',0)+line(b,'받았어! 외피 하나 보냈어.',1);
   if((round+a)%2)return line(a,'전극이 남아. 외피랑 바꿀래?',0)+line(b,'좋아! 외피 하나 보냈어.',1);
   return line(b,'외피 하나 줄게. 전극 있어?',1)+line(a,'응, 전극 하나 보냈어!',0)
 }
 if(specialist>=0)return line(specialist,partNames[x.role]+' 만드는 게 익숙해졌어.',x.role)+line(peer,'다음에도 부탁할게.');
 if(!count)return line(id,'작업장에 재고를 확인하러 왔어.')+line(peer,'광맥이 다시 차면 출발하자.');
 const report=[ores[k]+' '+count+'개를 가공했어.',partNames[k]+' '+count+'개 준비됐어!',ores[k]+' '+count+'개 가져왔어.'][(id+round)%3];
 return line(id,report,k)+line(peer,made?'전지 '+made+'개 조립 완료!':partNames[1-k]+(k?'이':'가')+' 더 필요하겠네.',1-k)
}
function title(x){
 const cross=x.swaps.some(p=>local(p.a)!==local(p.b));
 return x.round+'회차 · '+(x.stage?stages[x.stage]+' 완성':cross?'마을 간 교역':x.swaps.length?'부품 교환 '+x.swaps.length+'건':
   x.specialist>=0?'새로운 전문가':x.made?'전지 조립':'작업장 소식')
}
export function chronicle(s,choose){
 const e=s.industry,bodies=s.life.bots;
 let cached=null,until=0,where=-1;
 function action(event){
   const id=event.target.closest('button[data-id]')?.dataset.id;
   if(id!==undefined)choose(Number(id))
 }
 $('entries').onclick=$('talk').onclick=action;
 function personal(id){
   const w=e.workers[id],b=bodies[id],friend=w.partners.indexOf(Math.max(...w.partners));
   $('career').innerHTML='<b>'+role(w)+'</b>　전극 '+w.stock[0]+' · 외피 '+w.stock[1]+' · 교환 '+w.trades+'회';
   const jobs=w.recent.length;
   const count=w.recent.filter(k=>k===0).length;
   $('craft').innerHTML='<b>'+role(w)+'</b>　최근 '+jobs+'회 중 전극 '+count+' · 외피 '+(jobs-count)+
     '<br>숙련도　'+w.skill.map((x,i)=>partNames[i]+' '+Math.round(100*x)+'%').join('　')+
     '<br>평균 이동 소모　'+b.road.map((x,i)=>ores[i]+' '+(x===null?'–':Math.round(x)+'%')).join('　')+
     '<br>조립 전지 '+w.cells+'개　'+(w.partners[friend]?'주요 거래처 '+names[friend]+' · '+w.partners[friend]+'회':'거래 상대를 찾는 중')
 }
 function update(t){
   const v=e.towns[t],ids=groups[t],cost=costs[v.level];
   $('stageName').textContent=stages[v.level];
   $('nextStage').textContent=cost?'전지 '+v.bank+'/'+cost+' → '+stages[v.level+1]:'저장 '+v.bank+'개 · 전력 +6 MW';
   $('fill').style.width=(cost?Math.min(100,100*v.bank/cost):100)+'%';
   $('cells').textContent=v.cells+'개';$('trades').textContent=v.trades+'건';
   $('experts').textContent=ids.filter(id=>specialty(e.workers[id])>=0).length+'대';
   $('allowTrade').textContent=e.trade?'교환 켬':'교환 끔';$('allowTrade').setAttribute('aria-pressed',String(e.trade));
   $('connect').textContent=s.linked?'연결 중':'마을 연결';$('connect').setAttribute('aria-pressed',String(s.linked));
   // Keep a conversation readable even at 10×. Every delivery remains in the journal.
   if(where!==t||until<=performance.now()){
     const events=e.events.filter(x=>x.town===t);
     const unseen=where===t&&cached&&events.includes(cached)?events.slice(0,events.indexOf(cached)):events.slice(0,1);
     const x=unseen.find(a=>a.stage||a.specialist>=0)||unseen.find(a=>a.swaps.length)||events[0];
     if(x!==cached||t!==where){
       where=t;cached=x;until=performance.now()+2550;
       const team=ids.map(id=>bodies[id]);
       const first=team.find(b=>b.mine>=0);
       const scout=team.find(b=>b.state==='explore')?.id??ids[3];
       $('news').textContent=x?title(x):'첫 탐사 · 작업 준비';
       $('talk').innerHTML=x?conversation(x):first?
         line(first.id,ores[first.mine%2]+' 광맥을 찾았어.',first.mine%2)+line(other(t,first.id),'작업장에서 가공하자.'):
         line(scout,'근처부터 둘러볼게.')+line(other(t,scout),'구리와 규석이 필요해.')
     }
   }
 }
 function archive(t){
   const v=e.towns[t],events=e.events.filter(x=>x.town===t);
   $('ledgerTitle').textContent=villages[t]+' · 마을 기록';
   $('entries').innerHTML='<p>누적 전지 '+v.cells+'개 · 교환 '+v.trades+'건 · 마을 간 '+e.linkedTrades+'건</p>'+
     (events.map(x=>'<article><small>'+title(x)+' · 전지 +'+x.made+'</small><div class="conversation">'+conversation(x)+'</div>'+
       x.swaps.map(({a,b})=>'<p>'+(local(a)!==local(b)?'마을 간 · ':'')+names[a]+' 전극 1 ⇄ '+names[b]+' 외피 1</p>').join('')+'</article>').join('')||'<p>첫 납품을 기다리고 있어요.</p>')
 }
 function division(t){
   const ids=groups[t],workers=e.workers;
   $('ledgerTitle').textContent=villages[t]+' · 분업 현황';
   const counts=[0,1].map(k=>ids.filter(id=>specialty(workers[id])===k).length);
   $('entries').innerHTML='<p class="key"><b>전극 전문 '+counts[0]+'대</b>　<b>외피 전문 '+counts[1]+'대</b></p>'+
     '<div class="workRow columns"><span>이름</span><span>최근 제작 비율</span><span>주요 거래처</span></div>'+
     ids.map(id=>{
       const w=workers[id],k=specialty(w);
       const total=w.recent.length,n=w.recent.filter(x=>x===0).length;
       const most=Math.max(...w.partners),partner=w.partners.indexOf(most);
       const peer=most?names[partner]+' '+most+'회':'–';
       return '<button class="workRow" data-id="'+id+'" data-role="'+k+'"><b>'+names[id]+'</b>'+
        '<span><i class="ratio'+(total?'':' idle')+'"><i style="width:'+(total?100*n/total:0)+'%"></i></i>'+
        (total?'전극 '+n+' · 외피 '+(total-n):'첫 작업 전')+'</span><span>'+peer+'</span></button>'
     }).join('')+
     '<p>최근 최대 20회 기준입니다. 8회 이상 납품하고 한 부품의 비율이 80% 이상이면 이름에 전문 색이 표시됩니다. 로봇을 눌러 추적하세요.</p>'
 }
 return {personal,update,archive,division}
}
