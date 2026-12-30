import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {adviceSummary,analyzeDiscards,knownTiles} from '../tile-analysis.js';
import {contrast,historical,mixedIsolation} from '../a-evidence.js';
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
test('A names the observed tradeoff and does not infer the opposite trend',()=>{
  const key='役牌と客風/3+/序盤/門前/少ない';
  const table={[key]:{positive:true,n:80,hits:65}};
  assert.match(historical({key,positive:true},table),/役牌を残すと受け入れが少ない場合、80半荘中65半荘で客風を先に切った/);
  assert.equal(historical({key,positive:false},table),'');
  assert.equal(historical({key,positive:true},{}),'');
});
test('A compares remaining copies even when the suggested discard gives up copies',()=>{
  const s=fixture();
  s.seats[1].river=['z6'];
  const choices=[{key:'dz5',label:'打白',prob:.8},{key:'dz6',label:'打發',prob:.2}];
  const x=adviceSummary(s,choices,analyzeDiscards(s,choices),{focused:true,model:'miai-A',rule:'lab',format:'south'});
  assert.match(x.intent.join(''),/白は未見3枚.*發は未見2枚/);
  assert.equal(x.unresolved,true);
  assert.doesNotMatch(x.intent.join(''),/半荘中/);
});

test('A south explains isolated honor vs suit without treating a shape as a verdict',()=>{
  const s=fixture();
  s.hand.tiles[0]='m1';
  const choices=[{key:'dz3',label:'打西',prob:.55},{key:'dm1',label:'打1萬',prob:.45}];
  const show=(extra={})=>adviceSummary(s,choices,analyzeDiscards(s,choices),{focused:true,model:'miai-A',rule:'lab',format:'south',...extra});
  const x=show();
  assert.match(x.intent.join(''),/打西で残す1萬.*2萬・3萬（未見計8枚）.*打1萬なら客風牌の西.*未見3枚/);
  assert.equal(x.unresolved,true);
  assert.equal(x.best.prob,.55);
  for(const extra of [{model:'miai'},{format:'east'},{rule:'soul'}])
    assert.doesNotMatch(show(extra).intent.join(''),/順子のターツ/);
  s.seats[1].hand=['m2'];s.wallOrder=['m3'];
  assert.deepEqual(show().intent,x.intent);
  s.seats[1].river=['m2','m2','m2','m2'];
  assert.doesNotMatch(show().intent.join(''),/順子のターツ/);
});
test('count each unseen connector once and require a live completion',()=>{
  const s=fixture(),a={p:'z3',after:['p5'],total:12,shanten:2};
  const b={...a,p:'p5',after:['z3']};
  const seen=new Map([['z3',4],['p4',1],['p7',4]]);
  const text=mixedIsolation(s,b,a,seen);
  assert.match(text,/打5筒なら客風牌の西.*未見0枚.*3筒・4筒・6筒（未見計11枚）/);
  seen.set('p4',4);
  assert.equal(mixedIsolation(s,a,b,seen),'');
  for(const change of [{threats:1},{reach:true},{total:13},{after:['z3','p5']}]){
    assert.equal(mixedIsolation(s,{...a,...change},b,new Map()),'');
  }
});
test('mixed isolated tiles separate two-sided routes from all connectors',()=>{
  const s=fixture(),a={p:'z3',after:['p5'],total:12,shanten:2};
  const b={...a,p:'p5',after:['z3']};
  const seen=new Map([['z3',1],['p5',1],['p4',1],['p7',2]]);
  const x=mixedIsolation(s,a,b,seen);
  assert.match(x,/両面を作るツモは未見7枚。4筒を引けば3筒・6筒で順子（未見計8枚）、6筒を引けば4筒・7筒で順子（未見計5枚）/);
  seen.set('p7',4);
  const y=mixedIsolation(s,b,a,seen);
  assert.match(y,/両面を作るツモは未見3枚/);
  assert.doesNotMatch(y,/6筒を引けば/);
  seen.set('p3',4);
  assert.match(mixedIsolation(s,a,b,seen),/両面を作るツモはない/);
});
