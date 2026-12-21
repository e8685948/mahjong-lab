import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OPPONENT_GAP_MS,OPPONENT_SLIDE_MS,gapFraction,gapEnd,captureOpponentGaps,gapFromDiscard,opponentGapReceiver,validWireGap,withoutOpponentGaps} from '../opponent-hand-gap.js';
import {paceCpuDiscards} from '../cpu-pace.js';
import '../vendor/core.js';
const {handParts}=await import('../game-adapter.js');

test('gap tracks the actual sorted tile slot including red and duplicate tiles, not a draw-and-discard',()=>{
 const h=Majiang.Shoupai.fromString('m123055p123s123z1');
 h.zimo('z2');
 const before=handParts(h);
 assert.deepEqual(gapFromDiscard(before,'m0*'),{index:3,size:13});
 assert.deepEqual(gapFromDiscard(before,'m5'),{index:4,size:13});
 assert.equal(gapFromDiscard(before,'z2_'),null);
 assert.equal(gapFromDiscard(before,'z2_*'),null);
 assert.equal(gapFromDiscard(before,'s9'),null);
 const called=Majiang.Shoupai.fromString('m12355p123s123z11');
 called.fulou('m555-');
 assert.deepEqual(gapFromDiscard(handParts(called),'z1'),{index:9,size:11});
});
test('slot capture starts only when the paced discard executes and clears on own draw or new round',()=>{
 let now=10, queued, local, wire;
 const model={player_id:[2,0,3,1],lunban:2,shoupai:[null,null,{tiles:['p1','p2','p3']},null]};
 const game={model,zimo(){model.lunban=(model.lunban+1)%4;},qipai(){},dapai(p){
   model.shoupai[model.lunban].tiles.splice(1,1);
   local=tracker.get(3);wire=tracker.get(3,{wire:true});
   return p;
 }};
 const tracker=captureOpponentGaps(game,h=>h,()=>now);
 paceCpuDiscards(game,'slow',{wait(fn,ms){assert.equal(ms,1100);queued=fn;}});
 game.dapai('p2*');
 assert.equal(tracker.get(3),null);
 now+=1100;queued();
 assert.deepEqual(local,{index:1,size:3,expiresAt:now+OPPONENT_GAP_MS+OPPONENT_SLIDE_MS,slidesAt:now+OPPONENT_GAP_MS});
 assert.deepEqual(wire,{index:1,size:3,id:1,remainingMs:OPPONENT_GAP_MS,settleMs:OPPONENT_GAP_MS+540,slideMs:OPPONENT_SLIDE_MS});
 assert.equal(validWireGap(wire),true);
 assert.equal(tracker.get(0),null);
 // Current wind 1 draws next in clockwise order; original wind 2 no longer holds a gap.
 model.lunban=1;game.zimo();assert.equal(tracker.get(3),null);
 now++;model.shoupai[2].tiles=['p1','p2','p3'];game.dapai('p2');queued();
 game.qipai();assert.equal(tracker.get(3),null);
});
test('receiver rejects malformed wire geometry and repeated packets cannot refresh a countdown',()=>{
 let now=50;
 const rx=opponentGapReceiver(()=>now);
 const view=(id=1,slot=2,size=4,remainingMs=120)=>({
   seats:[{playerId:0},{playerId:3},{playerId:2},{playerId:1}],
   opponents:[{hand:{tiles:[null,null,null]},discardGap:{index:slot,size,remainingMs,id,tile:'p2'}}]
 });
 const read=v=>rx.apply(v).opponents[0].discardGap;
 assert.deepEqual(read(view()),{index:2,size:4,expiresAt:170});
 now=110;assert.deepEqual(read(view(1,2,4,500)),{index:2,size:4,expiresAt:170});
 now=170;assert.equal(read(view()),undefined);
 assert.equal(read(view(2,4,4)),undefined);
 assert.equal(read(view(2,2,4,OPPONENT_GAP_MS+1)),undefined);
 assert.deepEqual(read(view(2)),{index:2,size:4,expiresAt:290});
 assert.equal(read(view(1)),undefined);
 assert.equal(withoutOpponentGaps(rx.apply(view(2))).opponents[0].discardGap,undefined);
 const empty=view(2);delete empty.opponents[0].discardGap;assert.equal(read(empty),undefined);
 assert.equal(read(view(2)),undefined);
});

test('holds the gap, then glides closed without extending the time on repeated packets',()=>{
 let now=100;
 const rx=opponentGapReceiver(()=>now);
 const packet=(remainingMs,settleMs)=>({seats:[{playerId:0},{playerId:1}],
   opponents:[{discardGap:{size:4,index:2,id:1,remainingMs,settleMs}}]});
 const cue=rx.apply(packet(500,1040)).opponents[0].discardGap;
 assert.deepEqual(cue,{size:4,index:2,slidesAt:600,expiresAt:1140});
 assert.equal(gapEnd(cue,false),600);
 assert.equal(gapFraction(cue,599),1);
 assert.equal(gapFraction(cue,870),.5);
 assert.equal(gapFraction(cue,1140),0);
 now=800;
 assert.deepEqual(rx.apply(packet(1,400)).opponents[0].discardGap,cue);
 assert.equal(validWireGap(packet(1,1040).opponents[0].discardGap),false);
 now=1140;
 assert.equal(rx.apply(packet(1,400)).opponents[0].discardGap,undefined);
});

test('new guests close the gap sooner without breaking legacy guest validation',()=>{
 let now=10;
 const rx=opponentGapReceiver(()=>now);
 const wire={size:4,index:2,id:1,remainingMs:500,settleMs:1040,slideMs:360};
 assert(wire.settleMs<=1040&&wire.remainingMs===Math.max(1,wire.settleMs-540));
 const view={seats:[{playerId:0},{playerId:1}],opponents:[{discardGap:wire}]};
 const cue=rx.apply(view).opponents[0].discardGap;
 assert.deepEqual(cue,{size:4,index:2,slidesAt:510,expiresAt:870});
 assert.equal(gapFraction(cue,690),.5);
 assert.equal(validWireGap({...wire,slideMs:-1}),false);
 assert.equal(validWireGap({...wire,remainingMs:1,settleMs:180}),false);
 now=870;
 assert.equal(rx.apply(view).opponents[0].discardGap,undefined);
});
