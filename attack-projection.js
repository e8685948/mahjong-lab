// Original bounded, public-information study model. Inspired by the
// attack-only expected-score analysis in tayayan/mahjong-analyzer.
// This is deliberately NOT its full search, Miai's EV, or actual win rate.
import {knownTiles} from './tile-analysis.js?v=0.25.0';
import {tileName} from './game-adapter.js?v=0.41.0';
import {matchRules,matchFormat} from './match-settings.js?v=0.12.1';

const kinds=[...['m','p','s'].flatMap(s=>Array.from({length:9},(_,i)=>s+(i+1))),...Array.from({length:7},(_,i)=>'z'+(i+1))];
const label=row=>(row.reach?'立直・':'')+'打'+tileName(row.p);

function afterDiscard(s,row){
  const tiles=[...s.hand.tiles],draw=s.hand.draw;
  if(draw)tiles.push(draw);
  const i=row.key.endsWith('_')?(draw===row.p?tiles.length-1:-1):s.hand.tiles.indexOf(row.p);
  if(i<0||tiles[i]!==row.p)return null;
  tiles.splice(i,1);
  return Majiang.Shoupai.fromString(tiles.join('')+(s.hand.melds??[]).map(m=>','+m).join(''));
}
function winningWeights(h,remaining,param){
  let weight=0,count=0;
  for(const p of Majiang.Util.tingpai(h)??[]){
    const n=remaining.get(p)??0;
    if(n<=0)continue;
    const points=Majiang.Util.hule(h.clone().zimo(p),null,param)?.defen??0;
    if(!Number.isFinite(points)||points<=0)continue; // no yaku is not a win
    weight+=n*points;count+=n;
  }
  return {weight,count};
}

// Model: draw uniformly without replacement from all currently unseen tiles,
// not from the actual wall. Tenpai: one draw. One shanten: two draws only;
// after each advancing draw, choose the tenpai discard maximizing the
// subsequent draw's score weight. No later riichi, calls, losses or opponents'
// turns; future red fives are treated as ordinary fives. Actual red tiles in
// the hand are retained. No ippatsu/ura/last-tile bonus, honba, or sticks.
export function attackProjection(s,row,rule='lab'){
  if(!s?.hand?.tiles||!row||![0,1].includes(row.shanten)||s.seats?.[0]?.riichi)return null;
  const winds='東南西北',round=winds.indexOf(row.roundWind),seat=winds.indexOf(row.seatWind);
  if(round<0||seat<0||!row.roundWind||!row.seatWind)return null;
  if(Number.isFinite(s.wall)&&s.wall<(row.shanten===1?5:1))return null;
  const h=afterDiscard(s,row);
  if(!h||Majiang.Util.xiangting(h)!==row.shanten)return null;
  const known=knownTiles(s),unseen=new Map(kinds.map(k=>[k,Math.max(0,4-(known.get(k)||0))]));
  const total=[...unseen.values()].reduce((a,b)=>a+b,0),draws=row.shanten+1;
  if(total<draws)return null;
  const params=Majiang.Util.hule_param({rule:matchRules(matchFormat('south'),rule),
    zhuangfeng:round,menfeng:seat,lizhi:row.reach?1:0,baopai:s.dora??[]});
  let weight=0,wins=0,denominator=total;
  if(draws===1){
    const a=winningWeights(h,unseen,params);weight=a.weight;wins=a.count;
  }else{
    denominator*=total-1;
    for(const t of Majiang.Util.tingpai(h)??[]){
      const first=unseen.get(t)??0;
      if(!first)continue;
      const drawn=h.clone().zimo(t);
      const remaining=new Map(unseen);remaining.set(t,first-1);
      let best={weight:0,count:0};
      for(const p of drawn.get_dapai()??[]){
        const end=drawn.clone().dapai(p);
        if(Majiang.Util.xiangting(end)!==0)continue;
        const w=winningWeights(end,remaining,params);
        if(w.weight>best.weight||(w.weight===best.weight&&w.count>best.count))best=w;
      }
      weight+=first*best.weight;wins+=first*best.count;
    }
  }
  return {draws,total,denominator,wins,mean:weight/denominator,winningAverage:wins?weight/wins:null};
}

export function attackProjectionLines(s,rows,rule){
  return rows.map(row=>{try{return {row,result:attackProjection(s,row,rule)};}catch{return {row,result:null};}}).filter(x=>x.result).map(({row,result:r})=>
    label(row)+'（自分のツモ'+r.draws+'回）：仮定内のツモ成立 '+(100*r.wins/r.denominator).toFixed(1)+'%・ツモ得点期待値 '+Math.round(r.mean).toLocaleString('ja-JP')+'点'+
    (r.winningAverage==null?'（和了できる経路なし）':'（和了できた経路の平均 '+Math.round(r.winningAverage).toLocaleString('ja-JP')+'点）'));
}
