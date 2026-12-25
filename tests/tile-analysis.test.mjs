import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {knownTiles,analyzeDiscards,adviceSummary,replayLegalDiscards} from '../tile-analysis.js';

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

const fullView={round:'東1局',hand:{tiles:[...Array.from({length:9},(_,i)=>'m'+(i+1)),'p2','p2','s3','s4'],draw:'z1',melds:[]},
  seats:[{wind:'東',river:[],melds:[]},{wind:'南',river:['z7'],passed:['m5'],riichi:true,melds:[]},{wind:'西',river:[],melds:[]},{wind:'北',river:[],melds:[]}],dora:[]};
const summarize=(view,key,opts={})=>{
  const picks=[{key,label:key,recommended:true}];
  return adviceSummary(view,picks,analyzeDiscards(view,picks),{includeShapes:false,...opts});
};
test('deterministic top-only recommendation independently compares every legal discard',()=>{
  const legal=replayLegalDiscards({snapshot:fullView});
  const x=summarize(fullView,'dm5',{legalDiscards:legal});
  assert.match(x.intent.join(' '),/打東なら聴牌・待ち8枚（推奨は1向聴・受入れ11枚）/);
  assert.match(x.intent.join(' '),/立直者全員に通る牌/);
  assert.match(x.intent.join(' '),/南家の立直後に通過した牌/);
  assert.doesNotMatch(x.intent.join(' '),/現物|受入れが最多/);
  assert.equal(x.best.prob,undefined);
  assert.equal(x.next,null);
  assert.match(summarize(fullView,'dz1_',{legalDiscards:legal}).intent.join(' '),/合法な打牌全体では向聴数が最小/);
});
test('does not infer full legality for an older after-call frame or unknown candidate',()=>{
  const h={...fullView.hand,draw:null};
  assert.deepEqual(replayLegalDiscards({snapshot:{...fullView,hand:h}}),[]);
  assert.deepEqual(replayLegalDiscards({snapshot:{...fullView,hand:h},discards:['m2','p2']}),['m2','p2']);
  assert.deepEqual(replayLegalDiscards({snapshot:{...fullView,seats:[{riichi:true}]}}),[]);
  const x=summarize(fullView,'dm5',{legalDiscards:['m5','z1_','p9']});
  assert.doesNotMatch(x.intent.join(' '),/合法な打牌全体|打東なら|降り・回し打ち/);
});
test('no defense tradeoff is inferred if an equally efficient legal discard is also safe',()=>{
  const v={...fullView,seats:[fullView.seats[0],{...fullView.seats[1],passed:['m5','z1']},...fullView.seats.slice(2)]};
  const x=summarize(v,'dm5',{legalDiscards:replayLegalDiscards({snapshot:v})});
  assert.match(x.intent.join(' '),/速度以外の狙いは断定できない/);
  assert.doesNotMatch(x.intent.join(' '),/降り・回し打ち|速度を落としても/);
});
test('partial safety against one of two riichi does not imply safety against both',()=>{
  const v={...fullView,seats:[...fullView.seats.slice(0,2),{wind:'西',riichi:true,river:[],melds:[]},fullView.seats[3]]};
  const x=summarize(v,'dm5',{legalDiscards:replayLegalDiscards({snapshot:v})});
  assert.match(x.intent.join(' '),/ほかの立直者には安全とは限らない/);
  assert.doesNotMatch(x.intent.join(' '),/降り・回し打ち|立直者全員に通る牌/);
});

