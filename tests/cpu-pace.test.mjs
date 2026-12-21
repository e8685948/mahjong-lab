import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpuDelay,cpuSpeed,paceCpu} from '../cpu-pace.js';

test('speed choices are ordered and default to normal',()=>{
  assert.ok(cpuDelay('fast')<cpuDelay('normal')&&cpuDelay('normal')<cpuDelay('slow'));
  assert.equal(cpuSpeed('unknown'),'normal');
  assert.equal(cpuSpeed('constructor'),'normal');
});
test('CPU pacing only waits on discards, deducts thinking time, and respects cancellation',()=>{
  let elapsed=0, cancel=false, waited=[], answers=[];
  const player=paceCpu({action(msg,reply){elapsed+=msg.think||0;reply?.(msg.response);}},'slow',{
    now:()=>elapsed,wait:(fn,ms)=>waited.push({fn,ms}),cancelled:()=>cancel
  });
  const answer=x=>answers.push(x);
  player.action({response:{fulou:'m123-'}},answer);
  assert.equal(waited.length,0);
  player.action({think:100,response:{dapai:'m1_'}},answer);
  assert.equal(waited[0].ms,cpuDelay('slow')-100); waited[0].fn();
  player.action({think:1300,response:{dapai:'m2'}},answer);
  assert.equal(waited.length,1);
  player.action({response:{dapai:'s9'}},answer);
  cancel=true;waited[1].fn();
  assert.deepEqual(answers,[{fulou:'m123-'},{dapai:'m1_'},{dapai:'m2'},{}]);
});
