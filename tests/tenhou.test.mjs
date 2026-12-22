import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {makeRecord,nagaLinks,archiveReceiver} from '../tenhou.js';
import {playerReview} from '../friend-review.js';

const actors=Array.from({length:4},()=>({action(msg,cb){cb?.({});}}));
const match=new Majiang.Game(actors,()=>{},Majiang.rule({'場数':1,'連荘方式':0,'延長戦方式':0})).do_sync()._paipu;
test('all rounds and all four hands survive both Tenhou and NAGA exports',()=>{
  const data=makeRecord(match,'east','soul');
  assert.equal(data.name[0],match.player[match.qijia]);
  assert.equal(data.log.length,match.log.length);
  const urls=nagaLinks(data).split('\n');
  data.log.forEach((round,i)=>{
    const raw=match.log[i][0].qipai;
    assert.equal(round[1][raw.jushu],raw.defen[0]);
    assert.equal(round[16][0],'流局');
    assert.equal(round[4+raw.jushu*3].length,13);
    const link=new URL(urls[i]);
    assert.equal(link.origin,'https://tenhou.net');
    assert.deepEqual(JSON.parse(decodeURI(link.hash.slice(6))),{...data,log:[round]});
  });
  assert.equal(makeRecord(match,'south','jpml').rule.aka,0);
  assert.equal(makeRecord(playerReview(match,0),'east','lab'),null);
});

test('seat rotation, riichi, calls, kan, ura and both ron results',()=>{
  const q={...match.log[0][0].qipai,jushu:1,defen:[26000,23000,25000,26000],baopai:'p0'};
  const ron={l:1,baojia:0,fenpei:[-1000,1000,0,0],defen:1000,fu:30,fanshu:1,hupai:[{name:'立直',fanshu:1}],fubaopai:['s0']};
  const round=[{qipai:q},{zimo:{l:0,p:'m0'}},{dapai:{l:0,p:'m0_*'}},
    {fulou:{l:1,m:'m45-6'}},{fulou:{l:2,m:'z555='}},{gang:{l:2,m:'z555=5'}},
    {fulou:{l:3,m:'p2222+'}},{gang:{l:1,m:'s1111'}},{kaigang:{baopai:'z7'}},
    {hule:ron},{hule:{...ron,l:2,fenpei:[-1000,0,1000,0],fubaopai:null}}];
  const [r]=makeRecord({...match,log:[round]},'east','soul').log;
  assert.deepEqual(r[1],[26000,26000,23000,25000]);
  assert.deepEqual(r[2],[52,47]);
  assert.deepEqual(r[3],[53]);
  assert.deepEqual(r[5],['222222m22']);
  assert.deepEqual(r[6],[0]);
  assert.deepEqual(r[8],[51]);
  assert.deepEqual(r[9],['r60']);
  assert.deepEqual(r[11],['c151416']);
  assert.deepEqual(r[12],['313131a31']);
  assert.deepEqual(r[14],['45p4545']);
  assert.deepEqual(r[15],['45k454545']);
  assert.equal(r[16].length,5);
  assert.deepEqual(r[16][2].slice(0,3),[2,1,2]);
  assert.deepEqual(r[16][4].slice(0,3),[3,1,3]);
});

test('partial or out of order archives never produce a download',()=>{
  const {log,...meta}=makeRecord(match,'east','lab');
  const receiver=archiveReceiver();
  receiver.push(0,log[0]);
  assert.equal(receiver.finish({...meta,count:log.length}),null);
  receiver.push(0,log[0]);
  assert.equal(receiver.finish({...meta,count:1}),null);
});
