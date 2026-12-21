import {test} from 'node:test';
import assert from 'node:assert/strict';
import {consumeChoice,freshRoom,isRoomId,narrowAction,cleanName} from '../friend-room.js';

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
