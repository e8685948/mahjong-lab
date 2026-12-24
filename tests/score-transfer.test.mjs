import test from 'node:test';
import assert from 'node:assert/strict';
import {transferSeats,transferScore} from '../score-transfer.js';
const result={rows:[
  {id:2,before:24000,change:9000,name:'C'},
  {id:3,before:25000,change:-8000,name:'D'},
  {id:0,before:25000,change:0,name:'A'},
  {id:1,before:25000,change:0,name:'B'}]};
test('transfer uses viewer-relative positions but preserves wind and actual settlement',()=>{
  for(let viewer=0;viewer<4;viewer++){
    const rows=transferSeats(result,viewer);
    assert.deepEqual(rows.map(r=>r.id),[0,1,2,3].map(i=>(viewer+i)%4));
    assert.equal(rows.find(r=>r.id===2).wind,'東');
    assert.equal(rows.find(r=>r.id===2).after,33000);
    assert.equal(rows.reduce((sum,r)=>sum+r.change,0),1000);
  }
});
test('count up and down is monotonic, exact at end, including negative and odd points',()=>{
  for(const change of [-48000,-1234,0,1234,12000]){
    const row={before:1000,change};
    const samples=[-1,0,.1,.5,.999,1,2].map(t=>transferScore(row,t));
    assert.equal(samples[0],1000);assert.equal(samples.at(-1),1000+change);
    for(let i=1;i<samples.length;i++)assert.ok(change<0?samples[i]<=samples[i-1]:samples[i]>=samples[i-1]);
  }
});
