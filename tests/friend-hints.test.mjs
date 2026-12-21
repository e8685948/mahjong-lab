import {test} from 'node:test';
import assert from 'node:assert/strict';
import {turnAdvice} from '../friend-room.js';
import {pxrRecommendation} from '../assistant-ai.js';
const discard={kind:'dahai',key:'dp5',label:'打 5筒',reply:{dapai:'p5'}};
test('only legal suggestions are sent with a local label and no engine payload',()=>{
  const rows=[{key:'dm1',prob:.5},{key:'dp5',label:'unused',prob:.4,privateData:'unused'},
    {key:'dp5',prob:.1}];
  assert.deepEqual(turnAdvice(rows,[discard]),[{key:'dp5',label:'打 5筒',prob:.4}]);
  assert.deepEqual(turnAdvice(rows,[]),[]);
  assert.deepEqual(turnAdvice([{key:'dp5',recommended:true}], [discard]),
    [{key:'dp5',label:'打 5筒',recommended:true}]);
});
test('missing and invalid advice is ignored',()=>{
  for(const a of [null,undefined,{},[null],[{key:'dp5',prob:NaN}],[{key:'dp5',prob:2}]])
    assert.deepEqual(turnAdvice(a,[discard]),[]);
});
test('pxr keeps the right player context after the room seats are shuffled',async()=>{
  const ids=[];
  const client={feed:async(id,events,actions)=>{
    ids.push(id);assert.deepEqual(actions,[discard]);return {legalIndex:0};
  }};
  for(const i of [2,1,3,0]){
    const result=await pxrRecommendation(client,[],[{kind:'reach'},discard],i);
    assert.equal(result.recommendationKey,discard.key);
  }
  assert.deepEqual(ids,[2,1,3,0]);
});
