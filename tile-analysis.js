import {explainPair} from './miai-reasons.js?v=0.55.9';
import { meldParts, tileName } from './game-adapter.js?v=0.7.0';
import { doraIndicators, doraForTile } from './dora-tile.js';
import {analyzeCallReasons} from './call-analysis.js?v=0.55.8';
import {learnedEvidence} from './learned-reason.js?v=0.55.7';

const tilePattern=/^(?:[mps][0-9]|z[1-7])/;
const valid=p=>typeof p==='string'&&tilePattern.test(p);
const kind=p=>!valid(p)?null:p[0]+(p[1]==='0'?'5':p[1]);
const outside=p=>p[0]==='z'||/[19]$/.test(p);
const windTile=w=>{const i=w?'東南西北'.indexOf(w):-1;return i<0?null:'z'+(i+1);};
const meldTiles=melds=>(melds??[]).flatMap(m=>valid(m)?meldParts(m).map(x=>x.p):[]);
const shapes=n=>n===0?'聴牌':n+'向聴';
const suitNames={m:'萬子',p:'筒子',s:'索子'};

export function knownTiles(s) {
  const seen=new Map();
  const add=p=>{const k=kind(p);if(k)seen.set(k,(seen.get(k)||0)+1);};
  for(const p of s.hand?.tiles??[])add(p);
  add(s.hand?.draw);
  for(const p of s.dora??[])add(p);
  let ownMeldsCounted=false;
  for(const [n,seat] of (s.seats??[]).entries()){
    for(const p of seat.river??[])if(typeof p==='string'&&!/[-+=]/.test(p))add(p);
    const melds=n===0?(seat.melds??s.hand?.melds):seat.melds;
    for(const p of meldTiles(melds))add(p);
    if(n===0)ownMeldsCounted=true;
  }
  if(!ownMeldsCounted)for(const p of meldTiles(s.hand?.melds))add(p);
  return seen;
}

