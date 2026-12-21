// Transient display geometry only. Do not store or send the concealed hand.
export const OPPONENT_GAP_MS=500;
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
    Number.isSafeInteger(g.id)&&g.id>0&&int(g.remainingMs,1,OPPONENT_GAP_MS));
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
        if(slot)active.set(player,{...slot,id:++seq,expiresAt:now()+OPPONENT_GAP_MS});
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
      return wire?{index,size,id,remainingMs:Math.ceil(remaining)}:{index,size,expiresAt};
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
          cue={index:wire.index,size:wire.size,id:wire.id,expiresAt:time+wire.remainingMs};
          seen.set(seat,cue);
        }
        if(cue.expiresAt<=time)return safe;
        const {index,size,expiresAt}=cue;
        return {...safe,discardGap:{index,size,expiresAt}};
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
