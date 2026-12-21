const cpuNames={miai:'Miai',strong:'CPU 強め',standard:'CPU 標準',defensive:'CPU 守備型',denno:'電脳麻将 AI',pxr:'pxr',friend:'友人（招待）'};
export const cpuTypes=Object.keys(cpuNames);
export const cpuType=value=>cpuTypes.includes(value)?value:'miai';
export const cpuLabel=value=>cpuNames[cpuType(value)];
export function cpuSeatLabel(cpu,seat){
  const id=cpuType(cpu);
  return id==='miai'&&Number.isInteger(seat)&&seat>=1&&seat<=3?'Miai '+seat:cpuLabel(id);
}
export const afterRiichi=snapshot=>Boolean(snapshot?.seats?.[0]?.riichi);
export function showDiscardHints(snapshot,{enabled=true,friends=false,pending=true,tableOnly=false}={}){
  return Boolean(snapshot&&enabled&&!friends&&pending&&!tableOnly&&!afterRiichi(snapshot));
}
const isTsumogiri=a=>a.kind==='dahai'&&a.p?.endsWith('_');


export function normalizeCallSwitch(options){
  // Migrate old preferences (「鳴き」 ON) to the new inverted switch.
  return typeof options?.noCalls==='boolean'?options.noCalls:options?.calls===false;
}

export function humanOptions(legal, options, locked=false) {
  if(locked)return legal.filter(a=>a.kind==='hora'||a.kind==='pass'||isTsumogiri(a));
  return normalizeCallSwitch(options)?legal.filter(a=>!['chi','pon','daiminkan'].includes(a.kind)):legal;
}
export function automaticAction(legal,{win=false,tsumogiri=false,locked=false}={}) {
  const winAction=legal.find(a=>a.kind==='hora');
  if(winAction)return win?winAction:null;
  const only=legal.length===1?legal[0]:null;
  if(only?.kind==='pass')return only;
  return tsumogiri||locked?legal.find(isTsumogiri)??null:null;
}
// Stable multiset reconciliation, including duplicate, drawn and red tiles.
export function keepTileOrder(old,tiles) {
  const remaining=[...tiles], out=[];
  for(const tile of old) {
    const i=remaining.indexOf(tile);
    if(i!==-1){out.push(tile);remaining.splice(i,1);}
  }
  return out.concat(remaining);
}
