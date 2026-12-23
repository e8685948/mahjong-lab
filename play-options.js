const cpuNames={miai:'Miai',strong:'CPU 強め',standard:'CPU 標準',defensive:'CPU 守備型',denno:'電脳麻将 AI',efficiency:'電脳・受け入れ',pressure:'電脳・押し引き',epsilon:'Epsilon-Prism',pxr:'pxr',friend:'友人（招待）'};
export const cpuTypes=Object.keys(cpuNames);
export const cpuType=value=>cpuTypes.includes(value)?value:'miai';
export const cpuLabel=value=>cpuNames[cpuType(value)];
export function cpuSeatLabel(cpu,seat){
  const id=cpuType(cpu);
  return id==='miai'&&Number.isInteger(seat)&&seat>=1&&seat<=3?'Miai '+seat:cpuLabel(id);
}
// These two switches apply only to the current hand, not to saved preferences.
export const ROUND_AUTO_DEFAULTS=Object.freeze({sort:true,noCalls:false});
export const afterRiichi=snapshot=>Boolean(snapshot?.seats?.[0]?.riichi);
export function showDiscardHints(snapshot,{enabled=true,friends=false,pending=true}={}){
  return Boolean(snapshot&&enabled&&!friends&&pending&&!afterRiichi(snapshot));
}
// Room slots stay attached to their connections; player IDs are redrawn per game.
export function seatOpponents(types,random=Math.random){
  const order=types.map((type,i)=>({type,slot:i+1}));
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
}
export function resultsByRoomSlot(seating,{defen,rank}){
  const scores=[defen[0]],ranks=[rank[0]];
  seating.forEach(({slot},i)=>{scores[slot]=defen[i+1];ranks[slot]=rank[i+1];});
  return {defen:scores,rank:ranks};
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
export function reactionsAfterRon(legal,priority){
  if(priority==null||!legal.some(a=>['chi','pon','daiminkan','hora'].includes(a.kind))||
    legal.some(a=>!['chi','pon','daiminkan','hora','pass'].includes(a.kind)))return legal;
  return legal.filter(a=>a.kind==='pass'||priority&&a.kind==='hora');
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
