import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards} from '../tile-analysis.js';
import {futureLines,futureInput,describeFuture} from '../future-lines.js';
function setup(tiles,melds=[]){
 const s={round:'東1局',wall:36,dora:[],hand:{tiles:tiles.split(' '),draw:'z6',melds},
 seats:[{wind:'南',river:[],melds},{river:[]},{river:[]},{river:[]}]};
 const [row]=analyzeDiscards(s,[{key:'dz6_'}]);
 return {s,row,input:futureInput(s,row,'lab')};
}
test('tenpai can change a closed wait to two live waits without disclosing any opponent hands',()=>{
 const {s,row,input}=setup('m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s4 z5 z5');
 assert.equal(input.distance,0);
 const [line]=futureLines(input);
 assert.equal(line.current.total,4);assert.equal(line.total,8);
 assert.match(describeFuture(line,0),/1種4枚から2種8枚/);
 assert.deepEqual(futureInput({...s,opponents:[{hand:{tiles:['s3']}}]},row,'lab'),input);
 assert.equal(futureInput({...s,wall:7},row),null);
 assert.equal(futureInput(s,{...row,reach:true}),null);
});
test('legal advancing routes to yaku-bearing wins use only remaining copies',()=>{
 for(const [tiles,n] of [['m1 m2 m3 m4 m5 m6 p2 p2 s3 s4 z5 z5 m0',1],['m1 m2 m3 p2 p3 s3 s4 z5 z5 m8 m9 p7 p8',2]]){
  const {input}=setup(tiles);assert.equal(input.distance,n);
  const lines=futureLines(input);assert.ok(lines.length);
  for(const line of lines){
   assert.equal(line.path.length,n);const left={...input.remaining};
   let h=Majiang.Shoupai.fromString(input.hand);
   for(const {draw,cut} of line.path){
    assert.ok(left[draw]-->0);h.zimo(draw);assert.ok(h.get_dapai().includes(cut));h.dapai(cut);
   }
   assert.equal(Majiang.Util.xiangting(h),0);
   for(const w of line.wins){assert.equal(w.count,left[w.p]);assert.ok(w.roles.length&&w.points>0);}
  }
  if(n===2)assert.equal(futureLines({...input,remaining:{}}).length,0);
 }
});
test('open hand excludes completions without yaku',()=>{
 const {input}=setup('m4 m5 m6 p1 p2 p3 s2 s3 z1 z1',['m123-']);
 const lines=futureLines(input);
 assert.ok(lines.length);assert.match(describeFuture(lines[0],0),/場風 東/);
 for(const line of lines)for(const w of line.wins)assert.ok(w.roles.length&&!w.roles.includes('門前ツモ'));
 assert.deepEqual(futureLines({...input,remaining:{s4:4}}),[]);
});
