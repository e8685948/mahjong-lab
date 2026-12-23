const labels=Object.freeze({miai:'Miai',epsilon:'Epsilon-Prism',pxr:'pxr',denno:'電脳麻将 AI',efficiency:'電脳・受け入れ',pressure:'電脳・押し引き',off:'なし'});
export const assistantIds=Object.freeze(Object.keys(labels));
export const assistantId=id=>Object.hasOwn(labels,id)?id:'miai';
export const assistantLabel=id=>labels[assistantId(id)];
export const reportsProbabilities=id=>assistantId(id)==='miai';

// The pxr player adapter can simulate choosing riichi in its own model state.
// For advisory use ask only about ordinary discards; a recommendation must
// never inject a declaration into the human's game or the assistant history.
export async function pxrRecommendation(client,events,legal,seat=0){
  const options=legal.filter(a=>a.kind==='dahai');
  const result=await client.feed(seat,events,options);
  if(Number.isInteger(result?.legalIndex)&&options[result.legalIndex])
    return {recommendationKey:options[result.legalIndex].key};
  return null;
}
export function dennoRecommendation(player,msg,legal){
  player.action(msg);
  if(!legal.some(a=>a.kind==='dahai'))return null;
  const discard=player.select_dapai();
  if(typeof discard!=='string')return null;
  const physical=discard.replace(/\*$/,'');
  const selected=(discard.endsWith('*')&&legal.find(a=>a.kind==='reach'&&a.p===physical))||
    legal.find(a=>a.kind==='dahai'&&a.p===physical);
  return selected?{recommendationKey:selected.key}:null;
}

export const isDenno=id=>['denno','efficiency','pressure'].includes(id);
export function dennoPlayer(id){
  return id==='denno'?new DennoPlayer():new globalThis.ClassicPlayers[id]();
}
