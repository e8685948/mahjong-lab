// Short synthesized cues. The audio context is unlocked only by a user gesture.
let ctx,enabled=false;
export function enableSound(on){
  enabled=on;
  if(!on)return;
  try{
    ctx??=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
  }catch{enabled=false;}
}
const melodies={
  draw:[650],discard:[970,520],chi:[620,880],pon:[740,530],kan:[520,740,988],
  riichi:[587,880,1175],ron:[440,554,659,880],tsumo:[523,659,784,1047]
};
export function sound(kind){
  if(!enabled||ctx?.state!=='running'||!Object.hasOwn(melodies,kind))return;
  const click=kind==='draw'||kind==='discard';
  try{
    melodies[kind].forEach((hz,i)=>{
      const t=ctx.currentTime+i*(click ? .013 : .085),duration=click ? .047 : .29;
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type=click?'triangle':'sine';
      osc.frequency.setValueAtTime(hz,t);
      if(click)osc.frequency.exponentialRampToValueAtTime(hz*.42,t+duration);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(kind==='draw' ? .055 : .11,t+.003);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start(t);osc.stop(t+duration+.01);
    });
  }catch{/* Audio availability never blocks play. */}
}
