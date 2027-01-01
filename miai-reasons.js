import {fewerPairs} from './safe-exit.js?v=0.58.17';
import {openPressure,wallPlan,reserveSeats,safeContinuation} from './open-pressure.js?v=0.58.12';
import {directComparison,directTarget} from './hand-change.js?v=0.58.11';
import {defensePath,openSides} from './defense-path.js?v=0.58.10';
import {matchRules,matchFormat} from './match-settings.js?v=0.12.1';
import {contrast,historical,mixedIsolation} from './a-evidence.js?v=0.58.13';
import {trends} from './a-trends.js?v=0.58.13';
import {compareShapes} from './shape-lookahead.js?v=0.58.17';
import {tileName} from './game-adapter.js?v=0.7.0';
import {yakuGuide} from './yaku-guide.js?v=0.25.0';
import {doraIndicators,doraForTile} from './dora-tile.js';
import {sujiEvidenceDetail} from './learned-reason.js?v=0.55.7';

const kind=p=>p.slice(0,2).replace('0','5');
const hand=(s,r)=>Majiang.Shoupai.fromString(r.after.join('')+(s.hand.melds??[]).map(m=>','+m).join(''));
const names=tiles=>tiles.map(t=>tileName(t.p)).join('・');
const short=tiles=>names(tiles.slice(0,3))+(tiles.length>3?'など':'');
const count=tiles=>tiles.reduce((n,t)=>n+t.count,0);
const label=r=>(r.reach?'立直・':'')+'打'+tileName(r.p);
const distance=r=>r.shanten?r.shanten+'向聴':'聴牌';

// Ordinary ron only. Do not assume ippatsu, last tile, ura or temporary furiten.
function ron(s,r,rule){
  const seat='東南西北'.indexOf(r.seatWind),round='東南西北'.indexOf(r.roundWind);
  if(seat<0||round<0)return null;
  const {waits}=yakuGuide(s,r,rule);
  const wins=waits.filter(t=>t.count&&t.ron.length);
  const common=wins[0]?.ron.filter(n=>n!=='立直'&&wins.every(t=>t.ron.includes(n)))??[];
  return {waits,wins,total:r.furiten?0:count(wins),common};
}

function waitSummary(r,info){
  const waits=info?.waits??r.tiles;
  if(!waits.length)return '待ち牌はすべて見えている';
  const detail=waits.length<=3?waits.map(t=>tileName(t.p)+'（'+t.count+'枚）').join('・'):
    short(waits)+'の計'+waits.length+'種';
  return detail+'待ちで未見'+r.total+'枚';
}

// Even an exhausted wait in our river prevents ron on the whole hand.
function furitenReason(s,r,info){
  const river=new Set((s.seats?.[0]?.river??[]).map(kind));
  const cause=info?.waits.find(t=>river.has(t.p)||t.p===kind(r.p));
  if(!cause)return '捨て牌によるフリテンでロンできない';
  const why=river.has(cause.p)?'をすでに切っている':'をここで切る';
  return '待ちに含まれる'+tileName(cause.p)+why+'ため、フリテンでロンできない'+
    (info.waits.length>1?'（他の待ちも含む）':'');
}

// Compare ordinary ron options after the same hypothetical draw. A draw
// that already completes the hand is never presented as a reason to pass.
function widerWait(s,a,b,seen,rule,compare=false){
 if(!(s.wall>=4)||!compare&&!s.hand.melds?.some(m=>/[+=-]/.test(m))||
    a.reach||b.reach||a.furiten||b.furiten||kind(a.p)===kind(b.p)||
    !a.total||a.total!==b.total||!compare&&names(a.tiles)!==names(b.tiles))return '';
 const hands=[hand(s,a),hand(s,b)],U=Majiang.Util;
 const old=new Set(hands.flatMap(h=>U.tingpai(h)));
 const river=new Set(s.seats[0].river.map(kind));
 function best(r,h,draw){
  const drawn=h.clone().zimo(draw);
  let top={n:a.total};
  for(const cut of drawn.get_dapai()??[]){
   const end=drawn.clone().dapai(cut);
   if(U.xiangting(end)!==0)continue;
   const waits=U.tingpai(end);
   if(waits.some(p=>river.has(p)||p===kind(r.p)||p===kind(cut)))continue;
   const tiles=waits.map(p=>({p,count:4-(seen.get(p)??0)-Number(p===draw)})).filter(t=>t.count>0);
   if(count(tiles)<=top.n)continue;
   const after=r.after.concat(draw);
   after.splice(after.indexOf(kind(cut)),1);
   const info=ron(s,{...r,after,tiles},rule);
   if(info?.total>top.n)top={n:info.total,cut,tiles:info.wins};
  }
  return top;
 }
 if(compare){
  let left=0,right=0,edge=0,example;
  for(const suit of 'mpsz')for(let i=1;i<=(suit==='z'?7:9);i++){
   const draw=suit+i,n=4-(seen.get(draw)??0);
   if(old.has(draw)||n<=0)continue;
   const x=best(a,hands[0],draw),y=best(b,hands[1],draw);
   if(x.n>a.total)left+=n;
   if(y.n>b.total)right+=n;
   edge+=(x.n-y.n)*n;
   if(x.n>a.total&&y.n===b.total&&(!example||x.n>example.x.n))example={draw,x,y};
  }
  if(left>right&&edge>0&&example){
   const {draw,x,y}=example;
   return '今の待ちはともに未見'+a.total+'枚。立直せず、通常のロンができる待ちを広げられるツモは'+label(a)+'で未見'+left+'枚、'+label(b)+'で'+right+'枚。例えば次に'+tileName(draw)+'を引くと、'+label(a)+'の後に打'+tileName(x.cut)+'で'+names(x.tiles)+'の計'+x.n+'枚にロンできる。'+label(b)+'の後は最大'+y.n+'枚（双方の元の待ち牌と捨て牌によるフリテンを除外。鳴き・他家の介入なし）';
  }
  return '';
 }
 for(const suit of 'mps')for(let i=1;i<=9;i++){
  const draw=suit+i;
  if(old.has(draw)||seen.get(draw)>=4)continue;
  const x=best(a,hands[0],draw),y=best(b,hands[1],draw);
  if(x.n===y.n)continue;
  const [r,t,other]=x.n>y.n?[a,x,b]:[b,y,a];
  const low=Math.min(x.n,y.n);
  return '他家の動きがない場合、次に'+tileName(draw)+'を引く例では、'+label(r)+'の後に打'+tileName(t.cut)+'で'+names(t.tiles)+'待ち（通常のロン役あり・未見'+t.n+'枚）。'+label(other)+'の後は同じツモから最大'+low+'枚（赤と通常の5は合算）';
 }
 return '';
}

