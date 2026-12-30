// Only compare the two distinct ordinary discards observed by the policy.
// No wall order, opponents' hands, scores at settlement or future actions.
import {tileName} from './game-adapter.js?v=0.7.0';
import {doraIndicators,doraForTile} from './dora-tile.js';
const norm=p=>p.slice(0,2).replace('0','5');
const label=r=>'打'+tileName(r.p);
function isolated(r){
  const p=norm(r.p);
  return !r.after.some(q=>q===p||p[0]!=='z'&&p[0]===q[0]&&Math.abs(+q[1]- +p[1])<=2);
}
function role(s,p){
  if(p[0]!=='z')return '';
  if(+p[1]>=5)return '三元牌';
  const w=tileName(p),seat=s.seats[0].wind,round=s.round?.[0];
  if(![seat,round].every(v=>v&&'東南西北'.includes(v)))return '';
  return w===seat&&w===round?'連風牌':w===seat?'自風牌':w===round?'場風牌':'客風牌';
}
function links(p,seen){
  if(p[0]==='z')return [];
  const result=[];
  for(const n of [+p[1]-1,+p[1]+1]){
    if(Math.min(n,+p[1])<2||Math.max(n,+p[1])>8)continue;
    const q=p[0]+n;
    const live=t=>4-(seen.get(t)??0);
    if(live(q)>0&&live(p[0]+(Math.min(n,+p[1])-1))>0&&live(p[0]+(Math.max(n,+p[1])+1))>0)
      result.push({q,n:live(q)});
  }
  return result;
}
export function contrast(s,a,b,seen){
  if(a.reach||b.reach||a.shanten!==b.shanten||a.shanten<1||a.threats||
     norm(a.p)===norm(b.p)||!isolated(a)||!isolated(b))return null;
  const map=doraIndicators(s.dora);
  if([a,b].some(r=>doraForTile(r.p,map)))return null;
  const x=norm(b.p),y=norm(a.p); // tile kept by a, tile kept by b
  const rx=role(s,x),ry=role(s,y);
  const left=p=>Math.max(0,4-(seen.get(p)??0));
  const value=r=>r&&r!=='客風牌';
  const bucket=a.shanten>=3?'3+':String(a.shanten);
  const stage=s.wall>=44?'序盤':s.wall>=20?'中盤':'終盤';
  const record=(key,positive,text)=>({key:[key,bucket,stage,s.hand.melds?.length?'副露等あり':'門前',
    a.total===b.total?'同数':(a.total>b.total)===positive?'多い':'少ない'].join('/'),positive,text});
  if(rx&&ry&&left(x)>=2&&left(y)>=2&&Boolean(value(rx))!==Boolean(value(ry))){
    const yes=Boolean(value(rx)),p=yes?x:y;
    const guest=yes?y:x;
    const text=yes?label(a)+'なら客風の'+tileName(guest)+'を切り、'+rx+'の'+tileName(p)+'を残せる':
      label(a)+'で残るのは客風の'+tileName(guest)+'。'+label(b)+'なら'+ry+'の'+tileName(p)+'を残せる';
    return record('役牌と客風',yes,text+'。'+tileName(guest)+'は未見'+left(guest)+'枚、'+tileName(p)+'は未見'+left(p)+'枚。'+tileName(p)+'は重ねてからポンすれば役牌になる');
  }
  if(rx&&ry&&rx===ry&&left(x)!==left(y)){
    const yes=left(x)>left(y),p=yes?x:y;
    return record('同種の字牌の重なり',yes,'どちらも'+rx+'。'+label(yes?a:b)+'で残す'+tileName(p)+'は未見'+left(p)+'枚、もう一方の'+tileName(yes?y:x)+'は未見'+left(yes?y:x)+'枚。重ねるための未見牌が多いのは'+tileName(p));
  }
  if(!rx&&!ry&&x[0]!=='z'&&y[0]!=='z'){
    const u=links(x,seen),v=links(y,seen),sum=z=>z.reduce((m,t)=>m+t.n,0);
    if(sum(u)===sum(v))return null;
    const yes=sum(u)>sum(v),draws=yes?u:v;
    return record('孤立牌の両面変化',yes,label(yes?a:b)+'で残す'+tileName(yes?x:y)+'には'+draws.map(t=>tileName(t.q)).join('・')+'がくっつくと両面になる。両端に未見牌がある両面を作れるツモは'+Math.max(sum(u),sum(v))+'枚で、'+label(yes?b:a)+'では'+Math.min(sum(u),sum(v))+'枚');
  }
  return null;
}
export function historical(c,table){
  const r=table?.[c.key];
  if(!r||c.positive!==r.positive)return '';
  const [kind,depth,stage,hand,count]=c.key.split('/');
  const action={
    '役牌と客風':'客風を先に切った',
    '同種の字牌の重なり':'未見枚数の多い字牌を残した',
    '孤立牌の両面変化':'両面を作れるツモの未見枚数が多い方を残した'
  }[kind];
  if(action&&c.positive){
    const distance=depth==='3+'?'3向聴以上':depth+'向聴';
    const condition=count==='同数'?'受け入れが同じ':
      (kind==='役牌と客風'?'役牌を残すと':kind==='同種の字牌の重なり'?'未見の多い字牌を残すと':'両面変化を優先すると')+'受け入れが'+count;
    return 'Miai Aの学習用半荘で、'+[stage,hand,distance].join('・')+'で'+condition+'場合、'+r.n+'半荘中'+r.hits+'半荘で'+action+'（各半荘の初回のみ）';
  }
  return 'Miai Aの半荘で同条件の上位2候補を比べると、'+c.key.split('/')[0]+'について同じ側を選んだのは'+r.n+'半荘中'+r.hits+'半荘（各半荘の初回のみ）';
}

