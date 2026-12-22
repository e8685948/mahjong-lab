import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('reuse decoded tile art, including red fives, across redraws',async t=>{
  const calls=[],original=globalThis.Image;
  let release;
  const pending=new Promise(resolve=>{release=resolve;});
  t.mock.method(globalThis,'fetch',async path=>{
    calls.push(path);
    const svg=await readFile(new URL('../'+path,import.meta.url));
    if(path.endsWith('/Pei.svg'))await pending;
    if(path.endsWith('/Pin4.svg'))return new Response(null,{status:404});
    return new Response(svg);
  });
  globalThis.Image=class{
    naturalWidth=300;
    set src(url){this.url=url;queueMicrotask(()=>this.onload?.());}
    get src(){return this.url;}
    async decode(){this.decoded=true;}
  };
  t.after(()=>{if(original)globalThis.Image=original;else delete globalThis.Image;});
  const {tileArt,tileImage,tileSource,tilesReady}=await import('../tile-art.js');
  const late=tileImage(tileArt('z4'));
  assert.match(decodeURIComponent(late.src),/北/);
  release();
  assert.equal(await tilesReady,true);
  assert.equal(late.src,tileSource(tileArt('z4')).src);
  assert.match(decodeURIComponent(tileImage(tileArt('p4')).src),/4筒/);
  for(const suit of 'mps'){
    assert.notEqual(tileArt(suit+'0'),tileArt(suit+'5'));
    assert.equal(tileArt(suit+'0_*'),tileArt(suit+'0'));
  }
  assert.equal(tileArt(null),null);
  for(const path of calls){
    const source=tileSource(path);
    assert.ok(source.decoded);
    for(let i=0;i<10;i++)assert.equal(tileImage(path).src,source.src);
  }
  assert.equal(calls.length,37);
  assert.equal(new Set(calls).size,37);
});
