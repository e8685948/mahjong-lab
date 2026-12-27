import {games,pair} from './a-cohort.mjs';
import {analyzeDiscards,adviceSummary} from '../tile-analysis.js';
for(const {g} of games(process.argv.slice(2))){
 let n=0,u=0;
 for(const f of g.frames){
   const list=pair(g,f);if(!list)continue;
   const s=f.snapshot,rows=analyzeDiscards(s,list);
   const a=adviceSummary(s,list,rows,{focused:true,model:'miai-A',legalDiscards:f.discards,rule:'lab',format:'south'});
   if(!a?.job)continue;
   n++;
   if(a.unresolved){
     u++;
     console.log(g.id,f.playerId,f.policyIndex,s.round,s.wall,list.map(c=>c.key).join('/'),a.axes.join('・'));
   }
 }
 console.error(g.id,n,u);
}
