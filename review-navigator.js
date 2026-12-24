// Navigation uses the existing review rubric; unavailable scores are never
// interpreted as mistakes (including forced choices / probability-free AI).
export const REVIEW_FILTERS=[
  ['all','すべて'],['different','AIと違う手'],['bad','悪手'],['star','お気に入り']
];
export function reviewStatus(grade){
  return !grade?'unknown':grade.match?'match':grade.bad===true?'bad':'different';
}
export function reviewNavigation(moments,grades,ptr,stars=[],filter='all'){
  const rounds=[], groups={all:[],different:[],bad:[],star:[]}, saved=new Set(stars);
  let current=null;
  moments.forEach((frame,i)=>{
    const s=frame?.snapshot,label=(s?.round||'局不明')+' '+(s?.honba??0)+'本場';
    if(rounds.at(-1)?.label!==label)rounds.push({label,start:i,indices:[]});
    const round=rounds.at(-1);round.indices.push(i);
    if(i===ptr)current=round;
    const status=reviewStatus(grades.get(i));
    groups.all.push(i);
    if(status==='bad'||status==='different')groups.different.push(i);
    if(status==='bad')groups.bad.push(i);
    if(saved.has(i))groups.star.push(i);
  });
  const hits=groups[filter]||groups.all, included=new Set(hits);
  // Next-different stops at the last item; next-bad cycles through every mistake.
  const forward=Object.fromEntries(Object.entries(groups).map(([key,list])=>[key,list.find(i=>i>ptr)]));
  forward.bad=forward.bad??groups.bad[0];
  const progress=Object.fromEntries(Object.entries(groups).map(([key,list])=>[key,{current:list.filter(i=>i<=ptr).length,total:list.length}]));
  return {rounds,current,groups,hits,forward,progress,
    visible:(current?.indices||[]).filter(i=>included.has(i)||i===ptr),
    previous:[...hits].reverse().find(i=>i<ptr)??hits.at(-1),
    next:hits.find(i=>i>ptr)??hits[0]
  };
}


// Review always uses the single-column 3D presentation. Saved live settings
// remain untouched so returning to an active match restores its own mode.
export function tablePresentation({review=false,tilt=false,playing=false,layoutPreference=null,autoWide=false,landscape=false}={}){
  const wide=!review&&playing&&(layoutPreference?layoutPreference==='wide':autoWide);
  return {tilt:review||tilt,wide,rotated:wide&&!landscape};
}


// Distinguish the physical red tile and the separate drawn tile. A recorded
// hand discard marks one identical copy, never the draw or every duplicate.
export function reviewDiscardIndex(hand,key){
  const picked=/^[dr]((?:[mps][0-9]|z[1-7]))(_?)$/.exec(key??'');
  if(!picked||!Array.isArray(hand?.tiles))return -1;
  return picked[2]?hand.draw===picked[1]?hand.tiles.length:-1:hand.tiles.indexOf(picked[1]);
}
