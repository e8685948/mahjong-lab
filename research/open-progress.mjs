import {validate} from './a-train.mjs';
// Standalone offline check. Only the player's own hand at the time of
// their discard is used to label progress. Never read future actions.
import {games} from './a-cohort.mjs';
import {analyzeDiscards} from '../tile-analysis.js';
const counts={};
for(const {g,split} of games(process.argv.slice(2))){
  const sampled=new Set();
  for(const f of g.frames){
    const s=f.snapshot,t=s.seats[0];
    if(t.riichi||!f.key.startsWith('d'))continue;
    const calls=t.melds.filter(m=>/[+=-]/.test(m)).length;
    const turn=t.river.length+1;
    if(!calls||turn<10)continue;
    const key=calls>=2?'twoOrMore':'one';
    if(sampled.has(key))continue;
    const [row]=analyzeDiscards(s,[{key:f.key}]);
    if(!row||row.shanten<0)throw Error('Unmatched discard');
    sampled.add(key);
    const group=counts[key]??={};
    const c=group[split]??={n:0,tenpai:0,near:0};
    c.n++;
    if(row.shanten===0)c.tenpai++;
    if(row.shanten<=1)c.near++;
  }
}
const verified={};
for(const [key,group] of Object.entries(counts)){
  const bins={};
  for(const split of ['train','validation','test']){
    const {n,near}=group[split]??{n:0,near:0};
    bins[split]={n,yes:near,no:n-near};
  }
  if(validate({[key]:bins})[key]?.positive)
    verified[key]={n:bins.train.n,near:bins.train.yes};
}
console.log(JSON.stringify({counts,verified}));
