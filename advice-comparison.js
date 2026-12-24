import {tileName} from './game-adapter.js?v=0.41.0';
import {analyzeDiscards,knownTiles,shantenLabel} from './tile-analysis.js?v=0.25.0';
import {doraIndicators,doraForTile} from './dora-tile.js';
import {dangerLevels} from './hand-charts.js?v=0.26.0';

const name=r=>(r.reach?'立直・':'')+'打'+tileName(r.p);
const identity=r=>r.key.replace(/_$/,'');
const num=n=>n.toLocaleString('ja-JP');
const kind=p=>p.slice(0,2).replace('0','5');
const unique=a=>[...new Set(a)];

// Only actual legal discards supplied by the caller are eligible as an
// independent comparison; a deterministic model has no second AI choice.
export function comparisonCandidate(best,second,rows){
  if(!best)return null;
  if(second&&identity(second)!==identity(best))return {row:second,source:'AI次点'};
  const alternative=rows.filter(r=>identity(r)!==identity(best)&&!r.reach)
    .sort((a,b)=>a.shanten-b.shanten||b.total-a.total||b.tiles.length-a.tiles.length)[0];
  return alternative?{row:alternative,source:'牌効率の比較候補'}:null;
}

// Exhaustive one-draw shape check for a one-shanten hand, used only in replay.
// "Two wait kinds and >=4 unseen tiles" is an explicit proxy, not ryanmen,
// a win probability, or a model's expected value. Counts remain unseen,
// including tiles possibly held by opponents or in the dead wall.
export function nextTenpai(s,row){
  if(row?.shanten!==1||!Array.isArray(row.after)||!row.tiles?.length)return null;
  const seen=knownTiles(s),melds=s.hand?.melds??[];
  const h=Majiang.Shoupai.fromString(row.after.join('')+melds.map(m=>','+m).join(''));
  let wide=0,tenpai=0,waitWeight=0;
  for(const t of row.tiles){
    if(!t.count)continue;
    const drawn=h.clone().zimo(t.p);
    let completes=false, broad=false,maxWait=0;
    for(const p of drawn.get_dapai()??[]){
      const end=drawn.clone().dapai(p);
      if(Majiang.Util.xiangting(end)!==0)continue;
      completes=true;
      const waits=(Majiang.Util.tingpai(end)??[]).map(k=>Math.max(0,4-(seen.get(k)||0)-Number(k===kind(t.p)))).filter(n=>n>0);
      const count=waits.reduce((a,b)=>a+b,0);
      maxWait=Math.max(maxWait,count);
      if(waits.length>=2&&count>=4)broad=true;
    }
    if(completes){tenpai+=t.count;waitWeight+=t.count*maxWait;}
    if(broad)wide+=t.count;
  }
  return {tenpai,wide,meanWait:tenpai?waitWeight/tenpai:0};
}

