import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {Seat,adviceFor,miaiDecision,tileName} from '../game-adapter.js';
import {newAudit,recordMiai,auditLines} from '../miai-audit.js';
const legal=['dm0','dm5','dm5_','rm0','rm5','rm5_'].map(key=>({key,kind:key[0]==='d'?'dahai':'reach',p:key.slice(1),reply:{dapai:key.slice(1)+(key[0]==='r'?'*':'')}}));
const reach={type:'reach'};
test('bare reach follows ranked declaration and never silently takes first legal tile',()=>{
  const result={reply:reach,top_k:[{mjai:{type:'dahai',pai:'5mr'},prob:.6},{mjai:reach,label:'reach+dahai 5m tsumogiri',prob:.4}]};
  const d=miaiDecision(result,legal);
  assert.equal(d.selected.key,'rm5_');assert.equal(d.source,'reach');
  assert.equal(miaiDecision({reply:reach},legal).source,'cpu');
  assert.equal(miaiDecision({reply:reach,top_k:result.top_k.slice(0,1)},legal).selected,undefined);
});
test('direct answer stays distinct from policy and from red, normal and drawn copies',()=>{
  for(const [pai,tsumogiri,key] of [['5mr',false,'dm0'],['5m',false,'dm5'],['5m',true,'dm5_']]){
    const d=miaiDecision({reply:{type:'dahai',pai,tsumogiri},top_k:[{mjai:{type:'dahai',pai:'5mr'},prob:.6}]},legal);
    assert.equal(d.raw,key);assert.equal(d.selected.key,key);assert.equal(d.top,'dm0');
  }
  const choice={type:'dahai',pai:'5mr'};
  const rows=adviceFor({top_k:[.1,2,.7,-1].map(prob=>({mjai:choice,prob}))},legal);
  assert.equal(rows[0].prob,.7);assert.equal(rows.length,1);
});
test('red chi, pon, open kan, closed kan and added kan match consumed tiles',()=>{
  for(const [type,pai,consumed] of [['chi','4m',['3m','5mr']],['pon','5m',['5mr','5m']],['daiminkan','5m',['5mr','5m','5m']],['ankan',undefined,['5m','5m','5m','5mr']],['kakan','5mr',['5m','5m','5m']]]){
    const group={kind:type,key:type+'ok',p:pai==='4m'?'m4':pai==='5mr'?'m0':pai?'m5':undefined,consumed:consumed.map(p=>p==='5mr'?'m0':'m'+p[0])};
    const other={...group,p:'m9',key:'wrong',consumed:['m9','m9']};
    assert.equal(miaiDecision({reply:{type,pai,consumed:consumed.reverse()}},[other,group]).selected,group);
  }
});
test('fallback and actual river discrepancy are counted and bounded',async()=>{
  const a=newAudit(),audit=e=>recordMiai(a,e);
  const seat=new Seat(1,{},{audit,fallback(){}});
  seat.enqueue=async()=>null;
  seat._callback=r=>assert.deepEqual(r,{hule:true});
  await seat.answer([{key:'hora',kind:'hora',reply:{hule:true}}]);
  assert.equal(a.cpu,1);
  for(let i=0;i<70;i++)audit({seat:1,round:1,turn:i,stage:'river',selected:'rm0',actual:'dm5_'});
  assert.equal(a.history.length,60);assert.equal(a.riverMismatch,70);
  assert.match(auditLines(a,tileName).join(''),/赤5萬.*ツモ切り/);
});
test('model action ID resolves a bare declaration even when another tile ranks higher',()=>{
  const reply={type:'reach'};
  const result={reply,chosen_action:77,top_k:[
    {action_id:11,mjai:{type:'reach_dahai',pai:'5mr'},prob:.55},
    {action_id:77,mjai:{type:'reach_dahai',pai:'5m',tsumogiri:true},prob:.45}]};
  const d=miaiDecision(result,legal);
  assert.equal(d.selected.key,'rm5_');assert.equal(d.byId,'rm5_');assert.equal(d.top,'rm0');
  const a=newAudit();
  recordMiai(a,{...d,selected:d.selected.key,discard:true});
  assert.equal(a.identified,1);assert.equal(a.idMismatch,0);assert.equal(a.disagree,1);
});
test('real seat hooks compare the callback with the subsequent public discard',async()=>{
  const a=newAudit();
  let submitted;
  const player=new Seat(1,{},{audit:e=>recordMiai(a,e)});
  player._menfeng=1;
  player._callback=r=>submitted=r;
  player.enqueue=async()=>({reply:{type:'dahai',pai:'5m',tsumogiri:true}});
  await player.answer(legal);
  assert.deepEqual(submitted,{dapai:'m5_'});
  player.dapai=()=>{};
  player.action({dapai:{l:1,p:'m5_'}},()=>{});
  assert.equal(a.observed,1);assert.equal(a.riverMismatch,0);
});
