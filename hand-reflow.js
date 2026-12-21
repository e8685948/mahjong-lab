export const handFace=tile=>typeof tile==='string'?tile.replace(/_$/,''):null;
export function handDiscardPlan(hand,choice,preferred){
  if(!['dahai','reach'].includes(choice?.kind)||typeof choice?.p!=='string'||choice.p.endsWith('_')||
    !Array.isArray(hand?.tiles))return null;
  const p=handFace(choice.p);
  const at=Number.isInteger(preferred)&&preferred>=0&&preferred<hand.tiles.length&&handFace(hand.tiles[preferred])===p?
    preferred:hand.tiles.findIndex(x=>handFace(x)===p);
  if(at<0)return null;
  const faces=hand.draw?[...hand.tiles,hand.draw]:[...hand.tiles];
  return faces.map((tile,index)=>({face:handFace(tile),index})).filter(x=>x.index!==at);
}
export function handReflowTargets(plan,result){
  if(!Array.isArray(result)||plan.length!==result.length)return null;
  const lookup=new Map();
  result.forEach((p,i)=>{
    const face=handFace(p);
    if(!lookup.has(face))lookup.set(face,[]);
    lookup.get(face).push(i);
  });
  const targets=plan.map(({face})=>lookup.get(face)?.shift());
  return targets.every(Number.isInteger)?targets:null;
}
