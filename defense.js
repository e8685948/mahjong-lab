import {dangerLevels,kindOf,opponentOrder} from './hand-charts.js?v=0.26.0';
import {knownTiles} from './tile-analysis.js?v=0.25.0';
import {tileName} from './game-adapter.js?v=0.20.0';

// Each new hand creates fresh river objects. Never infer timing from river
// lengths, since a call may have skipped a player's turn.
const passed=new WeakMap();
export function recordDiscard(rivers,{l,p}){
  for(const [i,river] of rivers.entries()){
    if(i!==l)passed.get(river)?.add(kindOf(p));
  }
  if(p.includes('*'))passed.set(rivers[l],new Set());
}
export function passedTiles(river){
  return passed.has(river)?[...passed.get(river)]:undefined;
}

function explain(tile,seat,level,seen){
  if(level==='現物')return '現物。本人の河に同じ牌があり、ロンされません。';
  if(level==='立直後に通過')return '立直後に通った牌。見逃しならフリテンのためロンされません。';
  const count=seen.get(tile)??0;
  if(tile[0]==='z'){
    const caution=count>=4?'通常の単騎・シャンポンはなく、国士無双には注意。':
      count===3?'シャンポンはなく、単騎・国士無双には注意。':'単騎・シャンポンなどは残ります。';
    return '字牌は順子に使えず、自分の手牌込みで'+count+'枚見え。'+caution;
  }
  const suit=tile[0],n=+tile[1];
  const safe=new Set([...seat.river,...(seat.riichi?seat.passed??[]:[])].map(kindOf));
  const ends=[n-3,n+3].filter(x=>x>=1&&x<=9).map(x=>suit+x);
  const suji=ends.filter(x=>safe.has(x));
  const lines=[];
  if(suji.length){
    lines.push(suji.map(tileName).join('・')+'の'+(suji.length<ends.length?'片スジ。反対側の両面は残ります。':'スジ。両面待ちを除外できます。'));
  }else lines.push('無スジ。');
  const blocks=[];
  for(let start=Math.max(1,n-2);start<=Math.min(n,7);start++){
    const other=[start,start+1,start+2].filter(x=>x!==n).map(x=>suit+x);
    const wall=other.find(x=>seen.get(x)===4);
    if(wall)blocks.push(tileName(wall)+'の壁で'+other.map(tileName).join('・')+'からの待ちはありません。');
  }
  if(blocks.length)lines.push(blocks[0]);
  if(suji.length||blocks.length)lines.push('他の待ちには注意。');
  else lines.push('両面待ちを否定できません。');
  return lines.join('');
}

export function defenseChoices(s,legal){
  if(!s?.hand||s.seats?.length!==4||s.seats[0].riichi||!legal?.length)return null;
  const threats=opponentOrder.filter(({seat:i})=>{
    const seat=s.seats[i];
    return seat.riichi||seat.melds?.filter(m=>/[+=-]/.test(m)).length>=2;
  });
  if(!threats.length)return null;
  const seen=knownTiles(s),choices=[];
  const actual=new Set([...s.hand.tiles,...(s.hand.draw?[s.hand.draw+'_']:[])]);
  const unique=new Set();
  for(const p of legal){
    if(!actual.has(p)||unique.has(p.slice(0,2)))continue;
    unique.add(p.slice(0,2));
    const tile=kindOf(p);
    if(!tile)continue;
    const levels=dangerLevels(s,p,seen);
    const risks=threats.map(op=>{
      const d=levels.find(x=>x.seat===op.seat),seat=s.seats[op.seat];
      return {...d,riichi:!!seat.riichi,why:explain(tile,seat,d.level,seen)};
    });
    const urgent=risks.filter(d=>d.riichi);
    const primary=urgent.length?urgent:risks;
    const worst=Math.max(...primary.map(d=>d.score));
    const sum=levels.reduce((v,d)=>v+d.score,0);
    choices.push({p,risks,worst,sum,common:risks.every(d=>d.score===0)});
  }
  // First minimize the highest risk against a riichi. Other players break ties.
  choices.sort((a,b)=>a.worst-b.worst||Number(b.common)-Number(a.common)||a.sum-b.sum||Number(a.p[1]==='0')-Number(b.p[1]==='0'));
  if(!choices.length)return null;
  return {choices,top:choices[0],hasCommon:choices.some(c=>c.common),targets:choices[0].risks.map(d=>d.label+(d.riichi?'立直':'副露2組以上')).join('・')};
}

export function replayDiscards(frame){
  if(frame?.discards)return frame.discards;
  const hand=frame?.snapshot?.hand;
  if(!hand||!/^([dr])[mpsz]\d/.test(frame.key))return [];
  if(hand.draw)return [...hand.tiles,hand.draw+'_'];
  // Older call records don't preserve kuikae restrictions.
  return [];
}
