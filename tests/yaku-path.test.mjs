import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {yakuPath,isolatedRuns} from '../yaku-path.js';
import {analyzeDiscards,knownTiles,adviceSummary} from '../tile-analysis.js';

function setup(code,p,q){
  const tiles=[...code.matchAll(/([mpsz])(\d+)/g)].flatMap(([,s,d])=>[...d].map(n=>s+n));
  const s={hand:{tiles,draw:tiles.pop(),melds:[]},round:'東1局',wall:40,dora:['z1'],
    seats:[...'南西北東'].map(wind=>({wind,river:[]}))};
  const list=[{key:'d'+p+'_',prob:.6,label:p},{key:'d'+q,prob:.4,label:q}];
  const [a,b]=analyzeDiscards(s,list);
  assert.equal(a.shanten,1);
  return {s,list,job:{a,b,wall:s.wall,melds:[],seen:knownTiles(s),values:['z1','z2','z5','z6','z7'],simpleOK:true,equal:a.total===b.total}};
}
test('value triplet requires two unseen copies, enough draws and a distinct alternative',()=>{
 const {job}=setup('m123456p123s22z345','z5','z4');
 [job.a,job.b]=[job.b,job.a];
 assert.deepEqual(yakuPath(job),{name:'役牌の白',draw:['z5','z5'],cut:['z3']});
 job.seen.set('z5',3);
 assert.equal(yakuPath(job),undefined);
 job.seen.set('z5',2);
 job.wall=7;
 assert.equal(yakuPath(job),undefined);
 job.wall=8;
 job.b={...job.a,p:'z5'};
 assert.equal(yakuPath(job),undefined);
});
test('a closed isolated tile must participate in a complete shortest route',()=>{
 const {job}=setup('m123456p123s22s7z43','z3','s7');
 job.equal=true;
 assert.equal(isolatedRuns(job).x,3);
 job.seen.set('s6',4);
 assert.equal(isolatedRuns(job).x,1);
 job.seen.set('s8',4);
 assert.equal(isolatedRuns(job),undefined);
});
test('only Miai A may use this comparison, and hidden tiles cannot change it',()=>{
 const {s,list}=setup('m123456p123s22z357','z7','z5');
 const run=model=>adviceSummary(s,list,analyzeDiscards(s,list),{model,focused:true,rule:'lab',format:'south'});
 const a=run('miai-A');
 assert.match(a.intent.join(''),/最短の2ツモ.*役牌の白.*役牌の中/);
 assert.ok(a.unresolved);
 s.opponents=[{tiles:['z5','z5']}];
 assert.deepEqual(run('miai-A').intent,a.intent);
 assert.doesNotMatch(run('miai-B').intent.join(''),/最短の2ツモ/);
 s.seats[1].riichi=true;
 assert.doesNotMatch(run('miai-A').intent.join(''),/最短の2ツモ/);
});

test('the exact 123 sanshoku needs a live 3 sou and all four sets',()=>{
 const {job}=setup('m123p123s12z55m45z33','z3','m1');
 assert.equal(job.b.shanten,1);
 assert.equal(yakuPath(job)?.name,'三色同順（123）');
 job.seen.set('s3',4);
 assert.equal(yakuPath(job),undefined);
});