// Compare the same first draw. Exclusive draws are a separate tradeoff.
// A single favorable example is insufficient: require an edge both in
// unseen copies and in the weighted sum of the resulting widths.
export function sharedDraws(job,future){
  if(!job.deep||!job.options||job.options.safe||!future||job.wall<4*(job.a.shanten+1))return;
  const [x,y]=future.map(t=>t.choices);
  if(!x?.length||!y?.length)return;
  let win=0,loss=0,tie=0,delta=0,example;
  const count=rows=>rows.reduce((n,t)=>n+t.count,0);
  for(const u of x){
    const v=y.find(t=>t.draw===u.draw);
    if(!v)continue;
    if(!u.best||!v.best||u.count!==v.count||!u.cuts?.length||!v.cuts?.length)return;
    const gap=u.best-v.best;
    delta+=gap*u.count;
    if(gap>0){
      win+=u.count;
      if(!example||gap>example.gap)example={gap,u,v};
    }else if(gap<0)loss+=u.count;
    else tie+=u.count;
  }
  const common=win+loss+tie;
  if(win>loss&&delta>0&&example.gap>=2)
    return {win,loss,tie,common,onlyA:count(x)-common,onlyB:count(y)-common,...example};
}

// Under the current visible indicators, swapping two otherwise unseen
// dragons must also swap the full list of improvements, copy for copy.
export function dragonTie(s,a,b,seen){
  const p=kind(a.p),q=kind(b.p);
  if(p===q||![p,q].every(t=>/^z[567]$/.test(t)&&seen.get(t)===1)||
    !s.dora?.length||a.threats||a.reach||b.reach||a.shanten<1||a.shanten!==b.shanten||
    a.total!==b.total||!a.total||a.tiles.length!==b.tiles.length)return;
  const indicators=doraIndicators(s.dora);
  if(indicators.has(p)||indicators.has(q))return;
  const swap=t=>t===p?q:t===q?p:t;
  const same=a.after.map(swap).sort().join('')===[...b.after].sort().join('');
  if(!same||!a.tiles.every(t=>b.tiles.some(u=>u.p===swap(t.p)&&u.count===t.count)))return;
  return tileName(p)+'と'+tileName(q)+'はどちらも手に1枚、未見3枚で、今のドラではない。牌名を入れ替えて比べると、有効牌の内訳も一致（'+a.tiles.length+'種'+a.total+'枚）。刻子にしたときの役牌も各1翻';
}

