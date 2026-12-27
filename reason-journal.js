const key='mahjong-lab.reason-journal.v1',limit=100;
export function readJournal(){
  try{
    const data=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(data)?data.filter(r=>r&&typeof r.group==='string'&&r.snapshot?.hand).slice(-limit):[];
  }catch{return [];}
}
export function removeCases(id){
  try{
    if(id===undefined)localStorage.removeItem(key);
    else{
      const all=readJournal(),keep=all.filter(r=>r.id!==id);
      if(keep.length!==all.length)localStorage.setItem(key,JSON.stringify(keep));
    }
    return true;
  }catch{return false;}
}
export function recordCase(id,s,model,summary,rule){
  if(!id||!summary?.unresolved||!summary.job)return;
  const {a,b}=summary.job;
  const {tiles,draw,melds}=s.hand;
  const seats=s.seats.map(({wind,score,river,melds,riichi,passed})=>({wind,score,river,melds,riichi,passed}));
  const group=seats.slice(1).some(t=>t.riichi)?'対立直':
    a.shanten!==b.shanten?'向聴戻し':a.shanten===0?'聴牌':
    ['','一向聴','二向聴'][a.shanten]||'三向聴以上';
  const snapshot={round:s.round,honba:s.honba,sticks:s.sticks,wall:s.wall,dora:s.dora,hand:{tiles,draw,melds},seats};
  const item={id,model,rule:typeof rule==='string'?rule:undefined,group,snapshot,best:a.key,other:b.key};
  const all=readJournal();
  if(all.some(r=>JSON.stringify(r)===JSON.stringify(item)))return;
  try{localStorage.setItem(key,JSON.stringify([...all,item].slice(-limit)));return true;}
  catch{return false;}
}
