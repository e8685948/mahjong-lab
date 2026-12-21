import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recommendedDiscard,displayProbability,meldProbabilities} from '../recommendation.js';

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

test('landscape call buttons only display real model probabilities for available melds and pass',()=>{
  const actions=[{kind:'pon',key:'ponp555+'},{kind:'chi',key:'chip3-45'},{kind:'daiminkan',key:'daiminkanp5555+'},{kind:'pass',key:'pass'},{kind:'hora',key:'hora'}];
  const answers=[{key:'ponp555+',prob:.42},{key:'chip3-45',prob:.18},{key:'pass',prob:.28},{key:'hora',prob:.12},{key:'ignored',prob:0},{key:'daiminkanp5555+',recommended:true}];
  assert.deepEqual([...meldProbabilities(actions,answers)],[['ponp555+',.42],['chip3-45',.18],['pass',.28]]);
  assert.deepEqual([...meldProbabilities(actions.slice(-2),answers)],[]);
  assert.deepEqual([...meldProbabilities(actions,[{key:'ponp555+',prob:0},{key:'pass',prob:1.1}])],[['ponp555+',0]]);
});