test('core normal-five alias removes the drawn normal five, not the concealed red five',()=>{
  const v={hand:{tiles:['m4','m5','m6','m6','p1','p2','p3','p0','s1','s2','s3','s4','s6'],draw:'p5',melds:[]},seats:[]};
  const h=Majiang.Shoupai.fromString(v.hand.tiles.join('')).zimo('p5');
  const legal=h.get_dapai();
  assert(legal.includes('p5')&&legal.includes('p5_'));
  const rows=analyzeDiscards(v,legal.map(p=>({key:'d'+p})));
  assert.equal(rows.length,legal.length);
  const a=rows.find(x=>x.key==='dp5'),b=rows.find(x=>x.key==='dp5_');
  assert.deepEqual([a.shanten,a.tiles,a.total],[b.shanten,b.tiles,b.total]);
  assert.equal(a.after.filter(p=>p==='p5').length,1);
});

test('decision axes distinguish efficiency, defense with increased shanten, and position',()=>{
  const legal=replayLegalDiscards({snapshot:fullView});
  assert.deepEqual(summarize(fullView,'dm5',{legalDiscards:legal}).axes,['降り','場況']);
  assert.deepEqual(summarize(fullView,'dz1_',{legalDiscards:legal}).axes,['牌効率']);
  const v={...fullView,seats:[fullView.seats[0],{...fullView.seats[1],passed:['m5','z1']},...fullView.seats.slice(2)]};
  assert.deepEqual(summarize(v,'dm5',{legalDiscards:legal}).axes,['場況']);
});
test('preserving shanten while choosing a safe tile over more acceptance is playing around',()=>{
  const v={hand:{tiles:['m1','m3','m5','m7','m9','p1','p3','p5','p7','s1','s3','s5','z1'],draw:'z2',melds:[]},
    seats:[{wind:'東',river:[],score:30000},{wind:'南',river:['m5'],riichi:true,score:25000},{wind:'西',river:[],score:25000},{wind:'北',river:[],score:20000}],wall:15};
  const x=summarize(v,'dm5',{legalDiscards:replayLegalDiscards({snapshot:v})});
  assert.deepEqual(x.axes,['降りて回る','場況']);
  assert.match(x.intent.join(' '),/現在1位・残り15枚/);
  const noThreat={...v,seats:v.seats.map(x=>({...x,riichi:false})),dora:['m8']};
  const y=summarize(noThreat,'dm1',{legalDiscards:replayLegalDiscards({snapshot:noThreat})});
  assert(y.axes.includes('打点'));assert.match(y.intent.join(' '),/打9萬よりドラを1枚分多く残せる/);
});
test('mountain reading only uses visible copies; unknown decisions are not assigned invented motives',()=>{
  const v={...fullView,seats:[fullView.seats[0],{wind:'南',river:['z1']},{wind:'西',river:['z1']},{wind:'北',river:[]}],
    opponents:[{hand:{tiles:['m5','m5','m5']}}]};
  const legal=replayLegalDiscards({snapshot:v});
  const x=summarize(v,'dz1_',{legalDiscards:legal});
  assert(!x.axes.includes('山読み'));assert.match(x.intent.join(' '),/東は場に2枚見えていて/);
  assert(!summarize(v,'dm5',{legalDiscards:legal}).axes.includes('山読み'));
  const r=summarize(v,'rz1_',{legalDiscards:legal});assert(r.axes.includes('打点'));assert.match(r.intent.join(' '),/立直で1翻/);
  assert.deepEqual(summarize(v,'dm5').axes,['判断材料不足']);
});

test('equal-visibility East and South alternatives never get a mountain-reading explanation',()=>{
 const v={round:'東1局',hand:{tiles:['m1','m2','m3','p2','p3','p4','s2','s3','s4','z4','z4','z1','z2'],draw:'z3',melds:[]},seats:[{wind:'東',river:[],melds:[]},{wind:'南',river:['z1','z2'],melds:[]},{wind:'西',river:['z1','z2'],melds:[]},{wind:'北',river:[],melds:[]}],dora:[]};
 for(const key of ['dz1','dz2']){
  const x=summarize(v,key,{legalDiscards:replayLegalDiscards({snapshot:v}),model:'miai-A'});
  assert(!x.axes.includes('山読み'));assert.match(x.intent.join(' '),/場に2枚見えていて/);
 }
});
