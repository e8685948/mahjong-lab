import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {pointTargets,waitingHand} from '../table-aids.js';
import {analyzeDiscards} from '../tile-analysis.js';
const fixture=()=>({
  hand:{tiles:'m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s3 z1 z1'.split(' '),melds:[]},
  seats:[...'南西北東'].map((wind,i)=>({wind,score:25000,river:[],melds:[],starter:i===0})),
  dora:[],honba:0,sticks:0
});
test('waits count only visible tiles and count a called discard once',()=>{
  const s=fixture();
  s.seats[2].river=['s1-','s4_'];
  s.seats[1].melds=['s111+'];
  s.dora=['s1'];
  s.opponents=[{hand:{tiles:['s4']}}];
  assert.deepEqual(waitingHand(s).waits,[{p:'s1',count:0},{p:'s4',count:3}]);
});
test('discard preview includes own new discard, even for exhausted waits',()=>{
  const s=fixture();
  s.hand.draw='s1';s.seats[3].river=['s1','s1','s1'];
  assert.equal(waitingHand(s),null);
  assert.equal(waitingHand(s,'s1_').warning,'フリテン');
  assert.equal(waitingHand(s,'s1_').total,4);
  assert.equal(analyzeDiscards(s,[{key:'ds1_'}])[0].furiten,true);
});
test('open hand, red five normalization and temporary furiten',()=>{
  const s=fixture();
  s.hand.tiles='m4 m6 p1 p2 p3 s2 s3 s4 z1 z1'.split(' ');
  s.seats[0].melds=s.hand.melds=['p777+'];
  s.seats[0].river=['m0_*'];s.dora=['m5'];
  assert.equal(waitingHand(s).total,2);
  assert.equal(waitingHand(s).warning,'フリテン');
  s.seats[0].river=[];s.ronBlocked=true;
  assert.equal(waitingHand(s).warning,'同巡フリテン');
  s.seats[0].riichi=true;
  assert.equal(waitingHand(s).warning,'立直後フリテン');
});
test('thirteen orphans and seven pairs use core wait shapes',()=>{
  const s=fixture();
  s.hand.tiles='m1 m9 p1 p9 s1 s9 z1 z2 z3 z4 z5 z6 z7'.split(' ');
  assert.equal(waitingHand(s).waits.length,13);
  s.hand.tiles='m1 m1 m9 m9 p1 p1 p9 p9 s1 s1 s9 s9 z1'.split(' ');
  assert.deepEqual(waitingHand(s).waits,[{p:'z1',count:3}]);
});
const target=(s,i=1,rule='soul')=>pointTargets(s,rule).find(t=>t.i===i);
test('direct hit counts both sides, and starting order breaks ties',()=>{
  const s=fixture();s.seats[1].score+=2000;
  assert.equal(target(s).direct,1000);assert.equal(target(s).other,2000);
  s.seats[0].starter=false;s.seats[1].starter=true;
  assert.equal(target(s).direct,1300);assert.equal(target(s).other,2300);
});
test('honba and sticks affect all three routes and opponent payments',()=>{
  const s=fixture();s.honba=1;s.sticks=1;
  s.seats[1].score=s.seats[3].score=28000;
  assert.equal(target(s).direct,1000);assert.equal(target(s).other,2000);
  assert.deepEqual(target(s,3).draw,{child:300,parent:500});
  assert.deepEqual(target(s).draw,{child:400,parent:700});
});
test('dealer payments, kiriage and single yakuman cap',()=>{
  const s=fixture();s.seats[1].score+=7700;
  assert.equal(target(s).other,7700);assert.equal(target(s,1,'saikouisen').other,8000);
  s.seats[0].wind='東';s.seats[3].wind='南';s.seats[1].score=27000;
  assert.deepEqual(target(s).draw,{child:500,parent:500});
  s.seats[1].score=140000;
  assert.equal(target(s).direct,undefined);assert.equal(target(s).draw,undefined);
});

test('no live waits or furiten banner once a round has settled',()=>{
 const s=fixture();s.seats[0].river=['s1'];assert.equal(waitingHand(s).warning,'フリテン');
 assert.equal(waitingHand({...s,settled:true}),null);
});
