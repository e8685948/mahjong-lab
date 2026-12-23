import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {buildDrawResult,buildWinResult,publicDrawResult,publicWinResult} from '../win-result.js';

function table(){
  return {player_id:[2,3,0,1],player:['A','B','C','D'],defen:Array(4).fill(25000),
    shoupai:['m123p123s34z11222','m123p123s23z11,z555+','m19p19s19z1234567','m147p147s147z1234'].map(h=>Majiang.Shoupai.fromString(h)),
    he:[['s0_*'],['s1-'],[],[]].map(_pai=>({_pai}))};
}
test('draw exposes tenpai shapes including open hands and orphans, not concealed noten tiles',()=>{
  const model=table(),r=buildDrawResult({name:'荒牌平局',fenpei:[1000,1000,1000,-3000]},model);
  assert.deepEqual(r.rows.map(row=>row.id),[2,3,0,1]);
  const [a,b,c,d]=r.rows.map(x=>x.settlement);
  assert.deepEqual(a.waits,['s2','s5']);
  assert.ok(a.furiten);
  assert.deepEqual(b.waits,['s1','s4']);
  assert.ok(b.furiten);
  assert.equal(b.faces.length,10);
  assert.equal(c.waits.length,13);
  assert.deepEqual(d.waits,[]);
  assert.deepEqual(d.faces,[]);
  assert.deepEqual(publicDrawResult(JSON.parse(JSON.stringify(r))),r);
});
for(const from of [null,3])test('winning tile stays red and multi-sided wait survives '+(from===null?'tsumo':'ron'),()=>{
  const model=table();
  model.he[0]._pai=[];
  if(from===null)model.shoupai[0].zimo('s0');
  const before=model.shoupai.map(h=>h.toString());
  const r=buildWinResult({l:0,baojia:from,shoupai:'m123p123s34z11222s0*',fenpei:[3000,-1000,-1000,-1000],defen:3000},model);
  const [a,b]=r.rows.map(x=>x.settlement);
  assert.deepEqual(a.waits,['s2','s5']);
  assert.equal(a.hit,'s0');
  assert.equal(a.faces.length,13);
  assert.deepEqual(b.faces,[]);
  assert.deepEqual(b.waits,['s1','s4']);
  assert.deepEqual(model.shoupai.map(h=>h.toString()),before);
  assert.deepEqual(publicWinResult(JSON.parse(JSON.stringify(r))),r);
});
test('legacy and malformed settlement fields do not interfere with score delivery',()=>{
  const r=buildDrawResult({name:'流局',fenpei:[0,0,0,0]},table());
  delete r.rows[0].settlement;
  r.rows[1].settlement.faces=['z9'];
  r.rows[2].settlement.waits=Array(20).fill('m1');
  const clean=publicDrawResult(r);
  assert.equal(clean.rows.length,4);
  for(const row of clean.rows.slice(0,3))assert.equal(row.settlement,undefined);
});
