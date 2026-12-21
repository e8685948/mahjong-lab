import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clockLimit,isCall,timeoutChoice,remainingSeconds,CLOCK_LIMITS} from '../decision-clock.js';
const discard=p=>({kind:'dahai',p,reply:{dapai:p}}),skip={kind:'pass',reply:{}};
test('selectable clocks preserve all four settings and default to 30 seconds',()=>{
  assert.deepEqual(CLOCK_LIMITS,[15,30,60,999]);
  for(const limit of CLOCK_LIMITS)assert.equal(clockLimit(String(limit)),limit);
  for(const limit of [undefined,10,'',1000])assert.equal(clockLimit(limit),30);
  assert.equal(remainingSeconds(15000,1),15);
  assert.equal(remainingSeconds(15000,1001),14);
  assert.equal(remainingSeconds(15000,15001),0);
});
test('timeouts prefer a legal drawn-tile discard, otherwise a legal discard or pass only',()=>{
  const drawn=discard('m5_'), hand=discard('p4');
  assert.equal(timeoutChoice([{kind:'hora'},hand,drawn,{kind:'ankan'}]),drawn);
  assert.equal(timeoutChoice([hand,{kind:'reach'}]),hand);
  assert.equal(timeoutChoice([{kind:'hora'},{kind:'chi'},skip]),skip);
  assert.equal(timeoutChoice([{kind:'pon'},{kind:'kakan'}]),null);
  assert.equal(isCall('daiminkan')&&isCall('pon')&&isCall('chi'),true);
  assert.equal(isCall('hora'),false);
});
