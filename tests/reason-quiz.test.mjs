import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deriveHypothesis,loadState,saveAnswer,exportAnswers,STORAGE_KEY,DECK_KEY,readDeck,mergeDeck} from '../reason-quiz-store.js';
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
