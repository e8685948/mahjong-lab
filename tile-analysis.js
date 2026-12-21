import { meldParts, tileName } from './game-adapter.js?v=0.7.0';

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
    const i=drawOnly?(p===draws?copy.length-1:-1):base.indexOf(p);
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
    const ownCount=after.concat(publicOwn).filter(x=>x===kind(p)).length+1;
    const openSequence=melds.some(m=>new Set(meldTiles([m]).map(kind)).size>1);
    rows.push({...result,externalCopies:Math.max(0,(seen.get(kind(p))||0)-ownCount),openSequence,key:option.key,label:option.label,p,reach:mode==='r',prob:option.prob,safeAgainst,
      threats:riichi.length,after,publicOwn,seatWind:s.seats?.[0]?.wind,roundWind:s.round?.[0]});
  }
  return rows;
}
export const shantenLabel=shapes;
function recommendationIntent(row,alternatives,includeShapes){
  const removed=kind(row.p), hand=row.after.concat(row.publicOwn);
  const counts=new Map();
  for(const t of hand)counts.set(t,(counts.get(t)||0)+1);
  const facts=[], plans=[];
  const add=(name,reason='')=>plans.push({name,reason});
  if(row.reach)add('立直して聴牌');
  else if(row.shanten===0)add('聴牌を取る');
  if(row.safeAgainst.length){
    facts.push(row.safeAgainst.map(w=>w+'家').join('・')+'の立直に対する現物'+
      (row.safeAgainst.length<row.threats?'（ほかの立直者には安全とは限らない）':''));
  }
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
  const others=alternatives.filter(x=>kind(x.p)!==removed);
  if(others.length){
    const better=others.some(x=>x.shanten<row.shanten||
      (x.shanten===row.shanten&&x.total>row.total));
    if(!better)facts.push('AI候補の中では向聴数が最小で、同じ向聴数の中では受入れが最多');
    else if(row.safeAgainst.length&&row.safeAgainst.length===row.threats)add('降り・回し打ち');
    else facts.push('向聴数や受入れで有利な別候補もあり、狙いは断定できない');
  }
  if(includeShapes&&!plans.length&&!facts.length)facts.push('この一打を選んだ狙いは、手牌と公開情報だけでは断定できない');
  return [...(plans.length?[plans.map(p=>p.name).join('・')]:[]),...facts];
}

const validScore=a=>Number.isFinite(a?.prob)&&a.prob>=0&&a.prob<=1;
const recommendationIdentity=a=>String(a.key).replace(/^([dr][mpsz][0-9])_$/,'$1');

export function adviceSummary(snapshot,list,rows,{includeShapes=true}={}){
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
  return {best,next,row,turn,phase,intent:row?recommendationIntent(row,rows,includeShapes):[]};
}
