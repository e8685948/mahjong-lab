import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gradeReviewDecision,summarizeReview} from '../review-metrics.js';

const frame=(key,extra={})=>({key,snapshot:{seats:[{riichi:false}]},...extra});
const probabilities=[{key:'dm1',prob:.50},{key:'dm2',prob:.10},{key:'rm2',prob:.08},{key:'dm0',prob:.02}];
test('Miai quality scores use the relative probability, cutoff and explain candidate-outside 0',()=>{
  const opt={probabilistic:true};
  assert.deepEqual(gradeReviewDecision(frame('dm1_'),probabilities,opt),{match:true,bad:false,points:100,outside:false});
  assert.deepEqual(gradeReviewDecision(frame('dm2'),probabilities,opt),{match:false,bad:false,points:20,outside:false});
  assert.deepEqual(gradeReviewDecision(frame('rm2'),probabilities,opt),{match:false,bad:true,points:16,outside:false});
  assert.deepEqual(gradeReviewDecision(frame('dm5'),probabilities,opt),{match:false,bad:true,points:0,outside:true});
  assert.equal(gradeReviewDecision(frame('rm1'),probabilities,opt).match,false);
  assert.equal(gradeReviewDecision(frame('dm5'),[{key:'dm0',prob:1}],opt).match,false);
});
test('deterministic models get agreement only, and forced or riichi turns are not graded',()=>{
  const direct=[{key:'dm4',recommended:true}];
  assert.deepEqual(gradeReviewDecision(frame('dm4'),direct),{match:true,bad:null,points:null});
  assert.equal(gradeReviewDecision(frame('dm4',{forced:true}),direct),null);
  assert.equal(gradeReviewDecision(frame('dm4',{snapshot:{seats:[{riichi:true}]}}),direct),null);
  assert.equal(gradeReviewDecision(frame('pass'),[{key:'pass',prob:1}],{probabilistic:true}),null);
  assert.deepEqual(gradeReviewDecision(frame('pass',{forced:false}),[{key:'pass',prob:1}],{probabilistic:true}),{match:true,bad:false,points:100,outside:false});
  assert.equal(summarizeReview([frame('dm4'),frame('dm1')],()=>direct).scored,0);
});
test('denominators skip missing/forced moments and count each evaluated decision exactly once',()=>{
  const a=summarizeReview([frame('dm1'),frame('dm5'),frame('dm1',{forced:true}),frame('dm2')],
    i=>i===3?[]:probabilities,{probabilistic:true});
  assert.deepEqual([a.checked,a.matches,a.bad,a.scored,a.points,a.outside],[2,1,1,2,50,1]);
});
