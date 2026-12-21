import {test} from 'node:test';
import assert from 'node:assert/strict';
import {statsFromPaipu,validHandStats,mergeStats,filterStats,summarizeStats} from '../match-stats.js';
const round=(jushu,...events)=>[{qipai:{jushu}},...events];
const win=(l,baojia,defen)=>({hule:{l,baojia,defen}});
const draw=(name,shoupai=[])=>({pingju:{name,shoupai}});
const discard=(l,p)=>({dapai:{l,p}});
const paipu={qijia:2,rank:[2,1,3,4],defen:[24600,38400,22000,15000],log:[
  round(0,discard(2,'p1_*'),{fulou:{l:3}},win(2,null,3900)),
  round(1,{fulou:{l:1}},{fulou:{l:1}},discard(1,'m1_*'),win(2,1,5200),win(3,1,2600)),
  round(2,{gang:{l:0}},draw('荒牌平局',['m123','', '', ''])),
  round(3,draw('九種九牌',['','','','m1'])),
  round(3,discard(3,'m2_*'),discard(0,'s5'),win(3,0,7700)),
  round(0,discard(2,'p3_*'),draw('三家和', ['m1','m2','','m3'])),
  round(0,discard(2,'p3_*'))
]};
test('converts seat winds per hand and counts established riichi and double ron correctly',()=>{
  assert.deepEqual(statsFromPaipu(paipu),{
    hands:6,wins:2,deals:1,riichi:2,calls:1,tsumo:1,winPoints:11600,dealPoints:7800,draws:1,tenpai:1
  });
  assert.equal(statsFromPaipu(paipu,1).wins,1);
  assert.equal(statsFromPaipu({qijia:0,log:[round(0,discard(0,'p3'))]}),null);
});
test('migrates finished games and retains result-only games without diluting hand rates',()=>{
  const legacy={id:'2026-12-20T01-02-03-004Z',format:'east',rule:'tenhou',finished:true,cpus:['miai'],paipu};
  const friend={id:'2026-12-21T03-00-00-000Z',format:'south',rule:'soul',finished:true,friends:true,result:{rank:[4],scores:[5400]}};
  const incomplete={...legacy,id:'ongoing',finished:false};
  const saved=mergeStats([], [legacy,friend,incomplete]);
  assert.equal(saved.length,2); assert.equal(saved[1].at,Date.UTC(2026,11,20,1,2,3,4));
  assert.deepEqual(mergeStats(saved,[legacy]),saved);
  assert.deepEqual(filterStats(saved,{format:'south',opponent:'friend',rule:'soul'}),[saved[0]]);
  assert.deepEqual(filterStats(saved,{opponent:'miai'}),[saved[1]]);
  const a=summarizeStats(saved);
  assert.equal(a.matches,2);assert.equal(a.covered,1);assert.equal(a.last,1);assert.equal(a.position,6);assert.equal(a.hands,6);
});
test('per-player wire summary does not preserve extra fields and invalid stats are ignored',()=>{
  const clean=statsFromPaipu(paipu);
  assert.deepEqual(validHandStats({...clean,concealed:'never persist'}),clean);
  assert.equal(validHandStats({...clean,tenpai:8}),null);
  const entry={id:'game',finished:true,result:{rank:[3],scores:[0]},handStats:{...clean,hands:0}};
  assert.equal(mergeStats([], [entry])[0].hands,null);
});
