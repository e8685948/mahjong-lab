import test from 'node:test';
import assert from 'node:assert/strict';
import {readJournal,recordCase,removeCases} from '../reason-journal.js';
import {blocks} from '../shape-lookahead.js';
test('journal is capped, deduplicated and contains no names, private opponents or wall order',t=>{
  const map=new Map();
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)
  }});
  const s={hand:{tiles:['m1']},wallOrder:['SECRET'],seats:[{name:'SECRET'},{hand:['SECRET']}]};
  const row={shanten:1,key:'dm1'},summary={job:{a:row,b:{...row,key:'dm2'}},unresolved:true};
  const write=id=>recordCase(id,s,'miai',summary,'soul');
  for(let n=0;n<102;n++)write('g'+n);
  write('g101');
  assert.equal(readJournal().length,100);
  assert.equal(readJournal()[0].id,'g2');
  assert.ok(!JSON.stringify(readJournal()).includes('SECRET'));
  removeCases('g5');
  assert.equal(readJournal().length,99);
  removeCases();
  recordCase('g8',s,'miai',{...summary,unresolved:false});
  assert.equal(readJournal().length,0);
  localStorage.setItem=()=>{throw Error('quota');};
  assert.equal(write('g9'),false);
});
test('overlapping shapes never count a tile twice and red five joins sequences',()=>{
  const x=blocks(['m4','m0','m6','m7','s2','s3','z3','z3']);
  assert.equal(x.sets,1);
  assert.deepEqual(x.parts,[['s2','s3'],['z3','z3']]);
  assert.equal(x.sides,1);
});
