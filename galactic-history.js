// The archive is a projection of immutable firsts. Scrubbing never runs
// production in reverse, creates goods or changes the robot simulation.
const progress=(f,t,end=f?.end)=>f?Math.min(1,Math.max(0,(t-f.start)/(end-f.start))):null;
const home={id:0,parent:0,depth:0,biome:2,level:8,landed:true,alliance:0,root:0};
export function chart(v,now,at=null){
 const live=at===null,t=live?now:at,n=v.network,c=n.accords;
 const worlds=[home],links=[],groups=new Set();
 let depth=0,settled=0,trade=0,shared=0,members=0,front=0,cross=0;
 const exists=stamp=>stamp!=null&&stamp<=t;
 for(let i=1;i<n.worlds.length;i++){
   const m=n.worlds[i];
   if(i>2&&!exists(m.discovered))break;
   const a=v.sites[i-1],landed=exists(m.landing);
   const level=live?m.level||a?.level||0:exists(m.yardAt)?8:exists(m.settled)?3:0;
   const alliance=m.joined&&exists(m.joined)?m.alliance:0;
   worlds.push({id:i,parent:m.parent,depth:m.depth,biome:m.biome,level,landed,alliance,root:m.root});
   if(level>=3){settled++;depth=Math.max(depth,m.depth)}
   if(alliance){groups.add(alliance);members++}
   if(landed)front=i;
   let h=m.ship;
   if(i<=2)h=v.ships.find(s=>s.id<2&&s.target===i);
   const f=live?h?.flight:null;
   // In replay only the first expedition has a recorded trajectory.
   // Do not project a current freighter into a past map.
   const expedition=!live&&exists(m.departure)&&t<m.eta;
   const u=expedition?(t-m.departure)/(m.eta-m.departure):progress(f,t,a?f?.end:f&&f.start+h.travel);
   const cargo=exists(m.firstTrade)||exists(m.goodsAt)||!!f?.qty;
   const allied=!!alliance&&worlds[m.parent].alliance===alliance;
   links.push({a:m.parent,b:i,kind:'tree',trade:cargo,allied,alliance:allied?alliance:0,
     progress:f&&h.at===i?1-u:u});
   if(cargo)trade++
 }
 // The original freighter can start at Arka before serving the direct lane.
 const direct=live?v.ships[2]?.flight:null;
 if(exists(n.direct)||direct?.from&&direct.to){
   const f=direct?.from&&direct.to?direct:null;
   links.push({a:1,b:2,kind:'trade',progress:f?.from===2?1-progress(f,t):progress(f,t),allied:false,alliance:0});
   trade++
 }
 for(const r of c.routes){
   if(!exists(r.opened))continue;
   const a=worlds[r.a],b=worlds[r.b];
   if(!a||!b)continue;
   const allied=a.alliance>0&&a.alliance===b.alliance;
   const u=progress(live?r.flight:null,t);
   links.push({a:r.a,b:r.b,kind:'trade',progress:u,progressBack:u,allied,alliance:allied?a.alliance:0});
   if(r.shared&&exists(r.sharedAt))shared++;
   cross++;trade++
 }
 return {worlds,links,depth,settled,front,members,trade,cross,shared,alliances:groups.size}
}
