import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {hostRoom,joinRoom} from '../friend-room.js';

function setup(t){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:10000});
  const peers=[],events=new Map(),attempts=[];
  class Link extends EventEmitter{
    open=false;
    peerConnection={remoteDescription:null};
    close(){this.open=false;this.emit('close');}
    send(){}
  }
  class Peer extends EventEmitter{
    open=false;disconnected=false;destroyed=false;reconnects=0;disconnects=0;
    constructor(id){super();this.id=id;peers.push(this);setImmediate(()=>{this.open=true;this.emit('open');});}
    connect(id){const c=new Link();attempts.push(c);return c;}
    disconnect(){this.disconnects++;this.open=false;this.disconnected=true;this.emit('disconnected');}
    reconnect(){this.reconnects++;this.open=true;this.disconnected=false;this.emit('open');}
    destroy(){this.destroyed=true;this.open=false;}
  }
  globalThis.location=new URL('https://example.com/mahjong-lab/');
  globalThis.window={peerjs:{Peer},addEventListener(){},removeEventListener(){}};
  globalThis.document={visibilityState:'visible',addEventListener(name,fn){events.set(name,fn);},removeEventListener(name){events.delete(name);}};
  const visible=state=>{document.visibilityState=state;events.get('visibilitychange')?.();};
  t.after(()=>{delete globalThis.location;delete globalThis.window;delete globalThis.document;});
  return {peers,attempts,visible};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const id='ml-'+'9'.repeat(32);
test('empty host recovers original registration on foreground and by button, never while a guest is present',async t=>{
  const {peers,visible}=setup(t), availability=[];
  const host=await hostRoom([1],{onAvailability:x=>availability.push(x)});await flush();
  const p=peers[0],before=host.id;
  visible('hidden');t.mock.timers.tick(5000);visible('visible');
  assert.equal(p.disconnects,1);assert.equal(availability.at(-1),false);
  t.mock.timers.tick(1000);assert.equal(p.reconnects,1);assert.equal(availability.at(-1),true);assert.equal(host.id,before);
  assert(host.refreshInvite());t.mock.timers.tick(1000);assert.equal(p.reconnects,2);
  const c=new EventEmitter();c.open=true;c.send=()=>{};c.close=()=>{};p.emit('connection',c);
  assert.equal(host.refreshInvite(),false); // negotiation underway
  assert(host.refreshInvite({manual:true}));t.mock.timers.tick(1000);
  // The canceled attempt cannot claim a seat later.
  c.emit('data',{v:1,type:'hello',name:'Stale'});assert.equal(host.roster()[0].name,null);
  const d=new EventEmitter();d.open=true;d.send=()=>{};d.close=()=>{};p.emit('connection',d);
  d.emit('data',{v:1,type:'hello',name:'Guest'});assert.equal(host.roster()[0].name,'Guest');
  visible('hidden');t.mock.timers.tick(6000);visible('visible');
  assert.equal(p.disconnects,3);assert.equal(host.refreshInvite({manual:true}),false);
  assert(host.begin({format:'east'}));assert.equal(host.refreshInvite(),false);
  host.close();t.mock.timers.tick(300);
});
test('guest reconnects after a silent unanswered offer, stops retrying when remote SDP received or accepted',async t=>{
  const {attempts}=setup(t),statuses=[],received=[],errors=[];
  const guest=await joinRoom(id,'Guest',{onStatus:s=>statuses.push(s),onMessage:m=>received.push(m),onEnd:e=>errors.push(e)});
  await flush();assert.equal(attempts.length,1);
  t.mock.timers.tick(8000);assert.match(statuses.at(-1),/応答/);
  t.mock.timers.tick(700);assert.equal(attempts.length,2);
  attempts[1].peerConnection.remoteDescription={type:'answer'};t.mock.timers.tick(15000);
  assert.equal(attempts.length,2);
  attempts[1].open=true;attempts[1].emit('open');attempts[1].emit('data',{v:1,type:'welcome'});
  t.mock.timers.tick(60000);
  assert.equal(errors.length,0);assert.equal(received[0].type,'welcome');assert.equal(attempts.length,2);
  guest.close();t.mock.timers.tick(200);
});
test('unavailable room errors retry registration once rather than dropping the lobby',async t=>{
  const {peers,attempts}=setup(t),errors=[];
  const guest=await joinRoom(id,'Guest',{onEnd:e=>errors.push(e)});await flush();
  const p=peers[0];
  for(const delay of [600,1100,1800]){
    p.emit('error',{type:'peer-unavailable'});
    t.mock.timers.tick(delay);
    await flush();
  }
  t.mock.timers.tick(700);await flush();
  assert.equal(p.reconnects,1);assert.equal(attempts.length,4);assert.equal(errors.length,0);
  attempts.at(-1).open=true;attempts.at(-1).emit('open');attempts.at(-1).emit('data',{v:1,type:'welcome'});
  t.mock.timers.tick(55000);assert.equal(errors.length,0);
  guest.close();t.mock.timers.tick(200);
});

test('a permanently unreachable room fails with a useful diagnostic rather than retrying forever',async t=>{
  const {attempts}=setup(t),errors=[],diagnostics=[];
  await joinRoom(id,'Guest',{onEnd:e=>errors.push(e),onDiagnostic:x=>diagnostics.push(x)});await flush();
  for(let i=0;i<2;i++){t.mock.timers.tick(8000);t.mock.timers.tick(700);}
  assert.equal(attempts.length,3);
  t.mock.timers.tick(52000);
  assert.equal(errors.length,1);
  assert.match(diagnostics[0],/^timeout\//);
  assert.equal(attempts.length,3);
});
