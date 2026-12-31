import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {safeExit} from '../safe-exit.js';
import {bonusShift} from '../turn-window.js';
import {dragonTie,enrich} from '../miai-reasons.js';
import {knownTiles,analyzeDiscards} from '../tile-analysis.js';

function fixture(t){
  const s={hand:{tiles:'m1 m2 m3 m4 m5 m6 p2 p3 s5 s6 z1 z3 s1'.split(' '),draw:'z4',melds:[]},seats:[{river:[]},{river:[t]}]};
  const [a,b]=analyzeDiscards(s,[{key:'dm1'},{key:'dm2'}]);
  return {a,b,wall:20,seen:knownTiles(s),river:[],melds:[]};
}
test('count known safe continuations once per draw, guarding the common safe set',()=>{
  const job={...fixture('m3'),exit:{safe:['m3']}};
  const before=structuredClone(job);
  assert.deepEqual(safeExit(job),{draw:'m4',cut:'m3',x:51,y:44});
  assert.deepEqual(job,before);
  assert.equal(safeExit({...job,exit:{safe:[]}}),undefined);
  assert.equal(safeExit({...job,a:job.b,b:job.a}),undefined);
  assert.equal(safeExit({...job,wall:3}),undefined);
});
test('a non-advancing bonus draw consumes one copy and one turn, followed by one optional change',()=>{
  const job={...fixture('z1'),bonus:'s2'};
  const before=structuredClone(job);
  const r=bonusShift(job);
  assert.deepEqual([r.x,r.y,r.cutA,r.cutB,r.turns],[66,56,'z1','z1',4]);
  assert.ok(r.left>r.right+.01);
  assert.deepEqual(job,before);
  assert.equal(bonusShift({...job,wall:15}),undefined);
  assert.equal(bonusShift({...job,bonus:'m1'}),undefined);
  job.seen.set('s2',4);
  assert.equal(bonusShift(job),undefined);
});
test('interchangeable dragons remain unresolved even when all improvements match',()=>{
  const a={p:'z5',after:['z6'],shanten:2,total:3,tiles:[{p:'z6',count:3}]};
  const b={...a,p:'z6',after:['z5'],tiles:[{p:'z5',count:3}]};
  const seen=new Map([['z5',1],['z6',1]]);
  const tie=dragonTie({dora:['p3']},a,b,seen);
  assert.match(tie,/内訳も一致/);
  assert.equal(enrich({job:{a,b,tie},intent:[],axes:[],unresolved:true},{}).unresolved,true);
  assert.equal(dragonTie({dora:['z7']},a,b,seen),undefined);
  assert.equal(dragonTie({dora:['p3']},a,{...b,tiles:a.tiles},seen),undefined);
  seen.set('z5',2);
  assert.equal(dragonTie({dora:['p3']},a,b,seen),undefined);
});

import {sequencePairs,fewerPairs} from '../safe-exit.js';
test('all physical sequence pairs are counted once, respecting walls and the far end',()=>{
  for(let n=1;n<=9;n++){
    const seen=new Map([['p2',2],['p3',4],['p7',1]]);
    for(let far=1;far<=9;far++){
      const passed=new Set(['p'+far]);
      let total=0;
      for(let i=1;i<=9;i++)for(let j=i+1;j<=9;j++){
        if(n===far||i===n||j===n||Math.max(i,j,n)-Math.min(i,j,n)!==2)continue;
        if(j-i===1&&(far===i-1||far===j+1))continue;
        total+=(4-(seen.get('p'+i)||0))*(4-(seen.get('p'+j)||0));
      }
      assert.equal(sequencePairs('p'+n,seen,passed).reduce((v,t)=>v+t.n,0),total);
    }
  }
});
test('no comparison when a riichi opponent has already passed the alternative',()=>{
  const s={seats:[{},{riichi:true,wind:'北',river:[]}]};
  const a={p:'m1'},b={p:'p5'},seen=new Map([['m1',1],['p5',1]]);
  assert.equal(fewerPairs(s,a,b,seen).wind,'北');
  s.seats.push({riichi:true,wind:'東',passed:['p0_']});
  assert.equal(fewerPairs(s,a,b,seen),undefined);
});
