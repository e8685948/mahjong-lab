import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
const { Bridge, adviceFor, mjaipai, fromMJ, handParts }=await import('../game-adapter.js');
// Majiang is installed globally before the module that extends Majiang.Player.
const board={player_id:[2,3,0,1]};
test('tile identity preserves red-five and honors',()=>{
 assert.equal(mjaipai('m0_'),'5mr');assert.equal(fromMJ('5mr'),'m0');assert.equal(fromMJ('P'),'z5');
 const h=new Majiang.Shoupai(['m0','m5','z1']);h.zimo('z1');
 assert.deepEqual(handParts(h),{tiles:['m0','m5','z1'],draw:'z1',melds:[]});
});
test('private hand and draw are scoped to observer with seat rotation',()=>{
 const b=new Bridge(0);
 const [q]=b.events({qipai:{zhuangfeng:0,jushu:2,changbang:1,lizhibang:2,baopai:'p5',defen:[24000,22000,31000,23000],shoupai:['','','m123456789p1234','']}},board);
 assert.equal(q.oya,2);assert.deepEqual(q.scores,[31000,23000,24000,22000]);assert.equal(q.tehais[0][0],'1m');
 assert.deepEqual(q.tehais[2],Array(13).fill('?'));
 const [z]=b.events({zimo:{l:0,p:''}},board);assert.deepEqual(z,{type:'tsumo',actor:2,pai:'?'});
});
test('reach accepted after discard, not on ron',()=>{
 const b=new Bridge(0);
 assert.deepEqual(b.events({dapai:{l:2,p:'m0_*'}},board).map(e=>e.type),['reach','dahai']);
 const ready=b.events({zimo:{l:3,p:''}},board);assert.deepEqual(ready[0],{type:'reach_accepted',actor:0});
 b.events({dapai:{l:2,p:'m0*'}},board);assert.deepEqual(b.events({hule:{}},board),[]);
});
test('calls identify source seat and correct red tile',()=>{
 const b=new Bridge(0);
 assert.deepEqual(b.events({fulou:{l:2,m:'m055+'}},board),[{type:'pon',actor:0,target:1,pai:'5m',consumed:['5mr','5m']}]);
});
test('recommendations preserve draw vs hand discard',()=>{
 const c={top_k:[{prob:.6,mjai:{type:'dahai',pai:'1m',tsumogiri:true}}]};
 const legal=[{key:'hand',p:'m1',kind:'dahai'},{key:'draw',p:'m1_',kind:'dahai',label:'draw'}];
 assert.deepEqual(adviceFor(c,legal),[{key:'draw',label:'draw',prob:.6}]);
});
