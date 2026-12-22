import test from 'node:test';
import assert from 'node:assert/strict';
import {ADVANCE_MS,discardSlot,advanceRack} from '../discard-motion.js';

test('separate a drawn tile from identical hand tiles, with red fives and riichi',()=>{
  const hand={tiles:['p0','p5','p5'],draw:'p5'};
  assert.equal(discardSlot(hand,'p5_*',1),3);
  assert.equal(discardSlot(hand,'p5*',2),2);
  assert.equal(discardSlot(hand,'p0'),0);
  assert.equal(discardSlot(hand,'p5',0),1);
  assert.equal(discardSlot(hand,'m1'),-1);
  assert.equal(discardSlot({tiles:['s3'],draw:null},'s3'),0);
});
test('rack motion moves toward the center for every opponent and leaves other tiles fixed',()=>{
  for(const [x,y,angle] of [[10,0,-Math.PI/2], [0,-10,Math.PI],[-10,0,Math.PI/2]]){
    const tile={x,y,angle,type:'rack',advanceAt:100};
    assert.ok(advanceRack(tile,100));
    assert.equal(Math.hypot(tile.x,tile.y),10);
    assert.equal(advanceRack(tile,100+ADVANCE_MS),false);
    assert.ok(Math.hypot(tile.x,tile.y)<10);
    const other={x,y,angle,type:'rack'};
    assert.equal(advanceRack(other,120),false);
    assert.equal(Math.hypot(other.x,other.y),10);
  }
});