export function analyzeDiscards(s,list) {
  if(!Array.isArray(s?.hand?.tiles)||!Array.isArray(list))return [];
  const base=s.hand.tiles, melds=s.hand.melds??[], draws=s.hand.draw;
  if(base.length+Number(Boolean(draws))+melds.length*3!==14)return [];
  const cache=new Map(), seen=knownTiles(s);
  const riichi=(s.seats??[]).slice(1).filter(p=>p.riichi);
  const ownRiver=(s.seats?.[0]?.river??[]).map(kind);
  const rows=[];
  for(const option of list){
    const match=/^([dr])([mps][0-9]|z[1-7])(_?)$/.exec(option?.key??'');
    if(!match)continue;
    const [,mode,p,drawOnly]=match;
    const copy=[...base]; if(draws)copy.push(draws);
    let i=drawOnly?(p===draws?copy.length-1:-1):base.indexOf(p);
    // The core can expose both p5 and p5_ when the only normal five
    // is the draw but a red five is concealed. Both remove the normal
    // five for efficiency; don't silently remove the red five instead.
    if(i<0&&!drawOnly&&p===draws&&/[mps]5$/.test(p)&&base.includes(p[0]+'0'))i=copy.length-1;
    if(i<0)continue;
    copy.splice(i,1);
    const cacheKey=copy.slice().sort().join(' ')+'|'+kind(p);
    let result=cache.get(cacheKey);
    if(!result){
      try{
        const h=Majiang.Shoupai.fromString(copy.join('')+melds.map(m=>','+m).join(''));
        const shanten=Majiang.Util.xiangting(h);
        const improvements=Majiang.Util.tingpai(h)??[];
        const tiles=improvements.map(p=>({p,count:Math.max(0,4-(seen.get(p)||0))})).filter(p=>p.count>0);
        result={shanten,tiles,total:tiles.reduce((a,x)=>a+x.count,0),furiten:shanten===0&&improvements.some(x=>ownRiver.includes(x)||x===kind(p))};
        cache.set(cacheKey,result);
      }catch{continue;}
    }
    const after=copy.map(kind).filter(Boolean), publicOwn=meldTiles(melds).map(kind);
    const safeAgainst=riichi.filter(seat=>(seat.river??[]).some(x=>kind(x)===kind(p))).map(x=>x.wind);
    const passedAgainst=riichi.filter(seat=>!(seat.river??[]).some(x=>kind(x)===kind(p))&&
      (seat.passed??[]).some(x=>kind(x)===kind(p))).map(x=>x.wind);
    const ownCount=after.concat(publicOwn).filter(x=>x===kind(p)).length+1;
    const openSequence=melds.some(m=>new Set(meldTiles([m]).map(kind)).size>1);
    rows.push({...result,externalCopies:Math.max(0,(seen.get(kind(p))||0)-ownCount),openSequence,key:option.key,label:option.label,p,reach:mode==='r',prob:option.prob,safeAgainst,
      passedAgainst,threats:riichi.length,after,publicOwn,seatWind:s.seats?.[0]?.wind,roundWind:s.round?.[0]});
  }
  return rows;
}
export const shantenLabel=shapes;
// Compare ordinary legal discards independently of the model's reported
// candidates. Old call records with unknown kuikae restrictions stay partial.
export function replayLegalDiscards(frame){
  if(!frame||frame.snapshot?.seats?.[0]?.riichi)return [];
  if(Array.isArray(frame.discards))return frame.discards;
  const h=frame.snapshot?.hand;
  if(!h?.draw)return [];
  return [...new Set([...h.tiles,h.draw+'_'])];
}
function efficiencyComparison(row,alternatives,complete){
  const others=alternatives.filter(x=>kind(x.p)!==kind(row.p));
  if(!others.length)return {facts:[],defense:false};
  const better=others.filter(x=>x.shanten<row.shanten||(x.shanten===row.shanten&&x.total>row.total));
  const scope=complete?'合法な打牌全体':'AI候補の中';
  if(!better.length)return {facts:[scope+'では向聴数が最小で、同じ向聴数の中では受入れが最多'],defense:false,optimal:true};
  const safe=r=>r.threats>0&&new Set([...(r.safeAgainst??[]),...(r.passedAgainst??[])]).size===r.threats;
  const ranked=better.sort((a,b)=>a.shanten-b.shanten||b.total-a.total);
  const best=ranked[0];
  const tied=ranked.filter(x=>x.shanten===best.shanten&&x.total===best.total);
  const alt=tied.find(safe)??best;
  const efficiency='打'+tileName(alt.p)+'なら'+shapes(alt.shanten)+'・'+(alt.shanten?'受入れ':'待ち')+alt.total+'枚';
  const chosen=shapes(row.shanten)+'・'+(row.shanten?'受入れ':'待ち')+row.total+'枚';
  const defense=safe(row)&&!tied.some(safe);
  return {facts:[efficiency+'（推奨は'+chosen+'）'+(defense?'。速度を落としても立直者全員に通る牌を選ぶ形':'。速度以外の狙いは断定できない')],defense,alternative:alt};
}
// Classify visible evidence, not a model's private reasoning. A safe
// shanten-increasing discard suggests folding; preserving shanten while
// giving up acceptance suggests playing around the threat.
function decisionAxes(snapshot,row,alternatives,comparison){
  const axes=[],facts=[];
  if(comparison.defense)axes.push(row.shanten>comparison.alternative.shanten?'降り':'降りて回る');
  if(comparison.optimal||row.shanten===0&&!comparison.alternative)axes.push('牌効率');
  const map=doraIndicators(snapshot?.dora),drop=p=>doraForTile(p,map)?.count??0;
  const value=alternatives.filter(x=>x.p!==row.p&&drop(x.p)>drop(row.p)&&
    (x.shanten<row.shanten||x.shanten===row.shanten&&x.total>=row.total))
    .sort((a,b)=>a.shanten-b.shanten||b.total-a.total||drop(b.p)-drop(a.p))[0];
  if(row.reach||value){
    axes.push('打点');
    if(row.reach)facts.push('立直で1翻を加える');
    if(value)facts.push('打'+tileName(value.p)+'よりドラを'+(drop(value.p)-drop(row.p))+'枚分多く残せる');
  }
  // Never estimate exact wall contents from unseen copies.
  const discarded=kind(row.p);
  if(row.externalCopies>=2&&!row.after.includes(discarded)&&!row.publicOwn.includes(discarded)){
    // Visibility is a fact, but cannot distinguish two equally visible
    // alternatives. Compare the strongest efficiency alternatives only.
    const rivals=alternatives.filter(r=>kind(r.p)!==discarded);
    const min=rivals.length?Math.min(...rivals.map(r=>r.shanten)):Infinity;
    const max=rivals.length?Math.max(...rivals.filter(r=>r.shanten===min).map(r=>r.total)):-1;
    const comparable=rivals.filter(r=>r.shanten===min&&r.total===max&&r.shanten<=row.shanten&&
      (r.shanten<row.shanten||r.total>=row.total));
    if(comparable.length&&comparable.every(r=>r.externalCopies<row.externalCopies)){
      axes.push('山読み');
      facts.push('牌効率の比較候補より外部に見えている枚数が多い。重なりの少なさを考慮した可能性（山の中身は不明）');
    }
  }
  const knownSafe=(row.safeAgainst?.length??0)+(row.passedAgainst?.length??0);
  if(knownSafe){
    axes.push('場況');
    const s=snapshot?.seats,rank=Array.isArray(s)&&s.length===4&&s.every(x=>Number.isFinite(x.score))?
      1+s.slice(1).filter(x=>x.score>s[0].score).length:null;
    const parts=[rank!==null?'現在'+rank+'位'+(s.slice(1).some(x=>x.score===s[0].score)?'相当（同点あり）':''):'',
      Number.isFinite(snapshot.wall)?'残り'+snapshot.wall+'枚':''];
    if(parts.some(Boolean))facts.push(parts.filter(Boolean).join('・')+'。立直者への安全度を考慮できる場面');
  }
  return {axes:axes.length?axes:['判断材料不足'],facts};
}
function recommendationIntent(row,alternatives,includeShapes,complete=false,comparison=efficiencyComparison(row,alternatives,complete)){
  const removed=kind(row.p), hand=row.after.concat(row.publicOwn);
  const counts=new Map();
  for(const t of hand)counts.set(t,(counts.get(t)||0)+1);
  const facts=[], plans=[];
  const add=(name,reason='')=>plans.push({name,reason});
  if(row.reach)add('立直して聴牌');
  else if(row.shanten===0)add('聴牌を取る');
  const coverage=new Set([...row.safeAgainst,...(row.passedAgainst??[])]).size;
  const caution=coverage<row.threats?'（ほかの立直者には安全とは限らない）':'';
  if(row.safeAgainst.length)facts.push(row.safeAgainst.map(w=>w+'家').join('・')+'の立直に対する現物'+caution);
  if(row.passedAgainst?.length)facts.push(row.passedAgainst.map(w=>w+'家').join('・')+'の立直後に通過した牌'+caution);
  if(includeShapes&&!row.reach&&row.shanten>0){
    const tokens=[...new Set(['z5','z6','z7',windTile(row.seatWind),windTile(row.roundWind)].filter(Boolean))];
    for(const t of tokens){
      if((counts.get(t)||0)>=2)add('役牌（'+tileName(t)+'）',t===removed?'残りの'+tileName(t)+'を役牌に使える':'');
    }
    for(const [s,label] of Object.entries(suitNames)){
      const main=hand.filter(t=>t[0]===s).length, honors=hand.filter(t=>t[0]==='z').length;
      if(main>=6&&main+honors>=10&&hand.length-main-honors<=3&&
        row.publicOwn.every(t=>t[0]===s||t[0]==='z')){
        add(label+'の'+(honors?'混一色':'清一色'),removed[0]!==s&&removed[0]!=='z'?'ほかの色を整理':'');
      }
    }
    if(hand.filter(outside).length<=2&&!row.publicOwn.some(outside))
      add('タンヤオ',outside(removed)?'端牌・字牌を減らしてタンヤオに近づく':'');
    const pairs=[...counts.values()].filter(n=>n>=2).length;
    if(!row.publicOwn.length&&pairs>=4)add('七対子');
    if(!row.openSequence&&pairs>=4)add('対々');
    if(pairs>=4&&!counts.has(removed)&&(!row.publicOwn.length||!row.openSequence))
      facts.push(tileName(removed)+'は対子・刻子を崩さない打牌');
  }
  for(const why of new Set(plans.map(p=>p.reason).filter(Boolean)))facts.push(why);
  if(!counts.has(removed)){
    if(row.externalCopies>=2)facts.push(tileName(removed)+'は場に'+row.externalCopies+'枚見えていて、重なりにくい');
    else if(removed[0]==='z')facts.push(tileName(removed)+'は手の中で対子になっていない字牌');
    else if(!row.after.some(t=>t[0]===removed[0]&&Math.abs(Number(t[1])-Number(removed[1]))<=2))
      facts.push(tileName(removed)+'は手の中で順子につながっていない孤立牌');
  }
  if(row.furiten)facts.push('自分の河に待ち牌があり、ロンはフリテン');
  facts.push(...comparison.facts);
  if(comparison.defense&&includeShapes)add('降り・回し打ち');
  if(includeShapes&&!plans.length&&!facts.length)facts.push('この一打を選んだ狙いは、手牌と公開情報だけでは断定できない');
  return [...(plans.length?[plans.map(p=>p.name).join('・')]:[]),...facts];
}