const undecided='この比較だけでは推奨の決め手は分からない';
export function enrich(base,analysis){
  const {a,b}=base.job;
  const axes=new Set(base.axes),intent=base.intent.filter(t=>t!==undecided);
  let unresolved=base.unresolved;
  let highlight=base.highlight;
  function fact(axis,text,better=false){
    if(better&&unresolved)highlight={axis,index:intent.length};
    axes.delete('判断材料不足');
    axes.add(axis);
    intent.push(text);
    if(better)unresolved=false;
  }
  if(analysis?.future){
    const [u,v]=analysis.future;
    if(a.shanten===1&&u.wide!==v.wide){
      const examples=u.broad.filter(t=>!v.broad.some(k=>k.p===t.p));
      const lead=examples.length?label(a)+'で'+short(examples)+'を引くと、':'';
      fact('待ちの広さ',lead+'捨て牌によるフリテンを避けて2種以上・未見4枚以上の待ちに取れる。こうしたツモは'+label(b)+'の'+v.wide+'枚に対し、'+label(a)+'で'+u.wide+'枚',u.wide>v.wide);
    }else if(u.mean.toFixed(1)!==v.mean.toFixed(1)){
      const what=a.shanten===1?'捨て牌によるフリテンを除いた待ち':a.shanten===2?'一向聴からの受け入れ':(a.shanten-1)+'向聴からの受け入れ';
      fact('二手先','次に有効牌を引いて'+what+'が最多になるように切ると、平均は'+label(a)+'で'+u.mean.toFixed(1)+'枚、'+label(b)+'で'+v.mean.toFixed(1)+'枚（未見枚数で加重）',u.mean>v.mean&&(a.shanten<3||u.weighted>=v.weighted));
    }else if(unresolved){
      fact('二手先',a.shanten===1?'捨て牌によるフリテンを避けて2種以上・未見4枚以上の待ちに取れるツモも、どちらも'+u.wide+'枚':'有効牌を引いた後の最大受け入れも、どちらも平均'+u.mean.toFixed(1)+'枚（小数第1位まで）');
    }
  }
  if(base.job.deep&&analysis?.future&&(unresolved||a.shanten>=3)){
    const [u,v]=analysis.future;
    const unseen=136-[...base.job.seen.values()].reduce((n,x)=>n+x,0);
    const pairs=unseen*(unseen-1);
    if(pairs>0&&base.job.score&&u.points!==v.points){
      const avg=x=>+(x.points/pairs).toFixed(1);
      const line=u.example;
      if(line&&avg(u)>avg(v)){
        fact('二巡の打点','未見牌から順に2枚引き、1枚目で聴牌したらツモ収入の平均が最大になるように切る。2枚目のツモ和了以外を0点とすると平均は'+label(a)+'で'+avg(u)+'点、'+label(b)+'で'+avg(v)+'点。例えば'+label(a)+'から'+tileName(line.draw)+'を引き、打'+tileName(line.cut)+'で'+tileName(line.p)+'ツモなら'+line.pts+'点（途中の鳴き・他家の和了・立直・赤ドラ・本場・供託を除く試算）',true);
      }
    }
    if(a.shanten>=2&&pairs>0&&(unresolved&&u.weighted>v.weighted||a.shanten>=3&&u.mean>v.mean&&u.weighted<v.weighted)){
      const pct=x=>(100*x.weighted/pairs).toFixed(2)+'%';
      if(pct(u)!==pct(v))
        fact('二巡の受け入れ','未見牌を均等に1枚ずつ戻さずに引くと仮定し、1枚目の後に受け入れ最大の打牌を選ぶと、2回続けて向聴数が進む組み合わせは'+label(a)+'で'+pct(u)+'、'+label(b)+'で'+pct(v)+'（鳴き・他家の介入なし）',u.weighted>v.weighted);
    }
  }
  // Compare the same improvement, with an independent maximum for each cut.
  if(a.examples&&analysis?.future){
    const [u,v]=analysis.future;
    let gap=0,example;
    for(const left of u.routes??[]){
      const right=v.routes?.find(r=>r.draw===left.draw);
      if(!right||Math.abs(left.copies-right.copies)<=gap)continue;
      if(base.job.deep&&a.shanten>=2&&u.weighted>=v.weighted&&u.mean>=v.mean&&left.copies<right.copies)continue;
      gap=Math.abs(left.copies-right.copies);
      example=[left,right];
    }
    if(example){
      const line=(row,r)=>label(row)+'の後は'+tileName(r.cut)+'を切って'+
        (a.shanten===1?r.waits.map(tileName).join('・')+'待ち（未見'+r.copies+'枚）':'受け入れ'+r.copies+'枚');
      fact('二手先','例えば次に'+tileName(example[0].draw)+'を引くと、'+line(a,example[0])+'、'+line(b,example[1])+
        '。'+(a.shanten===1?'捨て牌によるフリテンを避けた待ち':'受け入れ')+'が最も多い形の比較（打点は考慮外）');
    }
  }
  const [x,y]=analysis?.blocks??[];
  if(x&&y&&a.shanten>=1){
    const size=z=>z.sets+z.parts.length;
    const desc=z=>size(z)+'ブロック（完成'+z.sets+'組と'+z.parts.map(g=>g.map(tileName).join('')).join('・')+'）';
    if(size(x)!==size(y)&&x.parts.length&&y.parts.length){
      const six=Math.min(size(x),size(y))===5&&Math.max(size(x),size(y))===6;
      fact('ブロック','通常手の分け方の一例では、'+label(a)+'は'+desc(x)+'、'+label(b)+'は'+desc(y)+(six?'。6ブロック側は候補が1組多く、後で絞り込める':''));
    }else if(x.sets===y.sets&&x.sides!==y.sides){
      const sides=z=>z.parts.filter(([p,q])=>p[0]!=='z'&&+p[1]>=2&&+p[1]<=7&&+q[1]===+p[1]+1).map(g=>g.map(tileName).join('')).join('・')||'なし';
      fact('ブロック','完成面子を優先して分けると、両面の形は'+label(a)+'で'+sides(x)+'、'+label(b)+'で'+sides(y));
    }
  }
  if(unresolved&&analysis?.yaku){
    const {name,draw,cut}=analysis.yaku;
    const other=analysis.counter;
    if(other){
      fact('手役の比較','最短の'+draw.length+'ツモで、'+label(a)+'からは'+name+'（引く牌は'+draw.map(tileName).join('・')+'、途中で切る牌は'+cut.map(tileName).join('・')+'）、'+label(b)+'からは'+other.name+'（引く牌は'+other.draw.map(tileName).join('・')+'、途中で切る牌は'+other.cut.map(tileName).join('・')+'）が作れる。未見牌を使った例で、どちらも鳴き・他家の介入なし');
    }else fact('手役への変化',label(a)+'なら最短の'+draw.length+'ツモで'+name+'を作れる。例えば'+draw.map(tileName).join('・')+'を順に引き、途中で'+cut.map(tileName).join('・')+'を順に切る。'+label(b)+'からは同じ回数でこの役の形を作れない（4面子1雀頭、未見牌の枚数に基づく例。鳴き・他家の介入なし）',true);
  }
  if(unresolved&&analysis?.runs){
    const {x,y,run,draw,cut}=analysis.runs;
    fact('孤立牌の順子変化','最短の'+draw.length+'ツモで和了形にする場合、'+label(a)+'で残す'+tileName(b.p)+'を使える順子は'+x+'種類。'+label(b)+'で残す'+tileName(a.p)+'は'+y+'種類。例えば'+label(a)+'から'+draw.map(tileName).join('・')+'を順に引き、途中で'+cut.map(tileName).join('・')+'を順に切ると'+run.map(tileName).join('')+'ができる（未見牌での形の比較。鳴き・他家の介入なし）',true);
  }
  if(unresolved&&analysis?.calls&&!analysis.counter){
    const {left,right,example:e}=analysis.calls;
    const group=[...e.m.slice(1)].filter(c=>/\d/.test(c)).map(c=>e.m[0]+c);
    const action=new Set(group).size===1?'ポン':'チー';
    const goal=a.shanten===1?'全ての未見の待ちで通常のロン役があり、捨て牌によるフリテンのない聴牌':'役牌をポン・カンで確保して向聴数を進める形';
    const after=a.shanten===1?names(e.live)+'待ち（未見'+e.copies+'枚）':'役牌の'+tileName(e.value)+'があり、'+(a.shanten-1)+'向聴で受け入れ'+e.copies+'枚';
    fact('鳴きの選択肢','上家から鳴いて'+goal+'に取れる牌は、'+label(b)+'で未見'+right+'枚、'+label(a)+'で未見'+left+'枚。例えば'+label(a)+'の後、上家の'+tileName(e.p)+'を'+action+'（'+group.map(tileName).join('')+'）して打'+tileName(e.cut)+'なら'+after+'。上家が切る確率は含めていない',true);
  }
  if(unresolved&&base.job.defense&&!analysis?.counter){
    const r=base.job.defense;
    const limit=n=>n===0?'通常手・七対子では当たらない。国士無双は別':'シャンポンには当たらない。単騎や国士無双には注意';
    if(r.type==='honor')
      fact('守備',tileName(a.p)+'は字牌で未見'+r.n+'枚。'+limit(r.n)+'。'+tileName(b.p)+'は未見が2枚以上あり、枚数だけではシャンポンを除外できない',true);
    if(r.type==='wall')
      fact('壁',r.tiles.map(tileName).join('・')+'が各4枚見えており、'+tileName(a.p)+'を含む順子待ちは全て除外できる。'+tileName(b.p)+'では順子待ちを除外しきれない。単騎などの待ちは別',true);
    if(r.type==='reserve')
      fact('守備の備え',label(a)+'なら未見'+r.n+'枚の字牌'+tileName(b.p)+'を手元に残せる。今の見え方では'+limit(r.n)+'。一方、'+tileName(a.p)+'は未見が2枚以上でシャンポンを除外できない。今切る牌の安全度とは別',r.equal);
    if(r.type==='pon')
      fact('役牌のポン',label(b)+'では'+tileName(b.p)+'が未見'+r.n+'枚あり、'+r.winds.map(w=>w+'家').join('・')+(r.winds.length>1?'のいずれか':'')+'が対子で持っていればポンで役牌が成立する。'+label(a)+'ではその牌のポンで役牌が成立する相手はいない（他の鳴きや放銃は別）',true);
  }
  if(unresolved&&base.job.options&&analysis?.future&&!analysis.counter){
    const [left,right]=analysis.future.map(r=>r.choices??[]);
    const sum=rows=>rows.reduce((n,r)=>n+r.count,0);
    const other=r=>right.find(t=>t.draw===r.draw);
    if(base.job.options.safe){
      const u=left.filter(r=>r.safe),v=right.filter(r=>r.safe);
      const ex=u.find(r=>!other(r)?.safe);
      if(ex&&sum(u)>sum(v)){
        const cut=ex.safe.cut;
        fact('現物で前進','現在の立直者全員の現物を切って'+(a.shanten===1?'捨て牌によるフリテンを避けて聴牌できる':'向聴数を進められる')+'ツモは、'+label(a)+'で未見'+sum(u)+'枚、'+label(b)+'で'+sum(v)+'枚。例えば'+tileName(ex.draw)+'を引くと、'+label(a)+'の後は現物の'+tileName(cut)+'を切って'+(a.shanten===1?'聴牌':'あと'+(a.shanten-1)+'向聴')+'。今切る牌の安全は別',true);
      }
    }else{
      const high=rows=>rows.filter(r=>r.ron?.points>=3900);
      const u=high(left),v=high(right);
      const ex=u.find(r=>!(other(r)?.ron?.points>=3900));
      if(ex&&sum(u)>sum(v)&&base.job.score){
        const r=ex.ron;
        fact('立直なしの打点','立直せずに3900点以上でロンできる待ちを少なくとも1種作れるツモは、'+label(a)+'で未見'+sum(u)+'枚、'+label(b)+'で'+sum(v)+'枚。例えば'+label(a)+'から'+tileName(ex.draw)+'を引いて打'+tileName(r.cut)+'、'+tileName(r.wait)+'（未見'+r.n+'枚）でロンなら'+r.yaku.map(name=>name.replace('断幺九','タンヤオ').replace('翻牌 ','役牌 ')).join('・')+'で'+r.points+'点（赤・本場・供託を除く。捨て牌のフリテンを除外）',true);
      }
      if(unresolved){
        const flexible=rows=>rows.filter(r=>r.cuts.length>=2);
        const x=flexible(left),y=flexible(right);
        const witness=x.find(r=>{
          const q=other(r);
          return q?.cuts.length===1&&r.best>=q.best;
        });
        if(witness&&sum(x)>sum(y)){
          const q=other(witness),what=a.shanten===1?'待ち（捨て牌によるフリテンを除く）':'受け入れ';
          fact('打牌の選択肢','次の有効牌を引き、'+what+'を最大にする打牌が2種類以上あるツモは、'+label(a)+'で未見'+sum(x)+'枚、'+label(b)+'で'+sum(y)+'枚。例えば'+tileName(witness.draw)+'を引くと、'+label(a)+'の後は'+witness.cuts.map(tileName).join('・')+'のどれを切っても最大'+witness.best+'枚。'+label(b)+'の後は'+tileName(q.cuts[0])+'切りだけが最大'+q.best+'枚（赤と通常の5は合算）',true);
        }
      }
    }
  }
  if(unresolved&&base.job.sides){
    const {wind,x,y}=base.job.sides;
    const show=groups=>groups.length?groups.map(g=>g.map(tileName).join('')).join('・'):'なし';
    fact('立直への押し引き',wind+'家の立直に対し、現物・筋・4枚見えを考慮してもロンを否定できない両面の形は、'+label(a)+'で'+show(x)+'、'+label(b)+'で'+show(y)+'。両面以外の待ちもあり、形の数だけで放銃率は決まらない',true);
  }
  if(base.job.target&&analysis?.future&&!analysis.counter){
    const t=base.job.target;
    const cmp=directComparison(t,...analysis.future.map(r=>r.choices??[]));
    if(cmp){
      const {ex,left,right,lead}=cmp,r=ex.ron;
      fact('点差と直撃','今の点差が続くと仮定し、'+t.gap+'点上の'+t.wind+'家から立直なしで直撃して逆転できる待ちを作れるツモは、'+label(a)+'で未見'+left+'枚、'+label(b)+'で'+right+'枚。例えば'+label(a)+'から'+tileName(ex.draw)+'を引いて打'+tileName(r.cut)+'、'+tileName(r.wait)+'でロンなら'+r.points+'点。'+t.honba+'本場・供託'+t.sticks+'本を加味して'+lead+'点上回る（赤・一発・裏ドラを除く単独ロンの例）',true);
    }
  }
  if(unresolved&&analysis?.change){
    const {left,right,example:e,turns,base:n}=analysis.change;
    fact('手替わり','両候補と同じ牌と、同じ色で前後2つまでの数牌のうち、どちらも向聴数が進まないツモを比較。受け入れが広がるのは'+label(a)+'で未見'+left+'枚、'+label(b)+'で'+right+'枚。例えば'+tileName(e.p)+'を引くと、'+label(a)+'の後は打'+tileName(e.cut)+'で'+n+'枚から'+e.n+'枚に増え、'+label(b)+'の後は最大'+n+'枚（向聴数を維持、赤と通常の5は合算）',true);
    fact('残り巡数','鳴き・槓・途中の和了がなければ自分のツモは残り'+turns+'回。手替わりに1回使うと残り'+(turns-1)+'回で、聴牌までに最低'+a.shanten+'回の有効なツモが必要');
  }
  if(unresolved&&base.job.open&&!analysis?.counter){
    const o=base.job.open;
    const lead=o.wind+'家は'+o.calls+'副露・捨て牌'+o.turn+'枚。';
    const note=base.job.showHistory?'Miai A四席の半荘で、'+(o.calls===1?'1副露':'2副露以上')+'・捨て牌10枚以上の初回は'+o.history.n+'半荘中'+o.history.near+'件が聴牌か1向聴。現在の聴牌は不明':'現在の聴牌は不明';
    if(o.gain){
      fact('副露者の現物',lead+tileName(a.p)+'はこの相手の現物で、'+tileName(b.p)+'は河にない。他家への安全は別。'+note,true);
    }else if(analysis?.future&&o.common.length){
      const moves=r=>(r.choices??[]).filter(t=>t.cuts.some(p=>o.common.includes(p)));
      const [x,y]=analysis.future.map(moves);
      const n=xs=>xs.reduce((v,t)=>v+t.count,0);
      const ex=x.find(t=>!y.some(q=>q.draw===t.draw));
      if(ex&&n(x)>n(y)){
        const cut=ex.cuts.find(p=>o.common.includes(p));
        fact('副露者への備え',lead+o.coverage.map(w=>w+'家').join('・')+'の現物で手を進め、'+(a.shanten===1?'捨て牌によるフリテンを避けて待ち':'受け入れ')+'を最大にできるツモは、'+label(a)+'で未見'+n(x)+'枚、'+label(b)+'で'+n(y)+'枚。例えば'+label(a)+'の後に'+tileName(ex.draw)+'を引くと、現物の'+tileName(cut)+'を切って'+ex.best+'枚。今切る牌の安全は別。'+note,true);
      }
    }
  }
  if(unresolved&&base.job.reserve&&!analysis?.counter){
    const c=safeContinuation(base.job,analysis?.future);
    if(c){
      const goal=a.shanten===1?'捨て牌によるフリテンを避けて待ち':'受け入れ';
      fact('現物と受け入れ','今の受け入れは狭くなるが、次に'+c.wind+'家の現物を切って手を進め、'+goal+'を最大にできるツモは'+label(a)+'で未見'+c.left+'枚、'+label(b)+'で'+c.right+'枚。例えば'+tileName(c.draw)+'を引くと、'+label(a)+'の後は残した現物の'+tileName(c.kept)+'切りで最大'+c.best+'枚。'+label(b)+'の後に最大となる打牌（'+c.other.map(tileName).join('・')+'）はこの相手の河にない。今切る牌の安全は別',true);
    }
  }
  if(unresolved&&base.job.options&&!base.job.options.safe&&!analysis?.counter){
    const plan=wallPlan(base.job,analysis?.future);
    if(plan){
      const {lines:[x,y],turns}=plan;
      const pct=z=>(100*z.chance).toFixed(1)+'%';
      if(Math.abs(x.chance-y.chance)>=0.005){
        fact('山と残り巡数','未見牌を均等に配分すると、有効牌が山に残る推定枚数は'+label(a)+'で'+x.expected.toFixed(1)+'枚、'+label(b)+'で'+y.expected.toFixed(1)+'枚。次に有効牌を引いて受け入れを最大にし、残り'+(turns-1)+'回のツモでさらに向聴数を進める確率は順に'+pct(x)+'、'+pct(y)+'（最初のツモも含む試算。手替わり・鳴き・槓・他家の和了なし）',x.chance>y.chance);
      }
    }
  }
  if(unresolved&&!analysis?.counter){
    const r=sharedDraws(base.job,analysis?.future);
    if(r){
      const what=a.shanten===1?'待ち枚数（捨て牌によるフリテンを除く）':'受け入れ';
      const line=(row,t)=>label(row)+'の後は打'+tileName(t.cuts[0])+'で最大'+t.best+'枚';
      const extra=r.onlyA||r.onlyB?'。片方だけで手が進む牌は'+label(a)+'で'+r.onlyA+'枚、'+label(b)+'で'+r.onlyB+'枚':'';
      fact('共通の有効牌','共通の有効牌は未見'+r.common+'枚。引いた後の'+what+'を最大にすると、'+label(a)+'の方が広くなるツモは'+r.win+'枚、逆は'+r.loss+'枚、同じは'+r.tie+'枚。例えば'+tileName(r.u.draw)+'を引くと、'+line(a,r.u)+'、'+line(b,r.v)+extra+'。打点や他家の動きは考慮外',true);
    }
  }
  if(unresolved&&base.job.doubleWind&&!analysis?.counter){
    const {kept,other}=base.job.doubleWind;
    fact('連風牌','向聴数と受け入れは同じ。'+label(a)+'で残る'+tileName(b.p)+'は場風と自風を兼ね、未見'+kept+'枚。重ねてポンできれば役牌で2翻になる。'+label(b)+'で残る'+tileName(a.p)+'は未見'+other+'枚で、同じようにポンしても役牌は1翻。鳴けるかどうかは未確定',true);
  }
  if(unresolved&&base.job.checkRon&&analysis?.future&&!analysis.counter){
    const [x,y]=analysis.future.map(row=>(row.choices??[]).filter(t=>t.ron?.points>0));
    const sum=rows=>rows.reduce((n,t)=>n+t.count,0);
    const ex=x.find(t=>!y.some(q=>q.draw===t.draw));
    if(ex&&sum(x)>sum(y)){
      const r=ex.ron;
      const roles=r.yaku.filter(n=>!n.includes('ドラ')).map(n=>n.replace('断幺九','タンヤオ').replace('翻牌 ','役牌 '));
      if(roles.length)fact('立直なしのロン','立直なしでロンできる牌が少なくとも1種残る聴牌に取れるツモは、'+label(a)+'で未見'+sum(x)+'枚、'+label(b)+'で'+sum(y)+'枚。例えば'+label(a)+'から'+tileName(ex.draw)+'を引いて打'+tileName(r.cut)+'なら、'+tileName(r.wait)+'（未見'+r.n+'枚）で'+roles.join('・')+'がつく。'+label(b)+'の後は同じツモでこの条件を満たせない（捨て牌によるフリテンを除外。打点の優劣は別）',true);
    }
  }
  if(unresolved&&analysis?.window){
    const {left,right,turns,wins,losses,net,example:e}=analysis.window;
    const lead=left-right>=.005&&wins>losses&&net>0&&!!e;
    if(lead||right-left>=.05){
      const goal=a.shanten===1?'聴牌する':'向聴数が一段以上進む';
      const pct=n=>(100*n).toFixed(1)+'%';
      const line=(r,t)=>label(r)+'の後は打'+tileName(t.cut)+'で最大'+t.width+'枚';
      const route=lead?'例えば次に'+tileName(e.draw)+'を引くと、向聴数を保ったまま'+line(a,e.u)+'、'+line(b,e.v)+'。':'';
      fact('手替わり後の進み方',route+'自分のツモ'+turns+'回以内に'+goal+'試算は'+label(a)+'で'+pct(left)+'、'+label(b)+'で'+pct(right)+'。最初のツモで進まなければ受け入れ最大に切り、以後は手を固定（未見牌を均等に抽選。鳴き・他家の介入・打点・安全度は考慮外）',lead);
      if(base.job.score&&analysis.future){
        const [x,y]=analysis.future.map(r=>Math.round(r.income));
        if(Number.isFinite(x)&&Number.isFinite(y)&&x!==y)
          fact('ツモ収入の比較','別の試算で、次に聴牌してから残り'+(turns-1)+'回でツモ和了する場合だけを数えると、平均収入は'+label(a)+'で'+x+'点、'+label(b)+'で'+y+'点。聴牌時に平均収入が最大になるよう切り、待ちを固定。その他は0点（立直・赤ドラ・本場・供託なし）');
      }
      if(base.job.target&&analysis.future){
        const t=base.job.target;
        const over=side=>side.choices.filter(q=>q.ron&&2*q.ron.points+t.bonus>t.gap).reduce((n,q)=>n+q.count,0);
        const [x,y]=analysis.future.map(over);
        if(x!==y)fact('点差との比較','今の点差のまま、次のツモで立直せずに'+t.gap+'点上の'+t.wind+'家から直撃して逆転できる待ちを作れるのは、'+label(a)+'で未見'+x+'枚、'+label(b)+'で'+y+'枚（赤を除き、本場・供託を含む）');
      }
    }
  }
  if(unresolved&&analysis?.exit){
    const e=analysis.exit;
    fact('立直後の安全な手替わり','次のツモで今の立直者全員の現物か立直後に通った牌を切り、向聴数を維持・改善しつつ未見の有効牌を残せるのは、'+label(a)+'で未見'+e.x+'枚、'+label(b)+'で'+e.y+'枚。例えば'+tileName(e.draw)+'を引くと、'+label(a)+'の後は打'+tileName(e.cut)+'で可能。'+label(b)+'の後は同じ条件を満たせない（聴牌は自分の捨て牌によるフリテンを除く。今切る牌の安全は別）',true);
  }
  if(unresolved&&analysis?.bonus){
    const r=analysis.bonus,pct=x=>(100*x).toFixed(1)+'%';
    fact('ドラを残す手替わり','次にドラの'+tileName(r.bonus)+'（未見'+r.n+'枚）を引いて残す場合、向聴数を変えずに'+label(a)+'の後は打'+tileName(r.cutA)+'で受け入れ最大'+r.x+'枚、'+label(b)+'の後は打'+tileName(r.cutB)+'で最大'+r.y+'枚。その後'+r.turns+'回のツモで向聴数が進む試算は順に'+pct(r.left)+'、'+pct(r.right)+'。ドラを引いた場合に限り、次の1回もドラを残して受け入れを最大化し、以後は手を固定（未見牌を均等に抽選。鳴き・他家の介入なし）',true);
  }
  if(unresolved&&base.job.pairs){
    const {wind,x,y}=base.job.pairs;
    const show=rows=>rows.map(t=>t.type+'の'+t.tiles.map(tileName).join('')+'（'+t.copies.join('×')+'枚）').join('・')||'なし';
    const sum=rows=>rows.reduce((n,t)=>n+t.n,0);
    fact('順子待ちの比較',wind+'家の立直に対し、筋と見えている牌から順子待ちに使える未見牌2枚の組み合わせを数えると、'+label(a)+'は'+show(x)+'で計'+sum(x)+'通り、'+label(b)+'は'+show(y)+'で計'+sum(y)+'通り。単騎・シャンポンなどは別で、放銃率を表す数ではない',true);
  }
  if(unresolved&&base.job.tie)fact('三元牌の比較',base.job.tie);
  if(unresolved)intent.push(undecided);
  return {...base,intent,axes:[...axes],unresolved,highlight};
}

