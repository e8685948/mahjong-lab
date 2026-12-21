const cpuNames={miai:'Miai',strong:'CPU 強め',standard:'CPU 標準',denno:'電脳麻将 AI'};
export const cpuTypes=Object.keys(cpuNames);
export const cpuType=value=>cpuTypes.includes(value)?value:'miai';
export const cpuLabel=value=>cpuNames[cpuType(value)];

export function humanOptions(legal, {calls=true}={}) {
  return calls?legal:legal.filter(a=>!['chi','pon','daiminkan'].includes(a.kind));
}
export function automaticAction(legal,{win=false,tsumogiri=false}={}) {
  const winAction=legal.find(a=>a.kind==='hora');
  if(winAction)return win?winAction:null;
  const only=legal.length===1?legal[0]:null;
  if(only?.kind==='pass')return only;
  return tsumogiri?legal.find(a=>a.kind==='dahai'&&a.p.endsWith('_'))??null:null;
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
