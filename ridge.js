import {valley} from './valley.js';

// Keep plot and landmark indices stable. Each site is discovered from a
// pre-existing survey point; the three separate bays serve the founding crew.
export const plots=[
 {town:0,landmark:6,name:'단풍마루',center:[11.5,41],pads:[[9.16,42.35],[8.96,40.08],[11.03,38.34]]},
 {town:0,landmark:7,name:'해오름',center:[4,45.5],pads:[[2.65,47.84],[2.45,43.29],[4.92,42.96]]},
 {town:1,landmark:5,name:'물빛나루',center:[-33.45,8.78],pads:[[-31.11,10.13],[-33.17,11.46],[-35.9,7.64]]},
 {town:1,landmark:7,name:'별여울',center:[-39,8.5],pads:[[-36.93,10.24],[-40.52,10.73],[-37.19,6.49]]}
];

export function frontier(obstacles){
  // Keep the central survey rig's footprint clear from the first visit
  // onward, so constructing a home never strands a resident en route.
  for(const {center:[x,z]} of plots){
    const current=obstacles.find(o=>o.x===x&&o.z===z);
    if(current)current.r=Math.max(current.r,1.65);
    else obstacles.push({x,z,r:1.65});
  }
  return {...valley(obstacles),plots};
}
