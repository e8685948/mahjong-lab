const speeds=Object.freeze({fast:40,normal:400,slow:1100});
export const cpuSpeed=value=>Object.hasOwn(speeds,value)?value:'normal';
export const cpuDelay=value=>speeds[cpuSpeed(value)];

export function paceCpu(player,speed,{
  now=()=>performance.now(),
  wait=(fn,ms)=>setTimeout(fn,ms),
  cancelled=()=>false
}={}) {
  const original=player.action.bind(player);
  player.action=(message,reply)=>{
    if(!reply)return original(message);
    const started=now();
    return original(message,response=>{
      // Engine-independent: delay legal discards, not reactions, housekeeping, or human actions.
      const ms=typeof response?.dapai==='string'?cpuDelay(speed)-(now()-started):0;
      if(ms>0&&!cancelled())return wait(()=>reply(cancelled()?{}:response),ms);
      return reply(cancelled()?{}:response);
    });
  };
  return player;
}
