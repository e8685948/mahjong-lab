import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEAT_ROTATIONS, opponentRack } from '../table-layout.js';
test('rivers follow seat order: bottom, right, top, left',()=>{
  assert.deepEqual(SEAT_ROTATIONS,[0,-90,180,90]);
});
const full={opening:Array(13).fill('s1'),hand:{tiles:Array(10).fill('p9'),draw:'m0',melds:['z777+']}};
test('face down preserves hand length and drawn slot without disclosing identities',()=>{
  assert.deepEqual(opponentRack(full,{view:'opening'}),{tiles:Array(10).fill(null),draw:{face:null},melds:['z777+']});
});
test('face up supports both current hand and the 13 opening tiles',()=>{
  assert.deepEqual(opponentRack(full,{show:true}),{tiles:Array(10).fill('p9'),draw:{face:'m0'},melds:['z777+']});
  assert.deepEqual(opponentRack(full,{show:true,view:'opening'}),{tiles:Array(13).fill('s1'),draw:null,melds:[]});
});
test('old logs retain concealed racks alongside public melds',()=>{
  assert.deepEqual(opponentRack(null,{show:true,publicMelds:['z777+','m111=']}),{
    tiles:Array(7).fill(null),draw:null,melds:['z777+','m111=']
  });
});
