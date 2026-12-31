import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {turnWindow} from '../turn-window.js';
import {analyzeDiscards,knownTiles} from '../tile-analysis.js';
import {enrich} from '../miai-reasons.js';

function fixture(){
  const s={hand:{tiles:['m1','m2','m3','m4','m5','m6','p2','p3','s5','s6','z1','z3','s1'],draw:'z4',melds:[]},seats:[]};
  const [a,b]=analyzeDiscards(s,[{key:'dz4_'},{key:'ds1'}]);
  return {a,b,melds:[],seen:knownTiles(s),wall:12};
}
test('one possible hand change, no replacement and a shared unseen pool',()=>{
  const job=fixture(),before=structuredClone(job);
  const result=turnWindow(job);
  assert.deepEqual(job,before);
  assert.equal(result.turns,3);
  assert.ok(result.left>result.right);
  const reversed=turnWindow({...job,a:job.b,b:job.a});
  assert.equal(result.left,reversed.right);
  assert.equal(result.wins,reversed.losses);
  assert.equal(result.net,-reversed.net);
  assert.equal(turnWindow({...job,wall:11}),undefined);
  assert.equal(turnWindow({...job,wall:16}).turns,4);
  assert.equal(turnWindow({...job,wall:60}).turns,5);
  assert.ok(turnWindow({...job,wall:20}).left>result.left);
});
test('a slower projection does not turn a negative result into a reason',()=>{
  const job=fixture(),base={job,unresolved:true,intent:[],axes:[]};
  const window=turnWindow(job);
  const check=extra=>enrich(base,{window:{...window,...extra}});
  assert.equal(check({left:.53,right:.64}).unresolved,true);
  assert.equal(check({left:.644,right:.64}).unresolved,true);
  assert.equal(check({left:.8,right:.7,losses:window.wins}).unresolved,true);
  assert.equal(check({left:.8,right:.7,net:-1}).unresolved,true);
});

import {future} from '../shape-lookahead.js';
import {drawChance} from '../open-pressure.js';
test('a single tenpai draw pays only on the first self-draw among the remaining turns',()=>{
  const after='m1 m2 m3 p1 p2 p3 s1 s2 s3 z5 z5 z1 z2'.split(' ');
  const seen=new Map();
  for(const p of [...after,'z3'])seen.set(p,(seen.get(p)??0)+1);
  const job={melds:[],river:[],seen,score:{menfeng:1,zhuangfeng:0,baopai:[]},window:true,wall:20};
  const row={p:'z3',after,shanten:1,tiles:[{p:'z5',count:2}]};
  const r=future(row,job);
  assert.ok(r.income>0);
  // Drawing the third white leaves a single wind wait (three unseen copies).
  const expected=r.points/3/122*drawChance(121,3,4);
  assert.ok(Math.abs(expected-r.income)<1e-10);
});
