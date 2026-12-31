import {drawChance} from './open-pressure.js?v=0.58.12';
const kind=p=>p.slice(0,2).replace('0','5');
const pool=[...'mpsz'].flatMap(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)));

// One free change on the first draw. Thereafter keep the hand fixed
// until it advances. No lookahead into actual wall order or hidden hands.
export function turnWindow({a,b,wall,seen,melds}){
  const turns=Math.min(5,Math.floor(wall/4));
  if(turns<3||a.shanten!==b.shanten||a.shanten<1||a.shanten>3||kind(a.p)===kind(b.p))return;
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
        if(kind(p)===draw)continue;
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