// Count physical tiles, never multiply by the number of opponents.
function reserve(s,a,b,all){
  if(!(s.wall>=4)||a.threats||a.shanten<1||a.shanten!==b.shanten||kind(a.p)===kind(b.p))return;
  const others=s.seats.slice(1);
  const rivers=others.map(t=>new Set((t.river??[]).map(kind)));
  const cover=p=>rivers.flatMap((r,i)=>r.has(kind(p))?[i]:[]);
  const keep=cover(b.p),lose=cover(a.p);
  if(!keep.length||lose.some(i=>!keep.includes(i))||keep.length===lose.length)return;
  const extra=keep.filter(i=>!lose.includes(i));
  const who=extra.map(i=>others[i].wind+'家').join('・');
  const copies=(r,i)=>r.after.filter(p=>rivers[i].has(p)).length;
  const counts=extra.map(i=>copies(b,i)+'→'+copies(a,i)+'枚').join('、');
  const side=extra.length===1&&all?.length&&all.every(r=>copies(r,extra[0])<=copies(a,extra[0]))?'（全合法打牌で最多、同数含む）':'';
  return label(a)+'なら'+tileName(b.p)+'を残せる。'+label(b)+'と比べた'+who+'の現物は'+counts+side+'。後で降りる場合の選択肢で、今切る牌の安全は別';
}

