import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {knownTiles,analyzeDiscards,adviceSummary} from '../tile-analysis.js';

const s={round:'東1局',hand:{tiles:[...Array.from({length:9},(_,i)=>'m'+(i+1)),'p2','p2','s3','s4'],draw:'z1',melds:[]},
  seats:[
    {wind:'東',river:['s5','s2-'],melds:[]},
    {wind:'南',river:[],melds:['s222+']},
    {wind:'西',river:[],melds:[]},
    {wind:'北',river:[],melds:[]}
  ],dora:['s0'],opponents:[{hand:{tiles:['s5','s2']}}]};

test('ukeire counts red fives together, does not double count called discards and never uses hidden tiles',()=>{
  const visible=knownTiles(s);
  assert.equal(visible.get('s2'),3);
  assert.equal(visible.get('s5'),2);
  const [row]=analyzeDiscards(s,[{key:'dz1_',label:'打 東',prob:.7}]);
  assert.equal(row.shanten,0);
  assert.deepEqual(row.tiles,[{p:'s2',count:1},{p:'s5',count:2}]);
  assert.equal(row.total,3);
  assert.equal(row.furiten,true);
});

test('analyzes each real discard, but skips reactions, impossible discards and nonexistent drawn copies',()=>{
  assert.deepEqual(analyzeDiscards(s,[{key:'pass'},{key:'dm3_'},{key:'dp9'},{key:'dz1_'},{key:'rz1_'}]).map(x=>x.key),['dz1_','rz1_']);
});

test('own open melds count in the hand and in visible tiles only once',()=>{
  const open={hand:{tiles:['m1','m2','m3','m4','m5','m6','p2','p2','s3','s4'],draw:'z1',melds:['m789-']},
    seats:[{river:[],melds:['m789-']},{river:['m9-'],melds:[]}],dora:[]};
  assert.equal(knownTiles(open).get('m9'),1);
  const [row]=analyzeDiscards(open,[{key:'dz1_',label:'打 東',prob:.5}]);
  assert.equal(row.shanten,0); assert.equal(row.total,8);
});

test('advice summary presents the predicted action, round turn, efficiency, and a distinct next option',()=>{
  const view={...s,round:'東3局',seats:[{...s.seats[0],river:['m1','m2','p9','z7','m9','p1']},...s.seats.slice(1)]};
  const picks=[{key:'dp2',label:'打 2筒',prob:.08},{key:'dz1_',label:'打 東（ツモ切り）',prob:.9}];
  const x=adviceSummary(view,picks,analyzeDiscards(view,picks));
  assert.deepEqual([x.turn,x.phase,x.best.prob,x.next.prob],[7,'打牌',.9,.08]);
  assert.equal(x.row.shanten,0);
  assert(x.row.total>0);
  assert(x.intent.some(t=>t.includes('聴牌')));
});

test('does not misattribute discard reasons to a call, or invent numeric scores for other assistants',()=>{
  const picks=[{key:'ponp222+',label:'ポン',prob:.64},{key:'pass',label:'見送り',prob:.36}];
  const x=adviceSummary(s,picks,analyzeDiscards(s,picks));
  assert.equal(x.phase,'鳴き・見送り');
  assert.equal(x.row,null);assert.deepEqual(x.intent,[]);
  const only=[{key:'dz1_',label:'打 東',recommended:true}];
  const pin=adviceSummary(s,only,analyzeDiscards(s,only));
  assert.equal(pin.next,null);assert.equal(pin.best.prob,undefined);
});

test('can identify multiple yaku directions and a visible singleton without using other hands',()=>{
  const view={round:'東3局',hand:{tiles:['s1','s1','s2','s2','s3','s4','s5','s5','s7','z7','z7','p4','m6'],draw:'z6',
    melds:[]},seats:[{wind:'北',river:[]},{wind:'東',river:['z6']},{wind:'南',river:['z6']}]};
  const picks=[{key:'dz6_',label:'打 發',prob:.9},{key:'dm6',label:'打 6萬',prob:.08}];
  const x=adviceSummary(view,picks,analyzeDiscards(view,picks));
  assert.match(x.intent.join(' '),/役牌（中）.*索子の混一色.*七対子.*対々/);
  assert.match(x.intent.join(' '),/發は場に2枚見えていて、重なりにくい/);
});

test('same tile in hand and drawn is one summary candidate; do not merge red fives',()=>{
  const picks=[{key:'dm5',label:'打 5萬',prob:.55},{key:'dm5_',label:'打 5萬（ツモ切り）',prob:.3},
    {key:'dm0',label:'打 赤5萬',prob:.15}];
  assert.equal(adviceSummary(s,picks,[]).next.key,'dm0');
});

test('explains a safe discard against riichi as possible defense, and labels a riichi discard distinctly',()=>{
  const p={key:'dz1_',label:'打 東',prob:.6};
  const row={...p,p:'z1',shanten:2,tiles:[],total:0,safeAgainst:['南'],threats:1,
    after:['m2','m3','m5','p4','p5','p6','p7','p8','s2','s3','s6','s7','s8'],publicOwn:[]};
  assert.match(adviceSummary(s,[p],[row,{key:'dp4',p:'p4',shanten:1}]).intent.join(' '),/降り.*タンヤオ|タンヤオ.*降り/);
  const r={key:'rz1_',label:'立直 · 東',prob:.9};
  assert.match(adviceSummary(s,[r],[{...row, key:r.key, reach:true, shanten:0}]).intent.join(' '),/立直して聴牌/);
});
