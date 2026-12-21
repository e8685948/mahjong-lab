import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {defenseChoices,recordDiscard,passedTiles,replayDiscards} from '../defense.js';
import {dangerLevels} from '../hand-charts.js?v=0.26.0';
const state=()=>({hand:{tiles:['m1','p5','p0','s4','z3','s7'],draw:'m6'},wall:20,
  seats:[0,1,2,3].map(i=>({river:[],melds:[],riichi:i===1}))});
test('post-riichi record starts with the declaration and is independent per seat and round',()=>{
  const rivers=Array.from({length:4},()=>new Majiang.He());
  for(const [l,p] of [[0,'z1'],[1,'m3*'],[2,'p0_'],[3,'s8_*'],[0,'z4']]){
    rivers[l].dapai(p);recordDiscard(rivers,{l,p});
  }
  assert.deepEqual(passedTiles(rivers[1]),['p5','s8','z4']);
  assert.deepEqual(passedTiles(rivers[3]),['z4']);
  assert.equal(passedTiles(new Majiang.He()),undefined);
});
test('common safety outranks a single genbutsu and matches danger bars',()=>{
  const s=state();s.seats[3].riichi=true;
  s.seats[3].river=['m1*','z3_'];s.seats[1].passed=['m1'];
  const plan=defenseChoices(s,['z3','m1','p5']);
  assert.equal(plan.top.p,'m1');assert.ok(plan.top.common);
  assert.deepEqual(plan.top.risks.map(d=>d.level),['現物','立直後に通過']);
  assert.equal(dangerLevels(s,'m1').find(d=>d.seat===1).score,0);
});
test('red and normal copies share safety, but kuikae or illegal tiles are excluded',()=>{
  const s=state();s.seats[1].river=['p0_*','m1'];
  assert.equal(defenseChoices(s,['p0','p5']).top.p,'p5');
  assert.equal(defenseChoices(s,['p5','s7']).choices.length,2);
  assert.equal(defenseChoices(s,['m6_','p3']).top.p,'m6_');
  assert.equal(defenseChoices(s,['p3']),null);
});
test('partial suji, full suji, kabe and seen honors leave residual risk',()=>{
  const s=state();s.seats[1].river=['s1*'];
  const risk=p=>defenseChoices(s,[p]).top.risks[0];
  assert.match(risk('s4').why,/片スジ/);
  s.seats[1].river.push('s7');
  assert.match(risk('s4').why,/両面待ちを除外/);assert.ok(risk('s4').score>0);
  s.seats[2].river=['m2','m2','m2','m2','z3','z3'];
  assert.match(risk('m1').why,/2萬の壁/);
  assert.match(risk('z3').why,/3枚見え/);
  assert.ok(!defenseChoices(s,['m1','z3']).hasCommon);
});
test('opponent hands never enter the estimate, and locked hands have no choice',()=>{
  const s=state(),legal=['m1','z3','p5'];
  const plan=defenseChoices(s,legal);
  s.opponents=[{hand:{tiles:['m2','m2','m2','m2']}}];
  assert.deepEqual(defenseChoices(s,legal),plan);
  s.seats[0].riichi=true;assert.equal(defenseChoices(s,legal),null);
  s.seats[0].riichi=s.seats[1].riichi=false;assert.equal(defenseChoices(s,legal),null);
  s.seats[2].melds=['s2222','p111+'];assert.equal(defenseChoices(s,legal),null);
  s.seats[2].melds.push('s123-');assert.match(defenseChoices(s,legal).targets,/対面副露/);
});
test('replay uses recorded legal discards after a call, not all concealed tiles',()=>{
  const snapshot=state(),frame={snapshot,key:'dm1'};
  assert.ok(replayDiscards(frame).includes('m6_'));
  snapshot.hand.draw=null;assert.deepEqual(replayDiscards(frame),[]);
  frame.discards=['m1'];assert.deepEqual(replayDiscards(frame),['m1']);
});
