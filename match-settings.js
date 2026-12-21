import { handParts } from './game-adapter.js';

const formats={
  east:Object.freeze({id:'east',label:'東風戦',winds:1,eastOnly:true}),
  south:Object.freeze({id:'south',label:'半荘戦',winds:2,eastOnly:false})
};
export function matchFormat(value){return value==='south'?formats.south:formats.east;}
export function matchRules(format){return Majiang.rule({'場数':format.winds,'延長戦方式':0});}

// These are rendering snapshots from the local table, never inputs to Miai.
export function openingHands(model) {
  return model?.shoupai?.length===4?model.shoupai.map(h=>handParts(h).tiles):[];
}
export function opponentHands(model, opening, me) {
  if(!model?.shoupai||model.shoupai.length!==4||!Number.isInteger(me))return [];
  return [1,2,3].map(n=>{
    const l=(me+n)%4;
    return {wind:'東南西北'[l],id:model.player_id[l],opening:[...(opening[l]||[])],hand:handParts(model.shoupai[l])};
  });
}