export function compareEvidence(s,best,other,{deep=false}={}){
  if(!best||!other||identity(best)===identity(other))return [];
  const groups={efficiency:[],value:[],defense:[],shape:[]},lines=groups.efficiency,label=name(best),alt=name(other);
  const a=best.shanten,b=other.shanten;
  lines.push(label+'：'+shantenLabel(a)+'・'+(a===0?'待ち':'受入れ')+best.total+'枚（'+best.tiles.length+'種）／ '+alt+'：'+shantenLabel(b)+'・'+(b===0?'待ち':'受入れ')+other.total+'枚（'+other.tiles.length+'種）');
  if(a!==b)lines.push(label+'は'+alt+'より向聴数が'+Math.abs(a-b)+(a<b?'少ない。':'多い。速度以外の要素も考慮する必要がある。'));
  else if(best.total!==other.total)lines.push(label+'の'+(a===0?'待ち':'受入れ')+'は'+Math.abs(best.total-other.total)+'枚'+(best.total>other.total?'多い。':'少ない。'));
  else lines.push('向聴数と未見枚数は同じ。役・待ちの質・安全度を比較する。');
  lines.push(...tileDifference(best,other));
  if(a===0&&b===0&&best.furiten!==other.furiten)
    groups.defense.push((best.furiten?label:alt)+'はフリテンのためロンできない。');
  const map=doraIndicators(s.dora),da=doraForTile(best.p,map)?.count??0,db=doraForTile(other.p,map)?.count??0;
  if(da!==db)groups.value.push((da>db?alt:label)+'は'+Math.abs(da-db)+'枚分のドラを多く残す。打点を残す選択肢。');
  if(best.p===other.p&&best.reach!==other.reach)groups.value.push('同じ牌の立直・ダマの比較。立直は役と一発・裏ドラの可能性を得る一方、以後の打牌選択が制限される。');
  const seen=knownTiles(s);
  const risksA=dangerLevels(s,best.p,seen),risksB=dangerLevels(s,other.p,seen);
  const safe=r=>r?.known&&(r.level==='現物'||r.level==='立直後に通過');
  for(let i=0;i<risksA.length;i++){
    const ra=risksA[i],rb=risksB[i],seat=s.seats?.[ra.seat];
    if(!seat?.riichi||!ra.known||!rb?.known)continue;
    if(safe(ra)!==safe(rb)){
      const good=safe(ra)?ra:rb;
      groups.defense.push(good.label+(seat.wind==='東'?'（親）':'')+'の立直に対し'+(safe(ra)?label:alt)+'は'+good.level+'。'+(safe(ra)?alt:label)+'は安全が確定していない。');
    }else if(!safe(ra)&&ra.level!==rb.level)
      groups.defense.push(ra.label+'の立直への危険度目安：'+label+' '+ra.level+'、'+alt+' '+rb.level+'。実測の放銃率ではない。');
  }
  if(deep&&a===1&&b===1){
    const x=nextTenpai(s,best),y=nextTenpai(s,other);
    if(x&&y)groups.shape.push('次の1ツモで2種以上・未見4枚以上の待ちに取れる有効牌：'+label+' '+x.wide+'枚／ '+alt+' '+y.wide+'枚。両面や和了率を保証するものではない。');
    if(x&&y)groups.shape.push('有効牌を引いた後に未見枚数を最大に取る場合の平均：'+label+' '+x.meanWait.toFixed(1)+'枚／ '+alt+' '+y.meanWait.toFixed(1)+'枚。実際の和了率ではない。');
  }
  const titles={efficiency:'牌効率',value:'打点・立直',defense:'守備・フリテン',shape:'次の待ちの形'};
  return Object.entries(groups).filter(([,facts])=>facts.length).map(([kind,facts])=>({kind,title:titles[kind],facts:unique(facts)}));
}
export function compareDiscards(s,best,other,options){
  return compareEvidence(s,best,other,options).flatMap(x=>x.facts);
}

export function situationContext(s){
  const seats=s?.seats??[];
  if(seats.length!==4||!seats.every(x=>Number.isFinite(x.score)))return '';
  const mine=seats[0].score,above=seats.slice(1).filter(x=>x.score>mine),below=seats.slice(1).filter(x=>x.score<mine),ties=seats.slice(1).filter(x=>x.score===mine);
  const rank=above.length+1,parts=[s.round||'', '現在'+rank+'位'+(ties.length?'相当（同点あり）':'')];
  if(above.length)parts.push('直上まで'+num(Math.min(...above.map(x=>x.score-mine)))+'点');
  if(below.length)parts.push('直下と'+num(Math.min(...below.map(x=>mine-x.score)))+'点差');
  if(seats[0].wind==='東')parts.push('自分が親');
  if(Number.isFinite(s.wall))parts.push('残り'+s.wall+'枚');
  return parts.filter(Boolean).join('・')+'。点差・親番・残り巡目によって速度、打点、守備の優先度が変わる。';
}

// Compare recorded decisions even when the AI only reports its top discard.
export function recordedComparison(s,best,key){
  if(!best||!key||identity(best)===key.replace(/_$/,''))return null;
  const [row]=analyzeDiscards(s,[{key}]);
  return row?{row,source:'実際の選択'}:null;
}

export function tileDifference(a,b){
  if(a.shanten!==b.shanten)return [];
  const uniqueTo=(x,y)=>x.tiles.filter(t=>t.count>0&&!y.tiles.some(u=>kind(u.p)===kind(t.p)&&u.count>0));
  const result=[];
  for(const [x,y] of [[a,b],[b,a]]){
    const extra=uniqueTo(x,y);
    if(!extra.length)continue;
    const n=extra.reduce((sum,t)=>sum+t.count,0);
    const examples=extra.slice(0,5).map(t=>tileName(t.p)+'×'+t.count).join('・');
    result.push(name(x)+'だけに残る'+(x.shanten?'受け入れ':'待ち')+'は'+examples+(extra.length>5?'ほか':'')+'（計'+n+'枚）。');
  }
  return result;
}
