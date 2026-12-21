import { handParts } from './game-adapter.js?v=0.7.0';

const formats={
  east:Object.freeze({id:'east',label:'東風戦',winds:1,eastOnly:true}),
  south:Object.freeze({id:'south',label:'半荘戦',winds:2,eastOnly:false})
};
export function matchFormat(value){return value==='south'?formats.south:formats.east;}
import { ruleIds, ruleNames } from './rule-ids.js';
export function rulePreset(id){return ruleIds.includes(id)?id:'lab';}
export function ruleLabel(id){return ruleNames[rulePreset(id)];}
export function competitionPreset(id){return id==='saikouisen'||id==='jpml';}
export function matchRules(format,preset) {
  const id=rulePreset(preset);
  const common={'場数':format.winds,'延長戦方式':id==='lab'?0:2};
  if(competitionPreset(id)){
    const saiko=id==='saikouisen';
    return Majiang.rule({...common,'競技ルール':id,'配給原点':30000,'赤牌':{m:0,p:0,s:0},'延長戦方式':0,
      '最大同時和了数':1,'途中流局あり':false,'流し満貫あり':false,'ノーテン罰あり':true,
      '連荘方式':2,'トビ終了あり':false,'オーラス止めあり':false,'ツモ番なしリーチあり':true,
      'リーチ後暗槓許可レベル':1,'一発あり':saiko,'裏ドラあり':saiko,'カンドラあり':saiko,'カン裏あり':saiko,
      'カンドラ後乗せ':false,'ダブル役満あり':false,'役満の複合あり':true,'数え役満あり':!saiko,
      '役満パオあり':!saiko,'切り上げ満貫あり':saiko,'連風牌は2符':true});
  }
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
