// Public-information constraints only. The unseen pool includes dead wall,
// other hands and live wall. Never infer a tenpai or a holding.
const kind=p=>p.slice(0,2).replace('0','5');
const winds='東南西北';
function wind(w){
  return typeof w==='string'&&w.length===1&&winds.includes(w)?'z'+(winds.indexOf(w)+1):null;
}
export function defensePath(s,a,b,seen){
  const p=kind(a.p),q=kind(b.p);
  if(p===q||s.seats?.length!==4)return;
  const others=s.seats.slice(1);
  const left=t=>4-(seen.get(t)??0);
  // Against riichi compare the kinds of waits still structurally possible.
  // Never override a known safe comparison tile or assume kokushi is absent.
  if(a.threats){
    if(b.safeAgainst.length||b.passedAgainst.length||a.safeAgainst.length||a.passedAgainst.length)return;
    if(p[0]==='z'&&left(p)<=1&&left(q)>=2)return {type:'honor',n:left(p)};
    if(p[0]==='z'||q[0]==='z')return;
    function sequences(t){
      const out=[],n=+t[1];
      for(let start=Math.max(1,n-2);start<=Math.min(n,7);start++){
        const need=[start,start+1,start+2].filter(i=>i!==n).map(i=>t[0]+i);
        out.push(need.find(v=>left(v)===0));
      }
      return out;
    }
    const blocked=sequences(p);
    if(blocked.every(Boolean)&&sequences(q).some(v=>!v)&&left(p)<=left(q))
      return {type:'wall',tiles:[...new Set(blocked)]};
    return;
  }
  if(a.shanten!==b.shanten||a.shanten<1||s.wall<4)return;
  const inRiver=(seat,t)=>(seat.river??[]).some(v=>kind(v)===t);
  if(q[0]==='z'&&left(q)<=1&&left(p)>=2&&
     !others.some(t=>inRiver(t,p)&&!inRiver(t,q))&&!others.every(t=>inRiver(t,p)))
    return {type:'reserve',n:left(q),equal:a.total===b.total};
  if(s.wall<8||q[0]!=='z'||left(q)<2||a.total<b.total)return;
  const round=wind(s.round?.[0]);
  if(!round||!others.every(t=>wind(t.wind)))return;
  const eligible=t=>others.filter(seat=>!seat.riichi&&(seat.melds??[]).length<4&&
    left(t)>=2&&[round,wind(seat.wind),'z5','z6','z7'].includes(t)).map(seat=>seat.wind);
  const risk=eligible(q);
  if(risk.length&&!eligible(p).length)return {type:'pon',winds:risk,n:left(q)};
}

// A two-sided wait requires a live pair of adjacent ranks in the
// opponent's hand. Neither endpoint may already be furiten for that seat.
// This enumerates shapes, not their frequencies or deal-in risk.
export function openSides(s,a,b,seen){
  if(!a.threats||a.safeAgainst.length||a.passedAgainst.length||
     b.safeAgainst.length||b.passedAgainst.length)return;
  function sides(tile,seat){
    const p=kind(tile),suit=p[0],n=Number(p[1]);
    if(suit==='z')return [];
    const passed=new Set([...(seat.river??[]),...(seat.passed??[])].map(kind));
    return [-1,1].flatMap(d=>{
      const far=n+3*d;
      if(far<1||far>9||passed.has(suit+far))return [];
      const shape=[suit+(n+d),suit+(n+2*d)].sort();
      return shape.some(t=>seen.get(t)>=4)?[]:[shape];
    });
  }
  let example;
  for(const seat of s.seats.slice(1).filter(t=>t.riichi)){
    const x=sides(a.p,seat),y=sides(b.p,seat);
    if(x.length>y.length)return;
    if(x.length<y.length)example={wind:seat.wind,x,y};
  }
  return example;
}
