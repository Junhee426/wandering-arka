import {ground,lake,town,clamp} from './world.js';
export const $=id=>document.getElementById(id);
const paths={
 bot:'<circle cx="12" cy="13" r="8.5"/><circle cx="12" cy="13" r="4"/><path d="M3.5 13h4.4M16 13h4.5M10 4.5V2h4v2.5"/>',
 power:'<path d="M12 2v10M7.5 5a8.7 8.7 0 1 0 9 0"/>',
 city:'<path d="M1.8 21h20.4M4 21V10l6-3v14m0-14V5l7-3v19m0-12 4 2v10M13 7V8m0 3v1m0 3v1"/>',
 globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2.5 12H21.5M4.7 6.1Q12 9 19.3 6.1M4.7 17.9Q12 15 19.3 17.9"/>',
 orbit:'<circle cx="12" cy="12" r="7.5"/><path d="M4.5 12C-7 24 16 15 21 8q4-5-3-3"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16" stroke-width="2"/>',
 scan:'<path d="M3 9V6a3 3 0 0 1 3-3h3m6 0h3a3 3 0 0 1 3 3v3m0 6v3a3 3 0 0 1-3 3h-3m-6 0H6a3 3 0 0 1-3-3v-3"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 boost:'<path d="m3 6 5 6-5 6m7-12 5 6-5 6m7-12 5 6-5 6" stroke-width="2.3"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',ok:'<path d="m4 12 5 5L20 6" stroke-width="2.5"/>',
 people:'<circle cx="10" cy="7.5" r="3.5"/><path d="M3 20v-1a7 6 0 0 1 14 0v1m-1-16a3.5 3.5 0 0 1 0 7m2 2a6 6 0 0 1 3 6v1"/>',
 bolt:'<path d="M14 2 4 14h7l-1 8 10-12h-7Z" fill="currentColor"/>',
 house:'<path d="m2 11 10-8 10 8m-17-2v12h14V9M10 21v-6h4v6"/>',
 leaf:'<path d="M20 3C12 3 2 6 5 17q17 6 15-14ZM3 21l12-12"/>',
 ship:'<path d="M7 12Q10 4 21 3q0 11-9 14ZM7 12H3l2-4 6-2m1 11v4l4-2 2-6m-9 4-5 4 2-5"/><circle cx="15" cy="9" r="1.6"/>',
 crystal:'<path d="M12 2 3 10l9 12 9-12Z M12 2l-3 8 3 12 3-12ZM3 10h18"/>'
};
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
export function button(parent,html,fn,cls='',label){
 const el=document.createElement('button');el.className=cls;el.innerHTML=html;el.onclick=fn;
 if(label){el.ariaLabel=label;el.title=label}parent.appendChild(el);return el
}
export function mark(html,fn,cls='tag',label){return button($('marks'),html,fn,cls,label)}
let timer;
export function toast(str,d=2400){$('toast').textContent=str;$('toast').classList.add('on');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('on'),d)}
let ctx,sound=false;
export function tone(f=660){
 if(!sound)return;
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume();
 let t=ctx.currentTime;for(let k=0;k<2;k++){let o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.frequency.value=f*(1+k*.5);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.065,t+.013);g.gain.exponentialRampToValueAtTime(.0001,t+.27);o.start(t);o.stop(t+.3);t+=.095}
 }catch{}
}
$('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'효과음 끄기':'효과음 켜기';tone()};
export function mapDraw(){
 const c=$('atlas').getContext('2d');
 let m=c.createImageData(208,208);
 for(let i=0;i<208;i++)for(let j=0;j<208;j++){
 let x=(i-104)/1.86+3,z=(j-104)/1.86-2,h=ground(x,z);
 let color=h<.21?[10,85,110]:town(x,z)<1?[82,105,102]:[47,91,72];
 let k=4*(j*208+i),l=(h-ground(x-.74,z-.6))*12;
 for(let b=0;b<3;b++)m.data[k+b]=color[b]+l;m.data[k+3]=255}
 c.putImageData(m,0,0);c.setTransform(1.86,0,0,1.86,98.42,107.72);c.lineWidth=1.2;
 c.strokeStyle='#d6dbb3';c.beginPath();c.moveTo(0,47);c.lineTo(0,36);c.bezierCurveTo(1,25,17,22,21,2);c.lineTo(43,2);c.lineTo(43,-30);c.lineTo(-15,-30);c.stroke();
 c.strokeStyle='#e6f0f5';c.beginPath();c.moveTo(-38,14);c.bezierCurveTo(-14,4,8,17,22,-2);c.stroke();
 c.fillStyle='#ffba52';c.beginPath();c.arc(21,2,3,0,Math.PI*2);c.fill()
}
let last=0;
export function mapPlayer(x,z,yaw){
 const a=(x-3)*.895,b=(z+2)*.895,k=Math.max(1,Math.hypot(a,b)/42);
 $('cursor').style.transform='translate(-50%,-50%) rotate('+yaw+'rad)';$('cursor').style.left=(50+a/k)+'%';$('cursor').style.top=(50+b/k)+'%'
}
