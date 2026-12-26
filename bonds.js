// One record per pair. Familiarity is shared, but accepting a gift changes the
// recipient's confidence in the donor more than the donor's confidence in return.
import {groups,names} from './v02/language.js?v=022';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const idOK=id=>nat(id)&&id<names.length;
const clip=n=>Math.max(0,Math.min(100,n));
const key=(a,b)=>a<b?a+':'+b:b+':'+a;
const empty=()=>({affinity:0,forward:0,reverse:0,wins:0,misses:0,trades:0,sent:0,received:0});
// [shared affinity, lower ID's trust in higher ID, higher ID's trust in lower ID].
// 'sent' is a transfer by the lower ID. Public stats are always caller-relative.
const effects={
 wins:[16,18,18],misses:[4,-13,-13],trades:[22,24,24],
 sent:[26,14,32],received:[26,32,14]
};
function valid(data,round){
 if(!data||data.version!==1||!nat(data.lastRound)||data.lastRound>round||
    !data.pairs||typeof data.pairs!=='object'||Array.isArray(data.pairs))return false;
 for(const [k,p] of Object.entries(data.pairs)){
   const [a,b]=k.split(':').map(Number);
   if(!idOK(a)||!idOK(b)||b<=a||key(a,b)!==k||!p||
      ![p.wins,p.misses,p.trades,p.sent,p.received].every(nat)||
      ![p.affinity,p.forward,p.reverse].every(n=>nat(n)&&n<=100))return false;
   const interactions=Object.keys(effects);
   const total=k=>interactions.reduce((n,kind)=>n+p[kind]*Math.max(0,effects[kind][k]),0);
   if(!p.affinity||p.affinity!==clip(total(0))||p.forward>total(1)||p.reverse>total(2))return false;
 }
 return true
}

export function createBonds(s){
 const reuse=valid(s.bonds,s.round);
 if(!reuse)s.bonds={version:1,lastRound:s.round,pairs:{}};
 const data=s.bonds,pairs=data.pairs;
 function record(a,b,kind,count=1){
   if(a===b||!idOK(a)||!idOK(b))return;
   const p=pairs[key(a,b)]??=empty();
   p[kind]+=count;
   const [closeness,left,right]=effects[kind];
   p.affinity=clip(p.affinity+closeness*count);
   p.forward=clip(p.forward+left*count);
   p.reverse=clip(p.reverse+right*count);
 }
 if(!reuse){
   // v0.4 records trades on both workers. Read one side only, and do not
   // replay the last swap or infer signal partnerships from aggregate hits.
   const w=s.industry?.workers;
   for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
     const count=w?.[i]?.partners?.[j];
     if(count&&nat(count)&&w[j]?.partners?.[i]===count)record(i,j,'trades',count)
   }
 }
 function round(){
   if(data.lastRound>=s.round)return;
   for(const town of s.towns){
     const q=town.last;
     if(q&&!q.manual)record(q.speaker,q.receiver,q.ok?'wins':'misses');
   }
   for(const {a,b} of s.industry?.swaps??[])record(a,b,'trades');
   data.lastRound=s.round
 }
 function reset(id){
   for(let j=0;j<names.length;j++)delete pairs[key(id,j)]
 }
 function help(donor,recipient){
   record(donor,recipient,donor<recipient?'sent':'received')
 }
 function affinity(a,b){return pairs[key(a,b)]?.affinity??0}
 function trust(a,b){return pairs[key(a,b)]?.[a<b?'forward':'reverse']??0}
 function stats(a,b){
   const p=pairs[key(a,b)]??empty();
   return {trades:p.trades,wins:p.wins,misses:p.misses,
     given:a<b?p.sent:p.received,received:a<b?p.received:p.sent}
 }
 function salience(a,b){
   // Familiarity helps trusted partners, but cannot outweigh total mistrust.
   return trust(a,b)*(.6+.004*affinity(a,b))/100
 }
 function friends(id){
   return groups.flat().filter(b=>affinity(id,b)>0)
    .sort((a,b)=>salience(id,b)-salience(id,a)||affinity(id,b)-affinity(id,a))
 }
 function successes(a,b){
   const p=pairs[key(a,b)];
   return p?p.trades+p.wins+p.sent+p.received:0
 }
 function strength(a,b){
   const p=pairs[key(a,b)];
   if(!p||Math.min(p.forward,p.reverse)<14)return 0;
   return p.affinity+Math.min(p.forward,p.reverse)+Math.log1p(successes(a,b))
 }
 function team(town,eligible=()=>true){
   const members=groups[town].filter(id=>eligible(id));
   let best=null,score=0;
   for(const a of members){
     const contacts=members.filter(b=>strength(a,b)>0);
     for(let i=0;i<contacts.length;i++)for(let j=i+1;j<contacts.length;j++){
       const b=contacts[i],c=contacts[j];
       // Two mutually trusted links must connect all three residents.
       // Count real cooperation only on links with enough trust left.
       const bc=strength(b,c);
       if(successes(a,b)+successes(a,c)+(bc?successes(b,c):0)<4)continue;
       const value=strength(a,b)+strength(a,c)+.6*bc;
       if(value>score){best=[a,b,c];score=value}
     }
   }
   return best
 }
 return {round,help,reset,trust,affinity,salience,friends,stats,team}
}
