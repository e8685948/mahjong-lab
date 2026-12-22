// Only the seat and the slot travel over the wire, never the hidden face.
export const ADVANCE_MS=155;
export function discardSlot(hand,discard,preferred){
  if(!Array.isArray(hand?.tiles)||typeof discard!=='string')return -1;
  const face=discard.slice(0,2);
  if(discard.includes('_'))return hand.draw===face?hand.tiles.length:-1;
  return Number.isInteger(preferred)&&hand.tiles[preferred]===face?preferred:hand.tiles.indexOf(face);
}
export function advanceRack(piece,now){
  if(piece.type!=='rack'||!Number.isFinite(piece.advanceAt))return false;
  const elapsed=Math.max(0,now-piece.advanceAt);
  const fraction=Math.min(1,elapsed/(ADVANCE_MS*.8));
  const distance=.69*(1-(1-fraction)**2);
  piece.x+=Math.sin(piece.angle)*distance;
  piece.y-=Math.cos(piece.angle)*distance;
  return fraction<1;
}
