import {games,pair} from './a-cohort.mjs';
import {analyzeDiscards,adviceSummary} from '../tile-analysis.js';
const args=process.argv.slice(2),categories=args.includes('--categories'),totals={};
for(const {g} of games(args.filter(a=>a!=='--categories'))){
 let n=0,u=0;
 for(const f of g.frames){
   const list=pair(g,f);if(!list)continue;
   const s=f.snapshot,rows=analyzeDiscards(s,list);
   const a=adviceSummary(s,list,rows,{focused:true,model:'miai-A',legalDiscards:f.discards,rule:'lab',format:'south'});
   if(!a?.job)continue;
   n++;
   if(a.unresolved){
     u++;
     if(categories){
       const [x,y]=rows;
       const group=x.threats?'立直下':x.shanten===0?'聴牌':x.shanten!==y.shanten?'向聴差':
         x.total===y.total?'同向聴・同枚数':x.total<y.total?'同向聴・受入減':'同向聴・受入増';
       totals[group]=(totals[group]??0)+1;
     }
     console.log(g.id,f.playerId,f.policyIndex,s.round,s.wall,list.map(c=>c.key).join('/'),a.axes.join('・'));
   }
 }
 console.error(g.id,n,u);
}
if(categories)console.error(JSON.stringify(totals));
