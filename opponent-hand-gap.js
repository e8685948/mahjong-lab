// Transient display geometry only. Do not store or send the concealed hand.
export const OPPONENT_GAP_MS=500;
export const OPPONENT_SLIDE_MS=360;
const LEGACY_SLIDE_MS=540, LEGACY_SETTLE_MS=OPPONENT_GAP_MS+LEGACY_SLIDE_MS;
const SETTLE_MS=OPPONENT_GAP_MS+OPPONENT_SLIDE_MS;
// Keep both legacy wire fields for older guests. The optional slideMs only
// changes the receiver's animation duration; there are no tile identities.
export function gapEnd(gap,motion=true){
  return motion||!Number.isFinite(gap?.slidesAt)?gap?.expiresAt:gap.slidesAt;
}
export function gapFraction(gap,now){
  if(!Number.isFinite(gap?.expiresAt))return 1;
  if(now>=gap.expiresAt)return 0;
  if(!Number.isFinite(gap.slidesAt)||now<=gap.slidesAt)return 1;
  const t=(now-gap.slidesAt)/(gap.expiresAt-gap.slidesAt);
  return 1-t*t*(3-2*t);
}
const validTile=/^(?:[mps][0-9]|z[1-7])\*?$/;
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export function gapFromDiscard(before,p){
  // The underscore is the separately drawn tile; removing it makes no gap.
  if(typeof p!=='string'||!validTile.test(p)||!Array.isArray(before?.tiles))return null;
  const size=before.tiles.length;
  if(!int(size,1,14))return null;
  const index=before.tiles.findIndex(x=>x===p.slice(0,2));
  return index<0?null:{index,size};
}
export function validWireGap(g){
  return Boolean(g&&int(g.size,1,14)&&int(g.index,0,g.size-1)&&
    Number.isSafeInteger(g.id)&&g.id>0&&int(g.remainingMs,1,OPPONENT_GAP_MS)&&
    (g.settleMs===undefined?g.slideMs===undefined:
      int(g.settleMs,1,LEGACY_SETTLE_MS)&&g.remainingMs===Math.max(1,g.settleMs-LEGACY_SLIDE_MS)&&
      (g.slideMs===undefined||(g.slideMs===OPPONENT_SLIDE_MS&&g.settleMs>LEGACY_SLIDE_MS-g.slideMs))));
}
export function captureOpponentGaps(game,readHand,now=()=>performance.now()){
  const active=new Map();
  let seq=0;
  const clear=wind=>active.delete(game.model.player_id[wind]);
  const old={};
  for(const method of ['qipai','zimo','gangzimo','fulou','gang','dapai']){
    if(typeof game[method]!=='function')continue;
    old[method]=game[method];
    game[method]=function(...args){
      const m=game.model, wind=m.lunban;
      if(method==='qipai')active.clear();
      else if(method==='zimo')clear((wind+1)%4);
      else if(method==='gang'||method==='gangzimo')clear(wind);
      else if(method==='fulou'){
        const source=typeof args[0]==='string'?args[0].match(/[+=-]/)?.[0]:null;
        if(source)clear((wind+'_-=+'.indexOf(source))%4);
      }else if(method==='dapai'){
        const player=m.player_id[wind];
        active.delete(player);
        const before=readHand(m.shoupai[wind]), slot=gapFromDiscard(before,args[0]);
        if(slot)active.set(player,{...slot,id:++seq,expiresAt:now()+SETTLE_MS});
      }
      return old[method].apply(this,args);
    };
  }
  return {
    get(player,{wire=false}={}){
      const cue=active.get(player);
      if(!cue)return null;
      const remaining=cue.expiresAt-now();
      if(remaining<=0){active.delete(player);return null;}
      const {index,size,expiresAt,id}=cue;
      const settleMs=Math.ceil(remaining);
      return wire?{index,size,id,remainingMs:Math.max(1,settleMs-OPPONENT_SLIDE_MS),
        settleMs:settleMs+LEGACY_SLIDE_MS-OPPONENT_SLIDE_MS,slideMs:OPPONENT_SLIDE_MS}:
        {index,size,expiresAt,slidesAt:expiresAt-OPPONENT_SLIDE_MS};
    }
  };
}
export function opponentGapReceiver(now=()=>performance.now()){
  // Keep the last token even after expiry, so a repeated state packet can
  // neither extend the timer nor resurrect an already settled gap.
  const seen=new Map();
  return {
    clear(){seen.clear();},
    apply(snapshot){
      if(!Array.isArray(snapshot?.opponents))return snapshot;
      const time=now();
      const opponents=snapshot.opponents.map((op,i)=>{
        if(!op)return op;
        const {discardGap:wire,...safe}=op;
        const seat=snapshot.seats?.[i+1]?.playerId;
        if(!int(seat,0,3))return safe;
        let cue=seen.get(seat);
        if(!validWireGap(wire)){
          if(cue)cue.expiresAt=Math.min(cue.expiresAt,time);
          return safe;
        }
        if(cue&&wire.id<cue.id)return safe;
        if(cue?.id!==wire.id){
          const slide=wire.slideMs??LEGACY_SLIDE_MS;
          const duration=wire.settleMs===undefined?wire.remainingMs:wire.settleMs-LEGACY_SLIDE_MS+slide;
          const expire=time+duration;
          cue={index:wire.index,size:wire.size,id:wire.id,expiresAt:expire};
          if(wire.settleMs!==undefined)cue.slidesAt=expire-slide;
          seen.set(seat,cue);
        }
        if(cue.expiresAt<=time)return safe;
        const {id,...geometry}=cue;
        return {...safe,discardGap:geometry};
      });
      return {...snapshot,opponents};
    }
  };
}
export function withoutOpponentGaps(snapshot){
  if(!snapshot?.opponents?.some(op=>op?.discardGap))return snapshot;
  return {...snapshot,opponents:snapshot.opponents.map(op=>{
    if(!op?.discardGap)return op;
    const {discardGap,...rest}=op;return rest;
  })};
}
