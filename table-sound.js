// Only user gestures unlock audio. Buffer the recordings once per page.
let ctx,enabled=false,generation=0,shuffleId=0,shuffle;
const levels={shuffle:.32,discard:.55,chi:.64,pon:.48,kan:.56,riichi:.73,ron:.57,tsumo:.66};
const clips=new Map(),active=new Set();

function load(kind){
  if(!clips.has(kind)){
    const url=new URL('./assets/audio/'+kind+'.mp3',import.meta.url);
    clips.set(kind,fetch(url).then(response=>{
      if(!response.ok)throw Error('Audio unavailable');
      return response.arrayBuffer();
    }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{
      clips.delete(kind);
      return null;
    }));
  }
  return clips.get(kind);
}
export function stopSounds(){
  generation++;
  for(const source of active)source.stop();
  active.clear();shuffle=null;
}
export function enableSound(on){
  enabled=on;
  if(!on){stopSounds();return;}
  try{
    ctx??=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
    for(const kind of Object.keys(levels))load(kind);
  }catch{enabled=false;}
}

function fadeShuffle(){
  shuffleId++;
  if(!shuffle)return;
  const {source,gain}=shuffle,t=ctx.currentTime;
  shuffle=null;
  gain.cancelScheduledValues(t);
  gain.setTargetAtTime(0,t,.035);
  source.stop(t+.16);
}

// Drawing a tile is distinct from declaring a self-drawn win.
function drawClick(){
  const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
  osc.type='triangle';
  osc.frequency.setValueAtTime(650,t);
  osc.frequency.exponentialRampToValueAtTime(273,t+.047);
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(.04,t+.003);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.047);
  osc.connect(gain);gain.connect(ctx.destination);
  osc.start(t);osc.stop(t+.057);
}
export async function sound(kind){
  if(!enabled||!ctx)return;
  try{
    if(kind==='draw'){
      if(ctx.state==='running')drawClick();
      return;
    }
    if(!Object.hasOwn(levels,kind))return;
    fadeShuffle();
    const token=generation,id=shuffleId,requested=performance.now();
    const buffer=await load(kind);
    if(!enabled||token!==generation||ctx.state!=='running')return;
    if(kind==='shuffle'&&id!==shuffleId)return;
    // Late network responses should not announce a previous turn.
    if(performance.now()-requested>(kind==='discard'?220:850))return;
    if(!buffer){if(kind==='discard')drawClick();return;}
    const source=ctx.createBufferSource(),volume=ctx.createGain(),gain=volume.gain;
    source.buffer=buffer;
    gain.value=levels[kind];
    source.connect(volume);volume.connect(ctx.destination);
    if(kind==='shuffle'){
      shuffle={source,gain};
      gain.setValueAtTime(levels.shuffle,ctx.currentTime+1.6);
      gain.linearRampToValueAtTime(0,ctx.currentTime+2.2);
    }
    source.onended=()=>{
      active.delete(source);
      if(shuffle?.source===source)shuffle=null;
      source.disconnect();volume.disconnect();
    };
    source.start(0,0,kind==='shuffle'?2.2:buffer.duration);
    active.add(source);
  }catch{/* Sound must never interrupt a turn. */}
}
