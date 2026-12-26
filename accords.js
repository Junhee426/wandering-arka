// Rubel and Sera's descendants exchange equal shipments. A route records
// both sides of the contract, so reloading a flight never debits it twice.
import {worldName,specialties} from './colonies.js?v=0100';

const names=['여명','은빛','오로라','해담','푸른별','새솔','한울','이슬','미리내','나래','별빛','여울'];
export function unionName(id){
 if(!id)return '미가입';
 return names[(id-1)%names.length]+(id>names.length?' '+Math.ceil(id/names.length):'')+' 연합'
}
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const bit=k=>k<0?0:1<<k;
const native=m=>bit(m.biome)|bit(m.lesson);
const known=m=>native(m)|m.learned;
function size(mask){
 let n=0;
 for(;mask;mask&=mask-1)n++;
 return n
}
const duration=(r,a,b)=>a.alliance&&a.alliance===b.alliance?Math.ceil(.75*r.travel):r.travel;
const eligible=(a,b)=>a.level>=4&&b.level>=4&&a.root!==b.root&&a.biome!==b.biome&&(a.id>2||b.id>2);

export function validAccords(net,v){
 const w=net.worlds,c=net.accords;
 // A v0.9 save has neither the register nor foreign technologies.
 if(c===undefined)return w.slice(1).every(m=>m&&!m.learned&&!m.alliance&&!m.joined);
 const date=x=>nat(x)&&x>=c.started&&x<=v.last;
 if(!c||!nat(c.started)||c.started>v.last||!Array.isArray(c.routes)||c.routes.length>=w.length||
    !Array.isArray(c.events)||c.events.length>60||
    !c.events.every(e=>e&&date(e.time)&&typeof e.text==='string'&&e.text.length<120))return false;
 const links=new Set(),groups=new Set(),signed=new Set(),order=new Uint8Array(w.length);
 const exported=new Float64Array(w.length),imported=new Float64Array(w.length);
 for(let i=1;i<w.length;i++){
   const m=w[i];
   if(!m||m.id!==i||m.root!==(i<3?i:w[m.parent]?.root)||![1,2].includes(m.root)||
      !nat(m.learned)||m.learned>63||(m.learned&native(m))||!nat(m.alliance)||m.alliance>=w.length||
      ((m.learned||m.alliance)&&m.level<7)||(m.alliance?(!date(m.joined)||!m.joined):m.joined!==0))return false;
   if(m.alliance)groups.add(m.alliance)
 }
 for(const r of c.routes){
   if(!r||![r.a,r.b,r.trips,r.travel,r.ready].every(nat)||!w[r.a]||!w[r.b])return false;
   const a=w[r.a],b=w[r.b],key=r.a+'-'+r.b;
   if(a.root!==1||!eligible(a,b)||links.has(key)||++order[r.a]>2||++order[r.b]>2||
      !date(r.opened)||r.travel<24||r.travel>60||r.ready>v.last+48||
      typeof r.shared!=='boolean'||(r.shared?(r.trips<2||a.level<7||b.level<7||!date(r.sharedAt)||r.sharedAt<=r.opened):r.sharedAt!==0))return false;
   links.add(key);
   if(r.shared&&r.trips>=3&&a.alliance&&a.alliance===b.alliance){signed.add(r.a);signed.add(r.b)}
   const f=r.flight;
   if(f!==null&&(!f||!date(f.start)||f.start<r.opened||!nat(f.end)||f.end<=v.last||
      ![r.travel,Math.ceil(.75*r.travel)].includes(f.end-f.start)))return false;
   for(const id of [r.a,r.b]){
     exported[id]+=3*(r.trips+Number(!!f));
     imported[id]+=3*r.trips
   }
 }
 for(let i=1;i<w.length;i++){
   const m=w[i];
   if(exported[i]>m.sent||imported[i]>m.imports+m.consumed||
      m.alliance&&(!signed.has(i)||m.alliance>groups.size)||m.learned&&!order[i])return false
 }
 return true
}

