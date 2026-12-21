import test from 'node:test';
import assert from 'node:assert/strict';
import {miaiTypes,miaiOption,engineOf,botOf,sessionBots,analysisKey} from '../miai-types.js';
import {openMikiri} from '../mikiri-runtime.js';

test('Miai selection preserves legacy B and other engines',()=>{
  assert.equal(miaiOption('B'),'miai');
  assert.equal(botOf('miai'),'B');
  assert.equal(engineOf('pxr'),'pxr');
  for(const bot of miaiTypes){
    assert.equal(engineOf(miaiOption(bot)),'miai');
    assert.equal(botOf(miaiOption(bot)),bot);
  }
});
test('shuffled opponents keep their types and human seats share the training AI',()=>{
  const seats=[{slot:3,type:'miai'},{slot:1,type:'miai'},{slot:2,type:'friend'}];
  assert.deepEqual(sessionBots(seats,['A','B','C'],'H'),['H','C','A','H']);
  assert.deepEqual(sessionBots(seats),['B','B','B','B']);
});
test('replay cache separates Miai bots and retains existing B keys',()=>{
  assert.equal(new Set(miaiTypes.map(bot=>analysisKey('id','miai',bot))).size,4);
  assert.equal(analysisKey('id','miai','B'),JSON.stringify(['id','miai']));
  assert.equal(analysisKey('id','denno','A'),analysisKey('id','denno','B'));
});
test('runtime passes each selected bot to Mikiri as a terminated string',async t=>{
  const memory=new WebAssembly.Memory({initial:1}),calls=[];
  const api={memory,_initialize(){},malloc:()=>8,free(){},mikiri_model_load_bytes:()=>1,
    mikiri_session_create_v2(model,seat,east,ptr){
      const bytes=new Uint8Array(memory.buffer,ptr,2);
      assert.equal(bytes[1],0);
      calls.push([seat,east,String.fromCharCode(bytes[0])]);
      return 1;
    }};
  t.mock.method(WebAssembly,'instantiate',async()=>({instance:{exports:api}}));
  const model=await openMikiri(null,new Uint8Array(2));
  miaiTypes.forEach((bot,i)=>model.session(i,false,bot));
  model.session(0);
  assert.deepEqual(calls,[[0,0,'A'],[1,0,'B'],[2,0,'C'],[3,0,'H'],[0,1,'B']]);
});
