import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards} from '../tile-analysis.js';
import {attackProjection,attackProjectionLines} from '../attack-projection.js';
import {nextTenpai,compareEvidence,compareDiscards} from '../advice-comparison.js';

const fixture=(tiles,draw,melds=[])=>({round:'南4局',wall:32,honba:0,sticks:0,dora:[],hand:{tiles:tiles.split(' '),draw,melds},
 seats:[{wind:'西',score:25000,river:[],melds},{wind:'北',score:25000,river:[],melds:[]},{wind:'東',score:25000,river:[],melds:[]},{wind:'南',score:25000,river:[],melds:[]}]});
const rows=(s,...keys)=>analyzeDiscards(s,keys.map(key=>({key})));

test('one-draw tenpai counts unseen tiles and scores only legal tsumo',()=>{
 const s=fixture('m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s3 z5 z5','z6');
 const [r]=rows(s,'dz6_');const x=attackProjection(s,r);
 assert.equal(x.draws,1);assert.equal(x.total,122);assert.equal(x.denominator,122);
 assert.equal(x.wins,8);assert.equal(x.winningAverage,2550);assert.equal(x.mean,8*2550/122);
 s.seats[3].river=['s1','s1','s1','s1'];const [r2]=rows(s,'dz6_');const y=attackProjection(s,r2);
 assert.equal(y.wins,4);assert.equal(y.denominator,118);
});
test('two-draw calculation removes first draw and keeps actual red dora; no opponent hand input',()=>{
 const s=fixture('m1 m2 m3 m4 m5 m6 p2 p2 s3 s4 z5 z5 m0','z1');
 const [a,b]=rows(s,'dz1_','dm0');
 const x=attackProjection(s,a),y=attackProjection(s,b);
 assert.equal(x.draws,2);assert.equal(x.denominator,122*121);assert.equal(x.wins,64);
 assert.equal(y.wins,x.wins);assert.ok(x.mean>y.mean);
 assert.equal(x.winningAverage,3000);assert.equal(y.winningAverage,1550);
 assert.deepEqual(attackProjection({...s,opponents:[{hand:{tiles:['z1','p2','z5']}}],honba:4,sticks:2},a),x);
 assert.equal(attackProjection({...s,wall:4},a),null);
});
test('open hand with only one yaku-bearing wait excludes the no-yaku completion',()=>{
 const s=fixture('m4 m5 m6 p1 p2 p3 s2 s3 z1 z1','z6',['m123-']);
 const [r]=rows(s,'dz6_');
 const x=attackProjection(s,r);
 assert.equal(r.total,8);assert.equal(x.wins,4);assert.equal(x.winningAverage,1100);
 assert.equal(attackProjectionLines(s,[r]).length,1);
});
test('drawn red and normal are separate score routes; a riichi candidate counts its known riichi yaku',()=>{
 const s=fixture('m1 m2 m3 m4 m5 m0 p1 p2 p3 s2 s3 z5 z5','m6');
 const [normal,red,reach]=rows(s,'dm5','dm0','rm5');
 const a=attackProjection(s,normal),b=attackProjection(s,red),c=attackProjection(s,reach);
 assert.equal(a.wins,b.wins);assert.ok(a.mean>b.mean);assert.ok(c.mean>a.mean);
});
test('structured evidence separates shape and dora facts and preserves the original text consumer',()=>{
 const s=fixture('m1 m2 m3 m4 m5 m6 p2 p2 s3 s4 z5 z5 m0','z1');
 const [a,b]=rows(s,'dz1_','dm0');
 const groups=compareEvidence(s,a,b,{deep:true});
 assert.deepEqual(groups.map(x=>x.kind),['efficiency','value','shape']);
 assert.match(groups.find(x=>x.kind==='shape').facts[1],/5\.3枚/);
 assert.deepEqual(compareDiscards(s,a,b,{deep:true}),groups.flatMap(x=>x.facts));
 assert.equal(nextTenpai(s,a).meanWait,64/12);
});
test('unavailable or incomplete older rows do not break the expandable panel',()=>{
 const s=fixture('m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s3 z5 z5','z6');
 const [r]=rows(s,'dz6_');
 assert.deepEqual(attackProjectionLines(s,[{...r,key:null}]),[]);
 assert.deepEqual(attackProjectionLines({...s,hand:{tiles:[]}},[r]),[]);
});
