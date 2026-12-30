// Compare the same non-advancing draw after either discard. Both sides
// can discard the draw again. Keep all original public copies unavailable.
const kind=p=>p.slice(0,2).replace('0','5');
const total=row=>row.tiles.reduce((n,t)=>n+t.count,0);
export function handChange({a,b,wall,seen,melds}){
  const turns=Math.floor(wall/4),base=total(a);
  if(a.shanten!==b.shanten||a.shanten<1||a.shanten>3||turns<a.shanten+1||
    !base||base!==total(b)||kind(a.p)===kind(b.p))return;
  const draws=new Set(),blocked=new Set([...a.tiles,...b.tiles].map(t=>t.p));
  for(const row of [a,b]){
    const [s,n]=kind(row.p),width=s==='z'?0:2;
    for(let i=Math.max(1,+n-width);i<=Math.min(9,+n+width);i++){
      const t=s+i;
      if(!blocked.has(t)&&(seen.get(t)??0)<4)draws.add(t);
    }
  }
  const U=Majiang.Util,memo=new Map();
  const hands=[a,b].map(r=>Majiang.Shoupai.fromString(r.after.join('')+melds.map(m=>','+m).join('')));
  function best(hand,p){
    const next=hand.clone().zimo(p);
    let best={cut:p,n:base};
    for(const cut of next.get_dapai()){
      if(kind(cut)===p)continue;
      const end=next.clone().dapai(cut);
      const key=end.toString();
      if(!memo.has(key))memo.set(key,U.xiangting(end)===a.shanten?U.tingpai(end):[]);
      const n=memo.get(key).reduce((v,t)=>v+Math.max(0,4-(seen.get(t)??0)-Number(p===t)),0);
      if(n>best.n)best={cut:kind(cut),n};
    }
    return best;
  }
  let left=0,right=0,delta=0,example;
  for(const p of draws){
    const n=4-(seen.get(p)??0);
    const x=best(hands[0],p),y=best(hands[1],p);
    if(x.n>base)left+=n;
    if(y.n>base)right+=n;
    delta+=n*(x.n-y.n);
    if(x.n>base&&y.n===base&&(!example||x.n>example.n))example={p,...x};
  }
  if(left>right&&delta>0&&example)return {left,right,example,turns,base};
}

// One normal direct ron on the nearest strictly higher seat. Honba is
// paid by that seat, deposits only benefit the winner. Ties don't count.
export function directTarget(s){
  const {honba,sticks,seats}=s;
  if(![honba,sticks].every(x=>Number.isInteger(x)&&x>=0)||seats?.length!==4||
     seats.some(t=>!Number.isInteger(t.score)))return;
  const rival=seats.slice(1).filter(t=>t.score>seats[0].score).sort((x,y)=>x.score-y.score)[0];
  if(!rival||!rival.wind)return;
  const gap=rival.score-seats[0].score;
  const bonus=600*honba+1000*sticks;
  if(gap<=bonus)return;
  return {wind:rival.wind,gap,bonus,honba,sticks};
}
export function directComparison(target,left,right){
  if(!target)return;
  const qualifying=rows=>rows.filter(t=>t.ron&&2*t.ron.points+target.bonus>target.gap);
  const x=qualifying(left),y=qualifying(right);
  const count=rows=>rows.reduce((n,r)=>n+r.count,0);
  const ex=x.find(r=>!y.some(q=>q.draw===r.draw));
  if(ex&&count(x)>count(y))return {ex,left:count(x),right:count(y),lead:2*ex.ron.points+target.bonus-target.gap};
}
