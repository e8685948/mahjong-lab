import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import { projectReplay, analyzeReplay } from '../replay-analysis.js';
const {Seat,handParts}=await import('../game-adapter.js');
const W='東南西北';

function recordGame(){
 const moments=[];
 // Record the same callback-time state and keys as the browser, including
 // ad hoc hand ordering, without storing any replay-only metadata.
 class Observer extends Seat {
  constructor(){super(0,{},{},'off');}
  action(msg,reply){Majiang.Player.prototype.action.call(this,msg,reply);}
  answer(legal=[]){
   if(!legal.length){this._callback({});return;}
   const b=this.model, seat=this._menfeng, h=handParts(this.shoupai);
   const c=legal.find(x=>x.kind==='hora')||legal.find(x=>x.kind==='pon')||
    legal.find(x=>x.kind==='daiminkan')||legal.find(x=>x.kind==='chii')||
    legal.find(x=>x.kind==='dahai'&&x.p.endsWith('_'))||legal.find(x=>x.kind==='dahai')||legal.at(-1);
   moments.push({key:c.key,snapshot:{round:W[b.zhuangfeng]+(b.jushu+1)+'局',honba:b.changbang,sticks:b.lizhibang,wall:b.shan.paishu,dora:[...b.shan.baopai],
     hand:{...h,tiles:[...h.tiles].reverse()},seats:[0,1,2,3].map(n=>{
      const i=(seat+n)%4;return {wind:W[i],active:b.lunban===i,river:[...b.he[i]._pai],riichi:b.shoupai[i].lizhi};
     })}});
   this._callback(c.reply);
  }
 }
 class Fixture extends Majiang.Game {
  kaiju(){super.kaiju(2);}
  qipai() {
   const stock=new Majiang.Shan(this._rule);
   const wall=Array.from({length:4},()=>[...'123456789'].map(n=>'m'+n).concat([...'123456789'].map(n=>'p'+n),[...'123456789'].map(n=>'s'+n),[...'1234567'].map(n=>'z'+n))).flat();
   // Deterministically shuffle without altering global Math.random.
   let seed=4321+this.model.jushu*891+this.model.changbang*947;
   for(let i=wall.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[wall[i],wall[j]]=[wall[j],wall[i]];}
   stock._pai=wall;stock._baopai=[wall[4]];stock._fubaopai=[wall[9]];
   super.qipai(stock);
  }
 }
 let paipu;
 const rule=Majiang.rule({'場数':1,'トビ終了あり':false,'赤牌':{m:0,p:0,s:0}});
 const match=new Fixture([new Observer(),new DennoPlayer(),new DennoPlayer(),new DennoPlayer()],p=>paipu=p,rule);
 match.do_sync();
 return {id:'legacy',finished:true,format:'east',rule:'lab',paipu,moments};
}
let example;
test('legacy match is projected without reading nonpublic tiles or relying on new metadata',()=>{
 example=recordGame();
 const {plan,matched,total}=projectReplay(example);
 assert(matched>10);
 assert.equal(matched,total);
 const sent=plan.flatMap(x=>x.events);
 assert(sent.some(x=>x.type==='tsumo'&&x.actor===0&&x.pai!=='?'));
 assert(sent.every(x=>x.type!=='tsumo'||x.actor===0||x.pai==='?'));
 assert(sent.filter(x=>x.type==='start_kyoku').every(x=>x.tehais.slice(1).flat().every(t=>t==='?')));
 assert.throws(()=>projectReplay({...example,friends:true}),/CPU/);
 assert.throws(()=>projectReplay({...example,finished:false}),/CPU/);
});
test('real Denno returns legal advice by legacy moment index and cancellation works',async()=>{
 let last;
 const result=await analyzeReplay(example,'denno',{onProgress:x=>{last=x}});
 assert(result.size>10);assert.equal(last.done,last.matched);
 const {plan}=projectReplay(example);
 for(const [n,choices] of result){
  const allowed=plan.find(p=>p.index===n).legal;
  assert(choices.every(x=>x.recommended===true&&allowed.some(a=>a.key===x.key)&&!('prob' in x)));
 }
 assert([...result.values()].some(x=>x.length));
 const abort=new AbortController();abort.abort();
 await assert.rejects(analyzeReplay(example,'denno',{signal:abort.signal}),{name:'AbortError'});
});
