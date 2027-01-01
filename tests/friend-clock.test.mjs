import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {hostRoom,joinRoom} from '../friend-room.js';

test('friend host owns the clock, reports the applied choice, and keeps the same deadline when ron takes priority',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:20000});
  const peers=new Map();
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  class Channel extends EventEmitter{
    open=false;
    send(data){queueMicrotask(()=>this.other.emit('data',structuredClone(data)));}
    close(){this.open=false;}
  }
  class Peer extends EventEmitter{
    constructor(id){
      super();this.id=id;this.open=false;
      if(id)peers.set(id,this);
      setImmediate(()=>{this.open=true;this.emit('open');});
    }
    connect(id){
      const a=new Channel(),b=new Channel();a.other=b;b.other=a;
      setImmediate(()=>{peers.get(id).emit('connection',b);a.open=b.open=true;a.emit('open');b.emit('open');});
      return a;
    }
    destroy(){this.destroyed=true;}
  }
  globalThis.location=new URL('https://example.com/mahjong-lab/');
  globalThis.window={peerjs:{Peer},addEventListener(){},removeEventListener(){}};
  globalThis.document={addEventListener(){},removeEventListener(){}};
  t.after(()=>{delete globalThis.window;delete globalThis.document;delete globalThis.location;});
  const received=[],moves=[];
  const host=await hostRoom([1]),guest=await joinRoom(host.id,'Friend',{onMessage:m=>received.push(m)});
  await flush();await flush();await flush();
  assert(host.begin({format:'east',clockSeconds:15}));
  const view={hand:{tiles:[]}}, hand={key:'dm2',kind:'dahai',p:'m2',reply:{dapai:'m2'}},
    draw={key:'dp5_',kind:'dahai',p:'p5_',reply:{dapai:'p5_'}};
  const action=()=>received.filter(m=>m.type==='decision-applied').at(-1);
  const offer=()=>received.filter(m=>m.type==='state'&&m.turn).at(-1);
  host.ask(1,view,[hand,draw],a=>moves.push(a));await flush();
  const first=offer();assert.equal(first.remainingMs,15000);
  assert(guest.choose(first.turn,hand.key));await flush();
  assert.equal(action().action.key,hand.key);assert.equal(action().timedOut,false);
  t.mock.timers.tick(15000);assert.deepEqual(moves,[hand.reply]);

  host.ask(1,view,[hand,draw],a=>moves.push(a));await flush();
  const second=offer();t.mock.timers.tick(14999);await flush();assert.equal(moves.length,1);
  t.mock.timers.tick(1);await flush();
  assert.equal(action().turn,second.turn);assert.equal(action().action.key,draw.key);assert.equal(action().timedOut,true);
  guest.choose(second.turn,hand.key);await flush();assert.deepEqual(moves,[hand.reply,draw.reply]);

  const ron={key:'hora',kind:'hora',reply:{hule:true}},chi={key:'chi',kind:'chi',reply:{fulou:'m1-23'}},pass={key:'pass',kind:'pass',reply:{}};
  host.ask(1,view,[ron,chi,pass],a=>moves.push(a));await flush();
  const reaction=offer();t.mock.timers.tick(9000);host.prioritizeRon(1,true);await flush();
  const revised=offer();assert.notEqual(reaction.turn,revised.turn);assert.equal(revised.remainingMs,6000);
  guest.choose(reaction.turn,'chi');await flush();assert.equal(moves.length,2);
  t.mock.timers.tick(6000);await flush();
  assert.deepEqual(moves,[hand.reply,draw.reply,{}]);
  assert.equal(action().turn,revised.turn);assert.equal(action().action.kind,'pass');assert.equal(action().timedOut,true);
  host.finish({defen:[25000,25000,25000,25000],rank:[1,2,3,4]});
  assert(host.begin({format:'east',clockSeconds:0}));
  for(const legal of [[hand,draw],[chi,pass]]){
    const before=moves.length;
    host.ask(1,view,legal,a=>moves.push(a));await flush();
    const turn=offer();
    assert.equal(turn.remainingMs,undefined);
    t.mock.timers.tick(3600000);await flush();
    assert.equal(moves.length,before);
    assert(guest.choose(turn.turn,legal[0].key));await flush();
    assert.deepEqual(moves.at(-1),legal[0].reply);
  }
  guest.close();host.close();t.mock.timers.tick(300);
});
