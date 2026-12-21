import { meldParts, tileName } from './game-adapter.js?v=0.5.1';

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
    const cacheKey=copy.slice().sort().join(' ');
    let result=cache.get(cacheKey);
    if(!result){
      try{
        const h=Majiang.Shoupai.fromString(copy.join('')+melds.map(m=>','+m).join(''));
        const shanten=Majiang.Util.xiangting(h);
        const improvements=Majiang.Util.tingpai(h)??[];
        const tiles=improvements.map(p=>({p,count:Math.max(0,4-(seen.get(p)||0))})).filter(p=>p.count>0);
        result={shanten,tiles,total:tiles.reduce((a,x)=>a+x.count,0),furiten:shanten===0&&improvements.some(x=>ownRiver.includes(x))};
        cache.set(cacheKey,result);
      }catch{continue;}
    }
    const after=copy.map(kind).filter(Boolean), publicOwn=meldTiles(melds).map(kind);
    const safeAgainst=riichi.filter(seat=>(seat.river??[]).some(x=>kind(x)===kind(p))).map(x=>x.wind);
    rows.push({...result,key:option.key,label:option.label,p,reach:mode==='r',prob:option.prob,safeAgainst,
      threats:riichi.length,after,publicOwn,seatWind:s.seats?.[0]?.wind,roundWind:s.round?.[0]});
  }
  return rows;
}
export const shantenLabel=shapes;
export function explainDiscard(rows) {
  if(!rows.length)return null;
  const row=rows.reduce((a,b)=>a.prob>=b.prob?a:b);
  const better=rows.some(x=>x.shanten<row.shanten||(x.shanten===row.shanten&&x.total>row.total));
  const facts=['打牌後は'+shapes(row.shanten)+(row.shanten===0?'、形の上での待ち':'、有効牌')+'は'+row.tiles.length+'種・最大'+row.total+'枚。'];
  const p=kind(row.p), hand=row.after.concat(row.publicOwn);
  if(row.safeAgainst.length)facts.push(row.safeAgainst.map(w=>w+'家').join('・')+'の立直には現物。'+(row.safeAgainst.length<row.threats?'他の立直者にも安全とは限らない。':''));
  if(row.furiten)facts.push('自分の河に待ち牌があり、ロンはフリテン。');
  if(row.reach)return {row,direction:'立直で聴牌',facts};
  if(row.safeAgainst.length&&better&&row.safeAgainst.length===row.threats)
    return {row,direction:'降り・回し打ちを優先する候補',facts:[...facts,'牌効率が上の候補より、立直への安全を取る打ち方。']};
  for(const [s,name] of Object.entries(suitNames)){
    const main=hand.filter(p=>p[0]===s).length, honors=hand.filter(p=>p[0]==='z').length;
    const off=hand.length-main-honors;
    if(p[0]!==s&&p[0]!=='z'&&main>=6&&main+honors>=9&&off<=3&&row.publicOwn.every(x=>x[0]===s||x[0]==='z'))
      return {row,direction:honors?name+'の混一色を意識':name+'の清一色を意識',
        facts:[...facts,(honors?name+'と字牌':name)+'が多く、別の色の'+tileName(row.p)+'を整理する打牌。']};
  }
  if(outside(p)&&hand.filter(outside).length<=2&&!row.publicOwn.some(outside))
    return {row,direction:'タンヤオを狙う',facts:[...facts,'端牌・字牌を減らして、2〜8の牌に寄せる打ち方。']};
  const honors=[...new Set(['z5','z6','z7',windTile(row.seatWind),windTile(row.roundWind)].filter(Boolean))]
    .filter(x=>hand.filter(t=>t===x).length>=2&&p!==x);
  if(honors.length&&row.shanten>0)
    return {row,direction:'役牌を残して手を進める',facts:[...facts,honors.map(tileName).join('・')+'の対子・刻子を残す。']};
  if(!better&&rows.some(x=>kind(x.p)!==p))
    facts.push('表示中の打牌候補では、向聴数が最小で、同じ向聴数の中では受け入れが最多。');
  else if(better)facts.push('受け入れや向聴数だけで見ると有利な別候補もある。この一打の狙いは断定できない。');
  return {row,direction:row.shanten===0?'聴牌を取る':row.safeAgainst.length?'立直への安全も意識':'手を進める形を比較',facts};
}
