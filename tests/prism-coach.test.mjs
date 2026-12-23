import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {PrismState} from '../epsilon-client.js';
import {voteGroups,questionText} from '../coach.js';
const start={type:'start_kyoku',bakaze:'S',kyoku:2,oya:1,honba:2,kyotaku:1,dora_marker:'5mr',
 scores:[27000,21000,22000,29000],tehais:[[],[],['1m','2m','3m','4m','5mr','6m','7m','8m','9m','E','E','5p','5p'],[]]};
test('Prism rotates seats and keeps red draw and riichi separate',()=>{
 const p=new PrismState(2);p.event(start);
 p.event({type:'tsumo',actor:1,pai:'?'});
 p.event({type:'reach',actor:1});
 p.event({type:'dahai',actor:1,pai:'E',tsumogiri:true});
 p.event({type:'reach_accepted',actor:1});
 p.event({type:'tsumo',actor:2,pai:'5pr'});
 const view=p.state([{kind:'dahai',p:'p5'},{kind:'reach',p:'p0_'}]);
 assert.deepEqual(view.round.slice(0,7),[0,2,3,5,2,2,68]);
 assert.deepEqual(view.scores,[22000,29000,27000,20000]);
 assert.deepEqual(view.legal.slice(0,2),[[0,13,1,-1,0],[6,13,4,-1,1]]);
 assert.equal(view.hand[13],3);
 assert.deepEqual(view.hand_red,[true,true,false]);
 assert.equal(view.events[0][1],3);
 assert.equal(view.riichi[3],2);
 assert.deepEqual(view.initial_indicator,[4,1]);
});
test('Prism marks the called tile and upgrades an open triplet',()=>{
 const p=new PrismState(2);p.event(start);
 p.event({type:'dahai',actor:0,pai:'5p'});
 p.event({type:'pon',actor:2,target:0,pai:'5p',consumed:['5p','5p']});
 const post=p.state([{kind:'dahai',p:'m1'}]);
 assert.equal(post.round[0],3);assert.equal(post.events[0][6],0);
 p.event({type:'tsumo',actor:2,pai:'5pr'});
 p.event({type:'kakan',actor:2,pai:'5pr'});
 p.event({type:'tsumo',actor:2,pai:'C'});
 const result=p.state([{kind:'hora'}]);
 assert.equal(result.round[12],1);
 assert.deepEqual(result.melds[0][0],[4,13,13,2,3]);
 assert.equal(result.hand[13],0);
});
test('complete votes group equivalent discards, skip forced and missing decisions',()=>{
 const votes=new Map([['A',['dm1','rm2','dp2','dp3']],['B',['dm1_','dm2','dp2']]].map(([t,keys])=>[t,new Map(keys.map((key,i)=>[i,[{key}]]))]));
 const m=['dm3','dm2','dp2','dp3'].map((key,i)=>({key,forced:i===2}));
 assert.deepEqual(voteGroups(['A','B'],votes,m),{split:[1],same:[0],alone:[0],risk:[]});
});
test('questions exclude names and hidden opponent tiles',()=>{
 const snapshot={hand:{tiles:['m1']},round:'東1局',wall:60,honba:0,sticks:0,dora:[],seats:[{name:'SECRET',wind:'東',score:25000}],opponents:[{hand:'SECRET'}]};
 const text=questionText({snapshot,chosen:'打 1萬'},['Miai B 打 1萬'],'どうする？');
 assert.ok(!text.includes('SECRET'));assert.ok(text.includes('Miai B'));
});
test('a named discard in a question uses actual hand, waits and scores',async()=>{
 const {localQuestion}=await import('../coach.js');
 const snapshot={round:'東1局',honba:0,sticks:0,dora:['p3'],wall:60,
   hand:{tiles:['m1','m2','m3','s1','s2','s3','p2','p3','p4','z5','z5','z5','m8'],draw:'p6',melds:[]},
   seats:[...'東南西北'].map(wind=>({wind,score:25000,river:[],melds:[]}))};
 const ctx={entry:{format:'east',rule:'lab',moments:[{snapshot,key:'dp6_',discards:['p6_','m8']}]},ptr:0};
 const answer=localQuestion('六筒切りは？',ctx);
 assert.match(answer,/聴牌/);assert.match(answer,/8萬.*ロン [0-9]+/);
 assert.match(localQuestion('1索切りは？',ctx),/候補にありません/);
});
