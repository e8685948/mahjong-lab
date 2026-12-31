const kind=p=>p.slice(0,2).replace('0','5');
// Only currently known safe tiles against every riichi. Even a missed
// draw can preserve shanten, without assuming future discards are safe.
export function safeExit({a,b,seen,river,melds,wall,exit}){
  if(!exit?.safe.length||wall<4||a.shanten!==b.shanten||a.shanten<0)return;
  const safe=new Set(exit.safe),U=Majiang.Util;
  const hands=[a,b].map(r=>Majiang.Shoupai.fromString(r.after.join('')+melds.map(m=>','+m).join('')));
  const wins=hands.map(h=>a.shanten===0?U.tingpai(h):[]);
  const own=new Set(river.map(kind));
  const stats=[0,0];
  let example;
  for(let i=0;i<34;i++){
    const p='mpsz'[Math.floor(i/9)]+(i%9+1),n=4-(seen.get(p)??0);
    if(n<=0||wins.some(w=>w.includes(p)))continue;
    const cuts=hands.map((h,k)=>{
      const drawn=h.clone().zimo(p),r=k?b:a;
      for(const cut of drawn.get_dapai()??[]){
        if(!safe.has(kind(cut)))continue;
        const end=drawn.clone().dapai(cut),s=U.xiangting(end);
        if(s>r.shanten)continue;
        const waits=U.tingpai(end);
        if(!s&&waits.some(w=>own.has(w)||w===kind(cut)||w===kind(r.p)))continue;
        if(!waits.some(w=>4-(seen.get(w)??0)-Number(w===p)>0))continue;
        stats[k]+=n;
        return kind(cut);
      }
    });
    if(cuts[0]&&!cuts[1]&&!example)example={draw:p,cut:cuts[0]};
  }
  if(stats[0]>stats[1]&&example)return {...example,x:stats[0],y:stats[1]};
}

// Physical pairs of unseen tiles which could make a sequence with p.
// A two-sided shape is impossible for ron when its other end has passed.
export function sequencePairs(p,seen,passed){
  p=kind(p);
  if(p[0]==='z'||passed.has(p))return [];
  const n=+p[1],s=p[0],out=[];
  for(let start=Math.max(1,n-2);start<=Math.min(7,n);start++){
    const rest=[start,start+1,start+2].filter(i=>i!==n);
    const other=n===start?n+3:n-3;
    const type=n===start+1?'嵌張':other<1||other>9?'辺張':'両面';
    if(type==='両面'&&passed.has(s+other))continue;
    const tiles=rest.map(i=>s+i),copies=tiles.map(t=>4-(seen.get(t)??0));
    if(copies.every(c=>c>0))out.push({type,tiles,copies,n:copies[0]*copies[1]});
  }
  return out;
}

export function fewerPairs(s,a,b,seen){
  if(a.p[0]==='z'||b.p[0]==='z'||(seen.get(kind(a.p))??0)<(seen.get(kind(b.p))??0))return;
  let result;
  const count=(rows,type)=>rows.reduce((n,r)=>n+(!type||type===r.type?r.n:0),0);
  for(const seat of s.seats.slice(1).filter(t=>t.riichi)){
    const passed=new Set([...(seat.river??[]),...(seat.passed??[])].map(kind));
    if(passed.has(kind(a.p))||passed.has(kind(b.p)))return;
    const x=sequencePairs(a.p,seen,passed),y=sequencePairs(b.p,seen,passed);
    if(['両面','嵌張','辺張'].some(t=>count(x,t)>count(y,t)))return;
    if(count(y)-count(x)>=4)result={wind:seat.wind,x,y};
  }
  return result;
}
