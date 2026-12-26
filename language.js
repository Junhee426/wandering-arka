// A round is a signalling game. A scout sees a goal and a courier sees only
// a colour. No agent is given a dictionary, including at generational turnover.
export const colours=[0x47fbd5,0xffbb5a,0xc79aff];
export const names=['루미','모아','토리','누리','보리','하루'];
export const villages=['호숫가','솔숲'];
export const thresholds=[0,3,10,24];
export const level=v=>thresholds.filter(n=>v.hits>=n).length-1;
export const rate=v=>v.recent.length ? Math.round(100*v.recent.filter(Boolean).length/v.recent.length) : null;
export const power=s=>s.towns.reduce((n,v)=>n+level(v)*3,0);
const bot=gen=>({gen,seen:0,attempts:0,wins:0,weights:Array(9).fill(0)});
const town=()=>({hits:0,recent:[],last:null,replacements:0});
export function fresh(seed=Math.floor(Math.random()*4294967296)){
  const s={seed:seed>>>0,round:0,guided:0,linked:false,observe:true,robots:Array.from({length:6},()=>bot(1)),towns:[town(),town()]};
  start(s);return s
}
function rand(s){
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
  return s.seed/4294967296
}
// The same table is read by row to speak, by column to listen.
function row(b,k,listen){return [0,1,2].map(i=>b.weights[listen?3*i+k:3*k+i])}
function pick(s,b,k,listen){
  const a=row(b,k,listen);
  const r=rand(s);
  if(r<.045)return Math.floor(rand(s)*3);
  const p=a.map(x=>Math.exp(1.65*x));
  let cut=rand(s)*(p[0]+p[1]+p[2]);
  return cut<p[0]?0:cut<p[0]+p[1]?1:2
}
export function interpretation(b,colour){
  const a=row(b,colour,true),max=Math.max(...a),i=a.indexOf(max);
  return max>.25&&a.every((x,j)=>j===i||x<max-.32)?i:-1
}
function learn(b,target,colour,ok,amount){
  // Successful pairs inhibit competing uses of both the colour and pad.
  // A miss only downweights the tested pair, never reveals the correct pad.
  const w=b.weights;
  for(let i=0;i<9;i++){
    const place=Math.floor(i/3)===target,light=i%3===colour;
    let d=place&&light?(ok?1.24:-.84):ok&&(place||light)?-.34:0;
    w[i]=Math.min(3.3,Math.max(-2.1,w[i]*.986+amount*d))
  }
  b.seen++
}
function start(s){
  const r=s.round, cross=s.linked&&r%3!==2;
  s.turns=s.towns.map((v,i)=>{
    const home=i*3;
    const receiver=home+(r%3);
    const speaker=(cross?3-home:home)+(r+1+Math.floor(r/3)%2)%3;
    const observer=home+(r+2-Math.floor(r/3)%2)%3;
    const target=Math.floor(rand(s)*3);
    const light=pick(s,s.robots[speaker],target,false);
    const guess=pick(s,s.robots[receiver],light,true);
    return {receiver,speaker,observer,target,light,guess,cross,manual:false}
  });
}
export function broadcast(s,i,light){
  const q=s.turns[i];
  if(q.manual||![0,1,2].includes(light))return;
  q.manual=true;q.light=light;
  q.guess=pick(s,s.robots[q.receiver],light,true);
}
export function finish(s){
  s.turns.forEach((q,i)=>{
    const v=s.towns[i],ok=q.target===q.guess;
    const receiver=s.robots[q.receiver];
    receiver.attempts++;if(ok){receiver.wins++;v.hits++;if(q.manual)s.guided++}
    learn(receiver,q.guess,q.light,ok,1);
    if(!q.manual)learn(s.robots[q.speaker],q.target,q.light,ok,ok?1:.34);
    if(s.observe)learn(s.robots[q.observer],q.guess,q.light,ok,.72);
    v.last={...q,ok};v.recent.push(ok);
    if(v.recent.length>12)v.recent.shift()
  });
  s.round++;start(s);
}
export function successor(s,i){
  const q=s.turns[i],id=q.receiver;
  s.robots[id]=bot(s.robots[id].gen+1);
  s.towns[i].replacements++;
  q.guess=pick(s,s.robots[id],q.light,true);
  return id
}
export const key='wandering.world.arka.signals.2';
export function restore(data){
  try{
    const s=JSON.parse(data),nat=n=>Number.isSafeInteger(n)&&n>=0,
      tri=n=>nat(n)&&n<3,robot=n=>nat(n)&&n<6;
    const turn=q=>robot(q.receiver)&&robot(q.speaker)&&robot(q.observer)&&tri(q.light)&&tri(q.guess)&&tri(q.target)&&
      typeof q.manual==='boolean'&&typeof q.cross==='boolean';
    s.guided??=0;
    if(nat(s.guided)&&nat(s.round)&&nat(s.seed)&&typeof s.linked==='boolean'&&typeof s.observe==='boolean'&&
      s.robots.length===6&&s.robots.every(b=>nat(b.gen)&&nat(b.attempts)&&nat(b.wins)&&nat(b.seen)&&
        b.weights.length===9&&b.weights.every(w=>Number.isFinite(w)&&Math.abs(w)<4))&&
      s.towns.length===2&&s.towns.every(v=>nat(v.hits)&&(v.last===null||turn(v.last)&&typeof v.last.ok==='boolean')&&nat(v.replacements)&&v.recent.length<=12&&v.recent.every(x=>typeof x==='boolean'))&&
      s.turns.length===2&&s.turns.every(turn))return s
  }catch{}
  return fresh()
}
