import './helpers-core.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {auditResearch,readResearchFile} from '../research-check.js';
const s=()=>({round:'東1局',wall:24,dora:['p2'],hand:{tiles:['m1','m2','m3','m4','m5','m6','p2','p2','s3','s4','z5','z5','m0'],draw:'z1',melds:[]},seats:[{wind:'東',river:[],melds:[]},{wind:'南',river:['z1'],melds:[],riichi:true},{wind:'西',river:[],melds:[]},{wind:'北',river:[],melds:[]}]});
const frame=()=>({snapshot:s(),key:'dz1_',discards:['z1_','m0'],observedRon:false});
test('completed research only; known legal selected discards, no guessed outcomes',()=>{
  const frames=[frame(),{...frame(),observedRon:undefined},{...frame(),observedRon:true},{...frame(),forced:true}];
  const r=auditResearch({source:'riichilab',finished:true,moments:frames});
  assert.equal(r.total,3);assert.equal(r.efficiency,3);assert.equal(r.defense,3);assert.equal(r.safest,3);
  assert.equal(r.observed,2);assert.equal(r.ron,1);assert.equal(r.buckets[0].observed,2);
  assert.equal(auditResearch({finished:true,moments:frames}).total,0);
  assert.equal(auditResearch({source:'riichilab',finished:false,moments:frames}).total,0);
});
test('future outcome metadata and opponent hidden hand do not change efficiency and risk facts',()=>{
  const a=frame(),b=frame();b.observedRon=true;b.snapshot.opponents=[{hand:{tiles:['z1','z1','z1']}}];
  const run=f=>auditResearch({source:'riichilab',finished:true,moments:[f]});
  const {ron,observed,buckets,...r}=run(a),{ron:other,...q}=run(b);
  delete q.buckets;delete q.observed;
  assert.deepEqual(r,q);assert.equal(other,1);
});
test('research file handles plain and zipped logs, including decompressed caps',async()=>{
  assert.equal(await readResearchFile(new Blob(['hello'])), 'hello');
  assert.equal(await readResearchFile(new Blob([gzipSync('hello')])), 'hello');
  await assert.rejects(readResearchFile(new Blob([gzipSync(Buffer.alloc(4*1024*1024+1))])),/4MB/);
});
