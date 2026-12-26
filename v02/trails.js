import {ground} from '../world.js?v=03';

// Named landmarks give each resident a stable key for its own travel history.
// The intermediate waypoints below form a sparse roadmap, not fixed itineraries.
const landmarks = [
  [[-4,24,'조약돌 물가'],[12,20,'등불 길목'],[-3,33,'풀꽃 언덕'],[7,34,'단풍 비탈'],
   [16,24,'동쪽 초원'],[19,13,'역 앞 산책로'],[6,41,'바람 마루'],[0,45,'별빛 고개']],
  [[-10,24,'이끼 들판'],[-21,18,'잔물결 만'],[-12,30,'산딸기 둔덕'],[-16,31,'솔향 고개'],
   [-27,21,'솔숲 입구'],[-31,12,'바위 해변'],[-36,16,'서쪽 쉼터'],[-35,11,'폭포 전망대']]
];
const bends = [
  [-4,27],[-2,25],[-2,29],[1,30],[1,38],[8,30],[12,25],[15,18],
  [-7,24],[-7,28],[-10,28],[-13,26],[-16,28],[-18,26],[-20,24],
  [-18,22],[-15,22],[-21,21],[-24,21],[-28,21],[-31,21],[-34,18],
  [-34,15],[-32,13],[-28,14],[-31,17],[-36,18],[-38,10]
];

export function terrainRoutes(sites,obstacles) {
  const spots=landmarks.map(list=>list.map(([x,z,name])=>({x,z,name})));
  // Restrict collision checks to the valley. A mast may already be registered.
  const blocks=obstacles.filter(p=>p.x>=-42 && p.x<=24 && p.z>=5 && p.z<=49);
  for(const {hub:[x,z]} of sites) {
    if(!blocks.some(p=>p.x===x&&p.z===z&&p.r>=1.1)) blocks.push({x,z,r:1.1});
  }
  function clear(x,z,a,b) {
    const dx=a-x,dz=b-z,d2=dx*dx+dz*dz;
    // Exact closest approach to tree trunks, rocks and radio towers.
    for(const p of blocks) {
      const r=p.r+.68;
      if(p.x+r<Math.min(x,a)||p.x-r>Math.max(x,a)||p.z+r<Math.min(z,b)||p.z-r>Math.max(z,b)) continue;
      const t=d2 ? Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/d2)) : 0;
      if((x+t*dx-p.x)**2+(z+t*dz-p.z)**2<r*r) return false;
    }
    const distance=Math.sqrt(d2), steps=Math.max(1,Math.ceil(distance/.32));
    let h=ground(x,z);
    if(h<.32) return false;
    for(let i=1;i<=steps;i++) {
      const next=ground(x+dx*i/steps,z+dz*i/steps);
      if(next<.32 || Math.abs(next-h)>.86*distance/steps+1e-8) return false;
      h=next;
    }
    return true;
  }
  const nodes=[
    ...sites.flatMap(s=>[...s.pads,s.watch,s.post]),
    ...spots.flat().map(({x,z})=>[x,z]),
    ...bends.filter(([x,z])=>clear(x,z,x,z))
  ];
  const n=nodes.length;
  const dist=Array.from({length:n},()=>new Float64Array(n).fill(Infinity));
  const hop=Array.from({length:n},()=>new Int16Array(n).fill(-1));
  for(let i=0;i<n;i++) {
    dist[i][i]=0;
    for(let j=0;j<i;j++){
      const [x,z]=nodes[i],[a,b]=nodes[j],d=Math.hypot(x-a,z-b);
      if(d>10 || !clear(x,z,a,b)) continue;
      dist[i][j]=dist[j][i]=d;
      hop[i][j]=j;hop[j][i]=i;
    }
  }
  // Fewer than 60 nodes. Compute all pairs once; no path search per frame.
  for(let k=0;k<n;k++) for(let i=0;i<n;i++) for(let j=0;j<n;j++){
    const d=dist[i][k]+dist[k][j];
    if(d<dist[i][j]){dist[i][j]=d;hop[i][j]=hop[i][k]}
  }
  function route(x,z,a,b) {
    if(clear(x,z,a,b))return [[a,b]];
    let end=nodes.findIndex(([u,v])=>u===a&&v===b);
    function connect(px,pz,to) {
      let at=-1,best=Infinity;
      for(let i=0;i<n;i++){
        const [u,v]=nodes[i];
        const d=Math.hypot(px-u,pz-v)+(to<0?0:dist[i][to]);
        if(d<best&&clear(px,pz,u,v)){at=i;best=d}
      }
      return at;
    }
    if(end<0)end=connect(a,b,-1);
    if(end<0)return [];
    let at=connect(x,z,end);
    if(at<0)return [];
    const path=[];
    while(true){
      const [u,v]=nodes[at];
      if(u!==x||v!==z)path.push([u,v]);
      if(at===end)break;
      at=hop[at][end];
    }
    if(nodes[end][0]!==a||nodes[end][1]!==b)path.push([a,b]);
    return path;
  }
  return {spots,route};
}
