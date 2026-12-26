import {terrainRoutes} from './v02/trails.js';

// Station and landmark indices are part of the residents' saved knowledge.
// Give the observers room beside the loading bays without moving any pads.
export const sites=[
  {hub:[-2,27],pads:[[0,22],[8,24],[4,31]],watch:[.2,27.9],post:[2.3,29.5],center:[3,26.5]},
  {hub:[-18,24],pads:[[-19,19],[-13,23],[-18,29]],watch:[-16,24.95],post:[-15.5,26.7],center:[-16.5,24.5]}
];
export const shops=[[2.65,24.45],[-15.75,21.1]];
export const nodes=[[-2.1,30.8],[9.6,28.4],[-20.2,26.1],[-10.7,26.9]];

// Three separate work positions per facility. The western mine is approached
// from both sides because the mast closes the gap towards the workshop.
export const docks=[
  [[.55,26.2],[2.65,26.7],[4.75,26.2]],
  [[-17.95,22.02],[-15.75,23.34],[-13.6,21.5]]
];
export const pits=[
  [[-2.95,29.24],[-1.03,29.37],[-.36,31.17]],
  [[8.15,29.44],[8.05,27.52],[9.75,26.63]],
  [[-20.91,24.47],[-20.2,27.88],[-18.5,26.62]],
  [[-12.41,27.4],[-11.87,25.56],[-10.7,28.68]]
];

export function valley(obstacles) {
  function register([x,z],r) {
    const existing=obstacles.find(p=>p.x===x&&p.z===z);
    if(existing) existing.r=Math.max(existing.r,r);
    else obstacles.push({x,z,r});
  }
  for(const site of sites) register(site.hub,1.1);
  for(const shop of shops) register(shop,1.38);
  for(const node of nodes) register(node,.9);

  // The route builder uses pads as graph vertices. Pass it a private list
  // including work stops, leaving exactly three real charging pads per town.
  const graph=sites.map((site,i)=>({
    ...site,pads:[...site.pads,...docks[i],...pits[2*i],...pits[2*i+1]]
  }));
  // The western shore narrows to a dead end at the workshop. Skirt the mine
  // along the ridge so a low battery can always reach the nearest home pad.
  graph[1].pads.push([-22.3,23.5],[-23.7,24.5],[-23,27.5],[-21.3,27.8]);
  return terrainRoutes(graph,obstacles);
}
