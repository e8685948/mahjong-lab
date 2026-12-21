import '../vendor/core.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {layoutMeld} from '../meld-layout.js';
import {meldParts} from '../game-adapter.js';

const board=encoded=>layoutMeld(meldParts(encoded)).map(x=>x.p+(x.from||''));

test('chi displays the sideways called tile at the far left, even for the middle or high number',()=>{
  assert.deepEqual(board('m3-45'),['m3-','m4','m5']);
  assert.deepEqual(board('p34-5'),['p4-','p3','p5']);
  assert.deepEqual(board('s340-'),['s0-','s3','s4']);
});

test('pon puts the open tile left, center or right relative to the caller',()=>{
  assert.deepEqual(board('z777-'),['z7-','z7','z7']);
  assert.deepEqual(board('p055='),['p0','p5=','p5']);
  assert.deepEqual(board('m0+55'),['m5','m5','m0+']);
});

test('renderer ordering does not mutate the original pieces or rearrange kans',()=>{
  const encoded=meldParts('m345-');const pristine=structuredClone(encoded);
  layoutMeld(encoded);
  assert.deepEqual(encoded,pristine);
  assert.deepEqual(board('s0555='),['s0','s5','s5','s5=']);
  assert.deepEqual(board('z7777'),['z7','z7','z7','z7']);
});
