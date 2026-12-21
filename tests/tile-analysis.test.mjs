import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {knownTiles,analyzeDiscards,explainDiscard} from '../tile-analysis.js';

const s={round:'東1局',hand:{tiles:[...Array.from({length:9},(_,i)=>'m'+(i+1)),'p2','p2','s3','s4'],draw:'z1',melds:[]},
  seats:[
    {wind:'東',river:['s5','s2-'],melds:[]},
    {wind:'南',river:[],melds:['s222+']},
    {wind:'西',river:[],melds:[]},
    {wind:'北',river:[],melds:[]}
  ],dora:['s0'],opponents:[{hand:{tiles:['s5','s2']}}]};

test('ukeire counts red fives together, does not double count called discards and never uses hidden tiles',()=>{
  const visible=knownTiles(s);
  assert.equal(visible.get('s2'),3);
  assert.equal(visible.get('s5'),2);
  const [row]=analyzeDiscards(s,[{key:'dz1_',label:'打 東',prob:.7}]);
  assert.equal(row.shanten,0);
  assert.deepEqual(row.tiles,[{p:'s2',count:1},{p:'s5',count:2}]);
  assert.equal(row.total,3);
  assert.equal(row.furiten,true);
});

test('analyzes each real discard, but skips reactions, impossible discards and nonexistent drawn copies',()=>{
  assert.deepEqual(analyzeDiscards(s,[{key:'pass'},{key:'dm3_'},{key:'dp9'},{key:'dz1_'},{key:'rz1_'}]).map(x=>x.key),['dz1_','rz1_']);
});

test('explanations offer a hand direction without claiming to know what Miai was thinking',()=>{
  const row={p:'z1',shanten:1,tiles:[],total:0,prob:.6,safeAgainst:[],threats:0,
    after:['m2','m3','m5','p4','p5','p6','p7','p8','s2','s3','s6','s7','s8'],publicOwn:[]};
  assert.equal(explainDiscard([row]).direction,'タンヤオを狙う');
  const flush={...row,p:'p4',after:['m1','m2','m3','m4','m5','m7','m7','m8','m9','z5','z5','z6','z6']};
  assert.match(explainDiscard([flush]).direction,/混一色/);
  const defend={...row,shanten:2,safeAgainst:['南'],threats:1};
  assert.match(explainDiscard([defend,{...row,prob:.4}]).direction,/降り/);
  assert.match(explainDiscard([{...row,reach:true,shanten:0}]).direction,/立直/);
});

test('own open melds count in the hand and in visible tiles only once',()=>{
  const open={hand:{tiles:['m1','m2','m3','m4','m5','m6','p2','p2','s3','s4'],draw:'z1',melds:['m789-']},
    seats:[{river:[],melds:['m789-']},{river:['m9-'],melds:[]}],dora:[]};
  assert.equal(knownTiles(open).get('m9'),1);
  const [row]=analyzeDiscards(open,[{key:'dz1_',label:'打 東',prob:.5}]);
  assert.equal(row.shanten,0); assert.equal(row.total,8);
});
