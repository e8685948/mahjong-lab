import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {simulationInput,simulate,deal} from '../simulation.js';
import {analyzeDiscards} from '../tile-analysis.js';
const fixture=()=>({round:'南1局',wall:45,dora:['z1'],hand:{tiles:'m1 m2 m3 m4 m5 m6 p1 p2 p3 s2 s3 z5 z5'.split(' '),draw:'z6',melds:[]},
 seats:[...'南西北東'].map((wind,i)=>({wind,river:i===1?['z6','s7*']:[],riichi:i===1,melds:[]}))});
function make(s){
  const options=analyzeDiscards(s,['dz6_','rz6_','dp1','dm1'].map(key=>({key})));
  return simulationInput(s,options,'lab');
}
test('public input excludes concealed information, caps distinct options and preserves red fives',()=>{
  const s=fixture(),a=make(s);
  s.opponents=[{hand:['m1']}];s.seats[1].hand=['z7'];s.seats[1].name='secret';
  assert.deepEqual(make(s),a);
  assert.equal(a.options.length,3);
  assert.equal(a.pool.filter(t=>t==='m0').length,1);
  assert.equal(a.pool.length,119);
  s.seats[0].riichi=true;
  assert.equal(make(s),null);
});
test('paired worlds conserve every tile and respect public riichi',()=>{
  const a=make(fixture());
  let seed=821;
  const w=deal(a,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  assert.equal(w.players[1].distance,0);
  assert.ok(!w.players[1].waits.includes('z6'));
  assert.equal(w.wall.length,45);
  assert.equal(w.players.slice(1).reduce((n,x)=>n+x.h.toString().replace(/[mpsz]/g,'').length,0),39);
});
test('simulation is reproducible, independent of candidate order and reports progress',()=>{
  const input=make(fixture()),progress=[];
  const results=simulate(input,16,n=>progress.push(n));
  assert.deepEqual(progress,[16]);
  assert.deepEqual(simulate({...input,options:[input.options[1],input.options[0],input.options[2]]},16),[results[1],results[0],results[2]]);
  for(const r of results){
    assert.ok(r.win+r.loss<=1&&Number.isFinite(r.net));
    assert.equal(r.average===null,r.win===0);
  }
});
import {play} from '../simulation.js';
import {simulationReason} from '../simulation-panel.js';
test('a ron on the initial discard charges the correct seat before paying a new riichi stick',()=>{
  const input=make(fixture()),rule=Majiang.rule();
  const h=Majiang.Shoupai.fromString('m123456p123s234z6');
  const opponent={h,waits:['z6'],distance:0,reach:true,river:new Set()};
  const world={players:[null,opponent,opponent,opponent],wall:[],ura:[]};
  const r=play(input,world,input.options[0],rule);
  assert.equal(r.loss,true);
  assert.ok(r.net<0);
  assert.deepEqual(play(input,world,input.options[1],rule),r);
  opponent.river.add('z6');
  input.wall=0;
  assert.equal(play(input,world,input.options[1],rule).net,-1000);
  assert.equal(play(input,world,input.options[0],rule).net,0);
});
test('last draw tsumo counts points, honba and sticks, even for a furiten hand',()=>{
  const input=make(fixture()),rule=Majiang.rule();
  input.wall=4;input.sticks=1;input.honba=2;
  input.seats[0].river=['s1'];
  const other={waits:[],distance:0,river:new Set()};
  const world={players:[null,other,other,other],wall:['z7','z7','z7','s1'],ura:[]};
  const r=play(input,world,input.options[0],rule);
  assert.ok(r.points>0);
  assert.equal(r.net,r.points+1600);
  assert.equal(r.loss,false);
});
test('results avoid ranking differences within sampling noise',()=>{
  const a={net:300,error:200,win:.3,loss:.1};
  assert.match(simulationReason(make(fixture()).options,[a,{...a,net:0}]),/明確な差は出ません/);
  assert.match(simulationReason(make(fixture()).options,[a,{...a,net:-600}]),/900点/);
});
test('worker runs a full batch for each option using the application core',async()=>{
  const messages=[];
  globalThis.self={postMessage:r=>messages.push(r)};
  try{
    await import('../simulation-worker.js');
    self.onmessage({data:{input:make(fixture()),trials:256}});
    assert.equal(messages.at(-2).n,256);
    assert.equal(messages.at(-1).results.length,3);
  }finally{delete globalThis.self;}
});
