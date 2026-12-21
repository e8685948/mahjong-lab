import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discardSwipe} from '../discard-input.js';
test('only deliberate swipes toward a normally oriented table discard a tile',()=>{
  assert.equal(discardSwipe(2,-28),true);
  for(const [x,y] of [[0,-21],[26,-6],[28,-24],[0,40],[-60,2],[NaN,-32]])assert.equal(discardSwipe(x,y),false);
});
test('clockwise virtual landscape maps a swipe toward the table to device-right',()=>{
  assert.equal(discardSwipe(35,5,{rotated:true}),true);
  for(const [x,y] of [[-30,0],[0,-30],[18,0],[26,26]])assert.equal(discardSwipe(x,y,{rotated:true}),false);
});
