import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards} from '../tile-analysis.js';
import {comparisonCandidate,compareDiscards,nextTenpai,situationContext} from '../advice-comparison.js';

const s={round:'南4局',wall:20,dora:['m4'],hand:{tiles:['m1','m2','m3','m4','m5','m6','p2','p2','s3','s4','z5','z5','m0'],draw:'z1',melds:[]},
seats:[{wind:'西',score:24000,river:[],melds:[]},{wind:'北',score:26000,river:['m5'],melds:[],riichi:true},{wind:'東',score:45000,river:['z1'],melds:[],riichi:true},{wind:'南',score:5000,river:[],melds:[]}]};
const rows=analyzeDiscards(s,[{key:'dz1_',prob:.8},{key:'dm0',prob:.2},{key:'dm5',prob:0}]);
test('AI second is not replaced by an efficiency candidate and deterministic fallback is labeled separately',()=>{
 assert.equal(comparisonCandidate(rows[0],rows[1],rows).source,'AI次点');
 const result=comparisonCandidate(rows[0],null,rows);
 assert.equal(result.source,'牌効率の比較候補');
 assert.notEqual(result.row.key,rows[0].key);
});
test('exact comparison preserves red-dora differences and distinct riichi opponents',()=>{
 const text=compareDiscards(s,rows[0],rows[1]).join('\n');
 assert.match(text,/ドラを多く残す/);
 assert.match(text,/対面（親）の立直.*現物/);
 assert.match(text,/下家の立直.*現物/);
 assert.match(text,/受入れ|待ち/);
 assert.equal(compareDiscards(s,rows[0],rows[0]).length,0);
 assert.deepEqual(compareDiscards({...s,opponents:[{hand:{tiles:['z1','z1']}}]},rows[0],rows[1]),compareDiscards(s,rows[0],rows[1]));
});
test('one-draw wide-wait count cannot exceed available improvements and uses visible information only',()=>{
 const r=rows.find(x=>x.shanten===1);
 assert.ok(r);
 const x=nextTenpai(s,r);
 assert.equal(x.tenpai,r.total);
 assert.ok(x.wide>=0&&x.wide<=x.tenpai);
 assert.deepEqual(nextTenpai({...s,opponents:[{hand:{tiles:['m1','p2','p2']}}]},r),x);
 assert.ok(compareDiscards(s,rows[0],rows[1],{deep:true}).join(' ').includes('次の1ツモ'));
});
test('score context describes rank and distances, without claiming a strategy',()=>{
 assert.match(situationContext(s),/3位.*直上まで2,000点.*直下と19,000点差.*残り20枚/);
 assert.match(situationContext({...s,seats:s.seats.map(x=>({...x,score:24000}))}),/1位相当（同点あり）/);
 assert.equal(situationContext({seats:[]}), '');
});
import {recordedComparison,acceptanceCount} from '../advice-comparison.js';
test('review compares a recorded move outside AI choices and skips same discard or non-discards',()=>{
 assert.equal(recordedComparison(s,rows[0],'dm0').row.p,'m0');
 for(const key of ['dz1','dz1_','win','ds9'])assert.equal(recordedComparison(s,rows[0],key),null);
});
test('acceptance is summarized without per-tile details',()=>{
 assert.equal(acceptanceCount({tiles:[],total:0}),'0種0枚');
 assert.equal(acceptanceCount({tiles:[{p:'m1',count:2},{p:'s3',count:4}],total:6}),'2種6枚');
 assert.doesNotMatch(compareDiscards(s,rows[0],rows[1]).join(' '),/×|だけに残る/);
});

import {positionReasons} from '../advice-comparison.js';
const sample=(p,total=10,after=[])=>({key:'d'+p,p,total,after,shanten:1,reach:false});
test('speed vs immediate safety, reserve counts and private-hand independence',()=>{
 const state={seats:[{}, {riichi:true,wind:'東',passed:['m5'],river:[]}]};
 const a=sample('m0',6,['s2']),b=sample('s2',10,['m5']);
 const lines=positionReasons(state,a,b);
 assert.match(lines[0],/親.*通る.*4枚少ない.*ドラを1枚分/);
 assert.match(lines[1],/0枚.*1枚/);
 assert.deepEqual(positionReasons({...state,opponents:[{hand:{tiles:['s2']}}]},a,b),lines);
 assert.match(positionReasons(state,b,a)[0],/4枚多い.*ドラ.*安全|4枚多い.*ドラ.*通る/);
});
test('split safety never assumes a common safe discard',()=>{
 const result=positionReasons(s,sample('m5'),sample('z1')).join(' ');
 assert.match(result,/下家には通る/);assert.match(result,/対面（親）には通る/);
 assert.doesNotMatch(result,/全員に通る/);
});
test('no fabricated benefit, no comparing different shanten by raw counts',()=>{
 const a=sample('s2',2),b=sample('m3',4);
 assert.match(positionReasons({},a,b).join(''),/決め手は分からない/);
 assert.match(positionReasons({},a,{...b,total:2})[0],/優劣/);
 assert.doesNotMatch(positionReasons({},a,{...b,shanten:2})[0],/枚多い|枚少ない/);
 assert.deepEqual(positionReasons({},a,a),[]);
});
test('discard furiten and riichi have distinct explanations',()=>{
 const a={...sample('z1'),shanten:0,furiten:false},b={...sample('s1'),shanten:0,furiten:true};
 assert.match(positionReasons({},a,b)[0],/フリテンを避け/);
 assert.match(positionReasons({},a,{...a,key:'rz1',reach:true})[0],/立直を保留/);
});
