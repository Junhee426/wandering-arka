// Offline experiment on the same terrain and duty scheduler that the game uses.
// Run with Node.js 24. One row is 12 seeds × 20 residents × 600 simulated seconds.
import {Scene,Group} from './three.js';
import {makeWorld,pos,up,ground} from './world.js?v=03';
import {makeCity} from './city.js';
import {fresh,groups} from './v02/language.js?v=022';
import {valley} from './valley.js';
import {colony} from './colonists.js';
import {specialty} from './economy.js';

const obstacles=[];
makeWorld(new Scene(),obstacles);
makeCity({group:new Group(),pos,up,ground,obstacles});
const nav=valley(obstacles);
const results=[];
for(const trade of [true,false])for(const practice of [true,false]){
 const row={trade,practice,cells:0,trades:0,crossVillage:0,specialists:0,bothRoles:0};
 for(let seed=1000;seed<1012;seed++){
   const s=fresh(seed);
   s.linked=true;
   const sim=colony(s,nav),e=s.industry;
   Object.assign(e,{trade,practice});
   for(let i=0;i<6000;i++)sim.step();
   row.cells+=e.towns[0].cells+e.towns[1].cells;
   row.trades+=e.towns[0].trades+e.towns[1].trades-e.linkedTrades;
   row.crossVillage+=e.linkedTrades;
   row.specialists+=e.workers.filter(w=>specialty(w)>=0).length;
   row.bothRoles+=groups.filter(g=>[0,1].every(k=>g.some(id=>specialty(e.workers[id])===k))).length;
 }
 results.push(row);
}
console.table(results);
