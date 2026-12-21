// Screen seats, in play order: bottom (you), right, top, left.
export const SEAT_ROTATIONS=Object.freeze([0,-90,180,90]);

// Never return opponents' tile identities to the concealed render path.
export function opponentRack(opponent, {show=false,view='current',publicMelds=[]}={}){
  const opening=show&&view==='opening'&&opponent?.opening?.length===13;
  const hand=opponent?.hand, faces=opening?opponent.opening:(hand?.tiles??[]);
  const melds=opening?[]:(hand?.melds??publicMelds);
  const concealed=opening?13:(hand?.tiles?.length??Math.max(1,13-3*melds.length));
  return {
    tiles:show&&hand?[...faces]:Array(concealed).fill(null),
    draw:!opening&&hand?.draw?{face:show?hand.draw:null}:null,
    melds:[...melds]
  };
}

// Older recordings only stored seat winds and the round label. A player
// retains the original dealer marker even when the current East seat changes.
export function isStartingSeat(seat,round){
  if(typeof seat?.starter==='boolean')return seat.starter;
  const match=/^[東南西北]([1-4])局$/.exec(round??'');
  return Boolean(match&&seat?.wind==='東南西北'[(5-Number(match[1]))%4]);
}
