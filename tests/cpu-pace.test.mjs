import test from 'node:test';
import assert from 'node:assert/strict';
import {paceCpuDiscards} from '../cpu-pace.js';

test('speed changes apply to subsequent AI decisions, skipping host and friends after seat rotation',()=>{
  let speed='normal';
  const pauses=[],placed=[];
  const game={model:{player_id:[3,0,1,2],lunban:0},dapai:p=>placed.push(p)};
  paceCpuDiscards(game,()=>speed,{
    isCpu:id=>id>0&&id!==1,
    wait:(fn,ms)=>{pauses.push(ms);fn();}
  });
  game.dapai('m1');
  speed='fast';
  game.model.lunban=1;game.dapai('m2');
  game.model.lunban=2;game.dapai('m3');
  game.model.lunban=3;game.dapai('m4');
  speed='slow';game.dapai('m5');
  assert.deepEqual(pauses,[400,40,1100]);
  assert.deepEqual(placed,['m1','m2','m3','m4','m5']);
});

test('leaving during a pending AI discard cancels it',()=>{
  let stopped=false,callback;
  const game={model:{player_id:[0,1,2,3],lunban:1},dapai:()=>assert.fail()};
  paceCpuDiscards(game,'slow',{wait:fn=>{callback=fn;},cancelled:()=>stopped});
  game.dapai('s3');stopped=true;callback();
});
