import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import { automaticAction, humanOptions, keepTileOrder } from '../play-options.js';
import { cpuAction } from '../cpu.js';
const { matchFormat, matchRules }=await import('../match-settings.js');

test('practice presets distinguish triple ron, double yakuman, and extension',()=>{
  const east=matchFormat('east');
  const ten=matchRules(east,'tenhou'), soul=matchRules(east,'soul'), legacy=matchRules(east);
  assert.deepEqual(['最大同時和了数','ダブル役満あり','延長戦方式'].map(k=>ten[k]),[2,false,2]);
  assert.deepEqual(['最大同時和了数','ダブル役満あり','延長戦方式'].map(k=>soul[k]),[3,true,2]);
  assert.equal(legacy['延長戦方式'],0);
});
test('disabling calls does not hide ron or self-declared kan',()=>{
  const [ron,pon,pass,kan]=['hora','pon','pass','ankan'].map(kind=>({kind}));
  assert.deepEqual(humanOptions([pon,ron,pass],{calls:false}),[ron,pass]);
  assert.deepEqual(humanOptions([kan],{calls:false}),[kan]);
  assert.equal(automaticAction(humanOptions([pon,pass],{calls:false})),pass);
});
test('auto win takes priority and auto tsumogiri pauses for a win',()=>{
  const hit={kind:'hora'},draw={kind:'dahai',p:'p0_'}, other={kind:'dahai',p:'p0'};
  assert.equal(automaticAction([hit,draw],{win:true,tsumogiri:true}),hit);
  assert.equal(automaticAction([hit,draw],{tsumogiri:true}),null);
  assert.equal(automaticAction([other,draw],{tsumogiri:true}),draw);
  assert.equal(automaticAction([other],{tsumogiri:true}),null);
});
test('manual arrangement preserves retained duplicates and appends new tiles',()=>{
  assert.deepEqual(keepTileOrder(['s5','p1','s5','p0'],['m1','p0','s5','s0']),['s5','p0','m1','s0']);
});
test('the two local strategies and Denno AI complete a mixed table',()=>{
  const rule=matchRules(matchFormat('east'));
  const lightweight=new DennoPlayer();
  lightweight.action_zimo=function(a){
    if(a.l!==this._menfeng)return this._callback();
    const legal=this.get_dapai(this.shoupai).map(p=>({kind:'dahai',p,reply:{dapai:p}}));
    this._callback(cpuAction(this,legal,true).reply);
  };
  const weak=new DennoPlayer();
  weak.action_zimo=function(a){
    if(a.l!==this._menfeng)return this._callback();
    const legal=this.get_dapai(this.shoupai).map(p=>({kind:'dahai',p,reply:{dapai:p}}));
    this._callback(cpuAction(this,legal,false).reply);
  };
  let result;
  new Majiang.Game([new DennoPlayer(),lightweight,weak,new DennoPlayer()],r=>result=r,rule).do_sync();
  assert.equal(result.rank.length,4);
  assert.equal(result.defen.reduce((a,b)=>a+b,0),100000);
});