// Keep unseen copies separate from copies that have a normal ron yaku.
function replayWait(r,info){
  if(!r.total)return '待ち牌がすべて見えています';
  const wait=(r.tiles.length<=3?names(r.tiles):r.tiles.length+'種')+'待ち';
  const caveat=r.furiten?'・フリテンでロン不可':
    info?.total===0?'・通常のロンは役なし':
    info&&info.total<r.total?'・ロン役あり'+info.total+'枚':'';
  return wait+'（未見'+r.total+'枚'+caveat+'）';
}

export function explainPair(s,a,b,{rule,actual,miaiA,cohort,deferShapes,seen,learned,all}){
  const axes=new Set(),facts=[];
  let replayBrief;
  let advantage=false;
  let highlight;
  function add(axis,text,better=false){
    if(better&&!advantage)highlight={axis,index:facts.length};
    axes.add(axis);facts.push(text);advantage||=better;
  }
  const prefix=actual?'実戦の'+label(b)+'と比べて、':label(b)+'に対し、';
  const safe=r=>new Set([...r.safeAgainst,...r.passedAgainst]);
  const x=safe(a),y=safe(b);
  const slower=a.shanten>b.shanten||a.shanten===b.shanten&&a.total<b.total;
  const gain=[...x].filter(w=>!y.has(w));
  if(a.threats){
    const scope=w=>w+'家'+(w==='東'?'（親）':'');
    const safety=[...x].map(w=>scope(w)+(a.safeAgainst.includes(w)?'の現物':'の立直後に通った牌'));
    const unknown=s.seats.slice(1).filter(t=>t.riichi&&!x.has(t.wind)).map(t=>scope(t.wind));
    const axis=gain.length&&slower&&x.size===a.threats?(a.shanten>b.shanten?'降り':'回し打ち'):'守備';
    if(x.size)add(axis,tileName(a.p)+'は'+safety.join('、')+(unknown.length?'。'+unknown.join('・')+'への安全は未確認':''),gain.length>0);
    else if(y.size)add(axis,label(b)+'は'+[...y].map(scope).join('・')+'に通るが、'+tileName(a.p)+'の安全は未確認');
    else {
      const clue=sujiEvidenceDetail(s,a,b);
      if(clue)add(axis,clue,true);
    }
  }
  const map=doraIndicators(s.dora),drop=r=>doraForTile(r.p,map)?.count??0;
  const d=drop(b)-drop(a);
  if(d)add('打点',label(a)+'ならドラを'+Math.abs(d)+'枚分多く'+(d>0?'残せる':'手放す'),d>0);
  if(a.shanten!==b.shanten){
    add('牌効率',label(a)+'なら'+distance(b)+'から'+distance(a)+'になる',a.shanten<b.shanten);
  }else if(a.shanten){
    const extra=a.tiles.filter(t=>!b.tiles.some(v=>v.p===t.p));
    const lost=b.tiles.filter(t=>!a.tiles.some(v=>v.p===t.p));
    if(a.total!==b.total||extra.length||lost.length){
      const delta=a.total-b.total;
      if(actual&&extra.length&&delta>=0){
        const gain=short(extra)+(extra.length>1?'計':'')+count(extra)+'枚';
        const change=lost.length?short(lost)+'に代わり'+gain+'が有効':gain+'も有効';
        replayBrief='実戦の'+label(b)+'と比べて、'+label(a)+'なら'+change+'。受け入れは'+
          (delta?b.total+'枚から'+a.total+'枚に増えます。':'同じ'+a.total+'枚です。');
      }
      const change=extra.length&&lost.length?short(lost)+'の代わりに'+short(extra)+'を受けられ':
        extra.length?short(extra)+'も有効になり':short(lost)+'の受けがなくなり';
      add('牌効率',label(a)+'では'+change+(change?'、':'')+'受入れは'+(delta?b.total+'枚から'+a.total+'枚に'+(delta>0?'増える':'減る'):'同じ'+a.total+'枚'),delta>0);
    }
  }
  if(a.shanten>0){
    const value=new Set(['z5','z6','z7',...[a.seatWind,a.roundWind].filter(Boolean).map(w=>'z'+('東南西北'.indexOf(w)+1))]);
    const keep=kind(b.p),copies=r=>r.after.filter(p=>p===keep).length;
    const simple=p=>p[0]!=='z'&&!/[19]$/.test(p);
    if(value.has(keep)&&copies(a)===2&&copies(b)===1&&seen.get(keep)<4)
      add('手役',tileName(keep)+'の対子を残し、ポンやツモで役牌を作れる'+
        (miaiA?'（未見'+(4-seen.get(keep))+'枚'+(keep[1]<='4'&&a.seatWind===a.roundWind?'、場風・自風で計2翻':'')+'）':''),true);
    else if(a.after.concat(a.publicOwn).every(simple)&&!simple(kind(a.p)))
      add('手役','中張牌だけが残り、タンヤオを狙える',true);
    else if(!s.hand.melds?.length&&copies(a)===2&&copies(b)===1){
      const pairs=r=>Majiang.Util.xiangting_qidui(hand(s,r));
      const qa=pairs(a),qb=pairs(b);
      if(qa===a.shanten&&qa<qb)
        add('手役',tileName(keep)+'の対子を残すと七対子も'+distance(a)+
          (miaiA?'。'+label(b)+'では七対子は'+qb+'向聴':''),
          true);
    }
  }
  if(a.shanten===0){
    const ra=ron(s,a,rule),rb=b.shanten===0?ron(s,b,rule):null;
    if(actual){
      const left=replayWait(a,ra),right=b.shanten===0?replayWait(b,rb):distance(b);
      replayBrief=label(a)+'は'+left+'。実戦の'+label(b)+'は'+right+'。';
      if(b.shanten===0&&kind(a.p)===kind(b.p)&&a.reach!==b.reach&&a.total){
        if(left===right)
          replayBrief='実戦と同じ'+left+'。'+(a.reach?'立直で打点を狙い、以後は原則ツモ切りです。':'ダマなら待ち替えや守備に回れます。');
        else if(ra&&rb&&!a.furiten&&!b.furiten&&!(a.reach?rb:ra).total)
          replayBrief='実戦と同じ'+(a.reach?left:right)+'。'+(a.reach?'実戦のダマでは通常のロンは役なし。立直で役がつきます。':'ダマなら手替わりが可能ですが、実戦の立直と違い通常のロンは役なしです。');
      }
      if(left===right&&a.p!==b.p&&a.total&&a.reach===b.reach&&a.tiles.length<=3)
        replayBrief=label(a)+'も実戦の'+label(b)+'も'+left+'。';
    }
    let msg=label(a)+'は'+waitSummary(a,ra);
    if(b.shanten===0&&kind(a.p)!==kind(b.p)){
      const same=names(ra?.waits??a.tiles)===names(rb?.waits??b.tiles);
      msg+=same?'。'+label(b)+'でも待ちは同じ':'。'+label(b)+'は'+waitSummary(b,rb);
    }
    if(ra&&rb&&ra.common.some(n=>!rb.common.includes(n))&&!a.furiten&&!b.furiten){
      const roles=ra.common.filter(n=>!rb.common.includes(n));
      if(ra.total===a.total&&ra.total>0&&rb.total===b.total&&rb.total>0){axes.add('手役');advantage=true;msg+='。'+label(b)+'と違い、'+label(a)+'なら未見の全待ちで'+roles.join('・')+'がつく';}
    }
    if(a.furiten)msg+='。'+label(a)+'では'+furitenReason(s,a,ra);
    else if(ra&&a.total){
      if(!ra.total)msg+='。'+label(a)+'なら通常のロンでは役がない';
      else if(ra.total<a.total)msg+='。'+label(a)+'なら通常のロンで役がつくのは'+short(ra.wins)+'の'+ra.total+'枚'+(ra.common.length?'（'+ra.common.join('・')+'）':'');
      else if(ra.common.length&&!axes.has('手役'))msg+='。'+label(a)+'なら未見の待ちにはすべてロンで'+ra.common.join('・')+'がつく';
    }
    if(rb&&ra&&!a.furiten&&b.furiten)msg+='。'+label(b)+'では'+furitenReason(s,b,rb);
    else if(rb&&ra&&!a.furiten&&!b.furiten&&ra.total!==rb.total)
      msg+='。'+label(a)+'なら通常のロンで役がつく未見牌が'+Math.abs(ra.total-rb.total)+'枚'+(ra.total>rb.total?'多い':'少ない');
    add('待ち',msg,!!(ra&&rb&&ra.total>rb.total));
    if(miaiA&&ra&&rb&&ra.total===a.total&&rb.total===b.total){
      const gain=cohort&&!advantage&&!a.threats&&d===0&&s.wall>=8&&widerWait(s,a,b,seen,rule,true);
      if(gain)add('待ちの改善',gain,true);
      const change=!gain&&widerWait(s,a,b,seen,rule);
      if(change)add('待ち替え',change);
    }
    if(a.reach!==b.reach&&(a.reach||b.shanten===0))add('立直判断',a.reach?'立直で役がつく一方、以後は原則ツモ切り':'立直を保留し、待ち替えや守備に回る余地を残す',true);
  }
  if(miaiA&&(!advantage||cohort)){
    const c=contrast(s,a,b,seen);
    if(c){
      const note=cohort?historical(c,trends):'';
      if(!advantage||note){
        if(c.positive)add(c.key.split('/')[0],c.text,a.total>=b.total);
        else add(c.key.startsWith('役牌と客風/')?'手役の比較':'候補の比較',c.text);
        if(note)add('選択傾向',note);
      }
    }else if(!advantage&&cohort){
      const detail=mixedIsolation(s,a,b,seen);
      if(detail)add('候補の比較',detail);
    }
  }
  if(!advantage&&learned?.comparison===b.p&&!axes.has(learned.axis)&&!['降り','降りて回る','場況'].includes(learned.axis))
    add(learned.axis,learned.fact,true);
  if(miaiA&&!advantage&&!a.threats&&a.shanten>0&&a.shanten===b.shanten){
    const bonus=a.tiles.filter(t=>map.has(t.p)&&!b.tiles.some(q=>q.p===t.p));
    const lost=b.tiles.some(t=>map.has(t.p)&&!a.tiles.some(q=>q.p===t.p));
    if(bonus.length&&!lost&&s.wall>=4)
      add('ドラ受け',label(a)+'なら'+label(b)+'では向聴数が進まないドラの'+names(bonus)+'（未見'+count(bonus)+'枚）でも'+(a.shanten===1?'聴牌できる':'向聴数が進む'),d>=0&&a.total>=b.total);
    const held=reserve(s,a,b,all);
    if(held)add('現物の保有',held,d>=0&&a.total>=b.total);
  }
  if(miaiA&&!advantage&&all?.length&&a.shanten>0){
    const min=Math.min(...all.map(r=>r.shanten));
    const fastest=all.filter(r=>r.shanten===min);
    const best=fastest.reduce((x,y)=>x.total>=y.total?x:y);
    if(a.shanten>min||a.total<best.total)
      add('全候補比較','全合法打牌で向聴数を最小にし、受け入れを最も広く取れる一例は'+label(best)+'（'+distance(best)+'・'+best.total+'枚）。'+label(a)+'は'+distance(a)+'・'+a.total+'枚');
  }
  if(!facts.length)facts.push(label(a)+'でも'+distance(a)+'・受入れ'+a.total+'枚で変わらない');
  if(!advantage)facts.push(undecided);
  if(!facts[0].startsWith(label(b))&&!(facts[0].startsWith(label(a)+'は')&&facts[0].includes(label(b))&&!actual))facts[0]=prefix+facts[0];
  const pack=r=>({examples:!!miaiA,p:r.p,key:r.key,after:r.after,shanten:r.shanten,tiles:r.tiles,reach:r.reach});
  const job={a:pack(a),b:pack(b),melds:s.hand.melds??[],river:s.seats?.[0]?.river??[],wall:s.wall,seen};
  if(miaiA&&cohort&&!advantage&&a.p[0]==='z'&&b.p[0]==='z'){
    const tie=dragonTie(s,a,b,seen);
    if(tie)job.tie=tie;
  }
  if(miaiA&&!advantage&&!a.threats&&a.shanten===b.shanten&&a.shanten>0&&s.wall>=8){
    job.deep=true;
    const menfeng='東南西北'.indexOf(a.seatWind),zhuangfeng='東南西北'.indexOf(a.roundWind);
    if(menfeng>=0&&zhuangfeng>=0&&a.shanten<=3&&s.wall>=4*(a.shanten+1)&&d>=0){
      job.equal=a.total===b.total;
      job.values=['z5','z6','z7','z'+(menfeng+1),'z'+(zhuangfeng+1)];
      job.simpleOK=a.publicOwn.every(p=>p[0]!=='z'&&!/[19]$/.test(p))&&
        (!job.melds.length||matchRules(matchFormat('south'),rule)['クイタンあり']);
    }
    if(a.shanten<=3&&menfeng>=0&&zhuangfeng>=0&&d>=0&&s.wall>=8){
      job.call={menfeng,zhuangfeng,rule:matchRules(matchFormat('south'),rule),
        values:['z5','z6','z7','z'+(menfeng+1),'z'+(zhuangfeng+1)]};
    }
    if(a.shanten===1&&s.wall>8&&menfeng>=0&&zhuangfeng>=0&&s.dora?.length&&
       !job.melds.some(m=>m.includes('0'))&&![a,b].some(r=>r.p[1]==='0'))
      job.score={menfeng,zhuangfeng,rule:matchRules(matchFormat('south'),rule),baopai:[...s.dora]};
  }
  if(job.score)job.target=directTarget(s);
  if(miaiA&&!advantage&&d>=0&&!a.reach&&!b.reach&&a.shanten>0&&a.shanten===b.shanten){
    const defense=defensePath(s,a,b,seen);
    if(defense)job.defense=defense;
    if(a.threats&&!defense)job.sides=openSides(s,a,b,seen);
  }
  if(cohort&&miaiA&&!advantage&&a.threats&&a.shanten===b.shanten&&a.shanten>0&&s.wall>=4&&d>=0&&
     x.size===y.size&&[...y].every(w=>x.has(w))){
    const passed=s.seats.slice(1).filter(t=>t.riichi).map(t=>new Set([...(t.river??[]),...(t.passed??[])].map(kind)));
    if(!x.size)job.pairs=fewerPairs(s,a,b,seen);
    if(passed.length)job.exit={safe:[...passed[0]].filter(p=>passed.every(r=>r.has(p)))};
  }
  if(miaiA&&!advantage&&a.shanten===b.shanten&&a.shanten>0&&s.wall>=8&&d>=0){
    const threats=s.seats.slice(1).filter(t=>t.riichi);
    if(!threats.length){
      job.options={};
      if(cohort&&job.score)job.checkRon=true;
      if(cohort&&job.values&&s.wall>=16&&!drop(a)&&!drop(b)&&map.size===1&&a.total&&b.total)
        job.bonus=[...map.keys()][0];
      if(cohort&&job.values&&s.wall>=12&&!drop(a)&&!drop(b)&&a.total>0&&a.total<=b.total)job.window=true;
      const wind='東南西北'.indexOf(a.seatWind);
      if(cohort&&wind>=0&&a.roundWind===a.seatWind&&kind(b.p)==='z'+(wind+1)&&
         /^z[567]$/.test(kind(a.p))&&d===0&&a.total===b.total&&job.melds.length<4&&
         !a.after.includes(kind(a.p))&&!b.after.includes(kind(b.p))){
        const kept=4-seen.get(kind(b.p)),other=4-seen.get(kind(a.p));
        if(kept>=other&&other>=2)job.doubleWind={kept,other};
      }
      const reserve=reserveSeats(s,a,b);
      if(reserve?.length)job.reserve=reserve;
      const open=openPressure(s,a,b);
      if(open){job.open=open;job.showHistory=cohort;}
    }
    else if(x.size===y.size&&[...y].every(w=>x.has(w))){
      const rivers=threats.map(t=>new Set((t.river??[]).map(kind)));
      job.options={safe:[...rivers[0]].filter(p=>rivers.every(r=>r.has(p)))};
    }
  }
  const base={axes:axes.size?[...axes]:['判断材料不足'],intent:facts,unresolved:!advantage,job,highlight};
  if(replayBrief)base.replayBrief=replayBrief;
  return deferShapes?base:enrich(base,compareShapes(job));
}
