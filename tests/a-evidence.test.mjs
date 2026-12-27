import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {adviceSummary,analyzeDiscards,knownTiles} from '../tile-analysis.js';
import {contrast,historical} from '../a-evidence.js';
import {validate} from '../research/a-train.mjs';
const fixture=()=>({round:'東1局',wall:68,dora:[],hand:{tiles:'m4 p5 p7 p7 s2 s4 s0 s5 s7 z2 z3 z5 z6'.split(' '),draw:'m0',melds:[]},
  seats:[...'南西北東'].map(wind=>({wind,river:[],melds:[],score:25000}))});
const list=[{key:'dz3',label:'打西',prob:.6},{key:'dz5',label:'打白',prob:.4}];
function detail(s,model='miai-A'){
  return adviceSummary(s,list,analyzeDiscards(s,list),{focused:true,model,rule:'lab',format:'south'});
}
test('A-only reason gives concrete tradeoff without attributing model intent',()=>{
  const s=fixture(),x=detail(s);
  assert.match(x.intent.join(''),/客風の西.*三元牌の白.*未見3枚/);
  assert.equal(x.best.key,'dz3');assert.equal(x.best.prob,.6);
  assert.doesNotMatch(detail(s,'miai').intent.join(''),/客風の西/);
  s.seats[1].hand=['z5','z5'];s.wallOrder=['z5'];
  assert.deepEqual(detail(s).intent,x.intent);
  s.seats[2].river=['z5','z5'];
  assert.doesNotMatch(detail(s).intent.join(''),/ポンすれば/);
});
test('avoid unsupported role, threat and dora comparisons',()=>{
  for(const update of [s=>s.seats[0].wind='西',s=>s.seats[1].riichi=true,s=>s.dora=['z7']]){
    const s=fixture();update(s);
    assert.equal(contrast(s,...analyzeDiscards(s,list),knownTiles(s)),null);
  }
});
test('require independent support, no majority reversal or low-sample history',()=>{
  const sample=(n,yes)=>({n,yes}),row={train:sample(50,40),validation:sample(10,10),test:sample(10,10)};
  assert.deepEqual(validate({one:{...row,test:sample(10,1)},two:{...row,validation:sample(9,9)},three:{...row,train:sample(50,26)}}),{});
  const table=validate({ok:row});
  assert.match(historical({key:'ok',positive:true},table),/50半荘中40半荘/);
  assert.equal(historical({key:'ok',positive:false},table),'');
});
test('A south training count only appears for matching comparisons and not other rules',()=>{
  const s=fixture();
  const show=opts=>adviceSummary(s,list,analyzeDiscards(s,list),{focused:true,model:'miai-A',format:'south',rule:'lab',...opts}).intent.join('');
  assert.match(show({}),/半荘中\d+半荘で客風を先に切った/);
  for(const opts of [{model:'miai'},{rule:'soul'},{format:'east'},{played:'dz6'}])
    assert.doesNotMatch(show(opts),/半荘中/);
  s.wall=43;
  assert.doesNotMatch(show({}),/半荘中/);
});
test('A retaining a guest wind shows the alternative without claiming the reverse trend',()=>{
  const s=fixture(),choices=list.map((v,i)=>({...v,prob:i?.7:.3}));
  const x=adviceSummary(s,choices,analyzeDiscards(s,choices),{focused:true,model:'miai-A',rule:'lab',format:'south'});
  assert.equal(x.best.key,'dz5');
  assert.equal(x.unresolved,true);
  assert.match(x.intent.join(''),/打白で残るのは客風の西。打西なら三元牌の白.*西は未見3枚、白は未見3枚/);
  assert.doesNotMatch(x.intent.join(''),/半荘中/);
});
