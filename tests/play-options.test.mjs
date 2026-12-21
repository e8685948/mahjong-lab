import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import { automaticAction, humanOptions, ROUND_AUTO_DEFAULTS, keepTileOrder } from '../play-options.js';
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

test('turning on the one-character no-calls switch hides open calls and preserves ron',()=>{
  const legal=['pon','chi','daiminkan','hora','pass'].map(kind=>({kind}));
  assert.equal(humanOptions(legal,{noCalls:false}),legal);
  assert.deepEqual(humanOptions(legal,{noCalls:true}).map(x=>x.kind),['hora','pass']);
  assert.deepEqual(humanOptions(legal,{calls:false}).map(x=>x.kind),['hora','pass']);
  assert.equal(humanOptions(legal,{calls:false,noCalls:false}),legal);
});
test('defensive CPU prioritises a riichi opponent’s known safe discard',()=>{
  const hand=Majiang.Shoupai.fromString('m123456789p22s34z1');
  const open=Majiang.Shoupai.fromString('m123p123s123z1122*');
  const he=Array.from({length:4},()=>new Majiang.He());
  he[1].dapai('m1');
  const player={shoupai:hand,_menfeng:0,model:{he,shan:{baopai:[]},shoupai:[hand,open,new Majiang.Shoupai(),new Majiang.Shoupai()]}};
  const legal=[{kind:'dahai',p:'z1_'},{kind:'dahai',p:'m1'}];
  assert.equal(cpuAction(player,legal).p,'z1_');
  assert.equal(cpuAction(player,legal,'defensive').p,'m1');
});

test('after riichi the only human discard is the drawn tile, and it is automatically chosen',async()=>{
  const {afterRiichi}=await import('../play-options.js');
  const draw={kind:'dahai',p:'m3_'}, kept={kind:'dahai',p:'m3'}, kan={kind:'ankan'}, ron={kind:'hora'}, pass={kind:'pass'};
  const locked=afterRiichi({seats:[{riichi:true}]});
  assert.equal(locked,true);
  assert.deepEqual(humanOptions([kept,draw,kan],{},locked),[draw]);
  assert.equal(automaticAction([draw],{locked,tsumogiri:false}),draw);
  assert.equal(automaticAction([ron,draw],{locked,tsumogiri:false}),null);
  assert.equal(automaticAction([ron,draw],{locked,win:true}),ron);
  assert.deepEqual(humanOptions([ron,pass],{},locked),[ron,pass]);
});

test('only Miai gets its stable numbered seat label',async()=>{
  const {cpuSeatLabel}=await import('../play-options.js');
  assert.deepEqual([1,2,3].map(i=>cpuSeatLabel('miai',i)),['Miai 1','Miai 2','Miai 3']);
  assert.equal(cpuSeatLabel('pxr',2),'pxr');
});

test('discard tips are available before riichi and disabled after it, between turns, or in friend rooms',async()=>{
  const {showDiscardHints}=await import('../play-options.js');
  const pre={seats:[{riichi:false},{riichi:true}]};
  const post={seats:[{riichi:true},{riichi:false}]};
  assert.equal(showDiscardHints(pre),true);
  assert.equal(showDiscardHints(post),false);
  assert.equal(showDiscardHints(pre,{friends:true}),false);
  assert.equal(showDiscardHints(pre,{pending:false}),false);
  assert.equal(showDiscardHints(pre,{enabled:false}),false);
});


test('every seating permutation preserves participants, and friend results follow stable room slots',async()=>{
  const {seatOpponents,resultsByRoomSlot}=await import('../play-options.js');
  const types=['friend','miai','friend'], seen=new Set();
  for(const first of [.1,.5,.9])for(const second of [.1,.9]){
    const values=[first,second];
    const order=seatOpponents(types,()=>values.shift());
    seen.add(order.map(x=>x.slot).join(''));
    assert.deepEqual(order.map(x=>x.slot).sort(),[1,2,3]);
    const finish=resultsByRoomSlot(order,{defen:[34000,27000,24000,15000],rank:[1,2,3,4]});
    order.forEach(({type,slot},i)=>{
      assert.equal(type,types[slot-1]);
      assert.equal(finish.defen[slot],[27000,24000,15000][i]);
      assert.equal(finish.rank[slot],i+2);
    });
  }
  assert.equal(seen.size,6);
  assert.deepEqual(types,['friend','miai','friend']);
});

test('a new hand turns auto-sort and open calls back on without changing win or discard automation',()=>{
 const auto={sort:false,noCalls:true,win:true,tsumogiri:true};
 Object.assign(auto,ROUND_AUTO_DEFAULTS);
 assert.deepEqual(auto,{sort:true,noCalls:false,win:true,tsumogiri:true});
 const calls=['pon','chi','daiminkan','pass'].map(kind=>({kind}));
 assert.equal(humanOptions(calls,auto),calls);
});
