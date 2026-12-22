import {makeRecord} from '../tenhou.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {playerReview,reviewReceiver,splitReview} from '../friend-review.js';
import {friendPerspective,projectReplay} from '../replay-analysis.js';


test('friend discards rotate for all players without revealing concealed tiles by default',()=>{
  const actors=Array.from({length:4},()=>({action(msg,done){done?.({});}}));
  const game=new Majiang.Game(actors,()=>{},Majiang.rule({'場数':1,'途中流局あり':false,'連荘方式':0,'延長戦方式':0}));
  game.do_sync();
  const paipu=game._paipu;
  for(const viewer of [0,2]){
    const seats=['けんいち','太郎','葵','花子'].map(name=>({name}));
    const entry={id:'demo',label:'友人卓',format:'east',rule:'lab',friends:true,finished:true,
      moments:[{snapshot:{seats}}],friendReview:playerReview(paipu,viewer)};
    for(const offset of [1,2,3]){
      const name=seats[offset].name,receiver=reviewReceiver();
      splitReview(playerReview(paipu,(viewer+offset)%4)).forEach(part=>receiver.push(part));
      const guest={offset,name,review:receiver.finish()};
      const hidden=friendPerspective(entry,{offset,name});
      const visible=friendPerspective(entry,guest);
      assert.ok(visible.moments.length>50);
      assert.equal(visible.moments[0].snapshot.seats[0].name,name);
      assert.equal(projectReplay(visible).matched,visible.moments.length);
      assert.deepEqual(hidden.moments.map(x=>x.key),visible.moments.map(x=>x.key));
      assert.ok(hidden.moments.every(x=>!x.snapshot.hand.draw&&!x.snapshot.hand.tiles.length));
      assert.ok(visible.moments.every(x=>x.snapshot.hand.draw&&x.snapshot.hand.tiles.length===13));
      assert.equal(hidden.friendReview,null);
    }
    assert.equal(friendPerspective({...entry,finished:false},{offset:1}),null);
  }
});

for(const automatic of [true,false])test('room transfers views only at finish and resets for next match, automatic sharing '+automatic,async t=>{
  const {EventEmitter}=await import('node:events');
  const {hostRoom,joinRoom}=await import('../friend-room.js');
  let hostPeer;
  class Peer extends EventEmitter{
    constructor(id){
      super();
      if(typeof id==='string')hostPeer=this;
      setImmediate(()=>{this.open=true;this.emit('open');});
    }
    connect(){
      const a=new EventEmitter(),b=new EventEmitter();
      a.open=b.open=true;
      a.send=data=>b.emit('data',structuredClone(data));
      b.send=data=>a.emit('data',structuredClone(data));
      a.close=b.close=()=>{};
      hostPeer.emit('connection',b);
      setImmediate(()=>a.emit('open'));
      return a;
    }
    destroy(){}
  }
  const current=['window','document','location'].map(k=>[k,globalThis[k]]);
  let host;
  t.after(()=>{host?.close();for(const [k,v] of current)if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
  globalThis.window=Object.assign(new EventTarget(),{peerjs:{Peer}});
  globalThis.document=new EventTarget();
  globalThis.location={hostname:'localhost'};
  host=await hostRoom([1,2]);

  const messages=[];
  for(const share of [true,false]){
    const guest=await joinRoom(host.id,share?'太郎':'葵',{share:automatic?undefined:share,onMessage:m=>messages.push(m)});
    t.after(()=>guest.close(false));
  }
  await new Promise(setImmediate);await new Promise(setImmediate);
  assert.equal(host.shares(1),true);
  assert.equal(host.shares(2),automatic);
  const result={defen:[25000,25000,25000,25000],rank:[1,2,3,4]};
  const actors=Array.from({length:4},()=>({action(m,cb){cb?.({});}}));
  const paipu=new Majiang.Game(actors,()=>{},Majiang.rule({'場数':1,'連荘方式':0,'延長戦方式':0})).do_sync()._paipu;
  host.begin({});
  assert.equal(messages.some(m=>m.review||m.players),false);
  const own=[['own',[{key:'dm1',label:'打 1萬',prob:0.7}]]];
  const shared=[['shared',[{key:'ds1',label:'打 1索',recommended:true}]]];
  const record=makeRecord(paipu,'east','soul');
  assert.ok(record);
  host.finish(result,{1:{players:[{offset:1,name:'葵',rows:own}]},
    2:{rows:own,review:playerReview(paipu,2),players:[{offset:3,name:'太郎',review:playerReview(paipu,1),rows:shared}]}},record);
  for(const m of messages.slice(-2))assert.deepEqual(m.tenhou,automatic?record:null);
  assert.equal(messages.at(-2).players[0].rows,undefined);
  const end=messages.at(-1);
  assert.deepEqual(end.rows,own);
  assert.deepEqual(end.players[0].rows,shared);
  assert.deepEqual(end.review,playerReview(paipu,2));
  assert.deepEqual(end.players[0].review,playerReview(paipu,1));
  host.begin({});
  host.finish(result,{2:{players:[{offset:3,name:'太郎'}]}});
  assert.equal(messages.at(-1).players[0].review,null);
  assert.equal(messages.at(-1).rows,undefined);
  assert.equal(messages.at(-1).tenhou,null);
  assert.equal(messages.at(-1).players[0].rows,undefined);
});
