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

// Replay only. Count each unseen improving copy once, even with multiple cuts.
// Reject a whole wait if ANY tile (including exhausted ones) is in our river.
function broadDraws(s,r,seen){
  const h=hand(s,r),U=Majiang.Util,river=new Set([...(s.seats?.[0]?.river??[]),r.p].map(kind));
  return r.tiles.filter(t=>{
    const drawn=h.clone().zimo(t.p);
    return (drawn.get_dapai()??[]).some(cut=>{
      const end=drawn.clone().dapai(cut);
      if(U.xiangting(end)!==0)return false;
      const waits=U.tingpai(end)??[];
      if(waits.some(p=>river.has(p)||p===kind(cut)))return false;
      const live=waits.map(p=>4-(seen.get(p)??0)-Number(p===t.p)).filter(n=>n>0);
      return live.length>=2&&live.reduce((n,x)=>n+x,0)>=4;
    });
  });
}

export function explainPair(s,a,b,{rule,actual,replay,seen,learned}){
  const axes=new Set(),facts=[];
  let advantage=false;
  function add(axis,text,better=false){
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
      add('手役',tileName(keep)+'の対子を残し、ポンやツモで役牌を作れる',true);
    else if(a.after.concat(a.publicOwn).every(simple)&&!simple(kind(a.p)))
      add('手役','中張牌だけが残り、タンヤオを狙える',true);
    else if(!s.hand.melds?.length&&copies(a)===2&&copies(b)===1){
      const pairs=r=>Majiang.Util.xiangting_qidui(hand(s,r));
      if(pairs(a)===a.shanten&&pairs(a)<pairs(b))
        add('手役',tileName(keep)+'の対子を残すと七対子も'+distance(a),true);
    }
    if(replay&&a.shanten===1&&b.shanten===1&&s.wall>=4&&!s.hand.melds?.length&&a.total<=b.total&&!advantage){
      const u=broadDraws(s,a,seen),v=broadDraws(s,b,seen);
      if(count(u)>count(v)){
        const examples=u.filter(t=>!v.some(k=>k.p===t.p));
        add('待ちの広さ',short(examples)+'を引くと、捨て牌によるフリテンを避けて2種以上・未見4枚以上の待ちに取れる。こうしたツモは'+label(b)+'の'+count(v)+'枚に対し、'+label(a)+'で'+count(u)+'枚',true);
      }
    }
  }
  if(a.shanten===0){
    const ra=ron(s,a,rule),rb=b.shanten===0?ron(s,b,rule):null;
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
      msg+='。'+label(a)+'なら通常のロンで役がつく未見牌は'+label(a)+'の方が'+Math.abs(ra.total-rb.total)+'枚'+(ra.total>rb.total?'多い':'少ない');
    add('待ち',msg,!!(ra&&rb&&ra.total>rb.total));
    if(a.reach!==b.reach&&(a.reach||b.shanten===0))add('立直判断',a.reach?'立直で役がつく一方、以後は原則ツモ切り':'立直を保留し、待ち替えや守備に回る余地を残す',true);
  }
  if(!advantage&&learned?.comparison===b.p&&!axes.has(learned.axis)&&!['降り','降りて回る','場況'].includes(learned.axis))
    add(learned.axis,learned.fact,true);
  if(!facts.length)facts.push(label(a)+'でも'+distance(a)+'・受入れ'+a.total+'枚で変わらない');
  if(!advantage)facts.push('この比較だけでは推奨の決め手は分からない');
  if(!facts[0].startsWith(label(b))&&!(facts[0].startsWith(label(a)+'は')&&facts[0].includes(label(b))&&!actual))facts[0]=prefix+facts[0];
  return {axes:axes.size?[...axes]:['判断材料不足'],intent:facts};
}
