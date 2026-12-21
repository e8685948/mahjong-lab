import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
const { matchFormat, matchRules, openingHands, opponentHands }=await import('../match-settings.js');
const { Bridge }=await import('../game-adapter.js');

test('match format sets round count and Miai scoring mode together',()=>{
  assert.deepEqual([matchRules(matchFormat('east'))['場数'],matchFormat('east').eastOnly],[1,true]);
  assert.deepEqual([matchRules(matchFormat('south'))['場数'],matchFormat('south').eastOnly],[2,false]);
  assert.equal(matchFormat('invalid').id,'east');
});
test('replay snapshots retain each seat opening and later hand, respecting relative positions',()=>{
  const model={player_id:[2,3,0,1],shoupai:['m123456789z1123','p123456789z1123','s123456789z1123','m334455667z5566'].map(s=>Majiang.Shoupai.fromString(s))};
  const opening=openingHands(model); model.shoupai[3].zimo('m9');
  const other=opponentHands(model,opening,2);
  assert.deepEqual(other.map(x=>[x.wind,x.id]),[['北',1],['東',2],['南',3]]);
  assert.equal(other[0].opening.length,13);
  assert.equal(other[0].hand.tiles.length,13);assert.equal(other[0].hand.draw,'m9');
  model.shoupai[3].dapai('m9_');
  assert.equal(other[0].hand.draw,'m9');
});
test('render-only reveals do not alter the concealed-hand inputs given to Miai',()=>{
  const b={player_id:[0,1,2,3],shoupai:['m123456789z1123','p123456789z1123','s123456789z1123','m334455667z5566'].map(s=>Majiang.Shoupai.fromString(s))};
  assert.equal(opponentHands(b,openingHands(b),0).length,3);
  const [e]=new Bridge(0).events({qipai:{zhuangfeng:1,jushu:0,changbang:0,lizhibang:0,defen:[25000,25000,25000,25000],baopai:'p5',shoupai:['m123456789z1123','','','']}},b);
  assert.equal(e.bakaze,'S');
  assert.deepEqual(e.tehais.slice(1),Array.from({length:3},()=>Array(13).fill('?')));
});
test('the selected game rules end East at East 4 and half-game at South 4',()=>{
  class Fixture extends Majiang.Game {
    qipai() {
      const stock=new Majiang.Shan(this._rule), rem=stock._pai.slice(), draw='z5';
      const hand=['m1','m2','m3','p1','p2','p3','s1','s2','s3','z1','z1','z1','z5'];
      for(const tile of [...hand,draw])rem.splice(rem.indexOf(tile),1);
      const other=rem.splice(-39);
      stock._pai=[...rem,draw,...other,...hand];
      stock._baopai=[stock._pai[4]];stock._fubaopai=[stock._pai[9]];
      super.qipai(stock);
    }
  }
  for(const name of ['east','south']){
    const f=matchFormat(name);const players=Array.from({length:4},()=>({action(msg,reply){if(reply)reply(msg.zimo?.p?{hule:true}:{});}}));
    const rule=matchRules(f);
    // Deterministic fixture only: eliminate repeated dealer wins and early endings.
    Object.assign(rule,{'連荘方式':0,'トビ終了あり':false,'オーラス止めあり':false});
    let log;new Fixture(players,p=>log=p.log,rule).do_sync();
    assert.equal(log.length,4*f.winds);
    assert.equal(log.at(-1)[0].qipai.zhuangfeng,f.winds-1);
    assert.equal(log.at(-1)[0].qipai.jushu,3);
  }
});
