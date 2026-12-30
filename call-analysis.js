// Compare reaction choices using only the player's hand, public river/melds,
// visible counts and the same rules as the game. No change to the AI policy.
import {tileName,handParts,meldParts} from './game-adapter.js?v=0.7.0';
import {matchFormat,matchRules} from './match-settings.js?v=0.12.1';
import {doraIndicators,doraForTile} from './dora-tile.js';
const CALL=/^(chi|pon|daiminkan)([mpsz][0-9+=-]+)$/;
export const isReactionCall=k=>CALL.test(k??'');
const kind=p=>typeof p==='string'?p.slice(0,2).replace('0','5'):null;
const words={chi:'チー',pon:'ポン',daiminkan:'明槓',pass:'見送り'};
const callName=k=>words[CALL.exec(k)?.[1]??k]??k;
const shape=n=>n===0?'聴牌':n+'向聴';
const valueTile=w=>w&&'東南西北'.includes(w)?'z'+('東南西北'.indexOf(w)+1):null;
const stateText=r=>shape(r.shanten)+'・'+(r.shanten===0?'待ち':'受け入れ')+r.total+'枚';
function currentDiscard(s){
 const d=s.lastDiscard;
 if(d&&Number.isInteger(d.seat)&&d.seat>0&&d.seat<=3){
  const river=s.seats[d.seat]?.river??[],p=river[d.index];
  if(typeof p==='string'&&d.index===river.length-1&&!/[+=-]/.test(p))return p.slice(0,2)+'_+=-'[d.seat];
 }
 return null;
}
function reconstruct(s,h,rules){
 const p=currentDiscard(s);if(!p||!Number.isFinite(s.wall)||s.wall<=0)return [];
 const kans=s.seats.flatMap(t=>t.melds??[]).filter(m=>meldParts(m).length===4).length;
 const methods=[['pon',Majiang.Game.get_peng_mianzi],['chi',Majiang.Game.get_chi_mianzi],['daiminkan',Majiang.Game.get_gang_mianzi]];
 return methods.flatMap(([type,fn])=>(fn(rules,h,p,s.wall,kans)??[]).map(m=>type+m));
}
function metric(s,h,seen,discard,rules){
 const shanten=Majiang.Util.xiangting(h),improvements=Majiang.Util.tingpai(h)??[];
 const tiles=improvements.map(p=>({p,count:Math.max(0,4-(seen.get(kind(p))??0))})).filter(x=>x.count>0);
 const {tiles:concealed,melds}=handParts(h),owned=concealed.concat(melds.flatMap(m=>meldParts(m).map(x=>x.p)));
 const doraMap=doraIndicators(s.dora),dora=owned.reduce((n,p)=>n+(doraForTile(p,doraMap)?.count??0),0);
 const threats=s.seats.slice(1).filter(t=>t.riichi);
 const safe=t=>new Set([...(t.river??[]),...(t.passed??[])].map(kind));
 const safeSets=threats.map(safe);
 const safeReserve=threats.length?concealed.filter(p=>safeSets.every(x=>x.has(kind(p)))).length:null;
 const safeDiscard=discard&&threats.length?threats.filter((t,i)=>safeSets[i].has(kind(discard))).map(t=>t.wind):[];
 const values=new Set(['z5','z6','z7',valueTile(s.seats[0].wind),valueTile(s.round?.[0])].filter(Boolean));
 const yakuMelds=melds.map(m=>meldParts(m)).filter(ps=>ps.length>=3&&ps.every(t=>kind(t.p)===kind(ps[0].p))&&values.has(kind(ps[0].p))).map(ps=>tileName(ps[0].p));
 const allSimple=owned.every(p=>p[0]!=='z'&&!/[19]$/.test(p));
 let yakuWait=null;
 if(shanten===0){
  const params=Majiang.Util.hule_param({rule:rules,zhuangfeng:Math.max(0,'東南西北'.indexOf(s.round?.[0])),menfeng:Math.max(0,'東南西北'.indexOf(s.seats[0].wind)),baopai:s.dora??[]});
  yakuWait=tiles.filter(({p})=>Majiang.Util.hule(h,p+'+',params)?.hupai?.some(x=>!x.name.includes('ドラ'))||Majiang.Util.hule(h.clone().zimo(p),null,params)?.hupai?.some(x=>!x.name.includes('ドラ'))).reduce((n,t)=>n+t.count,0);
 }
 return {shanten,total:tiles.reduce((n,x)=>n+x.count,0),tiles,discard,closed:h.menqian,dora,safeReserve,safeDiscard,yakuMelds,allSimple,yakuWait,threats:threats.length};
}
const compare=(a,b)=>a.shanten-b.shanten||b.total-a.total||((b.yakuWait??0)-(a.yakuWait??0))||b.yakuMelds.length-a.yakuMelds.length||b.dora-a.dora||(b.safeReserve??0)-(a.safeReserve??0)||String(a.discard).localeCompare(String(b.discard));
function oneCall(s,h,key,seen,rules){
 const m=CALL.exec(key);if(!m)return null;
 const [,type,group]=m,parts=meldParts(group),called=parts.find(p=>p.from);
 if(!called||parts.filter(p=>p.from).length!==1||parts.length!==(type==='daiminkan'?4:3))return null;
 // Rule engine validates source, red consumption, sequence shape, and kuikae.
 const normalized=kind(called.p),expected=type==='chi'?new Set(parts.map(p=>kind(p.p))).size===3&&called.from==='-':parts.every(p=>kind(p.p)===normalized);
 if(!expected)return null;
 try{
  const p=called.p+called.from,fn=type==='chi'?Majiang.Game.get_chi_mianzi:type==='pon'?Majiang.Game.get_peng_mianzi:Majiang.Game.get_gang_mianzi;
  const kans=s.seats.flatMap(t=>t.melds??[]).filter(x=>meldParts(x).length===4).length;
  if(!(fn(rules,h,p,s.wall??1,kans)??[]).includes(group))return null;
  const after=h.clone().fulou(group);
  if(type==='daiminkan')return {...metric(s,after,seen,null,rules),key,type,kan:true};
  const choices=(Majiang.Game.get_dapai(rules,after)??[]).map(p=>metric(s,after.clone().dapai(p),seen,p,rules)).sort(compare);
  return choices.length?{...choices[0],key,type,choices,kan:false}:null;
 }catch{return null;}
}
// A concrete continuation, not a prediction of another player's discard.
function nextCall(s,h,c,seen,rules){
 const base=h.clone().fulou(CALL.exec(c.key)[2]).dapai(c.discard);
 const river=s.seats[0].river??[];
 const params=Majiang.Util.hule_param({rule:rules,zhuangfeng:'東南西北'.indexOf(s.round[0]),menfeng:'東南西北'.indexOf(s.seats[0].wind)});
 function route(hand,p,fn,own){
  for(const group of fn(rules,hand,p+'-',s.wall)??[]){
   const opened=hand.clone().fulou(group);
   for(const cut of Majiang.Game.get_dapai(rules,opened)??[]){
    const end=opened.clone().dapai(cut);
    if(Majiang.Util.xiangting(end)!==0)continue;
    const waits=Majiang.Util.tingpai(end);
    if(waits.some(t=>own.has(t)||t===kind(cut)))continue;
    const live=waits.filter(t=>(seen.get(t)??0)+Number(t===p)<4&&Majiang.Util.hule(end,t+'+',params)?.hupai?.some(y=>!y.name.includes('ドラ')));
    if(live.length)return '打'+tileName(cut)+'で'+live.map(tileName).join('・')+'の役あり聴牌';
   }
  }
 }
 for(const {p} of c.tiles){
  for(const [verb,fn] of [['ポン',Majiang.Game.get_peng_mianzi],['チー',Majiang.Game.get_chi_mianzi]]){
   const line=route(base,p,fn,new Set([...river,c.discard].map(kind)));
   if(!line||route(h,p,fn,new Set(river.map(kind))))continue;
   return '一向聴のままでも、鳴いた後なら上家の'+tileName(p)+'を'+verb+'して'+line+'に取れる。見送り後の今の形では同じ鳴きで役あり聴牌に取れない（捨て牌フリテンを除く）';
  }
 }
}
// Older records: only reconstruct when the actual last river tile is known;
// otherwise use the explicitly recorded/AI-reported calls, not imagined ones.
export function analyzeCallReasons(s,best,list,seen,{legalCalls,played,rule='lab',miaiA=false}={}){
 if(!s?.hand||!Array.isArray(s.hand.tiles)||s.hand.draw||s.seats?.length!==4||s.seats[0].riichi||
   s.hand.tiles.length+(s.hand.melds??[]).length*3!==13||!(best.key==='pass'||isReactionCall(best.key)))return null;
 try{
  const rules=matchRules(matchFormat('east'),rule),h=Majiang.Shoupai.fromString(s.hand.tiles.join('')+(s.hand.melds??[]).map(m=>','+m).join(''));
  const pass={...metric(s,h,seen,null,rules),key:'pass',type:'pass'};
  const supplied=Array.isArray(legalCalls)?legalCalls:null;
  const keys=[...new Set(supplied??[...reconstruct(s,h,rules),...(list??[]).map(a=>a.key),played].filter(isReactionCall))].filter(isReactionCall);
  const calls=keys.map(key=>oneCall(s,h,key,seen,rules)).filter(Boolean);
  if(!calls.length)return null;
  const bestCall=[...calls].sort(compare)[0],chosen=best.key==='pass'?pass:calls.find(c=>c.key===best.key);
  if(!chosen)return null;
  const rival=best.key==='pass'?bestCall:pass;
  const c=best.key==='pass'?rival:chosen,axis=[],facts=[];
  const group=c.type==='chi'?meldParts(CALL.exec(c.key)[2]).map(t=>tileName(t.p)).join('・')+'／':'';
  const desc=group+(c.kan?'嶺上牌を引く前':c.discard?'打'+tileName(c.discard)+'を仮定':'');
  facts.push('見送りは'+stateText(pass)+'、'+callName(c.key)+'（'+desc+'）は'+stateText(c));
  if(c.kan)facts.push('明槓は嶺上牌と新ドラが未確定。打点や次の打牌は断定できない');
  if(c.shanten!==pass.shanten||c.total!==pass.total)axis.push('牌効率');
  const gain=c.shanten<pass.shanten||c.shanten===pass.shanten&&c.total>pass.total;
  if(best.key==='pass'&&!gain&&!c.kan){
   if(c.shanten>pass.shanten||c.shanten===pass.shanten&&c.total<pass.total)facts.push('見送る方が手の進みやすさを保てる');
   else facts.push('鳴いても向聴数と受け入れは改善しない');
  }
  if(miaiA&&currentDiscard(s)&&!c.kan&&pass.shanten===1&&c.shanten===1&&s.wall>=5&&
     '東南西北'.includes(s.round?.[0])&&'東南西北'.includes(s.seats[0].wind)){
   const line=nextCall(s,h,c,seen,rules);
   if(line){axis.push('鳴きの変化');facts.push(line);}
  }
  const newYaku=c.yakuMelds.filter(y=>!pass.yakuMelds.includes(y));
  if(newYaku.length){axis.push('役');facts.push(callName(c.key)+'で役牌（'+newYaku.join('・')+'）の面子を確保');}
  else if(c.yakuWait===0&&c.shanten===0){axis.push('役');facts.push('鳴いた後は形の上で聴牌だが、現時点の通常の和了役が確認できない');}
  else if(c.yakuWait>0&&c.shanten===0){axis.push('役');facts.push('鳴いた後も通常の役がある待ちが'+c.yakuWait+'枚見込める（残り枚数の目安）');}
  else if(c.allSimple&&rules['クイタンあり']){axis.push('役');facts.push('タンヤオを狙える中張牌の形');}
  if(pass.closed&&!c.closed){axis.push('打点');facts.push(best.key==='pass'?'鳴かずに門前と立直の選択肢を残す':'速度'+(gain?'を優先できる反面':'以外の狙いは不明だが')+'、最初の副露で立直の選択肢はなくなる');}
  if(c.dora!==pass.dora){if(!axis.includes('打点'))axis.push('打点');facts.push('ドラ・赤ドラは見送り'+pass.dora+'枚、鳴いた後'+c.dora+'枚');}
  if(c.threats){
   if(c.safeReserve!==pass.safeReserve){axis.push('場況');facts.push('立直者全員に通る保有牌は見送り'+pass.safeReserve+'枚、鳴いた後'+c.safeReserve+'枚');}
   if(c.discard){if(!axis.includes('場況'))axis.push('場況');facts.push('鳴いた直後の打'+tileName(c.discard)+'は'+(c.safeDiscard.length===c.threats?'立直者全員に通ることを確認':c.safeDiscard.length?c.safeDiscard.join('・')+'家に通るが、他の立直者には不明':'立直者への安全が確認できない'));}
  }
  if(played&&played!==best.key&&isReactionCall(played)){const actual=calls.find(r=>r.key===played);if(actual&&actual.key!==c.key)facts.push('実際の'+callName(played)+'は'+stateText(actual));}
  if(!axis.length){axis.push('判断材料不足');facts.push('この公開情報だけでは選択の理由を特定できない');}
  return {axes:[...new Set(axis)],facts,rows:[pass,...calls],chosen};
 }catch{return null;}
}
