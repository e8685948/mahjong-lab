// The bundled four-player Mikiri catalog accepts these session IDs.
// Legacy selections and recorded analyses used B.
export const miaiTypes=Object.freeze(['A','B','C','H']);
export const miaiType=value=>miaiTypes.includes(value)?value:'B';
export const botOf=value=>miaiType(/^miai-([ABCH])$/.exec(value)?.[1]);
export const engineOf=value=>/^miai-[ABCH]$/.test(value)?'miai':value;
export const miaiOption=bot=>miaiType(bot)==='B'?'miai':'miai-'+miaiType(bot);
export function sessionBots(seating,opponents,assistantBot){
  return [miaiType(assistantBot),...seating.map(({slot,type})=>
    type==='friend'?miaiType(assistantBot):miaiType(opponents?.[slot-1]))];
}
export function analysisKey(id,engine,bot){
  return JSON.stringify([id,engine==='miai'?miaiOption(bot):engine]);
}
