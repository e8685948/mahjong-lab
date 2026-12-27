export const STORAGE_KEY='mahjong-lab.reason-quiz.v1';
export const TAGS=[
 ['shape','手牌の形・良形変化',/良形|両面|嵌張|カンチャン|辺張|ペンチャン|くっつき|変化|形|ブロック|対子|トイツ|雀頭|面子|メンツ/],
 ['yaku','手役・打点',/タンヤオ|平和|ピンフ|三色|一通|混一色|ホンイツ|七対|チートイ|役|打点|ドラ|満貫/],
 ['available','牌の見え方・残り枚数',/枚|見え|山|枯れ|残り|壁/],
 ['efficiency','牌効率・受け入れ',/受け入れ|受入れ|向聴|シャンテン|効率|速度|聴牌/],
 ['defense','安全度・押し引き',/現物|安全|安牌|リーチ|立直|放銃|危険|スジ|筋|押し|引き|降り|守備|通っ/],
 ['placement','点数・着順・局面',/順位|着順|点差|点棒|親|オーラス|巡目|局面|トップ|ラス/]
];
export const PLANS={shape:'比較牌を切った後の良形変化、二手先の受入れ、ブロック構成がどう違うかを確認する。',yaku:'候補牌ごとに手役・打点への到達可能性を比べ、類似局面の選択傾向を確認する。',available:'指摘された牌の見え枚数で局面を分け、同程度の形で打牌選択が変化するかを確認する。',efficiency:'向聴数・受入れ・待ちの質が同程度の対照局面で選択傾向を比較する。',defense:'リーチ・現物・筋・残り安全牌の有無をそろえて、守備判断が再現されるか確認する。',placement:'親子・巡目・点差・順位条件を分けて、同じ手牌構造で選択が変わるか確認する。',other:'回答の条件を明確にし、類似局面と反例を比較する。'};
export function deriveHypothesis(reason){
 const text=String(reason??'').trim();
 const axes=TAGS.filter(([, ,re])=>re.test(text)).map(([id,label])=>({id,label}));
 const keys=axes.length?axes.map(a=>a.id):['other'];
 return {text,axes:keys,verificationPlan:keys.map(k=>PLANS[k]),status:'unverified'};
}
export function loadState(storage){
 // A broken/unavailable store is not silently overwritten.
 const raw=storage.getItem(STORAGE_KEY);
 if(raw===null)return {version:1,answers:{}};
 const state=JSON.parse(raw);
 if(state?.version!==1||!state.answers||typeof state.answers!=='object'||Array.isArray(state.answers))throw Error('保存データを読み込めません');
 return state;
}
export function saveAnswer(storage,state,id,reason,now=new Date().toISOString()){
 const text=String(reason??'').trim();
 if(!text||text.length>4000)throw Error('理由を1〜4000文字で記入してください');
 const next={version:1,answers:{...state.answers,[id]:{id,reason:text,hypothesis:deriveHypothesis(text),updatedAt:now}}};
 storage.setItem(STORAGE_KEY,JSON.stringify(next));
 return next;
}
export function exportAnswers(state,cases){
 const lookup=new Map(cases.map(c=>[c.id,c]));
 return {version:1,kind:'mahjong-lab-reason-hypotheses',exportedAt:new Date().toISOString(),items:Object.values(state.answers).filter(a=>lookup.has(a.id)).map(a=>({answer:a,case:lookup.get(a.id)}))};
}

export const DECK_KEY='mahjong-lab.reason-quiz.deck.v1';
const tile=/^[mps][0-9]$|^z[1-7]$/;const discard=/^(?:[mps][0-9]|z[1-7])(?:_?\*?[-+=]?)$/;
function assert(ok){if(!ok)throw Error('問題ファイルの形式が正しくありません');}
export function readDeck(raw){
 if(raw===null)return [];
 const d=JSON.parse(raw);assert(d?.version===1&&Array.isArray(d.cases)&&d.cases.length<=10000);
 const ids=new Set();
 for(const c of d.cases){
   assert(typeof c.id==='string'&&/^a1-\d{6}:\d+$/.test(c.id)&&!ids.has(c.id));ids.add(c.id);
   assert(c.model==='miai-A'&&c.format==='south');const s=c.snapshot;
   assert(s&&typeof s.round==='string'&&/^[東南西北][1-4]局$/.test(s.round)&&Number.isFinite(s.honba)&&Number.isFinite(s.wall)&&Number.isFinite(s.sticks)&&Array.isArray(s.dora)&&s.dora.every(p=>tile.test(p)));
   assert(s.hand?.tiles?.length===13&&s.hand.tiles.every(p=>tile.test(p))&&tile.test(s.hand.draw)&&Array.isArray(s.hand.melds)&&s.hand.melds.length===0);
   assert(Array.isArray(s.seats)&&s.seats.length===4&&new Set(s.seats.map(x=>x.wind)).size===4);
   for(const x of s.seats)assert('東南西北'.includes(x.wind)&&Number.isFinite(x.score)&&Array.isArray(x.river)&&x.river.every(p=>discard.test(p))&&Array.isArray(x.melds)&&x.melds.every(m=>typeof m==='string'&&/^[mpsz][0-9+\-=]+$/.test(m))&&typeof x.riichi==='boolean');
   assert(Array.isArray(c.legal)&&c.legal.every(k=>typeof k==='string'&&/^d(?:[mps][0-9]|z[1-7])_?$/.test(k)));
   for(const r of [c.selected,c.alternative])assert(r&&c.legal.includes(r.key)&&Number.isInteger(r.shanten)&&Number.isInteger(r.total)&&r.total>=0&&Array.isArray(r.safeAgainst)&&r.safeAgainst.every(w=>'東南西北'.includes(w))&&(r.prob===undefined||Number.isFinite(r.prob)&&r.prob>=0&&r.prob<=1));
   assert(c.selected.key.slice(1,3)!==c.alternative.key.slice(1,3)&&Number.isFinite(c.selected.prob));
 }
 return d.cases;
}
export function mergeDeck(storage,raw){
 const old=readDeck(storage.getItem(DECK_KEY)),added=readDeck(raw);
 const byId=new Map(old.map(c=>[c.id,c]));
 for(const c of added){if(byId.has(c.id)){if(JSON.stringify(byId.get(c.id))!==JSON.stringify(c))throw Error('同じ問題IDに異なる内容があります');}else byId.set(c.id,c);}
 const cases=[...byId.values()];assert(cases.length<=10000);
 storage.setItem(DECK_KEY,JSON.stringify({version:1,cases}));
 return cases;
}
