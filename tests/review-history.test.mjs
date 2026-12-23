import test from 'node:test';
import assert from 'node:assert/strict';
import {historyList,reviewDay,matchId,belongsToMatch} from '../review-history.js';
import {analysisKey} from '../miai-types.js';

const record=(day,hour)=>({id:new Date(2026,11,day,hour,10).toISOString().replace(/[:.]/g,'-')});
const first=record(22,23),second=record(23,0),third=record(23,1);
const entries=[second,first,third];

test('group by local start day, including legacy IDs and saved perspectives',()=>{
  assert.equal(reviewDay({...first,finishedAt:Date.now()}),'2026-12-22');
  assert.equal(reviewDay({id:second.id+'-seat-2'}),'2026-12-23');
  assert.equal(reviewDay({id:'old',finishedAt:new Date(2026,11,23).getTime()}),'2026-12-23');
  assert.equal(reviewDay({id:'old'}),'unknown');
  const group=historyList(entries,'2026-12-23','');
  assert.deepEqual([...group.days],[['2026-12-23',2],['2026-12-22',1]]);
  assert.deepEqual(group.visible,[third,second]);
  assert.equal(group.entry,third);
});

test('direct jumps choose the requested day and deletion never leaves a stale filter',()=>{
  const jump=historyList(entries,'2026-12-23',first.id);
  assert.equal(jump.day,'2026-12-22');
  assert.equal(jump.entry,first);
  const left=historyList([third],'2026-12-22','');
  assert.equal(left.day,'');
  assert.equal(left.entry,third);
  assert.equal(historyList([],'2026-12-22','').entry,undefined);
});

test('removing a match targets all of its cached perspectives and no other record',()=>{
  assert.equal(matchId(first.id+'-seat-1'),first.id);
  for(const suffix of ['','-seat-1','-seat-2','-seat-3']){
    assert.ok(belongsToMatch(analysisKey(first.id+suffix,'miai','A'),first.id));
    assert.ok(!belongsToMatch(analysisKey(second.id+suffix,'miai','A'),first.id));
  }
  assert.ok(!belongsToMatch('invalid',first.id));
});
