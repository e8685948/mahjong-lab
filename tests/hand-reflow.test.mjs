import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handDiscardPlan,handReflowTargets} from '../hand-reflow.js';
const hand={tiles:['m1','m1','m0','m5','p1'],draw:'m2'};
test('hand reflow leaves the actual selected duplicate slot empty and follows the drawn tile into the hand',()=>{
  const plan=handDiscardPlan(hand,{kind:'dahai',p:'m1'},1);
  assert.deepEqual(plan.map(x=>x.index),[0,2,3,4,5]);
  assert.deepEqual(handReflowTargets(plan,['m1','m2','m0','m5','p1']),[0,2,3,4,1]);
  assert.equal(handReflowTargets(plan,['m1','m2','m5','m5','p1']),null);
});
test('drawn-tile discards and calls do not rearrange the closed row',()=>{
  assert.equal(handDiscardPlan(hand,{kind:'dahai',p:'m2_'}),null);
  assert.equal(handDiscardPlan(hand,{kind:'pon',p:'m1'}),null);
  const plan=handDiscardPlan({tiles:['m2','m4','p5'],draw:null},{kind:'dahai',p:'m4'});
  assert.deepEqual(plan,[{index:0,face:'m2'},{index:2,face:'p5'}]);
  assert.deepEqual(handReflowTargets(plan,['m2','p5']),[0,1]);
});
