import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import { assistantId, dennoRecommendation, pxrRecommendation, reportsProbabilities } from '../assistant-ai.js';
import { chartForHand, hasDiscardAdvice } from '../hand-charts.js';
const {adviceFor}=await import('../game-adapter.js');

test('pxr recommendations cannot insert a simulated reach or submit a player action',async()=>{
  const events=[{type:'tsumo',actor:0,pai:'E'}];
  const legal=[{kind:'hora',key:'hora'},{kind:'reach',key:'rz1_',p:'z1_'},
    {kind:'dahai',key:'dm1',p:'m1',label:'打 一萬'},{kind:'dahai',key:'dz1_',p:'z1_',label:'打 東'}];
  const result=await pxrRecommendation({feed:async (seat, actualEvents, items)=>{
    assert.equal(seat,0);assert.equal(actualEvents,events);assert.deepEqual(items,legal.slice(2));return {legalIndex:1};
  }},events,legal);
  assert.deepEqual(adviceFor(result,legal),[{key:'dz1_',label:'打 東',recommended:true}]);
  assert.equal(await pxrRecommendation({feed:()=>({legalIndex:99})},events,legal),null);
});
test('the real Denno AI recommends an available tile from its own hand',()=>{
  const model=new DennoPlayer();
  const rule=Majiang.rule();
  dennoRecommendation(model,{kaiju:{id:0,qijia:0,rule,title:'test',player:['A','B','C','D']}},[]);
  dennoRecommendation(model,{qipai:{zhuangfeng:0,jushu:0,changbang:0,lizhibang:0,
    defen:[25000,25000,25000,25000],baopai:'p1',shoupai:['m123456p123s123z1','','','']}},[]);
  model.action({zimo:{l:0,p:'z7'}});
  const options=model.get_dapai(model.shoupai).map(p=>({kind:'dahai',key:'d'+p,p,label:p}));
  assert(options.length>1);
  const selected=dennoRecommendation(model,{unused:true},options);
  assert(options.some(a=>a.key===selected.recommendationKey));
  assert.equal(Object.hasOwn(adviceFor(selected,options)[0],'prob'),false);
});
test('non-probabilistic advice marks one physical tile without fabricating a score',()=>{
  const snapshot={hand:{tiles:['m1','p4'],draw:'m1'},seats:[{}, {}, {}, {}]};
  const advice=[{key:'dm1_',recommended:true}];
  assert.equal(hasDiscardAdvice(advice),true);
  assert.equal(hasDiscardAdvice([{key:'skip',recommended:true}]),false);
  const chart=chartForHand(snapshot,advice,{actionable:['m1','m1_']});
  assert.deepEqual(chart.best,{tile:'m1_',riichi:false,deterministic:true});
  assert.equal(chart.tiles.get('m1_').policy,undefined);
  assert.equal(chart.tiles.get('m1').recommended,undefined);
  assert.equal(assistantId(undefined),'miai');
  assert.equal(reportsProbabilities('pxr'),false);
});
