import {Vector3} from './three.js';
import {chart} from './galactic-history.js';
import {unionColor} from './galaxy.js';
import {unionName} from './accords.js';
import {worldName,ores,colors,specialties,effects} from './colonies.js?v=0100';
import {$} from './hud.js';

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const angle0=.23;
const layers=['all','tree','trade','union'];
const learned=m=>specialties.filter((_,i)=>m.learned&(1<<i));
const peer=(r,id)=>r.a===id?r.b:r.a;
const uses=(r,id)=>r.a===id||r.b===id;

export function galaxyView(s,trip,{hold,select,report,preparation,obstacle}){
 const v=s.voyage,net=v.network,worlds=net.worlds,book=net.accords;
 const stats=trip.frontier.diplomacy.stats;
 const tray=$('galaxyLayers'),buttons=Array.from(tray.children);
 const slider=$('galSeek'),play=$('galPlay'),now=$('galNow');
 let angle=angle0,tilt=0,mode='all',past=null,playing=false,model,active=0,valid=false;
 const pool=[],dots=[],point=new Vector3();
 const end=()=>{past=null;playing=false;valid=false};
 const resetView=()=>{angle=angle0;tilt=0};
 const rotate=(dx,dy)=>{angle-=dx*.008;tilt=clamp(tilt+dy*.006,-.72,1.48)};
 const setMoment=n=>{past=n;valid=false;hold(false)};
 slider.oninput=()=>{playing=false;setMoment(Number(slider.value))};
 play.onclick=()=>{
   if(past===null||past>=v.last)past=book.started;
   playing=!playing;setMoment(past)
 };
 now.onclick=()=>{end();hold(false)};
 function advance(dt){
   if(!playing)return false;
   past+=dt*Math.max(12,(v.last-book.started)/16);
   if(past>=v.last)end();
   return true
 }
 buttons.forEach((b,i)=>b.onclick=()=>{
   mode=layers[i];buttons.forEach(x=>x.setAttribute('aria-pressed',String(b===x)));
   hold(false)
 });
 function current(){
   const t=past??s.league.time;
   if(!valid||model.time!==t||model.live!==(past===null)){
     model=chart(v,s.league.time,past);model.time=t;model.live=past===null;valid=true
   }
   return model
 }
 function visibleId(id){return current().worlds[id]?id:0}
 function summary(id){
   const d=current(),w=d.worlds[id],m=worlds[id],live=d.live;
   active=id;
   const entity=w.alliance?unionName(w.alliance):!id?'아르카 은하':id<3?'개척 본거지':worldName(w.root)+'계';
   const title=id?worldName(id)+' · '+entity:entity;
   const note=(live?'':'기록 · ')+(id?w.depth:d.depth)+'세대'+(!id&&d.depth?' 정착':'');
   const tagline=id?note:d.depth?note:live?'개척 준비':'기록 · 개척 준비';
   const metrics=[['정착지',d.settled+'곳'],['교역로',d.trade+'개'],['기술 교류',d.shared+'쌍'],['연합',d.alliances+'개']];
   const friends=id?d.links.filter(r=>r.kind==='trade'&&uses(r,id)):[];
   const news=book.events[0];
   let hint='행성을 눌러 항로를 살펴보세요.';
   if(id){
     const dest=friends.map(r=>worldName(peer(r,id))).join(' · ');
     hint=!w.landed?(id<3?'첫 탐사선 착륙 전':'개척선 항해 중')+' · '+worldName(w.parent)+' 출발':
       mode==='union'&&w.alliance?entity+' · 회원 행성 '+d.worlds.filter(p=>p.alliance===w.alliance).length+'곳':
       mode==='tree'?worldName(m.parent)+' → '+worldName(id)+' · '+ores[m.biome]:
       dest?ores[m.biome]+' 수출 ↔ '+dest:worldName(m.parent)+'에서 개척 · '+ores[m.biome]
   }else if(mode==='union'){
     hint=d.members?'회원 행성 '+d.members+'곳 · 같은 색 고리는 같은 연합입니다.':'기술을 공유하고 세 번 거래하면 연합을 맺습니다.'
   }else if(mode==='trade'){
     hint=d.trade?'계보 간 교역로 '+d.cross+'개 · '+(live?'교역 '+stats.deliveries+'회 완료':'밝은 선은 계보 간 교역로입니다.'):'두 우주항이 서로 다른 자원을 교환합니다.'
   }else if(mode==='tree'){
     hint='아르카에서 바깥쪽으로 한 고리씩 세대가 늘어납니다.'
   }else if(!live){
     hint=d.front?'최근 착륙 · '+worldName(worlds[d.front].parent)+' → '+worldName(d.front):'아르카에서 첫 행성 탐사를 준비합니다.'
   }else if(obstacle())hint=obstacle();
   else if(news)hint=news.text;
   else if(!s.league.beacons)hint=preparation().next+' · 첫 중계기 가동 후 출항';
   else hint=net.events[0]?.text||v.events[0]?.text||'로봇들이 탐사선 부품을 모으고 있습니다.';
   report(title,tagline,1,metrics,hint);
   $('journey').style.setProperty('--accent',w.alliance?unionColor(w.alliance):id?colors[m.biome]:'#81f0de');
   slider.min=book.started;slider.max=Math.max(book.started+1,v.last);
   slider.value=String(Math.floor(d.time));slider.disabled=play.disabled=v.last<=book.started;
   slider.setAttribute('aria-valuetext',time(d.time));
   text($('galTime'),time(d.time));
   text(play,playing?'Ⅱ':live?'↺':'▶');
   play.setAttribute('aria-label',playing?'기록 재생 멈춤':live?'확장 과정 다시 보기':'기록 재생');
   now.setAttribute('aria-pressed',String(live));
   $('latestPlanet').disabled=!d.front
 }
 function draw(stage,t,cam,aspect){
   const data=current();
   Object.assign(data,{mode,angle,tilt,selected:active,through:Infinity});
   stage.update(t,data);stage.look(cam,aspect)
 }
 function place(cam,stage,w,h,W,H,live){
   tray.hidden=!live;
   if(!live){for(const item of pool)item.el.hidden=true;return}
   tray.style.left=W/2+'px';tray.style.maxWidth=W-16+'px';
   const d=current(),points=stage.positions;
   const limit=Math.min(12,Math.max(3,Math.floor(W*H/21500)));
   let n=0;
   for(let i=0;i<points.length;i++){
     const p=points[i];
     if(!p)continue;
     const q=dots[n]??={};
     point.copy(p).project(cam);
     q.x=(1+point.x)*w/2;q.y=(1-point.y)*h/2;q.id=i;
     q.r=stage.radii[i]*h*cam.projectionMatrix.elements[5]/(2*(cam.position.z-p.z));
     if(q.x<0||q.x>W||q.y<0||q.y>H)continue;
     n++
   }
   dots.length=n;
   const order=[active,0];
   if(active)for(const r of d.links)if(uses(r,active))order.push(peer(r,active));
   if(mode==='union'){
     const seen=new Set();
     for(const p of d.worlds)if(p.alliance&&!seen.has(p.alliance)){seen.add(p.alliance);order.push(p.id)}
   }
   order.push(1,2,d.front);
   for(let i=n-1;i>=0&&order.length<limit*4;i--)order.push(dots[i].id);
   let used=0;
   const conflicts=(x,y,half)=>{
     for(let j=0;j<used;j++)if(Math.abs(pool[j].x-x)<half+pool[j].half+5&&Math.abs(pool[j].y-y)<27)return true;
     return dots.some(q=>Math.abs(q.x-x)<half+q.r+2&&Math.abs(q.y-y)<q.r+10)
   };
   for(const id of new Set(order)){
     if(used>=limit)break;
     const q=dots.find(p=>p.id===id);
     if(!q||!d.worlds[id])continue;
     const a=d.worlds[id].alliance;
     if(mode==='union'&&!a&&id&&active!==id&&d.members)continue;
     if(mode==='union'&&active&&d.worlds[active].alliance&&a!==d.worlds[active].alliance&&id)continue;
     const name=mode==='union'&&a&&active===0?unionName(a):worldName(id);
     if(pool.slice(0,used).some(i=>i.el.textContent===name))continue;
     const half=8+name.length*6.5,x=clamp(q.x,half+5,W-half-5);
     let y;
     for(const side of [1,-1]){
       const target=q.y+side*(q.r*(id===active?1.55:1.19)+15);
       if(target>H-17||target<62||conflicts(x,target,half))continue;
       y=target;break
     }
     if(!y&&active===id)y=clamp(q.y+(q.y>H*.63?-1:1)*(q.r*1.5+14),62,H-17);
     if(!y)continue;
     const item=pool[used]??=createLabel(),el=item.el;
     Object.assign(item,{x,y,half,id});el.hidden=false;
     el.classList.toggle('primary',active===id);
     el.style.color=active===id?'#fff':a&&mode==='union'?unionColor(a):id?colors[d.worlds[id].biome]:'#9affe6';
     el.style.left=x+'px';el.style.top=y+'px';text(el,name);
     used++
   }
   for(let i=used;i<pool.length;i++)pool[i].el.hidden=true
 }
 function createLabel(){
   const el=document.createElement('span');el.className='galaxyTag';
   $('indicators').appendChild(el);return {el}
 }
 function pick(x,y){
   let id=-1,best=Infinity;
   for(const q of dots){
     const dist=Math.hypot(x-q.x,y-q.y);
     if(dist<Math.max(15,q.r+6)&&dist<best){best=dist;id=q.id}
   }
   for(const p of pool)if(!p.el.hidden&&Math.abs(x-p.x)<=p.half&&Math.abs(y-p.y)<=14){id=p.id;break}
   if(id<0&&!active)return false;
   select(5,Math.max(0,id));return true
 }
 function journal(id,el,line,node,clock){
   const m=worlds[id],routes=book.routes;
   function jump(i){
     const button=node(el,'button',worldName(i)+' ↗');
     button.onclick=()=>select(5,i)
   }
   function route(r){
     const a=worlds[r.a],b=worlds[r.b],t=r.flight;
     const allied=a.alliance&&a.alliance===b.alliance;
     node(el,'h3',worldName(r.a)+' ↔ '+worldName(r.b));
     line('물자 교환',ores[a.biome]+' 3 ↔ '+ores[b.biome]+' 3','#ffd382');
     line('운항',r.trips+'회 완료 · '+(t?Math.ceil(t.end-s.league.time)+'초 후 도착':v.enabled?'다음 거래 준비':'출항 보류'));
     line('협력',allied?'연합 교역 · 항해 시간 −25%':r.shared?'기술 공유 중':r.trips>=2?'양쪽 연구소 대기':'기술 공유까지 '+(2-r.trips)+'회');
     jump(id?peer(r,id):r.a);if(!id)jump(r.b)
   }
   if(m){
     node(el,'h3',worldName(id)+' · '+worldName(m.root)+'계');
     line('소속',unionName(m.alliance),m.alliance?unionColor(m.alliance):null);
     if(m.alliance){
       const group=worlds.filter(w=>w?.alliance===m.alliance);
       line('가입 시점',clock(m.joined)+' · 회원 행성 '+group.length+'곳')
     }
     const tech=learned(m);
     line('외부 기술',tech.length?tech.length+'종 도입':'교류 전');
     for(const name of tech)line(name,effects[specialties.indexOf(name)],'#9bf5da');
     const links=routes.filter(r=>uses(r,id));
     if(!links.length)line('교역 조건','다른 계보의 우주항과 서로 다른 원료 19개씩 확보');
     for(const r of links)route(r);
     const back=node(el,'button','전체 연합 보기 ›');
     back.onclick=()=>{el.replaceChildren();$('lab').scrollTop=0;journal(0,el,line,node,clock)};
     return
   }
   node(el,'h3','두 계보의 교류');
   line('계보 간 교역',routes.length+'개 노선 · '+stats.deliveries+'회 완료','#ffd382');
   line('기술 습득','행성별 신규 도입 합계 '+stats.shares+'건','#8ef4da');
   line('연합',stats.alliances+'개 · 회원 행성 '+stats.members+'곳','#d7bbff');
   if(!stats.alliances)line('결성 조건','교역 2회와 양쪽 연구소로 기술 공유 · 3회부터 결성');
   const groups=new Map();
   for(const w of worlds.slice(1))if(w.alliance){
     if(!groups.has(w.alliance))groups.set(w.alliance,[]);
     groups.get(w.alliance).push(w)
   }
   for(const [a,group] of groups){
     const title=node(el,'h3',unionName(a)+' · '+group.length+'곳');title.style.color=unionColor(a);
     for(const w of group)jump(w.id)
   }
   if(book.events.length){
     node(el,'h3','최근 교류');
     for(const e of book.events.slice(0,6))line(clock(e.time),e.text)
   }
   if(!routes.length)return;
   node(el,'h3','계보 간 항로');
   let show=routes.length;
   const more=node(el,'button');
   function batch(){
     more.remove();
     const stop=Math.max(0,show-6);
     while(show>stop)route(routes[--show]);
     if(show){text(more,'항로 더 보기 · 남은 '+show+'개');el.appendChild(more)}
   }
   more.onclick=batch;batch()
 }
 return {rotate,resetView,advance,draw,summary,place,pick,end,journal,visibleId,
   get count(){return current().worlds.length},get front(){return current().front},get past(){return past!==null}}
}
