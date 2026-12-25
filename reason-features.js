// Public-information features for an independent conditional discard-choice
// model. No opponent hands, wall order, future outcome, or AI probability.
import {doraIndicators,doraForTile} from './dora-tile.js';
export const FEATURE_NAMES=Object.freeze(['shanten','acceptance','kinds','furiten','dora','safe','allSafe','safeLate','safeLead','safeDealer','safeReserve','visible','isolated','terminal','honor','pairPreserve','tanyao','flush','yakuhai','pairs','suji']);
const kind=p=>typeof p==='string'?p.slice(0,2).replace('0','5'):null;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const terminal=p=>p[0]==='z'||/[19]$/.test(p);
const windTile=w=>{const i='東南西北'.indexOf(w??'');return i>=0&&w?'z'+(i+1):null};
export function reasonFeatures(s,row){
 const p=kind(row.p),hand=[...(row.after??[]),...(row.publicOwn??[])].map(kind).filter(Boolean),counts=new Map();
 for(const t of hand)counts.set(t,(counts.get(t)||0)+1);
 const threats=(s.seats??[]).slice(1,4).filter(x=>x.riichi);
 const coverage=new Set([...(row.safeAgainst??[]),...(row.passedAgainst??[])]).size;
 const safe=threats.length?clamp(coverage/threats.length):0,allSafe=threats.length>0&&coverage===threats.length?1:0;
 const safeFor=(t,k)=>[...(t.river??[]),...(t.passed??[])].some(q=>kind(q)===k);
 const reserve=threats.length?hand.filter(k=>threats.every(t=>safeFor(t,k))).length/4:0;
 const late=Number.isFinite(s.wall)?clamp((70-s.wall)/70):0;
 const lead=Number.isFinite(s.seats?.[0]?.score)&&s.seats.slice(1).every(x=>Number.isFinite(x.score))&&s.seats.slice(1).every(x=>s.seats[0].score>x.score)?1:0;
 const dealer=threats.some(x=>x.wind==='東')?1:0;
 const same=counts.get(p)||0,related=p[0]!=='z'&&hand.some(t=>t[0]===p[0]&&Math.abs(+t[1]- +p[1])<=2);
 const isolated=!same&&!related?1:0;
 const flush=Math.max(...['m','p','s'].map(c=>hand.filter(t=>t[0]===c||t[0]==='z').length))/13;
 const valueHonors=new Set(['z5','z6','z7',windTile(s.seats?.[0]?.wind),windTile(s.round?.[0])].filter(Boolean));
 const honorPairs=[...valueHonors].filter(t=>(counts.get(t)||0)>=2).length;
 const pairs=[...counts.values()].filter(n=>n>=2).length;
 const suji=threats.length&&p[0]!=='z'?threats.filter(t=>[3,-3].some(d=>+p[1]+d>=1&&+p[1]+d<=9&&(t.river??[]).some(q=>kind(q)===p[0]+(+p[1]+d)))).length/threats.length:0;
 return [-row.shanten,Math.log1p(row.total)/4,(row.tiles?.length??0)/6,row.furiten?-1:0,-(doraForTile(row.p,doraIndicators(s.dora))?.count??0),
  safe,allSafe,safe*late,safe*lead,safe*dealer,clamp(reserve,0,3),
  isolated*(row.externalCopies??0)/3,isolated,Number(p[0]!=='z'&&terminal(p)),Number(p[0]==='z'),
  -Number(same===1||same===2),-hand.filter(terminal).length/4,flush, honorPairs/2,pairs/4,suji];
}
export const scoreFeatures=(x,w)=>x.reduce((sum,v,i)=>sum+v*w[i],0);
