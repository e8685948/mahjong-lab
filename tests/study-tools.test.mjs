import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {trainingReport,bookmarks,saveBookmarks} from '../study-tools.js';
import {summarizeReview} from '../review-metrics.js';
import {seekGame,restoreWall,locateDecision} from '../retry.js';

test('training uses graded decisions only, overlapping tags and worst relative points first',()=>{
  const frame=(key,other={},extra={})=>({key,snapshot:{round:'東4局',seats:[{},other,{},{}]},...extra});
  const moments=[frame('dm3'),frame('dm4',{riichi:true}),frame('pass'),frame('rm5'),
    frame('dm4',{}, {forced:true}),frame('dm3',{melds:['m123-','p222+']})];
  const advice=i=>[{key:'dm3',label:'打 3萬',prob:.8},{key:'dm4',prob:.1},{key:'rm5',prob:.3}];
  const {grades}=summarizeReview(moments,advice,{probabilistic:true});
  moments.forEach(f=>f.canReach=f.key==='rm5');
  const {groups,ranking}=trainingReport({format:'east',moments},grades,advice);
  assert.deepEqual(ranking.map(r=>r.i),[2,1]);
  assert.equal(ranking[0].outside,true);
  assert.deepEqual(groups.map(g=>[g.total,g.hits]),[[1,1],[2,1],[1,0],[1,0],[5,2],[1,0]]);
  assert.deepEqual(groups[1].misses,[1]);
  assert.equal(trainingReport({format:'south',moments},grades,advice).groups[4].total,0);
});
test('network games cannot be used to reconstruct the wall',()=>{
  assert.throws(()=>locateDecision({friends:true,finished:true,paipu:{}},0));
});
test('seek restores a late decision and continues independently with both old and saved walls',()=>{
  const rules=Majiang.rule({'場数':1,'延長戦方式':0,'途中流局あり':false,'連荘方式':0});
  const players=Array.from({length:4},()=>({action(m,cb){cb?.({});}}));
  const original=new Majiang.Game(players,()=>{},rules),walls=[];
  const deal=original.qipai.bind(original);
  original.qipai=()=>{
    const shan=new Majiang.Shan(rules);
    walls.push([...shan._pai]);deal(shan);
  };
  original.do_sync();
  const {log,qijia}=original._paipu,hand=log[2],before=structuredClone(hand);
  const step=hand.findLastIndex(e=>e.zimo&&(e.zimo.l+qijia+2)%4===0);
  assert.ok(step>120);
  for(const wall of [undefined,walls[2]]){
    const game=new Majiang.Game(players.map(()=>new Majiang.Player()),()=>{},rules);
    const resume=seekGame(game,{hand,wall,step,qijia});
    assert.deepEqual(game._paipu.log[0],hand.slice(0,step+1));
    assert.equal(game._sync,false);
    assert.equal(game.model.shan.paishu,70-(step+1)/2);
    if(wall)assert.deepEqual(game.model.shan._pai,wall.slice(0,game.model.shan.paishu+14));
    let delivered;
    game.call_players=(kind,messages)=>{delivered=messages[hand[step].zimo.l][kind];};
    resume();
    assert.deepEqual(delivered,hand[step].zimo);
    assert.deepEqual(hand,before);
  }
  assert.throws(()=>restoreWall(rules,hand,Array(136).fill('p0')));
});

test('live favorites can be toggled without touching persistent storage',async()=>{
  const entry={id:'in-progress',moments:[{},{}]};
  await saveBookmarks(entry,[1],true);
  assert.deepEqual(bookmarks.get(entry.id).indices,[1]);
  await saveBookmarks(entry,[],true);
  assert.equal(bookmarks.has(entry.id),false);
});
