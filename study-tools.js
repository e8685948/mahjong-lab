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
