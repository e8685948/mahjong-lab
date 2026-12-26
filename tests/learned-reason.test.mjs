import test from 'node:test';import assert from 'node:assert/strict';
import '../vendor/core.js';
import {reasonFeatures,FEATURE_NAMES} from '../reason-features.js';
import {REASON_MODEL_INFO,learnedEvidence} from '../learned-reason.js';
import {analyzeDiscards,adviceSummary,replayLegalDiscards} from '../tile-analysis.js';
const view={round:'東1局',hand:{tiles:[...Array.from({length:9},(_,i)=>'m'+(i+1)),'p2','p2','s3','s4'],draw:'z1',melds:[]},
  seats:[{wind:'東',river:[],melds:[],score:25000},{wind:'南',river:[],melds:[],score:25000},{wind:'西',river:[],melds:[],score:25000},{wind:'北',river:[],melds:[],score:25000}],dora:[],wall:60};
const legal=replayLegalDiscards({snapshot:view});
const picks=[{key:'dz1_',label:'打 東',prob:.8},{key:'dm5',label:'打 5萬',prob:.2}];
const rows=analyzeDiscards(view,picks);
test('fitted independent model is used by same summary entry for live and replay, no probability changed',()=>{
 const summary=adviceSummary(view,picks,rows,{legalDiscards:legal,model:'miai-A',includeShapes:false});
 assert(summary.learned);assert.match(summary.intent[0],/学習した選択傾向/);assert.equal(summary.best.prob,.8);assert(summary.axes.includes('牌効率'));
 assert.equal(REASON_MODEL_INFO.trainingGames+REASON_MODEL_INFO.holdoutGames,REASON_MODEL_INFO.miaiGames);
 assert(REASON_MODEL_INFO.holdoutTop1>REASON_MODEL_INFO.holdoutBaseline);
 const partial=adviceSummary(view,picks,rows,{legalDiscards:['z1_','m5','p9'],model:'miai-A'});assert(!partial.learned);
 const other=adviceSummary(view,picks,rows,{legalDiscards:legal,model:'pxr'});assert(!other.learned);
});
test('features and evidence never read hidden opponents, wall order, or future outcomes',()=>{
 const all=analyzeDiscards(view,legal.map(p=>({key:'d'+p}))),best=all.find(r=>r.p==='z1');
 const hidden={...view,opponents:[{hand:['z1','z1','z1']}],wallOrder:['z1'],outcome:'ron',seats:view.seats.map(p=>({...p,hand:['z1','z1','z1']}))};
 assert.equal(reasonFeatures(view,best).length,FEATURE_NAMES.length);assert.deepEqual(reasonFeatures(view,best),reasonFeatures(hidden,best));
 assert.deepEqual(learnedEvidence(view,best,all,'miai-A'),learnedEvidence(hidden,best,all,'miai-A'));
 assert.equal(learnedEvidence(view,all.find(r=>r.p==='m5'),all,'miai-A'),null);
});

test('learned suji wording distinguishes partial, complete and actual safe tiles without changing weights',async()=>{
 const {sujiEvidenceDetail}=await import('../learned-reason.js');
 const s={...view,seats:view.seats.map((t,i)=>({...t,riichi:i===1,river:i===1?['m1*']:[]}))};
 const chosen={p:'m4'},alt={p:'p5'};
 assert.match(sujiEvidenceDetail(s,chosen,alt),/南家：1萬の片筋（7萬側の両面は残る）/);
 s.seats[1].river.push('m7_');
 assert.match(sujiEvidenceDetail(s,chosen,alt),/1萬・7萬の筋（両面待ちを除外）/);
 assert.match(sujiEvidenceDetail(s,chosen,alt),/他の待ちには注意/);
 s.seats[1].river.push('m4');assert.equal(sujiEvidenceDetail(s,chosen,alt),null);
 s.seats[1].river=['m1'];s.seats[1].passed=['m4'];assert.equal(sujiEvidenceDetail(s,chosen,alt),null);
 s.seats[1].passed=[];s.seats[1].river=['m1','p5'];assert.equal(sujiEvidenceDetail(s,chosen,alt),null);
 s.seats[1].river=['m5*'];assert.match(sujiEvidenceDetail(s,{p:'m2'},alt),/5萬の筋（両面待ちを除外）/);
 s.seats[1].river=['m2*'];assert.match(sujiEvidenceDetail(s,{p:'m0_'},alt),/片筋（8萬側の両面は残る）/);
 s.seats[1].riichi=false;assert.equal(sujiEvidenceDetail(s,chosen,alt),null);
});
test('real fitted evidence emits the more precise partial-suji explanation for otherwise equivalent candidates',()=>{
 const s={...view,hand:{tiles:[]},seats:view.seats.map((t,i)=>({...t,riichi:i===2,river:i===2?['m1*']:[]}))};
 const row=p=>({p,shanten:1,total:12,tiles:['p1','p3'],after:['m3','p4'],publicOwn:[],externalCopies:0,safeAgainst:[],passedAgainst:[]});
 // Both discards are non-terminal, isolated and otherwise have identical observable features.
 const c=row('m4'),b=row('m5');
 const evidence=learnedEvidence(s,c,[c,b],'miai');
 assert.match(evidence?.fact??'',/西家：1萬の片筋（7萬側の両面は残る）/);
});
