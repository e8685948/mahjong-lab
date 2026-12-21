const labels={chi:'チー',pon:'ポン',kan:'カン',riichi:'立直'};
const isSeat=n=>Number.isInteger(n)&&n>=0&&n<4;
export function publicDeclaration(cue){
  return isSeat(cue?.seat)&&Object.hasOwn(labels,cue?.kind)?{seat:cue.seat,kind:cue.kind}:null;
}
export const declarationLabel=kind=>labels[kind]??'';
export function seatDeclaration(event,viewer){
  if(!isSeat(viewer))return null;
  let from,kind;
  if(event?.gang){from=event.gang.l;kind='kan';}
  else if(event?.fulou){
    from=event.fulou.l;
    const ranks=String(event.fulou.m??'').match(/\d/g)?.map(x=>x==='0'?'5':x)??[];
    if(ranks.length!==3&&ranks.length!==4)return null;
    kind=ranks.length===4?'kan':new Set(ranks).size===1?'pon':'chi';
  }else if(event?.dapai&&typeof event.dapai.p==='string'&&event.dapai.p.endsWith('*')){
    from=event.dapai.l;kind='riichi';
  }else return null;
  return isSeat(from)?{seat:(from-viewer+4)%4,kind}:null;
}
