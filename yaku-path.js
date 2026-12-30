// Find a four-sets-and-pair completion in exactly shanten+1 draws.
// Missing copies come only from public unseen counts. A discarded tile
// never returns to the pool. The search ignores order and opponents.
const tiles=[...'mpsz'].flatMap(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)));
const id=p=>tiles.indexOf(p.slice(0,2).replace('0','5'));
const inner=i=>i<27&&i%9!==0&&i%9!==8;
const run=i=>[i,i+1,i+2];
const sets=tiles.flatMap((_,i)=>i<27&&i%9<7?[run(i),[i,i,i]]:[[i,i,i]]);
const pairs=tiles.map((_,i)=>[i,i]);
const counts=xs=>{
  const n=new Int8Array(34);
  for(const i of xs)n[i]++;
  return n;
};

function finish(row,job,required,simple){
  const hand=counts(row.after.map(id)),target=new Int8Array(34);
  const budget=row.shanten+1;
  let need=0;
  function put(group){
    for(const i of group)if(++target[i]>hand[i])need++;
  }
  function undo(group){
    for(const i of group)if(target[i]-- > hand[i])need--;
  }
  const fits=g=>need<=budget&&g.every(i=>target[i]<=hand[i]+4-(job.seen.get(tiles[i])??0));
  for(const g of required){put(g);if(!fits(g))return;}
  const left=4-job.melds.length-required.length;
  if(left<0)return;
  const eligible=g=>!simple||g.every(inner);
  // Cost never decreases when more groups are added. Sort once by this
  // lower bound to prune impossible branches, including repeated sets.
  const ranked=[];
  for(const g of sets){
    if(!eligible(g))continue;
    const before=need;
    put(g);
    if(fits(g))ranked.push({g,cost:need-before});
    undo(g);
  }
  ranked.sort((x,y)=>x.cost-y.cost);
  function fill(n,start){
    if(!n)return need===budget;
    for(let i=start;i<ranked.length;i++){
      const {g,cost}=ranked[i];
      if(need+cost*n>budget)break;
      put(g);
      if(fits(g)&&fill(n-1,i))return true;
      undo(g);
    }
    return false;
  }
  for(const g of pairs){
    if(!eligible(g))continue;
    put(g);
    if(fits(g)&&fill(left,0)){
      const draw=[],cut=[];
      for(let i=0;i<34;i++){
        for(let j=hand[i];j<target[i];j++)draw.push(tiles[i]);
        for(let j=target[i];j<hand[i];j++)cut.push(tiles[i]);
      }
      return {draw,cut};
    }
    undo(g);
  }
}

export function yakuPath(job){
  const {a,b,wall,melds,values}=job;
  if(!values||a.shanten!==b.shanten||a.shanten<1||a.shanten>3||wall<4*(a.shanten+1))return;
  const kept=id(b.p),dropped=id(a.p);
  if(kept===dropped||kept<0||dropped<0)return;
  function compare(name,groups=[],simple=false){
    const path=finish(a,job,groups,simple);
    if(path&&!finish(b,job,groups,simple))return {name,...path};
  }
  if(kept>=27&&values.includes(tiles[kept])){
    const v=compare('役牌の'+ '東南西北白發中'[kept-27],[[kept,kept,kept]]);
    if(v)return v;
  }
  if(inner(kept)&&!inner(dropped)&&job.simpleOK){
    const t=compare('タンヤオ',[],true);
    if(t)return t;
  }
  if(kept>=27||melds.length)return;
  const k=kept%9;
  for(let low=Math.max(0,k-2);low<=Math.min(6,k);low++){
    const three=compare('三色同順（'+(low+1)+(low+2)+(low+3)+'）',[run(low),run(low+9),run(low+18)]);
    if(three)return three;
  }
  const start=kept-k;
  return compare(['萬子','筒子','索子'][start/9]+'の一気通貫',[run(start),run(start+3),run(start+6)]);
}

// Compare isolated tiles only when both cuts preserve the same first-draw
// count. Count distinct runs, not paths, odds, or the number of unseen tiles.
export function isolatedRuns(job){
  const {a,b,values}=job;
  if(!values||!job.equal||job.melds.length||a.shanten<1||a.shanten>3)return;
  const isolated=row=>{
    const i=id(row.p);
    return !values.includes(tiles[i])&&row.after.every(p=>{
      const k=id(p);
      return i!==k&&(i>=27||Math.floor(i/9)!==Math.floor(k/9)||Math.abs(i-k)>2);
    });
  };
  if(!isolated(a)||!isolated(b))return;
  function routes(row,i){
    const out=[];
    if(i>=27)return out;
    for(let j=Math.max(i-i%9,i-2);j<=Math.min(i,i-i%9+6);j++){
      const path=finish(row,job,[run(j)],false);
      if(path)out.push({run:run(j).map(k=>tiles[k]),...path});
    }
    return out;
  }
  const x=routes(a,id(b.p));
  if(!x.length)return;
  const y=routes(b,id(a.p));
  if(x.length>y.length)return {x:x.length,y:y.length,...x[0]};
}