const validScore=a=>Number.isFinite(a?.prob)&&a.prob>=0&&a.prob<=1;
const recommendationIdentity=a=>String(a.key).replace(/^([dr][mpsz][0-9])_$/,'$1');

export function adviceSummary(snapshot,list,rows,{focused=false,includeShapes=true,legalDiscards,legalCalls,played,rule,model}={}){
  const ranked=(list??[]).filter(a=>a&&typeof a.key==='string'&&typeof a.label==='string'&&
    (a.recommended===true||validScore(a))).sort((a,b)=>Number(b.recommended===true)-Number(a.recommended===true)||
    (validScore(b)?b.prob:0)-(validScore(a)?a.prob:0));
  const best=ranked[0];
  if(!best)return null;
  const next=ranked.find(a=>recommendationIdentity(a)!==recommendationIdentity(best))??null;
  const row=rows.find(x=>x.key===best.key)??null;
  const river=snapshot?.seats?.[0]?.river;
  const turn=Array.isArray(river)?river.length+1:null;
  const phase=row||ranked.some(a=>/^[dr][mpsz][0-9]_?$/.test(a.key))?'打牌':
    best.key==='hora'?'和了判断':/^(ankan|kakan)/.test(best.key)?'カン判断':'鳴き・見送り';
  if(phase==='鳴き・見送り'&&!row){
    const call=analyzeCallReasons(snapshot,best,ranked,knownTiles(snapshot??{}),{legalCalls,played,rule});
    if(call)return {best,next,row,turn,phase,axes:call.axes,learned:false,intent:call.facts,callRows:call.rows};
  }
  // Do not guess omitted policy scores or label an incomplete list exhaustive.
  const legal=Array.isArray(legalDiscards)?[...new Set(legalDiscards)].map(p=>'d'+p):[];
  // Most probabilistic models already report all ordinary discards. Reuse
  // those rows (riichi and ordinary discard have identical tile efficiency)
  // and calculate only missing choices, in one bounded pass.
  const existing=new Map(rows.filter(x=>/^[dr][mpsz][0-9]_?$/.test(x.key)).map(x=>['d'+x.key.slice(1),x]));
  const evaluated=row&&legal.length&&!snapshot?.seats?.[0]?.riichi?
    [...legal.filter(key=>existing.has(key)).map(key=>({...existing.get(key),key})),
      ...analyzeDiscards(snapshot,legal.filter(key=>!existing.has(key)).map(key=>({key})))] : [];
  const complete=legal.length>0&&evaluated.length===legal.length&&evaluated.some(x=>x.p===row?.p);
  const alternatives=complete?evaluated:rows;
  const comparison=row?efficiencyComparison(row,alternatives,complete):null;
  const decision=row?decisionAxes(snapshot,row,alternatives,comparison):{axes:[],facts:[]};
  const learned=complete?learnedEvidence(snapshot,row,alternatives,model):null;
  if(focused&&row&&/^miai(?:-[ABCH])?$/.test(model)&&!snapshot.seats?.[0]?.riichi){
    const distinct=r=>r&&recommendationIdentity(r)!==recommendationIdentity(row);
    const actual=played&&analyzeDiscards(snapshot,[{key:played}])[0];
    const rival=ranked.filter(r=>r.prob>0).map(r=>rows.find(x=>x.key===r.key)).find(distinct);
    const other=distinct(actual)?actual:rival;
    if(other){
      const detail=explainPair(snapshot,row,other,{actual:other===actual,replay:!!played,rule,seen:knownTiles(snapshot),learned});
      return {best,next,row,turn,phase,focused:true,...detail};
    }
  }
  const axes=learned?[...new Set([learned.axis,...decision.axes.filter(a=>a!=='判断材料不足')])]:decision.axes;
  return {best,next,row,turn,phase,axes,learned:!!learned,
    intent:row?[...(learned?[learned.fact]:[]),...recommendationIntent(row,alternatives,includeShapes,complete,comparison),...decision.facts]:[]};
}
