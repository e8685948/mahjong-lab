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
test('explicit next-error shortcuts skip matching and unevaluated decisions, cross rounds; next-different stops and next-bad wraps',()=>{
  assert.equal(reviewNavigation(moments,grades,0).forward.different,1);
  assert.equal(reviewNavigation(moments,grades,0).forward.bad,2);
  assert.equal(reviewNavigation(moments,grades,1).forward.bad,2);
  assert.equal(reviewNavigation(moments,grades,2).forward.different,5);
  assert.equal(reviewNavigation(moments,grades,2).forward.bad,2);
  assert.equal(reviewNavigation(moments,grades,5).forward.different,undefined);
  assert.equal(reviewNavigation(moments,new Map(),0).forward.bad,undefined);
});
test('review forces stacked 3D independent of live preferences and device rotation',async()=>{
  const {tablePresentation}=await import('../review-navigator.js');
  for(const tilt of [false,true])for(const layoutPreference of ['stacked','wide',null])for(const landscape of [true,false]){
    const live={tilt,playing:true,layoutPreference,autoWide:landscape,landscape};
    const original=tablePresentation(live);
    assert.deepEqual(tablePresentation({...live,review:true}),{tilt:true,wide:false,rotated:false});
    assert.deepEqual(tablePresentation(live),original);
    assert.equal(original.tilt,tilt);
    assert.equal(original.wide,layoutPreference?layoutPreference==='wide':landscape);
    assert.equal(original.rotated,original.wide&&!landscape);
  }
});
test('review highlights exactly the recorded tile, separating red, hand and drawn duplicates',async()=>{
  const {reviewDiscardIndex}=await import('../review-navigator.js');
  const h={tiles:['m5','m0','m5','z1'],draw:'m5'};
  assert.equal(reviewDiscardIndex(h,'dm5'),0);
  assert.equal(reviewDiscardIndex(h,'dm0'),1);
  assert.equal(reviewDiscardIndex(h,'dm5_'),4);
  assert.equal(reviewDiscardIndex(h,'rm5_'),4);
  assert.equal(reviewDiscardIndex(h,'dm0_'),-1);
  assert.equal(reviewDiscardIndex(h,'dp1'),-1);
  assert.equal(reviewDiscardIndex(h,'pass'),-1);
  assert.equal(reviewDiscardIndex({tiles:[],draw:null},'dz1_'),-1);
});

test('next-bad cycles across rounds, independently of filter, without including unknown or merely different choices',()=>{
  const graded=new Map(grades);
  graded.set(5,{match:false,bad:true});
  let ptr=0;
  for(const expected of [2,5,2,5,2]){
    ptr=reviewNavigation(moments,graded,ptr,[],'all').forward.bad;
    assert.equal(ptr,expected);
  }
  assert.equal(reviewNavigation(moments,graded,5,[],'different').forward.bad,2);
  assert.equal(reviewNavigation(moments,graded,5).forward.different,undefined);
  assert.equal(reviewNavigation(moments,grades,5).forward.bad,2);
  assert.equal(reviewNavigation(moments,new Map(),5).forward.bad,undefined);
});

test('shortcut counters are chronological and independent of filter and missing grades',()=>{
  const graded=new Map(grades);graded.set(5,{match:false,bad:true});
  for(const [ptr,expected] of [[0,[0,0]],[1,[1,0]],[2,[2,1]],[4,[2,1]],[5,[3,2]]]){
    const n=reviewNavigation(moments,graded,ptr,[],'bad');
    assert.deepEqual(n.progress.different,{current:expected[0],total:3});
    assert.deepEqual(n.progress.bad,{current:expected[1],total:2});
  }
  assert.deepEqual(reviewNavigation(moments,new Map(),0).progress.bad,{current:0,total:0});
});
