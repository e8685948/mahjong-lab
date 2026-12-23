// A saved friend's perspective and the main recording belong to one match.
export const matchId=id=>String(id).replace(/-seat-[123]$/,'');
export function reviewStart(entry){
  const iso=matchId(entry.id).replace(/T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z$/,'T$1:$2:$3.$4Z');
  const start=/^\d{4}-\d\d-\d\dT/.test(iso)?Date.parse(iso):NaN;
  return Number.isFinite(start)?start:entry.finishedAt;
}
const pad=n=>String(n).padStart(2,'0');
export function reviewDay(entry){
  const d=new Date(reviewStart(entry));
  return Number.isNaN(d.getTime())?'unknown':[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
}
export function historyList(entries,day,selected){
  const sorted=[...entries].sort((a,b)=>(reviewStart(b)||0)-(reviewStart(a)||0));
  const days=new Map();
  for(const e of sorted){
    const key=reviewDay(e);
    days.set(key,(days.get(key)||0)+1);
  }
  const target=sorted.find(e=>e.id===selected);
  if(day&&target)day=reviewDay(target);
  if(!days.has(day))day='';
  const visible=day?sorted.filter(e=>reviewDay(e)===day):sorted;
  return {days,day,visible,entry:target||visible[0]};
}
export function belongsToMatch(key,id){
  try{
    const parts=JSON.parse(key);
    return Array.isArray(parts)&&matchId(parts[0])===matchId(id);
  }catch{return false;}
}