export function accords(net,v,ore,debit,log){
 const w=net.worlds,c=net.accords??={started:v.last,routes:[],events:[]};
 const {routes,events}=c,stats={deliveries:0,shares:0,alliances:0,members:0};
 const partners=[null],members=[null],incoming=[];
 function register(){
   for(let i=partners.length;i<w.length;i++){
     const m=w[i];
     m.root=i<=2?i:w[m.parent].root;
     m.learned??=0;m.alliance??=0;m.joined??=0;
     partners.push([]);
     stats.shares+=size(m.learned);
     if(m.alliance){
       (members[m.alliance]??=[]).push(m);
       stats.members++
     }
   }
   stats.alliances=members.length-1
 }
 register();
 for(const r of routes){
   partners[r.a].push(r);partners[r.b].push(r);
   stats.deliveries+=r.trips
 }
 function event(text){
   events.unshift({time:v.last,text});
   if(events.length>60)events.pop()
 }
 // Labs never charge for information already inherited or discovered.
 function learn(m,mask){
   const gain=mask&~known(m);
   if(!gain)return;
   m.learned|=gain;stats.shares+=size(gain);
   event(worldName(m.id)+' · '+specialties.filter((_,k)=>gain&bit(k)).join(' · ')+' 습득')
 }
 function exchange(m,mask){
   if(!(mask&~known(m)))return;
   if(!m.alliance)learn(m,mask);
   else for(const peer of members[m.alliance])learn(peer,mask)
 }
 function enroll(m,id){
   m.alliance=id;m.joined=v.last;
   members[id].push(m);stats.members++
 }
 function cooperate(r,a,b){
   if(r.trips<2||a.level<7||b.level<7)return;
   if(!r.shared){
     r.shared=true;r.sharedAt=v.last;
     event(worldName(a.id)+' ↔ '+worldName(b.id)+' · 기술 공유')
   }
   // Later arrivals carry any new designs from the partner's federation.
   exchange(a,known(b));exchange(b,known(a));
   if(r.trips<3||a.alliance&&b.alliance)return;
   if(!a.alliance&&!b.alliance){
     const id=++stats.alliances;
     members[id]=[];
     enroll(a,id);enroll(b,id);
     event(worldName(a.id)+' · '+worldName(b.id)+' → '+unionName(id)+' 결성')
   }else{
     const joining=a.alliance?b:a,id=a.alliance||b.alliance;
     enroll(joining,id);
     event(worldName(joining.id)+' · '+unionName(id)+' 가입')
   }
   // On accession, every member contributes to a shared research archive.
   const peers=members[a.alliance],archive=peers.reduce((mask,m)=>mask|known(m),0);
   for(const peer of peers)learn(peer,archive)
 }
 function depart(r,a,b){
   for(const m of [a,b]){
     debit(m,3);m.sent+=3;incoming[m.id]+=3
   }
   r.flight={start:v.last,end:v.last+duration(r,a,b)}
 }
 function contact(){
   // Nearby ports with complementary specialties and low inventory score
   // highest. Examine a bounded number of candidates per port each round.
   const free=[null,[],[]];
   for(let i=1;i<w.length;i++){
     const m=w[i],p=partners[i];
     if(m.level>=4&&ore(m)>=19&&(!p.length||p.length===1&&m.alliance))free[m.root].push(m)
   }
   const other=free[2],n=other.length;
   if(!n)return;
   for(const a of free[1]){
     let chosen,high=-Infinity;
     const start=(a.id+Math.floor(v.last/12))%n;
     for(let k=0;k<Math.min(24,n);k++){
       const b=other[(start+k)%n];
       // Another port can claim the same candidate earlier in this round.
       // A second invitation is possible only after the first treaty.
       if(!eligible(a,b)||ore(b)<19||partners[b.id].length>=2||partners[b.id].length&&!b.alliance)continue;
       // Two established federations may connect their outer ports. A
       // shared trade lane does not merge their separate memberships.
       const bridge=a.alliance&&b.alliance;
       if(bridge&&(a.alliance===b.alliance||members[a.alliance].length<3||members[b.alliance].length<3))continue;
       const travel=24+Math.min(36,Math.abs(a.depth-b.depth)*4+((a.seed^b.seed)>>>0)%16);
       const id=a.alliance||b.alliance;
       const score=(bridge?-42:id?(members[id].length<4?18:-26):0)+
         7*size(known(a)^known(b))+Math.min(ore(a),ore(b))*.3-a.imports-b.imports-travel;
       if(score>high){chosen={b,travel};high=score}
     }
     if(!chosen)continue;
     const {b,travel}=chosen;
     const r={a:a.id,b:b.id,opened:v.last,travel,ready:0,flight:null,trips:0,shared:false,sharedAt:0};
     partners[a.id].push(r);partners[b.id].push(r);routes.push(r);
     depart(r,a,b);
     event(worldName(a.id)+' ↔ '+worldName(b.id)+' · 새 교역로 개통')
   }
 }
 function step(){
   register();
   for(const r of routes){
     const a=w[r.a],b=w[r.b],f=r.flight;
     const arrived=f&&f.end<=v.last;
     if(arrived){
       a.imports+=3;b.imports+=3;r.trips++;stats.deliveries++;
       r.flight=null;r.ready=v.last+32;
       if(r.trips===1)event(worldName(a.id)+' ↔ '+worldName(b.id)+' · 첫 교역 완료')
     }
     if(!r.shared||arrived)cooperate(r,a,b)
   }
   if(!v.enabled)return;
   incoming.length=w.length;incoming.fill(0);
   for(let i=3;i<w.length;i++){
     const m=w[i],h=m.ship;
     if(h.flight?.qty)incoming[h.at===i?m.parent:i]+=h.flight.qty
   }
   for(const r of routes)if(r.flight){incoming[r.a]+=3;incoming[r.b]+=3}
   for(const r of routes){
     if(r.flight||r.ready>v.last)continue;
     const a=w[r.a],b=w[r.b];
     // The first three exchanges use reserved diplomatic berths. Afterwards
     // leave room for local shipments. Following two long production cycles
     // without a departure, either side may open one extra berth.
     const limit=v.last-r.ready>=120?12:9;
     if(ore(a)<19||ore(b)<19||r.trips>=3&&(a.imports+incoming[r.a]>=limit||b.imports+incoming[r.b]>=limit))continue;
     depart(r,a,b)
   }
   if(v.last%12===0)contact()
 }
 return {step,stats}
}
