import './helpers-core.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { openMikiri } from '../mikiri-runtime.js';
const {Seat,handParts}=await import('../game-adapter.js');
const path=process.argv[2];
if(!path) throw Error('Usage: node tests/real-model.mjs <Miai 4p safetensors>');
const bytes=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
const e=await openMikiri(bytes(new URL('../assets/mikiri.wasm',import.meta.url)),bytes(path));
let seed=20261221;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};

const full=process.argv.includes('--full');
class FixtureGame extends Majiang.Game {
 qipai() {
  const shan=new Majiang.Shan(this._rule), stock=shan._pai.slice(), draw='z5';
  const dealer=['m1','m2','m3','p1','p2','p3','s1','s2','s3','z1','z1','z1','z5'];
  for(const tile of [...dealer,draw])stock.splice(stock.indexOf(tile),1);
  const others=stock.splice(-39);
  shan._pai=[...stock,draw,...others,...dealer];
  shan._baopai=[shan._pai[4]];shan._fubaopai=[shan._pai[9]];
  return super.qipai(shan);
 }
}
for(let match=0;match<(full?1:2);match++){
 const ss=[0,1,2,3].map(i=>e.session(i)), counts={}, errors=[], events={}, moments=[];
 let fallbacks=0;
 const api={async feed(i,ev){
   for(const x of ev)events[x.type]=(events[x.type]||0)+1;
   return ss[i].feed(ev);
 }};
 const ui={speed:0,snapshot(p){return handParts(p.shoupai);},error(e){errors.push(e.message);},fallback(){fallbacks++;},
  ask(p){const a=(!full&&p.legal.find(a=>a.kind==='hora'))||p.legal.find(a=>a.key===p.advice[0]?.key)||p.legal.find(a=>a.kind==='dahai')||p.legal[0];
   counts[a.kind]=(counts[a.kind]||0)+1;
   moments.push({name:a.label,advice:p.advice,hand:p.snapshot});p.reply(a.reply);}
 };
 const seats=ss.map((_,i)=>new Seat(i,api,ui));
 const rules=Majiang.rule({'場数':1,'延長戦方式':0,...(full?{}:{'連荘方式':0,'トビ終了あり':false,'オーラス止めあり':false})});
 const paipu=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Game did not finish. '+JSON.stringify({counts,events,errors,fallbacks}))),full?900000:100000);
   const Impl=full?Majiang.Game:FixtureGame;
   const game=new Impl(seats,p=>{clearTimeout(timeout);resolve(p);},rules);
   game.dwell=0;game.wait=0;game.kaiju(match);
 });
 ss.forEach(s=>s.close());
 assert.equal(paipu.rank.length,4);assert(moments.filter(x=>x.advice.length).length>=(full?12:1));
 assert.equal(paipu.defen.reduce((a,b)=>a+b),100000);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({match,kyoku:paipu.log.length,moments:moments.length,advised:moments.filter(x=>x.advice.length).length,counts,events,errors,fallbacks,scores:paipu.defen}));
}
