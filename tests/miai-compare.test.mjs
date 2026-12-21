import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonAt,cachedTypes,splitIndices} from '../miai-compare.js';
import {miaiTypes,analysisKey} from '../miai-types.js';

const maps=new Map(miaiTypes.map(bot=>[bot,new Map(
  (bot==='A'?['dm5_','dm0','rm5','pass','dm5','dp3','dm2']:['dm5','dm5','dm5','ponp555-',null,'dp4','dm3'])
    .map((key,i)=>[i,key?[{key,prob:.8}]:[]])
)]));
test('same tile agrees despite tsumogiri, while red fives, riichi and calls differ',()=>{
  assert.equal(comparisonAt(maps,0).split,false);
  for(const i of [1,2,3])assert.equal(comparisonAt(maps,i).split,true);
});
test('missing candidates, forced decisions and locked hands do not create jumps',()=>{
  assert.equal(comparisonAt(maps,4).complete,false);
  assert.deepEqual(splitIndices(maps,[{},{},{},{},{},{forced:true},{snapshot:{seats:[{riichi:true}]}}]),[1,2,3]);
});
test('comparison only reuses the selected game and Miai cache',()=>{
  const cache=new Map([[analysisKey('a','miai','B'),maps.get('B')],[analysisKey('a','pxr'),maps.get('C')],[analysisKey('b','miai','A'),maps.get('A')]]);
  const partial=cachedTypes(cache,'a');
  assert.deepEqual([...partial.keys()],['B']);
  assert.equal(comparisonAt(partial,1).split,false);
});
