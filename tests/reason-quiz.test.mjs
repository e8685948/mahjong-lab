import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deriveHypothesis,loadState,saveAnswer,exportAnswers,STORAGE_KEY,DECK_KEY,readDeck,mergeDeck,previewAnswerRestore,restoreAnswers} from '../reason-quiz-store.js';
import '../vendor/core.js';
import {analyzeDiscards} from '../tile-analysis.js';
// Synthetic test fixture; no actual research game or private answer committed.
const snapshot={round:'南2局',honba:0,sticks:0,wall:60,dora:['s2'],hand:{tiles:['m1','m2','m3','m4','m5','m6','p1','p2','p3','p4','p5','s7','s7'],draw:'z1',melds:[]},seats:['東','南','西','北'].map(wind=>({wind,score:25000,river:[],melds:[],riichi:false}))};
const legal=snapshot.hand.tiles.filter((x,i,a)=>a.indexOf(x)===i).map(p=>'d'+p).concat('dz1_');
const row=(key)=>{const r=analyzeDiscards(snapshot,legal.map(key=>({key}))).find(r=>r.key===key);return {key,shanten:r.shanten,total:r.total,tiles:r.tiles,safeAgainst:r.safeAgainst}};
const cases=[1,2].map(i=>({id:'a1-999999:'+i,model:'miai-A',format:'south',snapshot,legal,selected:{...row('dz1_'),prob:.75},alternative:row('dm1')}));
test('deck validates shape and legal candidates, merges new questions without replacing answered IDs',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const deck=xs=>JSON.stringify({version:1,cases:xs});
 assert.equal(mergeDeck(storage,deck([cases[0]])).length,1);
 assert.equal(mergeDeck(storage,deck(cases)).length,2);
 assert.equal(mergeDeck(storage,deck(cases)).length,2);
 assert.equal(readDeck(map.get(DECK_KEY)).length,2);
 const changed={...cases[0],selected:{...cases[0].selected,prob:.5}};
 assert.throws(()=>mergeDeck(storage,deck([changed])));
 assert.throws(()=>mergeDeck(storage,deck([{...cases[0],legal:[]}])));
 assert.equal(readDeck(map.get(DECK_KEY)).length,2);
});
test('user reason forms explicitly unverified hypothesis with relevant verification plans',()=>{
 const h=deriveHypothesis('タンヤオがある。5筒が3枚見えなら4筒切り');
 assert.deepEqual(h.axes,['yaku','available']);assert.equal(h.status,'unverified');assert.equal(h.verificationPlan.length,2);
 assert.equal(deriveHypothesis('未分類').axes[0],'other');
});
test('answers survive reloading and editing, export binds exact original case',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 let s=loadState(storage);assert.deepEqual(s.answers,{});
 s=saveAnswer(storage,s,cases[0].id,'タンヤオ','2026-12-28T00:00:00Z');
 s=saveAnswer(storage,s,cases[1].id,'安全牌を残す');
 s=loadState(storage);assert.equal(Object.keys(s.answers).length,2);
 s=saveAnswer(storage,s,cases[0].id,'良形変化');
 assert.equal(s.answers[cases[0].id].reason,'良形変化');
 const e=exportAnswers(loadState(storage),cases);assert.equal(e.items.length,2);assert.equal(e.items[0].case.id,e.items[0].answer.id);
 assert.throws(()=>saveAnswer(storage,s,cases[0].id,' '));
 map.set(STORAGE_KEY,'not-json');assert.throws(()=>loadState(storage));assert.equal(map.get(STORAGE_KEY),'not-json');
});
test('answer backup restores only matching cases and regenerates unverified hypotheses',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const s=saveAnswer(storage,loadState(storage),cases[0].id,'タンヤオ','2026-12-28T00:00:00Z');
 const backup=exportAnswers({...s,answers:{...s.answers,[cases[1].id]:{id:cases[1].id,reason:'現物を残す',hypothesis:{status:'verified'},updatedAt:'2026-12-28T00:00:00Z'}}},cases);
 let result=previewAnswerRestore({version:1,answers:{}},cases,backup);
 assert.equal(result.newAnswers.length,2);
 assert.equal(result.newAnswers[1].hypothesis.status,'unverified');
 assert.deepEqual(result.newAnswers[1].hypothesis.axes,['defense']);
 assert.equal(previewAnswerRestore(s,[cases[0]],backup).missing.length,1);
 assert.equal(previewAnswerRestore(s,[{...cases[0],selected:{...cases[0].selected,prob:.8}}],backup).mismatched.length,1);
 const restored=restoreAnswers(storage,s,cases,backup);
 assert.equal(restored.restored,1);
 assert.equal(loadState(storage).answers[cases[1].id].reason,'現物を残す');
 assert.equal(restoreAnswers(storage,restored.state,cases,backup).restored,0);
});
test('answer backup restores new responses without overwriting conflicts unless explicitly chosen',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const s=saveAnswer(storage,loadState(storage),cases[0].id,'現物');
 const backup=exportAnswers({version:1,answers:{[cases[0].id]:{id:cases[0].id,reason:'良形'},[cases[1].id]:{id:cases[1].id,reason:'役牌'}}},cases);
 let r=restoreAnswers(storage,s,cases,backup);
 assert.equal(r.restored,1);
 assert.equal(r.preview.conflicts.length,1);
 assert.equal(r.state.answers[cases[0].id].reason,'現物');
 assert.equal(r.state.answers[cases[1].id].reason,'役牌');
 r=restoreAnswers(storage,r.state,cases,backup,{overwriteConflicts:true});
 assert.equal(r.restored,1);assert.equal(loadState(storage).answers[cases[0].id].reason,'良形');
});
test('malformed, duplicate, mismatched and failed-write backups never silently mutate existing answers',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const s=saveAnswer(storage,loadState(storage),cases[0].id,'既存');
 const backup=exportAnswers({version:1,answers:{[cases[1].id]:{id:cases[1].id,reason:'タンヤオ'}}},cases), before=map.get(STORAGE_KEY);
 for(const malformed of [{...backup,items:[backup.items[0],backup.items[0]]},{...backup,items:[{...backup.items[0],answer:{id:cases[0].id,reason:'誤ID'}}]},{...backup,items:[{...backup.items[0],answer:{id:cases[1].id,reason:' '}}]}]){
  assert.throws(()=>restoreAnswers(storage,s,cases,malformed));assert.equal(map.get(STORAGE_KEY),before);
 }
 assert.equal(restoreAnswers(storage,s,[cases[0]],backup).restored,0);
 assert.equal(restoreAnswers(storage,s,[cases[0],{...cases[1],selected:{...cases[1].selected,prob:.8}}],backup).restored,0);
 const failure={...storage,setItem:()=>{throw Error('QuotaExceededError')}};
 assert.throws(()=>restoreAnswers(failure,s,cases,backup),/QuotaExceededError/);
 assert.equal(map.get(STORAGE_KEY),before);assert.equal(s.answers[cases[1].id],undefined);
});
