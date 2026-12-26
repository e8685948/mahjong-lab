const seat=x=>Number.isInteger(x)&&x>=0&&x<4;
const point=x=>Number.isSafeInteger(x)&&Math.abs(x)<=99999999;
const tiles=x=>Array.isArray(x)?x.filter(t=>typeof t==='string'&&/^(?:[mps][0-9]|z[1-7])$/.test(t)).slice(0,5):[];
const name=x=>typeof x==='string'?x.slice(0,32):'';
const int=(x,max)=>Number.isSafeInteger(x)&&x>0&&x<=max?x:0;
const fans=x=>int(x,100)||(typeof x==='string'&&/^\*{1,12}$/.test(x)?x:'');
export const scoreChange=(n,locale='ja-JP')=>!n?'±0':(n>0?'+':'−')+Math.abs(n).toLocaleString(locale);

export function limitName({yakuman,han,base,winner}){
  if(yakuman)return yakuman===1?'役満':yakuman+'倍役満';
  const dealer=winner===0;
  if(han>=13&&base>=(dealer?48000:32000))return '数え役満';
  if(han>=11)return '三倍満';
  if(han>=8)return '倍満';
  if(han>=6)return '跳満';
  return han>=5||base>=(dealer?12000:8000)?'満貫':'';
}

// Resolve the actual 13-tile shape before the winning draw/discard. Only
// revealed tiles and waits travel in a settlement, never the live game model.
const validTile=p=>typeof p==='string'&&/^(?:[mps][0-9]|z[1-7])$/.test(p);
const family=p=>p.slice(0,2).replace('0','5');
function settleHand(model,i,win,draw){
  try{
    const winning=i===win?.l;
    const hand=winning?Majiang.Shoupai.fromString(win.shoupai):model.shoupai?.[i]?.clone();
    if(!hand)return null;
    const hit=winning?hand._zimo:null;
    if(hit)hand.dapai(hit);
    if(hand._zimo)return null;
    const waits=Majiang.Util.xiangting(hand)===0?Majiang.Util.tingpai(hand):[];
    const furiten=!winning&&(model.he?.[i]?._pai.some(p=>waits.includes(family(p)))??false);
    const faces=[];
    if(winning||draw&&waits.length){
      const concealed=hand.toString().split(',')[0];
      for(const [group] of concealed.matchAll(/[mpsz]\d+/g))
        for(const n of group.slice(1))faces.push(group[0]+n);
    }
    return {waits,faces,hit,furiten};
  }catch{return null;}
}
function publicRow(r){
  const row={id:r.id,name:name(r.name),before:r.before,change:r.change};
  const s=r.settlement;
  if(s&&Array.isArray(s.waits)&&Array.isArray(s.faces)&&s.waits.length<=13&&s.faces.length<=13&&
      s.waits.every(validTile)&&s.faces.every(validTile)){
    row.settlement={waits:[...s.waits],faces:[...s.faces],hit:validTile(s.hit)?s.hit:null,furiten:!validTile(s.hit)&&s.furiten===true};
  }
  return row;
}

export function publicWinResult(result){
  if(!seat(result?.winner)||!point(result.base)||result.base<=0
      ||result.from!=null&&(!seat(result.from)||result.from===result.winner)
      ||!Array.isArray(result.rows)||result.rows.length!==4
      ||new Set(result.rows.map(r=>r?.id)).size!==4
      ||!result.rows.every(r=>seat(r?.id)&&point(r.before)&&point(r.change)))return null;
  const hand=typeof result.hand==='string'&&/^[mpsz0-9,*+_=-]{1,100}$/.test(result.hand)?result.hand:'';
  return {winner:result.winner,from:result.from??null,base:result.base,hand,
    fu:int(result.fu,200),han:int(result.han,100),yakuman:int(result.yakuman,20),
    round:name(result.round),honba:int(result.honba,99),sticks:int(result.sticks,99),
    dora:tiles(result.dora),ura:tiles(result.ura),rows:result.rows.map(publicRow),
    yaku:Array.isArray(result.yaku)?result.yaku.slice(0,30).map(y=>({name:name(y?.name),han:fans(y?.han)})).filter(y=>y.name&&y.han):[]};
}
export function buildWinResult(h,model,{nameFor,round}={}){
  if(!h||!Array.isArray(model?.player_id)||!Array.isArray(h.fenpei))return null;
  const rowNames=model.player??[];
  return publicWinResult({winner:h.l,from:h.baojia,base:h.defen,hand:h.shoupai,
    fu:h.fu,han:h.fanshu,yakuman:h.damanguan,round,honba:model.changbang,sticks:model.lizhibang,
    dora:model.shan?.baopai,ura:h.fubaopai,
    yaku:h.hupai?.map(y=>({name:y.name,han:y.fanshu})),
    rows:model.player_id.map((id,i)=>({id,name:nameFor?.(id)??rowNames[id],before:model.defen[id],change:h.fenpei[i],settlement:settleHand(model,i,h,false)}))});
}

// Tenpai seats reveal their hands on a draw.
export function publicDrawResult(result){
  if(result?.kind!=='draw'||!Array.isArray(result.rows)||result.rows.length!==4
      ||new Set(result.rows.map(r=>r?.id)).size!==4
      ||!result.rows.every(r=>seat(r?.id)&&point(r.before)&&point(r.change)))return null;
  return {kind:'draw',reason:name(result.reason),round:name(result.round),
    honba:int(result.honba,99),sticks:int(result.sticks,99),
    rows:result.rows.map(publicRow)};
}
export function buildDrawResult(draw,model,{nameFor,round}={}){
  if(!draw||!Array.isArray(model?.player_id)||!Array.isArray(draw.fenpei))return null;
  return publicDrawResult({kind:'draw',reason:draw.name,round,honba:model.changbang,sticks:model.lizhibang,
    rows:model.player_id.map((id,i)=>({id,name:nameFor?.(id)??model.player?.[id],before:model.defen[id],change:draw.fenpei[i],settlement:settleHand(model,i,null,true)}))});
}

/** Match the exact public discard, not another copy or a previously called tile. */
export function ronDiscard(result,snapshot){
  if(result?.from==null||result.kind==='draw'||!snapshot?.lastDiscard)return null;
  const payer=result.rows?.[result.from]?.id,hit=result.rows?.[result.winner]?.settlement?.hit;
  const {seat:at,index}=snapshot.lastDiscard,seatView=snapshot.seats?.[at],tile=seatView?.river?.[index];
  if(!validTile(hit)||typeof tile!=='string'||!validTile(tile.slice(0,2))||seatView.playerId!==payer||
     index!==seatView.river.length-1||/[-+=]/.test(tile)||tile.slice(0,2)!==hit)return null;
  return {seat:at,index};
}
