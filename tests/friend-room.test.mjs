import {test} from 'node:test';
import assert from 'node:assert/strict';
import {friendInviteURL,parseRelaySettings,consumeChoice,freshRoom,isRoomId,narrowAction,cleanName} from '../friend-room.js';

test('invite ids are opaque and display names are bounded',()=>{
  assert.ok(isRoomId(freshRoom()));
  assert.notEqual(freshRoom(),freshRoom());
  assert.equal(isRoomId('ml-guess'),false);
  assert.equal(cleanName('  けんいち  '),'けんいち');
  assert.equal(cleanName('abcdefghijklmnopqrstuvwxyz'),'abcdefghijklmnop');
});
test('only the assigned seat can submit one legal move for its current token',()=>{
  const called=[];
  const legal=[{key:'d1',reply:{dapai:'m1'}}];
  const pending=new Map([[2,{token:21,legal,reply:action=>called.push(action)}]]);
  assert.equal(consumeChoice(pending,1,{turn:21,key:'d1'}),false);
  assert.equal(consumeChoice(pending,2,{turn:20,key:'d1'}),false);
  assert.equal(consumeChoice(pending,2,{turn:21,key:'fake'}),false);
  assert.equal(consumeChoice(pending,2,{turn:21,key:'d1',reply:{hule:true}}),true);
  assert.equal(consumeChoice(pending,2,{turn:21,key:'d1'}),false);
  assert.deepEqual(called,[{dapai:'m1'}]);
});
test('network buttons do not send commands playable on the host',()=>{
  const action=narrowAction({kind:'dahai',key:'dm1',label:'打 一萬',p:'m1',reply:{dapai:'m1'},private:true});
  assert.deepEqual(action,{kind:'dahai',key:'dm1',label:'打 一萬',p:'m1'});
});

test('LINE shares a clickable invite with the private room fragment intact',async()=>{
  const {friendInviteURL,lineShareURL,freshRoom}=await import('../friend-room.js');
  const invite=friendInviteURL('https://example.github.io/lab/?tracking=discard#old',freshRoom());
  const url=new URL(invite);
  assert.equal(url.searchParams.get('openExternalBrowser'),'1');
  assert.equal(url.searchParams.has('tracking'),false);
  assert.match(url.hash,/^#room=ml-[0-9a-f]{32}$/);
  const share=new URL(lineShareURL(invite));
  assert.equal(share.origin,'https://line.me');
  assert.equal(share.pathname,'/R/share');
  assert.ok(share.searchParams.get('text').endsWith('\n'+invite));
});

test('a full room can begin its first match or a rematch, but not one in progress',async()=>{
  const {canStartFriendMatch}=await import('../friend-room.js');
  assert.equal(canStartFriendMatch('lobby',3,3),true);
  assert.equal(canStartFriendMatch('finished',3,3),true);
  assert.equal(canStartFriendMatch('finished',3,2),false);
  assert.equal(canStartFriendMatch('match',3,3),false);
});

test('newly copied invites carry the current build without changing the room identifier',()=>{
  const id='ml-'+'7'.repeat(32);
  const url=new URL(friendInviteURL('https://example.com/mahjong/?old=1',id,{revision:'0.14.1'}));
  assert.equal(url.searchParams.get('openExternalBrowser'),'1');
  assert.equal(url.searchParams.get('v'),'0.14.1');
  assert.equal(url.searchParams.has('old'),false);
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('room'),id);
});

test('manual relay settings accept TURN URIs only; no credential is added to an invite',()=>{
  assert.equal(parseRelaySettings('','',''),null);
  assert.deepEqual(parseRelaySettings('turn:relay.example:3478\nturns:[2001:db8::1]:443?transport=tcp',' guest ','pass123'),
    {urls:['turn:relay.example:3478','turns:[2001:db8::1]:443?transport=tcp'],username:'guest',credential:'pass123'});
  for(const input of ['https://example.com/','turn:example.com:65536','turn:bad@example.com','turn:example.com?x=http','turn://example.com:3478']) {
    assert.throws(()=>parseRelaySettings(input,'user','pass'),/中継URL/);
  }
  assert.throws(()=>parseRelaySettings('turn:relay.example:3478','user',''),/ユーザー名/);
});

test('short comparison code and connection diagnostic expose no addresses or library payloads',async()=>{
  const {roomBadge,friendDiagnostic}=await import('../friend-room.js');
  assert.equal(roomBadge('ml-'+'0'.repeat(26)+'abcdef'),'ABCDEF');
  assert.equal(roomBadge('invalid'),'');
  const conn={peerConnection:{iceConnectionState:'failed',connectionState:'failed'},dataChannel:{readyState:'closed'}};
  assert.equal(friendDiagnostic('channel-error',conn,{type:'negotiation-failed',message:'192.168.0.4 secret'}),'channel-error/negotiation-failed/failed/failed/closed');
  assert.equal(friendDiagnostic('room-missing',null,{type:'192.168.0.4 user'}),'room-missing/unknown/unknown/unknown/unknown');
});
