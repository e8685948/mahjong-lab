// Explain only differentiating, observable facts; the lightweight fitted
// choice model is separate from Miai inference and is never an AI policy.
import {FEATURE_NAMES,reasonFeatures,scoreFeatures} from './reason-features.js';
import {REASON_WEIGHTS,REASON_MODEL_INFO} from './learned-reason-weights.js';
import {tileName} from './game-adapter.js?v=0.7.0';
import {doraIndicators,doraForTile} from './dora-tile.js';
const index=Object.fromEntries(FEATURE_NAMES.map((k,i)=>[k,i]));
const pName=r=>'打'+tileName(r.p);
const sum=(a,b,w,keys)=>keys.reduce((v,k)=>v+(a[index[k]]-b[index[k]])*w[index[k]],0);
const safeCount=r=>new Set([...(r.safeAgainst??[]),...(r.passedAgainst??[])]).size;
// A river-based suji clue excludes only its corresponding two-sided wait.
const tileKind=p=>typeof p==='string'&&/^[mps][0-9]/.test(p)?p.slice(0,2).replace('0','5'):null;
function riverSuji(tile,seat){
 const q=tileKind(tile);if(!q)return null;
 const river=new Set((seat.river??[]).map(tileKind).filter(Boolean));
 const safe=new Set([...river,...(seat.passed??[]).map(tileKind)]);
 const ends=[-3,3].map(d=>+q[1]+d).filter(n=>n>=1&&n<=9).map(n=>q[0]+n);
 const matched=ends.filter(t=>river.has(t));
 return {safe:safe.has(q),matched,unexcluded:ends.filter(t=>!river.has(t))};
}
export function sujiEvidenceDetail(s,chosen,alternative){
 const clues=(s.seats??[]).slice(1,4).filter(t=>t.riichi).flatMap(t=>{
  const own=riverSuji(chosen.p,t),other=riverSuji(alternative.p,t);
  if(!own?.matched.length||own.safe||other?.safe||other?.matched.length)return [];
  const names=own.matched.map(tileName).join('・');
  const detail=own.unexcluded.length?names+'の片筋（'+own.unexcluded.map(tileName).join('・')+'側の両面は残る）':names+'の筋（両面待ちを除外）';
  return [t.wind+'家：'+detail];
 });
 return clues.length?pName(alternative)+'と異なり'+clues.join('、')+'。現物ではなく、他の待ちには注意':null;
}
export {REASON_MODEL_INFO};
export function learnedEvidence(s,row,alternatives,model){
 const w=REASON_WEIGHTS[model];
 if(!w||!row||!Array.isArray(alternatives)||alternatives.length<2||s.seats?.[0]?.riichi)return null;
 const unique=[...new Map(alternatives.map(r=>[r.p,r])).values()];
 const chosen=unique.find(r=>r.p===row.p);if(!chosen)return null;
 const x=reasonFeatures(s,chosen);
 const ranked=unique.filter(r=>r.p!==row.p).map(r=>{const v=reasonFeatures(s,r);return {r,v,score:scoreFeatures(v,w)};}).sort((a,b)=>b.score-a.score||a.r.p.localeCompare(b.r.p));
 const alt=ranked[0];if(!alt||scoreFeatures(x,w)-alt.score<.10)return null;
 const b=alt.r,y=alt.v,items=[],compare=(axis,keys,detail)=>{
  if(!detail)return;const contribution=sum(x,y,w,keys);if(contribution>=.10)items.push({axis,contribution,detail});
 };
 const d=b.shanten-chosen.shanten,n=chosen.total-b.total;
 compare('牌効率',['shanten','acceptance','kinds','furiten'],
   d>0?pName(b)+'より向聴数が'+d+'つ少ない':
   d===0&&n>0?pName(b)+'より'+(chosen.shanten?'受け入れ':'待ち')+'が'+n+'枚多い':
   d===0&&chosen.shanten===0&&b.furiten&&!chosen.furiten?pName(b)+'と違いフリテンを避けられる':null);
 const safe=safeCount(chosen)-safeCount(b);
 if(safe>0){
   const names=[...(chosen.safeAgainst??[]),...(chosen.passedAgainst??[])].filter(v=>![...(b.safeAgainst??[]),...(b.passedAgainst??[])].includes(v));
   const axis=chosen.shanten>b.shanten?'降り':chosen.shanten===b.shanten&&chosen.total<b.total?'降りて回る':'場況';
   let context='';
   if(Number.isFinite(s.wall)&&s.wall<=30)context='残り'+s.wall+'枚で、';
   compare(axis,['safe','allSafe','safeLate','safeLead','safeDealer'],context+pName(b)+'より'+names.map(v=>v+'家'+(v==='東'?'（親）':'')).join('・')+'の立直に通ることが確認できる');
 }
 const map=doraIndicators(s.dora),dd=(doraForTile(b.p,map)?.count??0)-(doraForTile(chosen.p,map)?.count??0);
 compare('打点',['dora'],dd>0?pName(b)+'よりドラを'+dd+'枚多く残せる':null);
 const p=chosen.p.slice(0,2).replace('0','5'),other=b.p.slice(0,2).replace('0','5');
 // The same external count cannot justify a mountain-reading label.
 const equallyEff=unique.filter(r=>r.p!==chosen.p&&r.shanten===chosen.shanten&&r.total===chosen.total);
 compare('山読み',['visible'],chosen.externalCopies>=2&&chosen.externalCopies>b.externalCopies&&
  !chosen.after.includes(p)&&!chosen.publicOwn.includes(p)&&equallyEff.every(r=>r.externalCopies<chosen.externalCopies)?
  pName(b)+'より場に見えている枚数が多い（'+chosen.externalCopies+'枚対'+b.externalCopies+'枚）。重なりの少なさが手掛かり':null);
 const iso=x[index.isolated]>y[index.isolated];
 const related=b.after.concat(b.publicOwn).filter(t=>t===other||other[0]!=='z'&&t[0]===other[0]&&Math.abs(+t[1]- +other[1])<=2);
 compare('牌効率',['isolated','pairPreserve'],iso&&related.length?
   pName(b)+'は'+(b.after.includes(other)?'対子・刻子':'順子候補')+'につながる牌を切る一方、推奨牌は孤立している':null);
 // Keep the fitted feature unchanged; explain exactly which side is excluded.
 compare('場況',['suji'],x[index.suji]>y[index.suji]?sujiEvidenceDetail(s,chosen,b):null);
 const terminalCount=v=>v.after.concat(v.publicOwn).filter(t=>t[0]==='z'||/[19]$/.test(t)).length;
 const ct=terminalCount(chosen),bt=terminalCount(b);
 compare('打点',['tanyao'],ct<bt&&ct<=2&&!chosen.publicOwn.some(t=>t[0]==='z'||/[19]$/.test(t))?pName(b)+'より端牌・字牌が少なく、タンヤオへ近い形':null);
 const flush=x[index.flush]-y[index.flush];
 const tiles=chosen.after.concat(chosen.publicOwn);
 const suit=['m','p','s'].sort((a,b)=>tiles.filter(p=>p[0]===b).length-tiles.filter(p=>p[0]===a).length)[0];
 const inSuit=tiles.filter(t=>t[0]===suit||t[0]==='z').length;
 compare('打点',['flush'],flush>0&&inSuit>=10&&tiles.filter(t=>t[0]===suit).length>=6?pName(b)+'より'+({m:'萬子',p:'筒子',s:'索子'}[suit])+'と字牌を残し、混一色・清一色の形に近い':null);
 items.sort((a,b)=>b.contribution-a.contribution);
 if(!items.length)return null;
 return {axis:items[0].axis,fact:'学習した選択傾向：'+items[0].detail+'。',comparison:b.p};
}
