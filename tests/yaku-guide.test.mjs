import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards} from '../tile-analysis.js';
import {yakuGuide} from '../yaku-guide.js';

function guide(tiles,{draw='z4',melds=[],river=[],reach=false,opponents=[]}={}){
  const s={hand:{tiles:tiles.split(' '),draw,melds},round:'東2局',seats:[{wind:'南',river,melds,score:25000}],wall:40,opponents};
  const row=analyzeDiscards(s,[{key:(reach?'r':'d')+draw+'_'}])[0];
  return yakuGuide(s,row,'soul');
}
test('a missing tile is identified and hidden opponent hands do not affect plans',()=>{
  const tiles='m1 m2 m3 p1 p2 p3 s2 s3 m5 m5 p7 z5 z5';
  const g=guide(tiles);
  assert.match(g.plans.find(x=>x.name==='三色同順').why,/1索/);
  assert.ok(g.names.includes('役牌 白'));
  assert.deepEqual(guide(tiles,{opponents:[{hand:{tiles:Array(4).fill('s1')}}]}),g);
  assert.ok(!guide(tiles,{river:Array(4).fill('s1')}).names.includes('三色同順'));
});
test('normal ron, tsumo, riichi and furiten are distinguished on a one-sided yaku wait',()=>{
  const tiles='m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s3 z1 z1';
  const [low,high]=guide(tiles).waits;
  assert.deepEqual(low.ron,['三色同順']);
  assert.deepEqual(high.ron,[]);
  assert.deepEqual(high.tsumo,['門前ツモ']);
  assert.deepEqual(guide(tiles,{reach:true}).waits[1].ron,['立直']);
  assert.deepEqual(guide(tiles,{river:['s1']}).names,['三色同順']);
});
test('open hand uses the real meld and cannot gain menzen tsumo',()=>{
  const g=guide('m4 m5 m6 p1 p2 p3 s2 s3 z1 z1',{melds:['m123-']});
  assert.deepEqual(g.waits[0].ron,['三色同順']);
  assert.deepEqual(g.waits[1].tsumo,[]);
});
test('honor pair break and red five in a straight are handled',()=>{
  const g=guide('m1 m2 m3 m4 m0 m6 m7 m8 s1 s4 p3 p7 z5',{draw:'z5'});
  assert.match(g.broken,/白/);
  assert.match(g.plans.find(x=>x.name==='一気通貫').why,/9萬/);
});
test('seven pairs and thirteen orphans are scored as special hands',()=>{
  assert.ok(guide('m1 m1 m9 m9 p1 p1 p9 p9 s2 s2 s9 s9 z1').names.includes('七対子'));
  const g=guide('m1 m9 p1 p9 s1 s9 z1 z2 z3 z4 z5 z6 z7',{draw:'s5'});
  assert.equal(g.waits.length,13);
  assert.match(g.names[0],/国士無双/);
});
