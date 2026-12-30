// Compare a hypothetical discard from the player on the left. A call is
// useful here only if it advances shanten after a legal post-call discard.
const kind=p=>p.slice(0,2).replace('0','5');
function calls(row,job){
  const {seen,river,melds,call}=job,U=Majiang.Util;
  const base=Majiang.Shoupai.fromString(row.after.join('')+melds.map(m=>','+m).join(''));
  const options=new Map();
  const params=U.hule_param(call);
  for(const {p,count} of row.tiles){
    if(!count)continue;
    const from=p+'-';
    const choices=[...base.get_peng_mianzi(from),...base.get_chi_mianzi(from)];
    for(const m of choices){
      const open=base.clone().fulou(m);
      const yakuhai=[...melds,m].find(t=>t[0]==='z'&&call.values.includes(t.slice(0,2)));
      if(row.shanten>1&&!yakuhai)continue;
      for(const cut of open.get_dapai()){
        const end=open.clone().dapai(cut);
        if(U.xiangting(end)!==row.shanten-1)continue;
        const waits=U.tingpai(end);
        if(row.shanten===1){
          const own=new Set([...river,row.p,cut].map(kind));
          if(waits.some(t=>own.has(t)))continue;
        }
        const live=waits.map(t=>({p:t,count:4-(seen.get(t)??0)-Number(t===p)})).filter(t=>t.count>0);
        if(!live.length)continue;
        if(row.shanten===1&&!live.every(t=>U.hule(end,t.p+'+',params)?.defen>0))continue;
        const copies=live.reduce((n,t)=>n+t.count,0);
        if(copies>(options.get(p)?.copies??0))
          options.set(p,{p,count,m,cut:kind(cut),copies,live,value:yakuhai?.slice(0,2)});
      }
    }
  }
  return options;
}
export function callPath(job){
  const {a,b}=job;
  if(!job.call||a.shanten!==b.shanten||a.shanten<1||a.shanten>3||job.wall<8)return;
  const x=calls(a,job),y=calls(b,job);
  if(!x.size||[...y.keys()].some(p=>!x.has(p)))return;
  const extra=[...x.values()].filter(t=>!y.has(t.p));
  if(!extra.length)return;
  const total=m=>[...m.values()].reduce((n,t)=>n+t.count,0);
  return {left:total(x),right:total(y),example:extra.sort((a,b)=>b.copies-a.copies)[0]};
}
