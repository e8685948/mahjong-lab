import {drawChance} from './open-pressure.js?v=0.58.12';
const kind=p=>p.slice(0,2).replace('0','5');
const pool=[...'mpsz'].flatMap(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)));

// One free change on the first draw. Thereafter keep the hand fixed
// until it advances. No lookahead into actual wall order or hidden hands.
export function turnWindow({a,b,wall,seen,melds,retain}){
  const turns=Math.min(5,Math.floor(wall/4));
  if(turns<3||a.shanten!==b.shanten||a.shanten<1||a.shanten>3||(!retain&&kind(a.p)===kind(b.p)))return;
  const left=p=>4-(seen.get(p)??0);
  const size=pool.reduce((n,p)=>n+left(p),0);
  if(size<wall||pool.some(p=>left(p)<0||left(p)>4))return;
  const U=Majiang.Util,memo=new Map();
  const plans=[a,b].map(r=>{
    const hits=new Set(r.tiles.map(t=>t.p));
    const base=r.tiles.reduce((n,t)=>n+t.count,0);
    const hand=Majiang.Shoupai.fromString(r.after.join('')+melds.map(m=>','+m).join(''));
    return {hits,base,hand,rate:base/size};
  });
  if(plans.some(t=>!t.base))return;
  const [x,y]=plans;
  let wins=0,losses=0,net=0,example;
  for(const draw of pool){
    const n=left(draw);
    if(!n)continue;
    const [u,v]=plans.map(t=>{
      if(t.hits.has(draw))return;
      const next=t.hand.clone().zimo(draw);
      let best={width:t.base,cut:draw};
      for(const p of next.get_dapai()??[]){
        if(kind(p)===draw||kind(p)===retain)continue;
        const end=next.clone().dapai(p),key=end.toString();
        if(!memo.has(key))memo.set(key,U.xiangting(end)===a.shanten?U.tingpai(end):[]);
        const width=memo.get(key).reduce((z,q)=>z+left(q)-Number(q===draw),0);
        if(width>best.width)best={width,cut:kind(p)};
      }
      t.rate+=n/size*drawChance(size-1,best.width,turns-1);
      return best;
    });
    if(!u||!v)continue;
    const gap=u.width-v.width;
    net+=gap*n;
    if(gap<0)losses+=n;
    if(gap>0){
      wins+=n;
      if(u.width>x.base&&(!example||gap>example.gap))example={draw,u,v,gap};
    }
  }
  return {turns,left:x.rate,right:y.rate,wins,losses,net,example};
}

// Conditional on drawing the only indicated bonus type. The first decision
// maximizes acceptance without consulting the second draw. Require a unique
// best cut on both sides, so tile order cannot decide the result.
export function bonusShift({a,b,wall,seen,melds,bonus}){
  if(!bonus||wall<16||a.shanten!==b.shanten||a.shanten<1||a.shanten>3||
    [a,b].some(r=>kind(r.p)===bonus||r.tiles.some(t=>t.p===bonus)))return;
  const n=4-(seen.get(bonus)??0);
  if(n<=0)return;
  const visible=new Map(seen).set(bonus,5-n),U=Majiang.Util;
  const [x,y]=[a,b].map(r=>{
    const drawn=Majiang.Shoupai.fromString(r.after.join('')+melds.map(m=>','+m).join('')).zimo(bonus);
    let best,tie=false;
    for(const p of drawn.get_dapai()??[]){
      if(kind(p)===bonus)continue;
      const end=drawn.clone().dapai(p);
      if(U.xiangting(end)!==r.shanten)continue;
      const tiles=U.tingpai(end).map(q=>({p:q,count:4-(visible.get(q)??0)})).filter(t=>t.count>0);
      const total=tiles.reduce((s,t)=>s+t.count,0);
      if(!total||total<(best?.total??0))continue;
      if(total===best?.total){tie=true;continue;}
      const after=r.after.concat(bonus);
      after.splice(after.indexOf(kind(p)),1);
      best={after,tiles,total,p:kind(p),shanten:r.shanten};
      tie=false;
    }
    return tie?null:best;
  });
  if(!x||!y||x.total-y.total<4||x.total<=a.tiles.reduce((s,t)=>s+t.count,0))return;
  const path=turnWindow({a:x,b:y,wall:Math.min(16,wall-4),seen:visible,melds,retain:bonus});
  if(path&&path.left-path.right>=.01)
    return {bonus,n,x:x.total,y:y.total,cutA:x.p,cutB:y.p,turns:path.turns,left:path.left,right:path.right};
}
