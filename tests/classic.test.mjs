import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/classic.js';
import {assistantId,dennoPlayer} from '../assistant-ai.js';
import {cpuType} from '../play-options.js';
const {friendPerspective,analyzeReplay}=await import('../replay-analysis.js');

test('classic engines play and recommend legal discards in a shared replay',async()=>{
  const engines=['efficiency','pressure'];
  const players=[...engines,...engines].map(dennoPlayer);
  // Disable abortive draws as well as ordinary dealer repeats: the replay fixture must have exactly four hands.
  const rule=Majiang.rule({'場数':1,'連荘方式':0,'延長戦方式':0,'トビ終了あり':false,'途中流局あり':false});
  const review=new Majiang.Game(players,()=>{},rule).do_sync()._paipu;
  assert.equal(review.log.length,4);
  const seats=review.player.map(name=>({name}));
  const view=friendPerspective({friends:true,finished:true,moments:[{snapshot:{seats}}]},
    {offset:1,name:'友人',review});
  for(const engine of engines){
    assert.equal(assistantId(engine),engine);
    assert.equal(cpuType(engine),engine);
    const rows=await analyzeReplay(view,engine);
    assert.ok([...rows.values()].some(row=>row.length));
    for(const [i,row] of rows)if(row.length){
      assert.ok(view.moments[i].discards.includes(row[0].key.slice(1)));
    }
  }
});
