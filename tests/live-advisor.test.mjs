import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {LiveAdvisor} from '../live-advisor.js';
const legal=[{kind:'dahai',key:'dm1',p:'m1',label:'打 1萬'}];
const model={player_id:[0,1,2,3]};
function setup(){
  const calls=[],closed=[];
  const advisor=new LiveAdvisor(true,{convert:(msg)=>[msg],factory:(id,bot)=>({
    init:async()=>{calls.push(['init',id,bot]);},
    feed:async f=>{calls.push(['feed',id,f.msg]);return f.legal.length?{recommendationKey:f.legal[0].key}:null;},
    close:()=>closed.push(id)
  })});
  return {advisor,calls,closed};
}
test('new live engine receives masked own messages and remains separate from original scoring',async()=>{
  const {advisor,calls,closed}=setup();
  advisor.observe({kaiju:{id:0}},model);
  advisor.observe({qipai:{shoupai:['OWN','SECRET1','SECRET2','SECRET3']}},model);
  advisor.observe({zimo:{l:1,p:'s9'}},model);
  advisor.observe({zimo:{l:0,p:'m1'}},model,legal);
  const first=await advisor.analyze('denno','B',legal);
  assert.deepEqual(first,[{key:'dm1',label:'打 1萬',recommended:true}]);
  const sent=JSON.stringify(calls);
  assert(!sent.includes('SECRET'));assert(!sent.includes('s9'));assert(sent.includes('OWN'));
  const second=await advisor.analyze('miai','A',legal);
  assert.deepEqual(second,first);assert.deepEqual(closed,['denno']);
  const count=calls.length;await advisor.analyze('miai','A',legal);assert.equal(calls.length,count);
  advisor.observe({dapai:{l:0,p:'m1'}},model);
  advisor.observe({zimo:{l:0,p:'m1'}},model,legal);
  await advisor.analyze('miai','A',legal);assert.equal(calls.length,count+2);
  advisor.close();assert.deepEqual(closed,['denno','miai']);
});
test('stale results cannot survive resetting or changing engines',async()=>{
  let resolve;
  const advisor=new LiveAdvisor(true,{convert:msg=>[msg],factory:()=>({init:()=>Promise.resolve(),feed:()=>new Promise(r=>{resolve=r;}),close(){}})});
  advisor.observe({kaiju:{id:0}},model,legal);
  const p=advisor.analyze('miai','A',legal);
  while(!resolve)await Promise.resolve();
  advisor.reset();resolve({recommendationKey:'dm1'});
  await assert.rejects(p,{name:'AbortError'});
  assert.deepEqual(await advisor.analyze('off','A',legal),[]);
});