// A local two-tile shape need not improve shanten. Never count this
// tradeoff as an advantage or as evidence for a historical tendency.
export function mixedIsolation(s,a,b,seen){
  if(a.reach||b.reach||a.threats||a.shanten<1||a.shanten!==b.shanten||
     a.total!==b.total||(a.p[0]==='z')===(b.p[0]==='z'))return '';
  const [honor,suit]=a.p[0]==='z'?[a,b]:[b,a];
  const h=norm(honor.p),p=norm(suit.p),type=role(s,h);
  if(!type||!isolated(a)||!isolated(b))return '';
  const map=doraIndicators(s.dora);
  if([a,b].some(r=>doraForTile(r.p,map)))return '';
  const left=t=>Math.max(0,4-(seen.get(t)??0));
  const draws=new Set();
  // Include a draw only if its sequence can still be completed with
  // another unseen tile. Count overlapping sequences just once.
  for(let start=Math.max(1,+p[1]-2);start<=Math.min(7,+p[1]);start++){
    const rest=[start,start+1,start+2].map(n=>p[0]+n).filter(t=>t!==p);
    if(rest.every(left))for(const t of rest)draws.add(t);
  }
  if(!draws.size)return '';
  const tiles=[...draws],n=tiles.reduce((sum,t)=>sum+left(t),0);
  const keepSuit=label(honor)+'で残す'+tileName(p)+'にくっついて順子のターツになるのは'+tiles.map(t=>tileName(t)).join('・')+'（未見計'+n+'枚）';
  // Show the local sequence only. Neither end is necessarily a winning tile.
  const good=links(p,seen);
  const routes=good.map(({q})=>{
    const lo=Math.min(+p[1],+q[1]),a=p[0]+(lo-1),b=p[0]+(lo+2);
    return tileName(q)+'を引けば'+tileName(a)+'・'+tileName(b)+'で順子（未見計'+(left(a)+left(b))+'枚）';
  });
  const detail=routes.length?'。このうち両端に未見牌のある両面を作るツモは未見'+good.reduce((n,t)=>n+t.n,0)+'枚。'+routes.join('、'):'。この中に両端に未見牌のある両面を作るツモはない';
  const keepHonor=label(suit)+'なら'+type+'の'+tileName(h)+'を残せる（重ねる牌は未見'+left(h)+'枚）';
  return (a===honor?[keepSuit+detail,keepHonor]:[keepHonor,keepSuit+detail]).join('。');
}
