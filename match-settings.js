import { handParts } from './game-adapter.js?v=0.5.0';

const formats={
  east:Object.freeze({id:'east',label:'東風戦',winds:1,eastOnly:true}),
  south:Object.freeze({id:'south',label:'半荘戦',winds:2,eastOnly:false})
};
export function matchFormat(value){return value==='south'?formats.south:formats.east;}
export function rulePreset(id){return id==='tenhou'?'tenhou':id==='soul'?'soul':'lab';}
export function ruleLabel(id){return ({tenhou:'天鳳',soul:'雀魂',lab:'従来ルール'})[rulePreset(id)];}
export function matchRules(format,preset) {
  const id=rulePreset(preset);
  const common={'場数':format.winds,'延長戦方式':id==='lab'?0:2};
  return Majiang.rule({...common,...(id==='lab'?{}:{
    '最大同時和了数':id==='soul'?3:2,
    'ダブル役満あり':id==='soul',
    '順位点':id==='tenhou'?['20.0','10.0','-10.0','-20.0']:['0.0','0.0','0.0','0.0']
  })});
}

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
