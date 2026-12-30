import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards,knownTiles} from '../tile-analysis.js';
import {handChange,directTarget,directComparison} from '../hand-change.js';
import {enrich} from '../miai-reasons.js';

function fixture(){
  const s={hand:{tiles:['m1','m2','m3','m4','m5','m6','p2','p3','s5','s6','z1','z3','s1'],draw:'z4',melds:[]},seats:[]};
  const [a,b]=analyzeDiscards(s,[{key:'dz4_'},{key:'ds1'}]);
  return {a,b,melds:[],seen:knownTiles(s),wall:12};
}
test('same non-advancing draw: compare maximum acceptance and count the draw once',()=>{
  const job=fixture();
  const saved=structuredClone(job);
  const c=handChange(job);
  assert.deepEqual(c,{left:8,right:4,base:25,turns:3,example:{p:'s2',cut:'z1',n:41}});
  assert.deepEqual(job,saved);
  for(const [row,best] of [[job.a,41],[job.b,25]]){
    const hand={tiles:row.after,draw:'s2',melds:[]};
    const s={hand,seats:[{river:[row.p]}]};
    const list=[...new Set([...hand.tiles,'s2_'])].map(p=>({key:'d'+p}));
    const rows=analyzeDiscards(s,list).filter(r=>r.shanten===2);
    assert.equal(Math.max(...rows.map(r=>r.total)),best);
  }
  const r=enrich({job,axes:[],intent:[],unresolved:true},{change:c});
  assert.match(r.intent.join(''),/残り3回.*残り2回.*最低2回/);
  assert.equal(r.unresolved,false);
  job.wall=11;
  assert.equal(handChange(job),undefined);
});
test('a dead prospective draw is never offered',()=>{
  const job=fixture();
  job.seen.set('s2',4);
  assert.notEqual(handChange(job)?.example.p,'s2');
});
test('nearest strictly higher seat, honba shifts both scores, deposits only one and ties excluded',()=>{
  const s={honba:1,sticks:1,seats:[25000,31200,28600,15200].map((score,i)=>({score,wind:'東南西北'[i]}))};
  const t=directTarget(s);
  assert.equal(t.wind,'西');
  const one={draw:'s1',count:3,ron:{points:1000}};
  assert.equal(directComparison(t,[one],[]),undefined);
  one.ron.points=1300;
  assert.equal(directComparison(t,[one],[]).lead,600);
  assert.equal(directComparison(t,[one],[one]),undefined);
  delete s.sticks;
  assert.equal(directTarget(s),undefined);
});
