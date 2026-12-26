// A local visibility graph routes workers around the real mast, workshops,
// trees and mineral outcrops. The graph only changes when a goal changes.
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function intersects(a,b,c){
 const x=b[0]-a[0],z=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1];
 const k=Math.min(1,Math.max(0,(x*u+z*v)/(x*x+z*z||1)));
 return (u-k*x)**2+(v-k*z)**2<c[2]**2
}
export function navigator(center,obstacles,radius=11){
 const circles=obstacles.filter(o=>distance(center,[o.x,o.z])<radius).map(o=>[o.x,o.z,o.r+.44]);
 const outside=p=>circles.every(c=>distance(p,c)>c[2]);
 const clear=(a,b)=>!circles.some(c=>intersects(a,b,c));
 const corners=[];
 for(const [x,z,r] of circles)for(let i=0;i<10;i++){
   const angle=i*Math.PI/5;
   const p=[x+Math.sin(angle)*r*1.09,z+Math.cos(angle)*r*1.09];
   if(outside(p))corners.push(p)
 }
 const graph=corners.map(a=>corners.map(b=>clear(a,b)?distance(a,b):Infinity));
 function route(a,b){
   if(clear(a,b))return [b];
   const cost=corners.map(p=>clear(p,a)?distance(p,a):Infinity);
   const prev=cost.map(()=>-1),seen=new Set();let end=-1,best=Infinity;
   for(;;){
     let k=-1,min=best;
     for(let i=0;i<cost.length;i++)if(!seen.has(i)&&cost[i]<min){min=cost[i];k=i}
     if(k<0)break;
     seen.add(k);
     const d=min+distance(corners[k],b);
     if(d<best&&clear(corners[k],b)){end=k;best=d}
     for(let j=0;j<cost.length;j++)if(min+graph[k][j]<cost[j]){
       cost[j]=min+graph[k][j];prev[j]=k
     }
   }
   const path=[b];
   while(end>=0){path.unshift(corners[end]);end=prev[end]}
   return path
 }
 return function move(b,dest,dt){
   if(b.dest!==dest){b.dest=dest;b.route=route([b.x,b.z],dest)}
   let step=dt*5.4;
   while(b.route.length&&step>0){
     const [x,z]=b.route[0],dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);
     if(d>.001){
       const a=Math.atan2(dx,-dz)-b.yaw;
       b.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*12);
       b.x+=dx*Math.min(1,step/d);b.z+=dz*Math.min(1,step/d)
     }
     if(step>=d)b.route.shift();
     step-=d
   }
   return b.route.length===0
 }
}
