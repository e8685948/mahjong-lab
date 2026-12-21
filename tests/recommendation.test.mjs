import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recommendedDiscard,displayProbability} from '../recommendation.js';

test('selects one highest probability discard, including when candidates are unsorted',()=>{
  assert.deepEqual(recommendedDiscard([{key:'dm1',prob:.03},{key:'hora',prob:.91},{key:'dz1',prob:.06}]),
    {tile:'z1',riichi:false,prob:.06});
});
test('retains the draw suffix and red tile identity',()=>{
  assert.deepEqual(recommendedDiscard([{key:'dp5',prob:.2},{key:'dp0_',prob:.8}]),{tile:'p0_',riichi:false,prob:.8});
});
test('indicates riichi and only considers riichi-marked choices while selecting one',()=>{
  const a=[{key:'ds1',prob:.6},{key:'rs9_',prob:.39},{key:'rs1',prob:.01}];
  assert.deepEqual(recommendedDiscard(a,{riichiOnly:true}),{tile:'s9_',riichi:true,prob:.39});
  assert.deepEqual(recommendedDiscard(a.slice(1)),{tile:'s9_',riichi:true,prob:.39});
});
test('non-discard, invalid, and absent recommendations never mark a tile',()=>{
  for(const p of [undefined,[],[{key:'chi',prob:.8},{key:'rm1',prob:NaN},{key:'dz0',prob:.3},{key:'dp1',prob:1.1}]])assert.equal(recommendedDiscard(p),null);
  assert.equal(displayProbability(.00001),'0.1%未満');
  assert.equal(displayProbability(.42),'42.0%');
});
