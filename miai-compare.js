import {miaiTypes,analysisKey} from './miai-types.js?v=0.21.0';

// Distinguish riichi and red fives, but merge identical hand/drawn discards.
const normalize=key=>key?.replace(/^([dr][mpsz]\d)_$/,'$1');
export function comparisonAt(maps,index){
  const choices=miaiTypes.map(bot=>maps.get(bot)?.get(index)?.[0]);
  const keys=choices.map(choice=>normalize(choice?.key));
  const complete=keys.every(Boolean);
  return {choices,complete,split:complete&&new Set(keys).size>1};
}
export function cachedTypes(cache,id){
  const maps=new Map();
  for(const bot of miaiTypes){
    const key=analysisKey(id,'miai',bot);
    if(cache.has(key))maps.set(bot,cache.get(key));
  }
  return maps;
}
export function splitIndices(maps,moments){
  const indices=[];
  moments.forEach((frame,i)=>{
    if(!frame.forced&&!frame.snapshot?.seats?.[0]?.riichi&&comparisonAt(maps,i).split)indices.push(i);
  });
  return indices;
}
