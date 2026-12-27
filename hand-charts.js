import {orderedActions} from './policy-order.js?v=0.56.0';
import { knownTiles } from './tile-analysis.js?v=0.7.0';

const TYPE=/^([mps])([0-9])_?$|^(z)([1-7])_?$/;
const DISCARD=/^([dr])((?:[mps][0-9]|z[1-7])_?)$/;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const opponentOrder=Object.freeze([
  Object.freeze({seat:3,label:'上家',color:'left'}),
  Object.freeze({seat:2,label:'対面',color:'middle'}),
  Object.freeze({seat:1,label:'下家',color:'right'}),
]);

export function kindOf(p) {
  if(typeof p!=='string')return null;
  const q=p.slice(0,2);
  return TYPE.test(q)?q[0]+(q[1]==='0'?'5':q[1]):null;
}

// Same physical tile option contributes normal discard + riichi discard.
// Keep red and drawn copies distinct. Unreported candidates are not inferred.
export function discardPolicy(advice,{riichiOnly=false}={}) {
  const scores=new Map(), seen=new Set();
  for(const a of advice??[]){
    const x=DISCARD.exec(a?.key??'');
    if(!x||seen.has(a.key)||!Number.isFinite(a.prob)||a.prob<0||a.prob>1)continue;
    if(riichiOnly&&x[1]!=='r')continue;
    seen.add(a.key);
    const prev=scores.get(x[2])??{normal:0,reach:0,prob:0};
    if(x[1]==='r')prev.reach=a.prob;else prev.normal=a.prob;
    prev.prob=clamp(prev.normal+prev.reach);
    scores.set(x[2],prev);
  }
  return scores;
}

export function hasDiscardAdvice(advice){
  return Boolean(advice?.some(a=>DISCARD.test(a?.key??'')&&
    (a.recommended===true||(Number.isFinite(a.prob)&&a.prob>=0&&a.prob<=1))));
}

function shapeDanger(tile,available,genbutsu) {
  const suit=tile[0],n=+tile[1],own=available(tile);
  const single=.15*clamp(own/2), pair=.18*clamp((own-1)/2);
  if(suit==='z')return single+pair+.035;
  const run=(a,b,w,other)=>{
    if(a<1||b>9||(other&&genbutsu.has(suit+other)))return 0;
    return w*Math.sqrt(available(suit+a)*available(suit+b))/4;
  };
  // Suji removes only the corresponding two-sided shape, not single or closed waits.
  const below=run(n-2,n-1,n>=4?.36:.20,n>=4?n-3:0);
  const above=run(n+1,n+2,n<=6?.36:.20,n<=6?n+3:0);
  const inside=run(n-1,n+1,.22,0);
  return clamp(single+pair+below+above+inside+.05);
}

export function dangerLevels(snapshot,p,seen=knownTiles(snapshot??{})) {
  const tile=kindOf(p);
  if(!tile)return [];
  const available=k=>clamp(4-(seen.get(k)??0),0,4);
  return opponentOrder.map(op=>{
    const seat=snapshot?.seats?.[op.seat];
    if(!seat)return {...op,score:0,level:'情報なし',known:false};
    const genbutsu=new Set((seat.river??[]).map(kindOf).filter(Boolean));
    if(genbutsu.has(tile))return {...op,score:0,level:'現物',known:true};
    if(seat.riichi){
      for(const p of seat.passed??[])genbutsu.add(kindOf(p));
      if(genbutsu.has(tile))return {...op,score:0,level:'立直後に通過',known:true};
    }
    const late=Number.isFinite(snapshot.wall)?clamp((70-snapshot.wall)/70):.45;
    const opens=(seat.melds??[]).filter(m=>/[-+=]/.test(m)).length;
    const threat=seat.riichi?1:clamp(.24+.4*late+.14*opens,0,.94);
    const score=clamp(shapeDanger(tile,available,genbutsu)*threat);
    return {...op,score,level:score>=.53?'高め':score>=.29?'中くらい':'低め',known:true};
  });
}

export function chartForHand(snapshot,advice,{riichiOnly=false,actionable}={}) {
  // The rules engine can offer an unsuffixed normal five when the only
  // concealed five is red. Both aliases point to the drawn normal five.
  const h=snapshot?.hand,draw=h?.draw;
  const alias=/^[mps]5$/.test(draw)&&!h.tiles?.includes(draw)&&h.tiles?.includes(draw[0]+'0');
  const display=alias?advice?.map(a=>DISCARD.exec(a.key)?.[2]===draw?{...a,key:a.key+'_'}:a):advice;
  const policy=discardPolicy(display,{riichiOnly});
  const allow=actionable?new Set(actionable):snapshot?.seats?.[0]?.riichi
    ?new Set(snapshot.hand?.draw?[snapshot.hand.draw+'_']:[]):null;
  if(alias&&allow?.has(draw))allow.add(draw+'_');
  const tiles=new Map();
  const known=knownTiles(snapshot??{});
  const keys=[...(snapshot?.hand?.tiles??[]),...(snapshot?.hand?.draw?[snapshot.hand.draw+'_']:[])];
  for(const p of new Set(keys)){
    if(allow&&!allow.has(p))continue;
    tiles.set(p,{policy:policy.get(p),danger:dangerLevels(snapshot,p,known)});
  }
  const pick=orderedActions(display).find(a=>{
    const m=DISCARD.exec(a.key);
    // A winning action or kan at the top must not suggest a lower discard.
    if(!m)return !riichiOnly;
    return (!riichiOnly||m[1]==='r')&&(!allow||allow.has(m[2]));
  });
  const m=DISCARD.exec(pick?.key??'');
  let best=null;
  if(m&&tiles.has(m[2])&&(pick.recommended===true||pick.prob>0)){
    best={tile:m[2],riichi:m[1]==='r'};
    if(pick.recommended===true){
      best.deterministic=true;
      tiles.get(best.tile).recommended=true;
    }else best.prob=pick.prob;
  }
  return {tiles,best};
}
