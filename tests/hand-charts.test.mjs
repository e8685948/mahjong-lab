import '../vendor/core.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chartForHand, dangerLevels, discardPolicy} from '../hand-charts.js';
const fixture=()=>({wall:25,hand:{tiles:['m4','p0','p5','p5'],draw:'p5',melds:[]},
  dora:[],seats:[{river:[],melds:[]},{river:['p0*'],melds:[],riichi:true},{river:[],melds:[],riichi:true},{river:['m7'],melds:[]}]});

test('hand policy combines equivalent actions, distinguishes red and tsumogiri, and does not invent missing candidates',()=>{
  const list=[{key:'dp5',prob:.25},{key:'rp5',prob:.2},{key:'dp5_',prob:.05},{key:'dp0',prob:.15},{key:'dp0',prob:.12},{key:'hora',prob:.35},{key:'dm1',prob:NaN}];
  const policy=discardPolicy(list);
  assert.equal(policy.get('p5').prob,.45);
  assert.equal(policy.get('p5_').prob,.05);
  assert.equal(policy.get('p0').prob,.15);
  assert.equal(policy.has('m4'),false);
  assert.deepEqual([...discardPolicy(list,{riichiOnly:true}).keys()],['p5']);
});

test('the three risk bars are upper seat, opposite seat, lower seat and red fives count as genbutsu',()=>{
  const risks=dangerLevels(fixture(),'p5_');
  assert.deepEqual(risks.map(r=>r.label),['上家','対面','下家']);
  assert.equal(risks[2].level,'現物');
  assert.equal(risks[2].score,0);
  assert.ok(risks[1].score>risks[0].score);
});

test('suji lowers only the intersecting wait and never makes it fully safe',()=>{
  const s=fixture();const on=dangerLevels(s,'m4')[0].score;
  const t=fixture();t.seats[3].river=[];
  const off=dangerLevels(t,'m4')[0].score;
  assert.ok(on>0&&on<off);
});

test('risk never reads hidden opponents’ hands',()=>{
  const s=fixture(), expected=dangerLevels(s,'m4');
  s.opponents=[{hand:{tiles:['m5','m6','m4']}}];
  assert.deepEqual(dangerLevels(s,'m4'),expected);
});

test('only playable physical tile variants get live bars and a riichi review keeps the drawn copy',()=>{
  const s=fixture(), advice=[{key:'dp5',prob:.8},{key:'dp5_',prob:.2}];
  const limited=chartForHand(s,advice,{actionable:['m4','p5_']});
  assert.deepEqual([...limited.tiles.keys()],['m4','p5_']);
  assert.equal(limited.best.tile,'p5_');
  s.seats[0].riichi=true;
  assert.deepEqual([...chartForHand(s,advice).tiles.keys()],['p5_']);
});

test('arrow follows individual first action, not combined tile bars or hand order',()=>{
  const s=fixture(),list=[{key:'rm4',prob:.4},{key:'dp5',prob:.32},{key:'rp5',prob:.28}];
  const chart=chartForHand(s,list);
  assert.deepEqual(chart.best,{tile:'m4',riichi:true,prob:.4});
  assert.equal(chart.tiles.get('p5').policy.prob,.32+.28);
  assert.equal(chartForHand(s,[{key:'dp5_',prob:.4},...list]).best.tile,'p5_');
  assert.equal(chartForHand(s,[{key:'hora',prob:.9},...list]).best,null);
  assert.equal(chartForHand(s,[{key:'ankanz1111',prob:.9},...list]).best,null);
  assert.equal(chartForHand(s,[{key:'dp0',prob:.9},...list],{riichiOnly:true}).best.tile,'m4');
});
test('normal five alias never points at the concealed red five',()=>{
  const s=fixture();s.hand.tiles=['p0','m4'];
  const result=chartForHand(s,[{key:'dp5',prob:.75},{key:'dp0',prob:.25}]);
  assert.equal(result.best.tile,'p5_');
  assert.equal(result.tiles.get('p5_').policy.prob,.75);
});
