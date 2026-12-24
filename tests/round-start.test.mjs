import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {Seat} from '../game-adapter.js';

test('host deal acknowledgement waits for the opening animation, unlike other seats',async()=>{
  for(const seat of [0,1]){
    let release,acked=false,cues=0;
    const gate=new Promise(resolve=>release=resolve);
    const actor=new Seat(seat,{},{
      cancelled:()=>false,showRoundStart(){cues++;return gate;}
    },'off');
    actor.current={qipai:{}};actor._callback=()=>acked=true;
    actor.enqueue=async()=>null;
    const answer=actor.answer();
    await Promise.resolve();await Promise.resolve();
    assert.equal(cues,seat===0?1:0);
    assert.equal(acked,seat!==0);
    release();await answer;assert.equal(acked,true);
  }
});
