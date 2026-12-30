import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import { playerReview, splitReview, reviewReceiver } from '../friend-review.js';
import { projectReplay, analyzeReplay } from '../replay-analysis.js';
const {Seat,handParts}=await import('../game-adapter.js');
const W='東南西北';

function recordGame(viewer=0){
 const moments=[];
 // Record the same callback-time state and keys as the browser, including
 // ad hoc hand ordering, without storing any replay-only metadata.
 class Observer extends Seat {
  constructor(){super(viewer,{},{},'off');}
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
 const rule=Majiang.rule({'場数':1,'トビ終了あり':false,'連荘方式':0,'延長戦方式':0,'赤牌':{m:0,p:0,s:0}});
 class Fast extends Majiang.Player {
  action_kaiju(){this._callback({});} action_qipai(){this._callback({});}
  action_zimo(z){this._callback(z.l===this._menfeng?{dapai:this.get_dapai(this.shoupai).at(-1)}:{});}
  action_dapai(){this._callback({});} action_fulou(f){this._callback(f.l===this._menfeng?{dapai:this.get_dapai(this.shoupai).at(-1)}:{});}
  action_gang(){this._callback({});} action_hule(){this._callback({});}
  action_pingju(){this._callback({});} action_jieju(){this._callback({});}
 }
 const players=Array.from({length:4},(_,i)=>i===viewer?new Observer():new Fast());
 const match=new Fixture(players,p=>paipu=p,rule);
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
 assert.throws(()=>projectReplay({...example,friends:true}),/最後まで/);
 assert.throws(()=>projectReplay({...example,finished:false}),/最後まで/);
});
test('real Denno returns legal advice by legacy moment index and cancellation works',async()=>{
 let last;
 const result=await analyzeReplay({...example,moments:example.moments.slice(0,16)},'denno',{onProgress:x=>{last=x}});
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

test('only a completed player-specific friend archive is eligible; a guest matches their own recorded decisions',async()=>{
 const guest=recordGame(3);
 const redacted=playerReview(guest.paipu,3);
 assert(redacted);
 const receiver=reviewReceiver(), parts=splitReview(redacted);
 assert(parts.length>1);
 for(const part of parts)receiver.push(part);
 const safe=receiver.finish();
 assert.deepEqual(safe,redacted);
 const entry={...guest,paipu:undefined,friends:true,friendReview:safe};
 const {plan,matched,total}=projectReplay(entry);
 assert.equal(matched,total);
 const events=plan.flatMap(x=>x.events);
 assert(events.some(e=>e.type==='tsumo'&&e.actor===0&&e.pai!=='?'));
 assert(events.every(e=>e.type!=='tsumo'||e.actor===0||e.pai==='?'));
 assert(events.filter(e=>e.type==='start_kyoku').every(e=>e.tehais.slice(1).flat().every(x=>x==='?')));
 assert([... (await analyzeReplay({...entry,moments:entry.moments.slice(0,8)},'denno')).values()].some(x=>x.length));
 assert.throws(()=>projectReplay({...entry,finished:false}),/最後まで/);
});
test('review masking is per viewer, strips terminal concealed information, and drops incomplete archive transport',()=>{
 const privateFixture={qijia:1,secret:'hidden',log:[[
  {qipai:{jushu:0,zhuangfeng:0,changbang:0,lizhibang:0,baopai:'z1',defen:[25000,25000,25000,25000],shoupai:['p1122334455667','s1122334455667','m1122334455667','p9988776655443']}},
  {zimo:{l:0,p:'p1'}},{dapai:{l:0,p:'p1_*'}},{zimo:{l:1,p:'s1'}},{gang:{l:1,m:'s1111'}},
  {gangzimo:{l:1,p:'s9'}},{kaigang:{baopai:'s1'}},{hule:{shoupai:'s123456789',fubaopai:['s1']}}
 ]]};
 const host=playerReview(privateFixture,0), guest=playerReview(privateFixture,1);
 assert.deepEqual(host.log[0][0].qipai.shoupai,['','','','p9988776655443']);
 assert.deepEqual(guest.log[0][0].qipai.shoupai,['p1122334455667','','','']);
 assert.equal(guest.log[0][1].zimo.p,'p1');
 assert.equal(guest.log[0][3].zimo.p,'');
 assert.equal(guest.log[0][5].gangzimo.p,'');
 assert.deepEqual(guest.log[0].at(-1),{hule:{}});
 assert.equal(guest.secret,undefined);
 const receiver=reviewReceiver(), [first]=splitReview(guest);
 receiver.push({...first,total:2});
 assert.equal(receiver.finish(),null);
});

test('sensitivity uses a masked prefix, independent sessions and a verified baseline',async()=>{
 const {scenarios,measure}=await import('../replay-sensitivity.js');
 const {mjaipai}=await import('../game-adapter.js');
 const entry=recordGame(),index=entry.moments.findIndex(f=>/^d/.test(f.key)),key=entry.moments[index].key;
 const before=JSON.stringify(entry);
 const {events,variants,legal}=scenarios(entry,index,key);
 const q=events[1][0],c=legal.find(x=>x.key===key);
 assert.ok(q.tehais.slice(1).flat().every(p=>p==='?'));
 assert.equal(events.flat().at(-1).type,'tsumo');
 assert.equal(variants[0].q.scores[0],q.scores[0]+5000);
 assert.equal(variants[0].q.dora_marker,q.dora_marker);
 let starts=0,closed=0;
 const open=()=>({init(){starts++},feed(){return [{top_k:[{prob:.7,mjai:{type:'dahai',actor:0,pai:mjaipai(c.p),tsumogiri:c.p.includes('_')}}]}]},close(){closed++}});
 assert.match(await measure(entry,index,{key,prob:.7},null,open),/70.00%.*5000点/);
 assert.equal(starts,1+variants.length);
 await assert.rejects(measure(entry,index,{key,prob:.4},null,open),/再現できない/);
 assert.equal(starts,2+variants.length);
 assert.equal(closed,2);
 assert.equal(JSON.stringify(entry),before);
});
