import {$,button} from './hud.js';
import {names,villages} from './language.js';
import {specialty,stages,partNames,ores,costs,townOf} from './economy.js';

const inks=['#76f9de','#ffb073','#9fcbff','#d5a7ff','#ffe29e','#7ce5ff'];
export function speaker(id){
 return '<span class="speaker" style="--ink:'+inks[id]+'"><i class="botFace"></i>'+names[id]+'</span>'
}
function line(id,str){return '<div class="utterance">'+speaker(id)+'<span>'+str+'</span></div>'}
function craft(b){
 const k=specialty(b);
 return k<0?(b.recent.length<8?'기술 습득 중':'두 부품 제작'):partNames[k]+' 전문'
}
// Text describes a settled transaction. No simulated request is counted as a sale.
export function conversation(e){
 const id=e.robot,other=e.town*3+(id+1)%3;
 const deal=e.swaps.find(({a,b})=>townOf(a)!==townOf(b))||e.swaps[0];
 if(e.stage)return line(id,'전지 '+costs[e.stage-1]+'개를 모았어!')+line(other,[null,'이제 창고에 부품을 맡기자.','조립 공방이 드디어 열렸어!','발전기가 돌아가기 시작했어!'][e.stage]);
 if(e.specialist>=0)return line(e.specialist,partNames[e.role]+' 만드는 게 익숙해졌어.')+line(e.town*3+(e.specialist+1)%3,'좋아. 필요하면 서로 바꾸자.');
 if(deal){
   const {a,b}=deal;
   if(townOf(a)!==townOf(b))return line(a,villages[townOf(a)]+'에서 전극 하나 보냈어.')+line(b,'도착했어! 외피 하나 보낼게.');
   const choices=[
    [a,'전극이 남아. 외피랑 바꿀래?',b,'좋아! 외피 하나 보냈어.'],
    [b,'전극 하나만 있으면 되는데…',a,'내 거 써. 외피 잘 받았어!'],
    [a,names[b]+', 외피 하나 줄래?',b,'여기 있어. 전극 고마워.'],
    [b,'외피를 하나 더 만들었어.',a,'마침 잘됐다. 전극 받아!'],
    [a,'전극 하나 보낼게. 받았어?',b,'응. 나도 외피 보냈어!'],
    [b,'내 외피랑 네 전극을 합치자.',a,'좋아. 우리 둘 다 만들 수 있겠네.']
   ];
   const [i,x,j,y]=choices[(e.round+a+2*b)%choices.length];
   return line(i,x)+line(j,y)
 }
 const mined=ores[e.resource]+' '+e.count+'개',name=partNames[e.resource];
 const report=[mined+'로 '+name+(e.resource?'를':'을')+' 만들었어.',mined+' 캤어. 작업장에 둘게.',name+' '+e.count+'개 준비됐어!'][e.round%3];
 const answer=e.made?['오늘은 전지 '+e.made+'개를 조립했어.','전지 '+e.made+'개 완성!','전지 '+e.made+'개를 모았어.'][e.round%3]:'아직 두 부품이 다 안 모였어.';
 return line(id,report)+line(other,answer)
}
function first(s,t){
 const id=3*t,a=s.orders[id],j=[id+1,id+2].find(i=>s.orders[i]!==a)??id+1;
 return line(id,'난 '+ores[a]+(a?'을':'를')+' 캐러 갈게.')+
 line(j,s.orders[j]===a?'나도 같이 갈게!':'그럼 난 '+ores[1-a]+(a?'를':'을')+' 모을게.')
}
export function community(s,signals,show){
 const cards=Array.from({length:3},(_,k)=>button($('roster'),'',()=>show(k),''));
 function update(t,notice){
   const v=s.towns[t],e=s.events.find(e=>e.town===t);
   const next=stages[v.level+1],cost=costs[v.level];
   $('stageName').textContent=stages[v.level];
   $('nextStage').textContent=next?'전지 '+v.bank+'/'+cost+' · 다음 '+next:'저장 전지 '+v.bank+'개 · 전력 +6 MW';
   $('fill').style.width=(next?Math.min(100,100*v.bank/cost):100)+'%';
   $('day').textContent=(e?e.round:1)+'일차';
   $('production').textContent=e?'전지 +'+e.made+'  ·  교환 '+e.swaps.length+'건':'첫 채취 준비';
   $('talk').innerHTML=notice?'<div class="systemNote">'+notice+'</div>':e?conversation(e):first(s,t);
   cards.forEach((card,k)=>{
     const id=3*t+k,b=s.workers[id],history=b.recent.length;
     const pct=history?Math.round(100*b.recent.filter(r=>!r).length/history):0;
     card.innerHTML=speaker(id)+'<div class="balance '+(history?'':'empty')+'"><i style="width:'+pct+'%"></i></div><small class="'+(specialty(b)!==-1?'spec':'')+'">'+craft(b)+'</small>';
     card.setAttribute('aria-label',names[id]+' · '+craft(b)+' · 재고와 숙련도 보기')
   });
   $('allowTrade').textContent=s.trade?'교환 켬':'교환 끔';$('allowTrade').setAttribute('aria-pressed',String(s.trade));
   $('connect').textContent=signals.linked?'연결 중':'마을 연결';$('connect').setAttribute('aria-pressed',String(signals.linked));
 }
 function archive(t,k){
   const v=s.towns[t],id=3*t+k,b=s.workers[id];
   const e=$('entries');
   if(k<0){
    $('archiveTitle').textContent=villages[t]+' · 대화 기록';
    let list='<p>누적 전지 '+v.cells+'개 · 부품 교환 '+v.trades+'건</p>';
    if(!s.round)list+='<p>첫 작업을 마치면 여기에 기록됩니다.</p>';
    for(const entry of s.events.filter(x=>x.town===t)){
      const {round,made,stage,specialist,role,swaps}=entry;
      list+='<article><div class="memoHead"><strong>'+round+'일차</strong><span>전지 +'+made+' · 교환 '+swaps.length+'건</span></div>'+
       '<div class="dialogue">'+conversation(entry)+'</div>';
      for(const {a,b} of swaps)list+='<p>'+(townOf(a)===townOf(b)?'':'마을 간 교역 · ')+names[a]+' 전극 1 ⇄ '+names[b]+' 외피 1</p>';
      if(stage)list+='<p class="milestone">'+stages[stage]+' 완공 · 전지 '+costs[stage-1]+'개 사용</p>';
      if(specialist>=0)list+='<p class="milestone">'+names[specialist]+' · '+partNames[role]+' 전문화</p>';
      list+='</article>'
    }
    e.innerHTML=list
   }else{
    $('archiveTitle').textContent=names[id]+' · '+craft(b);
    const count=b.recent.length,job=s.orders[id];
    e.innerHTML='<p>선택한 작업 · '+ores[job]+' 채취 → '+partNames[job]+' 제작</p>'+
      partNames.map((name,j)=>'<div class="skillInfo"><strong style="color:'+(j?'#8edbff':'#ffb775')+'">'+name+'</strong><span>재고 '+b.stock[j]+'개</span><span>숙련 '+Math.round(b.skill[j]*100)+'%</span></div>').join('')+
      '<p>최근 '+count+'회 작업 · 전극 '+b.recent.filter(j=>!j).length+'회, 외피 '+b.recent.filter(Boolean).length+'회</p>'+
      '<p>반복하면 숙련도가 올라 한 번에 두 개를 얻기 쉬워요. 같은 부품이 쌓이면 다른 일을 택할 수도 있어요.</p>'+
      '<p>누적 전지 '+b.cells+'개 · 교환 '+b.trades+'건 · '+signals.robots[id].gen+'세대</p>'
   }
   e.scrollTop=0
 }
 return {update,archive}
}
