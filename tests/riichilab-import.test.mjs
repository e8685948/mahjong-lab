import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import {importRiichiLab} from '../riichilab-import.js';
import {projectReplay,analyzeReplay} from '../replay-analysis.js';

const uuid='00000000-1111-2222-3333-444444444444';
const names=['A','B','C','D'];
const draw=(actor,pai)=>({type:'tsumo',actor,pai});
const discard=(actor,pai,tsumogiri=true)=>({type:'dahai',actor,pai,tsumogiri});
const start={type:'start_game',game_uuid:uuid,names};
const end={type:'end_game',scores:[25000,25000,25000,25000]};
const endRound={type:'end_kyoku'};
const make=(hands,{oya=0,kyoku=1,bakaze='E',honba=0,kyotaku=0,dora='W',draws=[]}={})=>{
  const stock=[];
  for(const s of ['m','p','s'])for(let n=1;n<=9;n++)stock.push(...Array(4).fill(n+s));
  for(const s of ['m','p','s'])stock[stock.indexOf('5'+s)]='5'+s+'r';
  for(const p of 'ESWNPFC')stock.push(...Array(4).fill(p));
  function take(p){const i=stock.indexOf(p);assert(i>=0,'Fixture exhausted '+p);stock.splice(i,1);}
  for(const p of [...hands.flat(),dora,...draws])take(p);
  const tehais=hands.map(h=>[...h,...stock.splice(0,13-h.length)]);
  return {type:'start_kyoku',bakaze,oya,kyoku,honba,kyotaku,dora_marker:dora,scores:[25000,25000,25000,25000],tehais};
};
const r1=make([['1m','2m','3m','5mr','1p','2p','3p','7s','8s','9s','N','E','S'],['4m','6m','6p'],['6p','6p','7p'],['1s','2s','3s','4s','5s','6s','7s','8s','9s','5p','6p','P','P']],{draws:['C']});
const r2=make([[],['1m','2m','3m','1p','2p','3p','1s','2s','3s','4s','5s','E','E'],[],[]],{oya:1,kyoku:2,draws:['9m','9p','N','F']});
const fixture=[
  start,r1,draw(0,'C'),discard(0,'5mr',false),{type:'chi',actor:1,target:0,pai:'5mr',consumed:['4m','6m']},discard(1,'6p',false),
  {type:'pon',actor:2,target:1,pai:'6p',consumed:['6p','6p']},discard(2,'7p',false),
  {type:'hora',actor:3,target:2,pai:'7p'},endRound,
  r2,draw(1,'9m'),{type:'reach',actor:1},discard(1,'9m'),{type:'reach_accepted',actor:1},
  draw(2,'9p'),discard(2,'9p'),draw(3,'N'),discard(3,'N'),draw(0,'F'),discard(0,'F'),
  {type:'ryukyoku',reason:'fanpai'},endRound,end
];
const jsonl=events=>events.map(e=>JSON.stringify(e)).join('\n');

test('four seat imports reconstruct real choices, red chi/pon, reach deposit, mask other hands and use stable distinct identifiers',()=>{
  const entries=Array.from({length:4},(_,player)=>importRiichiLab(jsonl(fixture),{player,finishedAt:0}));
  assert.equal(new Set(entries.map(x=>x.id)).size,4);
  for(const [player,entry] of entries.entries()){
    assert.equal(entry.id,importRiichiLab(jsonl(fixture),{player}).id);
    assert.equal(entry.sourceUrl,'https://riichi.dev/games/'+uuid);
    assert.equal(entry.sourceTerms,'https://riichi.dev/terms');
    assert.equal(entry.sourcePlayer,player);assert.equal(entry.perspective,names[player]);
    assert.equal(entry.finished,true);assert.equal(entry.assistant,'off');
    assert(entry.moments.every(f=>f.advice.length===0&&f.snapshot.seats[0].name===names[player]));
    const analysis=projectReplay(entry);
    assert.equal(analysis.matched,entry.moments.length);
    for(const e of analysis.plan.flatMap(p=>p.events)){
      if(e.type==='start_kyoku')assert(e.tehais.slice(1).flat().every(x=>x==='?'));
      if(e.type==='tsumo'&&e.actor!==0)assert.equal(e.pai,'?');
    }
    for(const {snapshot:s} of entry.moments)assert(s.opponents.every(o=>o.hand.tiles.every(p=>p===null)&&[null,'_'].includes(o.hand.draw)));
  }
  assert.deepEqual(entries[0].moments.map(m=>m.key),['dm0','dz6_']);
  assert.equal(entries[1].moments[0].snapshot.hand.melds[0],'m40-6');
  assert.equal(entries[2].moments[0].snapshot.hand.melds[0],'p666-');
  assert.equal(entries[1].moments[1].key,'rm9_');
  assert.equal(entries[2].moments[1].snapshot.seats[3].score,24000);
  assert.equal(entries[2].moments[1].snapshot.sticks,1);
  assert.equal(entries[2].moments[1].snapshot.seats[0].wind,'南');
  assert.deepEqual(entries[2].moments.map(x=>x.observedRon),[true,false]);
  assert(entries.filter((_,i)=>i!==2).every(e=>e.moments.every(m=>m.observedRon===false)));
});

