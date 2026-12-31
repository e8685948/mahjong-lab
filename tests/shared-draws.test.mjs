import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {sharedDraws,enrich} from '../miai-reasons.js';

function sample(){
  const job={deep:true,options:{},wall:24,a:{p:'p3',shanten:2},b:{p:'p6',shanten:2},seen:new Map()};
  const draw=(draw,count,best)=>({draw,count,best,cuts:['s1']});
  const row=choices=>({choices,mean:12,weighted:120});
  const future=[row([draw('m1',3,14),draw('m3',1,11),draw('s2',2,8),draw('z3',1,9)]),
    row([draw('m3',1,13),draw('m1',3,12),draw('s2',2,8),draw('z4',3,9)])];
  return {job,future};
}
test('common advances count unseen copies by tile, separating exclusive draws',()=>{
  const {job,future}=sample(),saved=structuredClone(future);
  const r=sharedDraws(job,future);
  assert.deepEqual([r.common,r.win,r.loss,r.tie,r.onlyA,r.onlyB,r.u.draw],[6,3,1,2,1,3,'m1']);
  const base={job,axes:[],intent:[],unresolved:true};
  const x=enrich(base,{future});
  assert.match(x.intent.join(''),/共通の有効牌は未見6枚.*1萬.*14枚.*12枚.*打3筒で1枚、打6筒で3枚/);
  assert.equal(x.unresolved,false);
  assert.deepEqual(future,saved);
  assert.equal(enrich(base,{future,counter:{}}).unresolved,true);
});
test('guard against cherry-picking, unequal counts, short wall and riichi',()=>{
  for(const change of [
    (j,x,y)=>y[0].best=19,
    (j,x,y)=>x[0].count=y[1].count=1,
    (j,x,y)=>x[0].count=2,
    (j,x,y)=>x[0].best=13,
    (j,x,y)=>y[1].cuts=[],
    j=>j.wall=11,j=>j.options.safe=[],j=>j.deep=false
  ]){
    const {job,future}=sample();
    change(job,...future.map(f=>f.choices));
    assert.equal(sharedDraws(job,future),undefined);
  }
});

import {adviceSummary,analyzeDiscards} from '../tile-analysis.js';
test('double wind is worth two han only on the matching seat and round',()=>{
  const s={round:'東1局',wall:60,dora:[],hand:{tiles:'m4 p5 p7 p7 s2 s4 s0 s5 s7 z2 z1 z5 z6'.split(' '),draw:'m0',melds:[]},
    seats:[...'東南西北'].map(wind=>({wind,river:[],melds:[],score:25000}))};
  const choices=[{key:'dz5',label:'打白',prob:.55},{key:'dz1',label:'打東',prob:.45}];
  const check=(format='south')=>adviceSummary(s,choices,analyzeDiscards(s,choices),{focused:true,rule:'lab',model:'miai-A',format}).intent.join('');
  assert.match(check(),/東は場風と自風を兼ね.*2翻.*白.*1翻/);
  assert.doesNotMatch(check('east'),/場風と自風を兼ね/);
  s.round='南1局';
  assert.doesNotMatch(check(),/場風と自風を兼ね/);
  s.round='東1局';
  s.seats[2].river=['z1','z1'];
  assert.doesNotMatch(check(),/場風と自風を兼ね/);
});
