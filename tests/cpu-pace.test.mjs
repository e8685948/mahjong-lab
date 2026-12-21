import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpuDelay,cpuSpeed,paceCpuDiscards} from '../cpu-pace.js';

test('speed choices are ordered and default to normal',()=>{
  assert.ok(cpuDelay('fast')<cpuDelay('normal')&&cpuDelay('normal')<cpuDelay('slow'));
  assert.equal(cpuSpeed('unknown'),'normal');
  assert.equal(cpuSpeed('constructor'),'normal');
});
test('only CPU discards get a pause, with no stale discard after leaving',()=>{
  const model={player_id:[1,0,3,2],lunban:1};
  let cancel=false, queued=[], played=[];
  const game=paceCpuDiscards({model,dapai:p=>played.push(p)},'slow',{
    wait:(fn,ms)=>queued.push({fn,ms}),cancelled:()=>cancel
  });
  game.dapai('m1');assert.deepEqual(played,['m1']);assert.equal(queued.length,0);
  model.lunban=0;game.dapai('p3_*');
  assert.equal(queued[0].ms,cpuDelay('slow'));assert.deepEqual(played,['m1']);
  queued[0].fn();assert.deepEqual(played,['m1','p3_*']);
  game.dapai('s9');cancel=true;queued[1].fn();
  assert.deepEqual(played,['m1','p3_*']);
});
