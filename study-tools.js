const titles=['平面の牌効率','押し引き','鳴き・見送り','立直・ダマ','オーラス・延長','対立直'];
export function trainingReport(entry,grades,advice){
  const groups=titles.map(title=>({title,total:0,hits:0,misses:[]}));
  const ranking=[];
  for(const [i,g] of grades){
    const f=entry.moments[i],s=f.snapshot,others=s.seats.slice(1);
    const riichi=others.some(x=>x.riichi);
    const pressure=riichi||others.some(x=>x.melds?.filter(m=>/[-+=]/.test(m)).length>=2);
    const discard=/^[dr][mpsz]/.test(f.key),options=advice(i)||[];
    const reach=discard&&(f.canReach??(f.key.startsWith('r')||[...options,...(f.advice||[])].some(a=>a.key?.startsWith('r'))));
    const round='東南西北'.indexOf(s.round?.[0])*4+Number(s.round?.[1]);
    const call=f.canCall??/^(chi|pon|daiminkan|pass)/.test(f.key);
    const flags=[discard&&!pressure&&!reach,discard&&pressure,call,reach,round>=(entry.format==='south'?8:4),riichi];
    flags.forEach((ok,n)=>{
      if(!ok)return;
      const group=groups[n];group.total++;
      if(g.match)group.hits++;else group.misses.push(i);
    });
    if(g.bad){
      const best=options.filter(a=>Number.isFinite(a.prob)).sort((a,b)=>b.prob-a.prob)[0];
      ranking.push({i,points:g.points,outside:g.outside,best:best?.label||'—'});
    }
  }
  return {groups,ranking:ranking.sort((a,b)=>a.points-b.points||a.i-b.i)};
}

// One snapshot of a match per bookmark set, independent of recent history.
export const bookmarks=new Map();
let db;
export async function loadBookmarks(){
  const open=indexedDB.open('mahjonglab-bookmarks',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('games',{keyPath:'id'});
  db=await result(open);
  const rows=await result(db.transaction('games').objectStore('games').getAll());
  for(const row of rows)bookmarks.set(row.id,row);
}
function result(request){
  return new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export async function saveBookmarks(entry,indices,temporary=false){
  const id=entry.id,row={id,entry,indices};
  if(temporary){
    if(indices.length)bookmarks.set(id,row);else bookmarks.delete(id);
    return;
  }
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');
  if(indices.length)store.put(row);else store.delete(id);
  await new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  if(indices.length)bookmarks.set(id,row);else bookmarks.delete(id);
}

export async function removeBookmarks(id){
  if(!db)return;
  const ids=[id,...[1,2,3].map(offset=>id+'-seat-'+offset)];
  const tx=db.transaction('games','readwrite'),store=tx.objectStore('games');
  for(const key of ids)store.delete(key);
  await new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  for(const key of ids)bookmarks.delete(key);
}

const el=id=>document.getElementById(id);
function position(entry,i){
  const s=entry.moments[i].snapshot;
  return s.round+' '+s.honba+'本場 · '+(s.seats[0].river.length+1)+'巡目 · #'+(i+1);
}
function button(text,action){
  const b=document.createElement('button');b.type='button';b.textContent=text;
  b.onclick=action;return b;
}
let panel='';
export function renderTools({entry,ptr,summary,data,jump,retry,blocked,refresh,temporary}){
  const {groups,ranking}=trainingReport(entry,summary.grades,data.forIndex);
  const saved=bookmarks.get(entry.id)?.indices||[],star=el('study-star'),note=el('study-note');
  const favorites=[...bookmarks.values()].reverse().flatMap(x=>x.indices.map(i=>({entry:x.entry,i})));
  const active=saved.includes(ptr);
  star.textContent=active?(temporary?'★ 仮保存':'★ 保存済み'):'☆ お気に入り';
  star.setAttribute('aria-pressed',String(active));star.disabled=!db;
  star.onclick=async()=>{
    star.disabled=true;
    try{
      await saveBookmarks(entry,active?saved.filter(i=>i!==ptr):[ptr,...saved],temporary);
      refresh();
    }catch{star.disabled=false;note.textContent='保存できなかったよ。ブラウザの空き容量を確認してね。';}
  };
  const f=entry.moments[ptr];
  const reason=temporary?'牌譜とお気に入りは、対局を最後まで終えると保存されます。':entry.friends?'友人卓は相手の手牌が非公開のため打ち直し対象外。':
    !entry.finished||!entry.paipu?'打ち直しは終了した一人対局で使えるよ。':
    blocked?'対局や解析が終わると打ち直せるよ。':
    f.snapshot.seats[0].riichi?'自分の立直前の判断を選んでね。':'';
  note.textContent=reason||('CPU標準とこの局だけ練習 · 成績対象外'+(entry.walls?'':' · 未記録の山はランダム'));
  if(!db)note.textContent+=' お気に入り保存は利用できません。';
  const play=el('study-retry');play.disabled=!!reason;
  play.onclick=()=>retry(entry,ptr);
  const body=el('study-list'),tabs=el('study-tabs');
  const names=['悪手ランキング '+ranking.length,'判断別一致率','★ 保存局面 '+favorites.length];
  function select(n){
    panel=panel===n?'':n;
    renderTools({entry,ptr,summary,data,jump,retry,blocked,refresh,temporary});
    tabs.children[n].focus({preventScroll:true});
  }
  tabs.replaceChildren(...names.map((name,n)=>{
    const b=button(name,()=>select(n));b.setAttribute('aria-expanded',String(panel===n));return b;
  }));
  body.replaceChildren();body.hidden=panel==='';
  const go=(x,i)=>{panel='';jump(x.id,i);};
  if(panel===0){
    body.textContent=!summary.scored?'Miaiで解析すると、悪手判定の局面を確認できます。':
      ranking.length?'点数が低い順 · タップでその判断へ':'この解析で悪手と判定された判断はありません。';
    ranking.forEach(({i,points,outside,best},n)=>{
      body.append(button((n+1)+'位  '+position(entry,i)+'  '+(outside?'候補外':points.toFixed(1)+'点')+'\n'+entry.moments[i].chosen+' → '+best,()=>go(entry,i)));
    });
  }else if(panel===1){
    body.textContent=(summary.checked?'':'AIの解析後に表示。')+'一致数 / 採点数（重複あり）。押し引きは相手が立直または2副露以上の打牌。タップで次の不一致へ。';
    for(const g of groups){
      const b=button(g.title+'　'+(g.total?Math.round(g.hits/g.total*100)+'%　'+g.hits+'/'+g.total:'—'),
        ()=>go(entry,g.misses.find(i=>i>ptr)??g.misses[0]));
      b.disabled=!g.misses.length;body.append(b);
    }
  }else if(panel===2){
    body.textContent=favorites.length?'この端末の保存局面 · ★ 保存済みで解除':'見直したい判断で「☆ お気に入り」をタップ。';
    for(const {entry:x,i} of favorites)body.append(button(x.label+'\n'+position(x,i)+'　'+x.moments[i].chosen,()=>go(x,i)));
  }
}
