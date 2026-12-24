import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewNavigation,reviewStatus} from '../review-navigator.js';
const moments=['東1局','東1局','東1局','東1局','東2局','東2局'].map((round,i)=>({snapshot:{round,honba:i===3?1:0}}));
const grades=new Map([[0,{match:true,bad:false}],[1,{match:false,bad:null}],[2,{match:false,bad:true}],[5,{match:false,bad:false}]]);
test('review navigator groups by actual local round and honba',()=>{
  const n=reviewNavigation(moments,grades,3);
  assert.deepEqual(n.rounds.map(r=>r.start),[0,3,4]);
  assert.deepEqual(n.current.indices,[3]);
  assert.deepEqual(n.groups.different,[1,2,5]);
  assert.deepEqual(n.groups.bad,[2]);
  assert.equal(reviewStatus(grades.get(1)),'different');
  assert.equal(reviewStatus(undefined),'unknown');
});
test('review filters preserve the current decision and wrap across rounds',()=>{
  const n=reviewNavigation(moments,grades,0,[4,99],'different');
  assert.deepEqual(n.visible,[0,1,2]);
  assert.equal(n.next,1);assert.equal(n.previous,5);
  assert.deepEqual(n.groups.star,[4]);
  const empty=reviewNavigation(moments,new Map(),0,[],'bad');
  assert.deepEqual(empty.visible,[0]);assert.equal(empty.next,undefined);
  const last=reviewNavigation(moments,grades,5,[],'different');
  assert.equal(last.next,1);
  assert.deepEqual(last.visible,[5]);
});
test('explicit next-error shortcuts skip matching and unevaluated decisions, cross rounds and stop at the end',()=>{
  assert.equal(reviewNavigation(moments,grades,0).forward.different,1);
  assert.equal(reviewNavigation(moments,grades,0).forward.bad,2);
  assert.equal(reviewNavigation(moments,grades,1).forward.bad,2);
  assert.equal(reviewNavigation(moments,grades,2).forward.different,5);
  assert.equal(reviewNavigation(moments,grades,2).forward.bad,undefined);
  assert.equal(reviewNavigation(moments,grades,5).forward.different,undefined);
  assert.equal(reviewNavigation(moments,new Map(),0).forward.bad,undefined);
});
