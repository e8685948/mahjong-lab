// Miai Mahjong by nanomena https://riichi.miai.moe/ — Miai Model License 1.0.
// Training counts only. Each game contributes at most once per category.
// See research/open-progress.mjs and research/A-README.md for validation.
const history={one:{n:592,near:454},twoOrMore:{n:590,near:555}};
const kind=p=>p.slice(0,2).replace('0','5');

export function openPressure(s,a,b){
  if(a.threats||s.seats?.length!==4||kind(a.p)===kind(b.p))return;
  const seats=[];
  for(const t of s.seats.slice(1)){
    if(t.riichi)return;
    const calls=(t.melds??[]).filter(m=>/[+=-]/.test(m)).length;
    if(!calls||t.river?.length<10||!Array.isArray(t.river))continue;
    const river=new Set(t.river.map(kind));
    const keep=river.has(kind(a.p)),lose=river.has(kind(b.p));
    seats.push({wind:t.wind,calls,turn:t.river.length,river,keep,lose});
  }
  if(!seats.length)return;
  seats.sort((x,y)=>y.calls-x.calls||y.turn-x.turn);
  const gain=seats.find(t=>t.keep&&!t.lose);
  if(seats.some(t=>t.lose&&!t.keep))return;
  const main=gain??seats[0];
  const common=[...main.river].filter(p=>seats.every(t=>t.river.has(p)));
  return {wind:main.wind,calls:main.calls,turn:main.turn,common,
    gain:!!gain,coverage:seats.map(t=>t.wind),history:history[main.calls===1?'one':'twoOrMore']};
}

// Uniform placement among unseen tiles. This is a baseline, not an
// inference about the contents of a particular wall.
export function drawChance(pool,hits,draws){
  if(![pool,hits,draws].every(Number.isInteger)||pool<=0||hits<0||draws<0||
     hits>pool||draws>pool)return null;
  let miss=1;
  for(let i=0;i<draws;i++)miss*=Math.max(0,pool-hits-i)/(pool-i);
  return 1-miss;
}
export function wallPlan(job,results){
  const turns=Math.floor(job.wall/4);
  if(turns<2||!results||job.a.shanten<2||job.a.shanten!==job.b.shanten)return;
  const pool=136-[...job.seen.values()].reduce((n,x)=>n+x,0);
  if(pool<job.wall||pool>136)return;
  const lines=[];
  for(const r of results){
    if(!r.choices?.length)return;
    let chance=0,first=0;
    for(const t of r.choices){
      const rate=drawChance(pool-1,t.best,turns-1);
      if(rate===null||!Number.isInteger(t.count)||t.count<1||t.count>4)return;
      chance+=t.count/pool*rate;
      first+=t.count;
    }
    if(first>pool)return;
    lines.push({chance,expected:first*job.wall/pool});
  }
  return {lines,turns};
}

// A known safe tile retained now can be used as the next advancing cut.
// Compare every improved draw, not just an attractive individual example.
export function reserveSeats(s,a,b){
  if((a.p[0]==="z"&&b.p[0]==="z")||a.threats||a.shanten<1||a.shanten!==b.shanten||a.total>=b.total||s.wall<8)return;
  const seats=s.seats.slice(1).map(t=>({wind:t.wind,river:[...new Set((t.river??[]).map(kind))]}));
  const held=kind(b.p),lost=kind(a.p);
  if(seats.some(t=>t.river.includes(lost)&&!t.river.includes(held)))return;
  return seats.filter(t=>t.river.includes(held)&&!t.river.includes(lost));
}
export function safeContinuation(job,future){
  if(!job.reserve?.length||!future)return;
  const [x,y]=future.map(r=>r.choices??[]);
  const kept=kind(job.b.p);
  for(const seat of job.reserve){
    const usable=rows=>rows.filter(t=>t.cuts.some(p=>seat.river.includes(p)));
    const count=rows=>usable(rows).reduce((n,t)=>n+t.count,0);
    const left=count(x),right=count(y);
    if(left<=right)continue;
    for(const t of x){
      const alt=y.find(r=>r.draw===t.draw);
      if(!t.cuts.includes(kept)||!alt?.best||t.best<alt.best||usable([alt]).length)continue;
      return {wind:seat.wind,left,right,draw:t.draw,kept,best:t.best,other:alt.cuts};
    }
  }
}
