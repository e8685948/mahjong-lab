import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {learnHistory,placementInput,rankOf,projectRank,pushAdvice} from '../placement.js';
import {simulate,simulationInput} from '../simulation.js';
import {matchRules,matchFormat} from '../match-settings.js';
const context={id:'current-seat-1',format:'east',rule:'lab'};
const rule=matchRules(matchFormat('east'),'lab');
function entry(id){
  const row=(jushu,defen)=>[{qipai:{zhuangfeng:0,jushu,defen}},{hule:{l:1}}];
  const log=[
    row(0,[25000,25000,25000,25000]),
    row(1,[30000,25000,25000,20000]),
    row(2,[30000,25000,20000,25000]),
    row(3,[30000,20000,25000,25000])
  ];
  return {...context,id,finished:true,paipu:{log,qijia:1,defen:[25000,25000,25000,25000]}};
}
const snapshot=()=>({round:'東2局',wall:24,hand:{tiles:'m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s3 z5 z5'.split(' '),draw:'z6',melds:[]},
 seats:[...'東南西北'].map((wind,i)=>({wind,score:25000,starter:i===3,river:i===1?['m0*']:[],melds:[],riichi:i===1}))});

test('finished scores are rotated by wind, including final game scores, and deleted games drop out',()=>{
  const games=['a','b','c'].map(entry);
  const h=learnHistory([...games,entry('a'),entry('current'),{...entry('x'),finished:false},
    {...entry('y'),format:'south'},{...entry('z'),rule:'soul'},{...entry('r'),source:'riichilab'}],context);
  assert.equal(h.matches,3);
  assert.equal(h.hands.length,12);
  for(const hand of h.hands)assert.deepEqual(hand.delta,[-5000,5000,0,0]);
  assert.equal(placementInput(snapshot(),'east',h).hands.length,12);
  const reduced=learnHistory(games.slice(1),context);
  assert.equal(placementInput(snapshot(),'east',reduced).hands.length,0);
  const friend=entry('masked');friend.friendReview=friend.paipu;delete friend.paipu;
  assert.equal(learnHistory([friend],context).hands.length,3);
});
test('personal defense counts only real choices with a common safe tile',()=>{
  const e=entry('a'),s=snapshot();
  e.moments=[{snapshot:s,key:'dm5'},{snapshot:s,key:'dz6_'},{snapshot:s,key:'dz6_',forced:true}];
  const h=learnHistory([e],context);
  assert.equal(h.safe,1);assert.equal(h.choices,2);
  s.seats[2].riichi=true;
  assert.equal(learnHistory([e],context).choices,0);
});
test('starter, unknown ties, and shared competition ranks',()=>{
  const scores=[25000,25000,25000,25000];
  assert.equal(rankOf(scores,1),4);
  assert.equal(rankOf(scores,-1),2.5);
  assert.equal(rankOf(scores,1,true),1);
});
test('future shifts rotate after dealer change but not a repeat; all-last and bankruptcy stop correctly',()=>{
  const placement={scores:[26000,24000,25000,25000],starter:0,stage:2,last:3,
    hands:[{delta:[-5000,5000,0,0],repeat:false}]};
  const input={placement,me:0},outcome={changes:[0,0,0,0],repeat:false};
  assert.equal(projectRank(input,outcome,rule,0),2);
  placement.stage=3;
  assert.equal(projectRank(input,outcome,rule,0),1);
  assert.equal(projectRank(input,{...outcome,repeat:true},rule,0),4);
  placement.scores=[31000,23000,23000,23000];
  assert.equal(projectRank(input,{...outcome,repeat:true},rule,0),1);
  placement.scores=[25000,24000,52000,-1000];
  placement.stage=2;
  assert.equal(projectRank(input,outcome,rule,0),2);
});
test('paired rank estimates are bounded, symmetric, and do not alter the original simulation',()=>{
  const s=snapshot(),input=simulationInput(s,[{p:'z6',reach:false},{p:'m5',reach:false}],'lab');
  const original=simulate(input,32);
  input.placement=placementInput(s,'east',learnHistory(['a','b','c'].map(entry),context));
  const results=simulate(input,32);
  for(const [i,r] of results.entries()){
    assert.ok(r.rank>=1&&r.rank<=4);
    assert.equal(r.net,original[i].net);
    assert.equal(r.errors[i],0);
  }
  assert.equal(results[0].errors[1],results[1].errors[0]);
});
test('push, defend, uncertain and conflicting evidence',()=>{
  const opts=[{label:'打東'},{label:'打南'}];
  const a={rank:2.1,loss:.01,win:.1,net:300,errors:[0,.03]};
  const b={rank:1.8,loss:.12,win:.3,net:100,errors:[.03,0]};
  assert.match(pushAdvice(opts,[a,b],'立直'),/押し寄り.*逆/);
  assert.match(pushAdvice(opts,[a,{...b,rank:2.4}],'立直'),/引き寄り/);
  assert.match(pushAdvice(opts,[a,{...b,rank:2.13}],'立直'),/拮抗/);
  assert.equal(pushAdvice(opts,[a,b],''),'');
});
