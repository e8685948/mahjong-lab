import assert from 'node:assert/strict';
import {test} from 'node:test';
import './helpers-core.mjs';
import {reactionsAfterRon} from '../play-options.js';
const choice=k=>({kind:k,key:k});
const make=()=>{
  const g=new Majiang.Game([],()=>{},Majiang.rule());
  g.model.lunban=0;g.model.player_id=[1,3,0,2];g._status='dapai';g._reply=[];
  const valid=new Set([1]);g.allow_hule=l=>valid.has(l);
  return {g,valid};
};
test('ignore calls only after a competing legal Ron was actually submitted',()=>{
  const {g,valid}=make(), legal=['chi','pon','daiminkan','pass'].map(choice);
  assert.equal(g.ronPriority(0),null);
  g._reply[2]={hule:true}; // illegal claim does not outrank any call
  assert.equal(g.ronPriority(0),null);
  g._reply[3]={hule:true}; // valid South claim
  assert.equal(g.ronPriority(0),false);
  assert.deepEqual(reactionsAfterRon(legal,g.ronPriority(0)),[legal[3]]);
  assert.equal(reactionsAfterRon(legal,null),legal);
  assert.equal(g.ronPriority(1),null); // discarder
  assert.equal(g.ronPriority(3),null); // own claim is not a "competing" claim
  valid.add(2);
  assert.equal(g.ronPriority(0),true);
});
test('under head-bump, mid- and low-priority Ron choices are treated consistently',()=>{
  const {g,valid}=make(), legal=['hora','pon','pass'].map(choice);
  valid.add(2);g._rule['最大同時和了数']=1;g._reply[3]={hule:true};
  assert.deepEqual(reactionsAfterRon(legal,g.ronPriority(0)),[legal[2]]);
  g._reply=[];g._reply[0]={hule:true};
  assert.deepEqual(reactionsAfterRon(legal,g.ronPriority(3)),[legal[0],legal[2]]);
  g._status='zimo';assert.equal(g.ronPriority(3),null);
  g._status='gang';g._gang='m1111';assert.equal(g.ronPriority(3),null);
  const drawn=['dahai','ankan','hora'].map(choice);
  assert.equal(reactionsAfterRon(drawn,false),drawn);
});
