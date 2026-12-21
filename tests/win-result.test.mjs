import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildWinResult,publicWinResult,buildDrawResult,publicDrawResult,limitName,scoreChange} from '../win-result.js';
import {acknowledgeResult} from '../friend-room.js';
const h={l:2,baojia:3,shoupai:'m123p345s678z11122',fu:30,fanshu:5,defen:8000,fubaopai:['m7'],
  hupai:[{name:'立直',fanshu:1},{name:'ドラ',fanshu:4}],fenpei:[0,0,9300,-8300]};
const model={player_id:[2,3,0,1],player:['あなた','CPU A','CPU B','CPU C'],
  defen:[26000,25000,25000,23000],changbang:1,lizhibang:1,shan:{baopai:['z5']},
  shoupai:['private',null,null,null]};
test('score rows follow wind order and use engine deltas, preserving riichi pot and honba',()=>{
  const r=buildWinResult(h,model,{round:'南3局'});
  assert.deepEqual(r.rows.map(x=>[x.id,x.before,x.change,x.before+x.change]),[
    [2,25000,0,25000],[3,23000,0,23000],[0,26000,9300,35300],[1,25000,-8300,16700]
  ]);
  assert.deepEqual(r.dora,['z5']);assert.deepEqual(r.ura,['m7']);assert.equal(limitName(r),'満貫');
  assert.equal(scoreChange(-8300),'−8,300');assert.equal(scoreChange(0),'±0');
  assert.equal(publicWinResult({...r,shoupai:model.shoupai}).shoupai,undefined);
});
test('payout style reflects counted yakuman vs actual yakuman and limits',()=>{
  assert.equal(limitName({yakuman:2}),'2倍役満');
  assert.equal(limitName({han:13,base:32000,winner:1}),'数え役満');
  assert.equal(limitName({han:13,base:24000,winner:1}),'三倍満');
  assert.equal(limitName({han:6,base:18000,winner:0}),'跳満');
  assert.equal(limitName({han:4,base:7700,winner:1}),'');
});
test('only the right guest can acknowledge the right result, once',()=>{
  let done=0;
  const gate={token:2,waiting:new Set([1,3]),done:()=>done++};
  assert.equal(acknowledgeResult(gate,1,1),false);
  assert.equal(acknowledgeResult(gate,2,2),false);
  assert.equal(acknowledgeResult(gate,1,2),true);
  assert.equal(acknowledgeResult(gate,1,2),false);
  assert.equal(done,0);
  assert.equal(acknowledgeResult(gate,3,2),true);
  assert.equal(done,1);
});
test('draw uses engine tenpai deltas with wind mapping and no concealed data',()=>{
  const r=buildDrawResult({name:'荒牌平局',fenpei:[1500,-1500,1500,-1500],shoupai:['never transmit']},model,{round:'南3局'});
  assert.deepEqual(r.rows.map(x=>[x.id,x.before+x.change]),[[2,26500],[3,21500],[0,27500],[1,23500]]);
  assert.equal(r.kind,'draw');
  assert.equal(r.reason,'荒牌平局');
  assert.equal(r.sticks,1);
  assert.equal(publicDrawResult({...r,hand:'secret'}).hand,undefined);
  assert.equal(publicDrawResult({...r,rows:r.rows.map(row=>({...row,id:0}))}),null);
  assert.deepEqual(buildDrawResult({name:'九種九牌',fenpei:[0,0,0,0]},model).rows.map(x=>x.change),[0,0,0,0]);
});
