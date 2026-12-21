import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pxrTile,pxrChoices} from '../pxr-actions.js';

test('pxr distinguishes the drawn copy, red five and honors',()=>{
  const legal=[{kind:'dahai',p:'p5'},{kind:'dahai',p:'p5_'},{kind:'dahai',p:'p0'},{kind:'dahai',p:'z7'}];
  const {choices,drawId}=pxrChoices(legal,{drawn:'p5'});
  assert.equal(drawId,55);
  assert.deepEqual(choices.map(x=>x.action),[[0,53,[]],[0,55,[]],[0,52,[]],[0,132,[]]]);
  assert.equal(pxrTile('?'),-1);
});
test('pxr keeps tingpai discard indices for a two-step riichi',()=>{
  const legal=[{kind:'dahai',p:'m5_'},{kind:'reach',p:'m5_'},{kind:'dahai',p:'z1'},{kind:'reach',p:'z1'}];
  assert.deepEqual(pxrChoices(legal,{drawn:'m5'}).choices.map(x=>x.legalIndex),[0,2,undefined]);
  assert.deepEqual(pxrChoices(legal,{drawn:'m5'},true).choices.map(x=>x.legalIndex),[1,3]);
});
test('pxr open and self calls preserve red copies, directions from the event, and reaction type',()=>{
  const legal=[
    {kind:'pon',p:'p5',consumed:['p0','p5']},
    {kind:'chi',p:'p5',consumed:['p4','p6']},
    {kind:'daiminkan',p:'p5',consumed:['p5','p0','p5']},
    {kind:'hora',label:'ロン'},
    {kind:'pass'}
  ];
  const moves=pxrChoices(legal,{trigger:'p5'}).choices.map(x=>x.action);
  assert.deepEqual(moves,[[2,55,[52,53]],[1,55,[48,56]],[3,55,[52,53,54]],[4,53,[]],[7,-1,[]]]);
  const closed=pxrChoices([{kind:'ankan',consumed:['m5','m5','m0','m5']},{kind:'hora',label:'ツモ'}],{drawn:'m0'});
  assert.deepEqual(closed.choices.map(x=>x.action),[[8,16,[16,17,18,19]],[6,16,[]]]);
});
