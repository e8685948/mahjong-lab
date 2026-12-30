import {test} from 'node:test';
import assert from 'node:assert/strict';
import {doraIndicators,doraForTile,doraDisplayPairs} from '../dora-tile.js';

test('indicators wrap within each suit, winds, and dragons; red indicators count as fives',()=>{
  const d=doraIndicators(['m9','p0','s2','z4','z7']);
  assert.deepEqual([...d.keys()],['m1','p6','s3','z1','z5']);
  assert.equal(doraForTile('m9',d),null);
  assert.deepEqual(doraForTile('m1_*',d),{red:false,count:1});
});

test('kan indicators stack and a red dora counts independently of its printed value',()=>{
  const d=doraIndicators(['p4','p4']);
  assert.deepEqual(doraForTile('p0',d),{red:true,count:3});
  assert.deepEqual(doraForTile('p5',d),{red:false,count:2});
  assert.deepEqual(doraForTile('m0',d),{red:true,count:1});
  assert.equal(doraForTile(null,d),null);
});

test('visible indicator and actual dora remain paired, including red indicators, wrap and duplicates',()=>{
 assert.deepEqual(doraDisplayPairs(['m9','p0','s2','z4','z7','p0','bad']),[
  {indicator:'m9',dora:'m1'},{indicator:'p0',dora:'p6'},{indicator:'s2',dora:'s3'},{indicator:'z4',dora:'z1'},{indicator:'z7',dora:'z5'},{indicator:'p0',dora:'p6'}]);
 assert.deepEqual(doraDisplayPairs([]),[]);
});
