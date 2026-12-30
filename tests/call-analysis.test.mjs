import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards,adviceSummary,knownTiles} from '../tile-analysis.js';
import {analyzeCallReasons} from '../call-analysis.js';
const make=(tiles,called='z5',seat=1)=>({round:'東1局',wall:40,hand:{tiles,draw:null,melds:[]},seats:['南','西','北','東'].map((wind,i)=>({wind,river:i===seat?[called]:[],melds:[],score:25000,riichi:false,active:i===seat})),lastDiscard:{seat,index:0},dora:[]});
const starter=['m1','m2','m3','p1','p2','p3','s2','s3','z5','z5','z1','z1','m9'];
const summary=(s,key,legalCalls,played)=>{const list=[{key,label:key,recommended:true}];return adviceSummary(s,list,analyzeDiscards(s,list),{legalCalls,played,rule:'lab'});};
test('pon and deterministic skip compare actual 13-tile hands and legal post-call discards',()=>{
 const s=make(starter),key='ponz555+';
 const x=summary(s,key,[key]),y=summary(s,'pass',[key]);
 assert.equal(x.phase,'鳴き・見送り');assert.equal(x.row,null);assert.equal(x.best.prob,undefined);assert(!x.learned);
 assert.match(x.intent.join(' '),/見送りは1向聴.*ポン（打9萬を仮定）は聴牌・待ち8枚/);
 assert.match(x.intent.join(' '),/役牌（白）/);assert.match(x.intent.join(' '),/立直の選択肢はなくなる/);
 assert.match(y.intent.join(' '),/門前と立直の選択肢を残す/);assert.equal(y.callRows.length,2);
 // Older pass-only records with a recorded last discard still get the comparison.
 assert.equal(summary(s,'pass').callRows.length,2);
 const noLast={...s,lastDiscard:null};assert(!summary(noLast,'pass').callRows);
 assert.equal(summary(s,'pass',[]).intent.length,0);
});
test('chi uses only the legal source and excludes kuikae including red-five equivalents',()=>{
 const s=make(['m1','m2','m3','p1','p2','p3','s2','s3','s5','z5','z5','z1','z1'],'s4',3);
 const x=summary(s,'chis234-',['chis234-']);
 const c=x.callRows.find(r=>r.key==='chis234-');assert(c);assert(c.choices.length);assert(c.choices.every(r=>r.discard!=='s4'&&r.discard!=='s1'));
 assert.equal(summary(s,'chis234+',['chis234+']).intent.length,0);
 const y=summary(s,'pass');assert(y.callRows.some(r=>r.key==='chis234-'));assert(y.callRows.some(r=>r.key==='chis34-5'));
});
test('daiminkan is evaluated before replacement draw and new dora, never inventing a discard or score',()=>{
 const s=make(['m1','m2','m3','p1','p2','p3','s2','s3','z5','z5','z5','z1','z1']);
 const key='daiminkanz5555+',x=summary(s,key,[key]);
 assert(x.callRows);assert(x.callRows.find(r=>r.key===key).kan);assert.equal(x.callRows.find(r=>r.key===key).discard,null);
 assert.match(x.intent.join(' '),/嶺上牌を引く前/);assert.match(x.intent.join(' '),/新ドラが未確定/);
});
test('red and normal tiles, dora and public safety reserves are compared without opponent concealed info',()=>{
 const s=make(['m1','m2','m3','p1','p2','p3','s0','s5','z5','z5','z1','z1','m9'],'s5',1);
 s.seats[2].riichi=true;s.seats[2].river=['s5','m9'];s.dora=['s4'];
 const key='pons505+',x=summary(s,key,[key]);assert(x.callRows);
 assert(x.intent.some(r=>r.includes('ドラ・赤ドラ')));
 assert(x.intent.some(r=>r.includes('立直者全員に通る保有牌')));
 const hidden={...s,opponents:[{hand:{tiles:['m9','m9','m9']}}],wallOrder:['z1'],seats:s.seats.map(r=>({...r,hand:['m9','m9','m9']}))};
 assert.deepEqual(summary(hidden,key,[key]),x);
});
test('closed or open no-yaku tenpai is not misrepresented as a guaranteed legal win',()=>{
 const s=make(['m1','m2','m3','p4','p5','p6','s2','s3','z4','z4','z1','z1','m9'],'s4',3);s.round='南1局';s.seats[0].wind='西';
 const key='chis234-',x=summary(s,key,[key]);assert(x.callRows);
 const c=x.callRows.find(r=>r.key===key);assert.equal(c.shanten,0);assert.equal(c.yakuWait,0);
 assert.match(x.intent.join(' '),/通常の和了役が確認できない/);
});
test('invalid reaction state, no actual calls and winning decisions keep existing fallback behavior',()=>{
 const s=make(starter);
 assert.equal(summary({...s,hand:{...s.hand,draw:'m9'}},'pass',['ponz555+']).intent.length,0);
 assert.equal(summary(s,'hora',['ponz555+']).intent.length,0);
 assert.equal(summary(s,'pass',['ponz666+']).intent.length,0);
});
test('unchanged shanten after pon opens a legal chi with ordinary yaku',()=>{
 const s=make(['m1','m2','m3','p3','p4','p5','s2','s3','s5','s6','z5','z5','z7']);
 const key='ponz555+',list=[{key,label:key,prob:.8},{key:'pass',label:'pass',prob:.2}];
 const run=(model='miai-A')=>adviceSummary(s,list,[],{model,legalCalls:[key],rule:'lab'});
 const a=run(),b=run('miai-B');
 assert.equal(a.best.prob,.8);
 assert.deepEqual(a.callRows,b.callRows);
 assert.match(a.intent.join('。'),/上家の1索をチーして打5索で6索の役あり聴牌/);
 assert.doesNotMatch(b.intent.join('。'),/上家の1索/);
 s.seats[0].river=['s6'];
 assert.doesNotMatch(run().intent.join('。'),/打5索で6索/);
 s.seats[0].river=[];s.seats[2].river=Array(4).fill('s1');
 assert.doesNotMatch(run().intent.join('。'),/上家の1索/);
 s.wall=4;
 assert(!run().axes.includes('鳴きの変化'));
});
