const speeds=Object.freeze({fast:40,normal:400,slow:1100});
export const cpuSpeed=value=>Object.hasOwn(speeds,value)?value:'normal';
export const cpuDelay=value=>speeds[cpuSpeed(value)];

// Apply the pause after all replies are in, so background model work cannot mask it.
export function paceCpuDiscards(game,speed,{
  wait=(fn,ms)=>setTimeout(fn,ms),
  isCpu=id=>id>0,
  cancelled=()=>false
}={}) {
  const original=game.dapai.bind(game);
  game.dapai=(...args)=>{
    if(cancelled())return;
    const {player_id,lunban}=game.model;
    if(!isCpu(player_id[lunban]))return original(...args);
    return wait(()=>{if(!cancelled())original(...args);},cpuDelay(typeof speed==='function'?speed():speed));
  };
  return game;
}
