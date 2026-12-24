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
import {recordedComparison,tileDifference} from '../advice-comparison.js';
test('review compares a recorded move outside AI choices and skips same discard or non-discards',()=>{
 assert.equal(recordedComparison(s,rows[0],'dm0').row.p,'m0');
 for(const key of ['dz1','dz1_','win','ds9'])assert.equal(recordedComparison(s,rows[0],key),null);
});
test('exclusive improvements compare like shanten, normalize red and never double count shared tiles',()=>{
 const a={shanten:1,p:'m1',tiles:[{p:'m5',count:2},{p:'z1',count:3}]};
 const b={shanten:1,p:'m2',tiles:[{p:'m0',count:2},{p:'p2',count:1}]};
 const lines=tileDifference(a,b);
 assert.equal(lines.length,2);assert.match(lines[0],/計3枚/);assert.match(lines[1],/計1枚/);
 assert.deepEqual(tileDifference(a,{...b,shanten:0}),[]);
});