test('added and closed kans and replacement tiles are reconstructed without leaking future dora',()=>{
  // Actor 1: pon on 4s, later fourth tile arrives as draw -> added kan.
  // Actor 0: closed red pinzu kan on first draw.
  const q=make([['5p','5p','5pr','4s'],['4s','4s','8m'],[],[]],{dora:'W',draws:['5p','E','C','F','N','7m','8p','4s','S']});
  const events=[
    start,q,draw(0,'5p'),{type:'ankan',actor:0,consumed:['5p','5p','5p','5pr']},{type:'dora',dora_marker:'C'},
    draw(0,'E'),discard(0,'4s',false),{type:'pon',actor:1,target:0,pai:'4s',consumed:['4s','4s']},discard(1,'8m',false),
    draw(2,'F'),discard(2,'F'),draw(3,'N'),discard(3,'N'),draw(0,'7m'),discard(0,'7m'),draw(1,'4s'),
    {type:'kakan',actor:1,pai:'4s',consumed:['4s','4s','4s']},draw(1,'S'),discard(1,'S'),{type:'dora',dora_marker:'8p'},
    {type:'ryukyoku',reason:'fanpai'},endRound,end
  ];
  for(const p of [0,1,2,3]){
    const entry=importRiichiLab(JSON.stringify(events),{player:p});
    assert.equal(projectReplay(entry).matched,entry.moments.length);
    if(p===0){assert(entry.moments[0].snapshot.hand.melds.includes('p5550'));assert.deepEqual(entry.moments[0].snapshot.dora,['z3','z7']);}
    if(p===1){assert(entry.moments[1].snapshot.hand.melds.includes('s444-4'));assert(!entry.moments[1].snapshot.dora.includes('p8'));}
  }
});

test('multiple rons and ambiguous abortive draws distinguished; no scores invented for legacy files',()=>{
  const modified=fixture.slice();modified.splice(8,0,{type:'hora',actor:1,target:2,pai:'7p'}); // second ron
  const both=importRiichiLab(jsonl(modified),{player:2});
  assert.equal(both.moments[0].observedRon,true);
  const ambiguous=fixture.map(e=>e.type==='hora'?{type:'ryukyoku',reason:'sanchaho'}:e);
  assert.equal(importRiichiLab(jsonl(ambiguous),{player:2}).moments[0].observedRon,undefined);
  const legacy=fixture.map(e=>e.type==='start_game'?{type:'start_game'}:e.type==='end_game'?{type:'end_game'}:e);
  const item=importRiichiLab(jsonl(legacy),{player:0,sourceUrl:'javascript:alert(1)'});
  assert.equal(item.perspective,'席1');assert.equal(item.sourceUrl,'https://riichi.dev/');assert.equal(item.finalScores,undefined);
});

test('reject unfinished, invalid JSON, masked, three-player and inconsistent logs',()=>{
  assert.throws(()=>importRiichiLab(jsonl(fixture.slice(0,-1))),/完成牌譜/);
  assert.throws(()=>importRiichiLab('not JSON'),/正しくありません/);
  assert.throws(()=>importRiichiLab(jsonl(fixture),{player:4}),/視点/);
  assert.throws(()=>importRiichiLab(jsonl(fixture.map(e=>e===r1?{...r1,tehais:r1.tehais.slice(0,3)}:e))),/四麻/);
  assert.throws(()=>importRiichiLab(jsonl(fixture.map(e=>e===r1?{...r1,tehais:[['?',...r1.tehais[0].slice(1)],...r1.tehais.slice(1)]}:e))),/伏せ牌/);
  assert.throws(()=>importRiichiLab(jsonl(fixture.map(e=>e.type==='chi'?{...e,target:3}:e))),/直前/);
  assert.throws(()=>importRiichiLab(jsonl(fixture.map(e=>e.type==='hora'?{...e,target:0}:e))),/ロンの対象/);
});

test('existing local Denno can analyze imported frames without transmitting any data or fabricating probabilities',async()=>{
  const entry=importRiichiLab(jsonl(fixture),{player:0});
  const map=await analyzeReplay(entry,'denno');
  assert(map.size>0);assert([...map.values()].flat().some(a=>a.recommended===true&&!('prob' in a)));
});
