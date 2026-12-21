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
