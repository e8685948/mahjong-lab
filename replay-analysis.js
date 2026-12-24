import {openPrism} from './epsilon-client.js?v=0.38.0';
import { recordDiscard, passedTiles } from './defense.js?v=0.26.0';
import { assistantId, dennoRecommendation, pxrRecommendation, isDenno, dennoPlayer } from './assistant-ai.js?v=0.38.0';
import { Seat, Bridge, adviceFor, handParts, tileName } from './game-adapter.js?v=0.38.0';
import { matchFormat, matchRules, rulePreset } from './match-settings.js?v=0.12.1';
import { openPxr } from './pxr-client.js';
import { afterRiichi } from './play-options.js?v=0.38.0';

const winds='東南西北';
const inputKeys=['qipai','zimo','dapai','fulou','gang','gangzimo','kaigang','hule','pingju'];
const fail=()=>Error('この牌譜は再分析できないよ。最後まで対局したときの牌譜が必要。');

class ReplaySeat extends Seat {
  constructor(){super(0,{},{},'off');}
  answer(legal=[]){this.options=legal;}
  step(msg){
    this.options=[];
    // Capture candidates from the same callback point as live play, before
    // the player's one-turn furiten flags are updated for the next action.
    Majiang.Player.prototype.action.call(this,msg,()=>{});
    return this.options;
  }
}
function mask(raw,wind){
  const key=inputKeys.find(k=>raw?.[k]&&typeof raw[k]==='object');
  if(!key)return null;
  const e=raw[key];
  if(key==='qipai'){
    if(!Array.isArray(e.shoupai)||e.shoupai.length!==4||!e.shoupai[wind])throw fail();
    return {qipai:{zhuangfeng:e.zhuangfeng,jushu:e.jushu,changbang:e.changbang,lizhibang:e.lizhibang,
      defen:[...e.defen],baopai:e.baopai,shoupai:e.shoupai.map((h,i)=>i===wind?h:'')}};
  }
  if(key==='zimo'||key==='gangzimo')return {[key]:{l:e.l,p:e.l===wind?e.p:''}};
  // Winning and tenpai hands are never sent to the assistant in replay.
  // Only the observer's model needs a result marker; the next qipai starts
  // from its own rule, counters, and scoreboard.
  if(key==='hule')return null;
  if(key==='pingju')return {pingju:{name:e.name,shoupai:['','','',''],fenpei:e.fenpei}};
  if(key==='dapai')return {dapai:{l:e.l,p:e.p}};
  if(key==='fulou'||key==='gang')return {[key]:{l:e.l,m:e.m}};
  return {kaigang:{baopai:e.baopai}};
}
// The core can append the kaigang record after the triggering action in the
// replay log while notifying players of the indicator *before* their action.
// Preserve the live order for legality and the visible dora in that frame.
function* delivered(hand){
  for(let i=0;i<hand.length;i++){
    const e=hand[i], next=hand[i+1];
    if(next?.kaigang&&(e?.dapai||e?.gang||e?.gangzimo)){yield next;i++;}
    yield e;
  }
}
function signature(view){
  if(!view?.hand||!Array.isArray(view.hand.tiles)||view.seats?.length!==4)return null;
  return JSON.stringify([view.round,view.honba,view.sticks,view.wall,view.dora,
    [...view.hand.tiles].sort(),view.hand.draw??null,view.hand.melds??[],
    view.seats.map(s=>[s.wind,Boolean(s.active),s.river??[]])]);
}
function observerSignature(seat){
  const b=seat.model;
  return signature({round:(winds[b.zhuangfeng]||'東')+(b.jushu+1)+'局',
    honba:b.changbang,sticks:b.lizhibang,wall:b.shan.paishu,dora:b.shan.baopai,hand:handParts(seat.shoupai),
    seats:[0,1,2,3].map(i=>{
      const n=(seat._menfeng+i)%4;
      return {wind:winds[n],active:b.lunban===n,river:b.he[n]._pai};
    })});
}
// Build the selected player's actual discards from a finished, masked log.
// Without consent only rotate public information, never infer a concealed hand.
export function friendPerspective(entry,player){
  if(!entry.friends||!entry.finished||![1,2,3].includes(player.offset))return null;
  const shared=!!player.review,log=player.review||entry.friendReview;
  if(!log?.log?.length)return null;
  const seat=new ReplaySeat(),base=entry.moments[0].snapshot.seats;
  const names=base.map((_,i)=>base[(player.offset+i)%4].name);
  names[0]=player.name;
  const offset=shared?0:player.offset;
  const moments=[];
  seat.step({kaiju:{id:0,rule:matchRules(matchFormat(entry.format),rulePreset(entry.rule)),qijia:log.qijia,
    player:names,title:'友人卓'}});
  for(const hand of log.log){
    const me=(8-log.qijia-hand[0].qipai.jushu)%4,target=(me+offset)%4;
    let options=[],last=null;
    for(const event of delivered(hand)){
      if(event.hule||event.pingju)break;
      const msg=mask(event,me);
      if(!msg)continue;
      const b=seat.model,d=msg.dapai;
      if(d?.l===target){
        const reach=d.p.includes('*'),p=d.p.replace('*','');
        const action=options.find(a=>a.reply.dapai===d.p);
        const snapshot={round:winds[b.zhuangfeng]+(b.jushu+1)+'局',honba:b.changbang,sticks:b.lizhibang,
          wall:b.shan.paishu,dora:[...b.shan.baopai],lastDiscard:last,
          hand:shared?handParts(seat.shoupai):{tiles:[],melds:[],draw:null},
          seats:names.map((name,i)=>{
            const l=(target+i)%4,id=b.player_id[l],h=b.shoupai[l];
            return {name,wind:winds[l],playerId:i,starter:id===b.qijia,score:b.defen[id],active:l===b.lunban,
              riichi:h.lizhi,river:[...b.he[l]._pai],passed:passedTiles(b.he[l]),melds:[...h._fulou]};
          })};
        moments.push({snapshot,advice:[],chosen:(reach?'立直 · ':'打 ')+tileName(p),
          key:(reach?'r':'d')+p,forced:!shared||!action||options.length<2,
          canReach:shared&&options.some(a=>a.kind==='reach'),
          discards:shared?options.filter(a=>a.kind==='dahai').map(a=>a.p):[]});
      }
      const legal=seat.step(msg);
      if(!msg.kaigang)options=legal;
      if(msg.fulou)last=null;
      if(d){
        recordDiscard(b.he,d);
        last={seat:(d.l-target+4)%4,index:b.he[d.l]._pai.length-1};
      }
    }
  }
  if(!moments.length)return null;
  return {id:entry.id+'-seat-'+player.offset,label:entry.label+' · '+player.name,format:entry.format,rule:entry.rule,
    perspective:player.name,publicOnly:!shared,friends:true,finished:true,assistant:'off',moments,friendReview:player.review||null};
}

export function projectReplay(entry){
  const p=entry?.friends?entry?.friendReview:entry?.paipu, list=entry?.moments;
  if(entry?.finished!==true||!Array.isArray(p?.log)||!p.log.length||
      !Number.isInteger(p.qijia)||p.qijia<0||p.qijia>3||!Array.isArray(list)||!list.length)throw fail();
  const seat=new ReplaySeat(), bridge=new Bridge(0), moments=list.map(x=>signature(x.snapshot)), plan=[];
  const f=matchFormat(entry.format);
  const start={kaiju:{id:0,rule:matchRules(f,rulePreset(entry.rule)),qijia:p.qijia,
    player:['あなた','下家','対面','上家'],title:'牌譜検討'}};
  function append(msg){
    const legal=seat.step(msg);
    const events=bridge.events(msg,seat.model);
    let index=-1;
    if(legal.length&&seat.model.shan){
      const sig=observerSignature(seat);
      // Exact seat/river/draw snapshot, then recorded legal action. Scan for
      // the first matching frame ahead of the previous marker, never back.
      const found=moments.findIndex((signature,i)=>i>=cursor&&signature===sig&&legal.some(a=>a.key===list[i].key));
      if(found>=0){index=found;cursor=found+1;}
    }
    plan.push({msg,events,index,legal:index>=0&&legal.length>=2&&!afterRiichi(list[index].snapshot)?legal:[]});
  }
  let cursor=0;
  append(start);
  for(const hand of p.log){
    const q=hand?.[0]?.qipai;
    if(!q||!Array.isArray(hand)||!Number.isInteger(q.jushu))continue;
    const wind=(8-p.qijia-q.jushu)%4;
    for(const raw of delivered(hand)){
      const msg=mask(raw,wind);
      if(msg)append(msg);
      // A ron terminates this hand, so no later advice can use the hand.
      else if(raw?.hule)break;
    }
  }
  const matched=plan.filter(x=>x.index>=0).length;
  if(!matched)throw Error('記録された判断と牌譜を照合できなかったよ。');
  return {plan,matched,total:list.length,eastOnly:f.eastOnly};
}

export function miaiReplay(){
  const worker=new Worker(new URL('./miai-worker.js?v=0.22.0',import.meta.url),{type:'module'});
  let current, count=0, closed;
  const close=(reason=Error('Miaiの再分析を終了したよ。'))=>{
    if(closed)return;
    closed=reason;worker.terminate();
    if(current){clearTimeout(current.timer);current.reject(reason);current=null;}
  };
  worker.onmessage=({data})=>{
    if(!current||data.id!==current.id)return;
    const {resolve,reject,timer}=current;clearTimeout(timer);current=null;
    if(data.error)reject(Error(data.error));else resolve(data.data);
  };
  worker.onerror=()=>close(Error('Miaiを起動できなかったよ。'));
  const request=(q,ms)=>new Promise((resolve,reject)=>{
    if(closed){reject(closed);return;}
    const id=++count,timer=setTimeout(()=>close(Error('Miaiの応答が時間内になかったよ。')),ms);
    current={id,resolve,reject,timer};worker.postMessage({id,...q});
  });
  return {init:(eastOnly,replayBots)=>request({op:'init',eastOnly,replayBots},140000),feed:events=>request({op:'compare',events},90000),close};
}
const breathe=()=>new Promise(resolve=>setTimeout(resolve,0));

export async function analyzeReplay(entry,engine,{signal,onProgress,bot='B',bots}={}){
  const id=assistantId(engine), out=new Map();
  const types=bots??[bot], results=new Map(types.map(type=>[type,new Map()]));
  if(id==='off')return out;
  const {plan,matched,total,eastOnly}=projectReplay(entry);
  const check=()=>{if(signal?.aborted)throw signal.reason??new DOMException('再分析を停止したよ。','AbortError');};
  check();
  let model, denno, done=0;
  const progress=phase=>onProgress?.({done,total,matched,phase});
  const abort=()=>model?.close();
  signal?.addEventListener('abort',abort,{once:true});
  try{
    progress('loading');
    if(id==='miai'){model=miaiReplay();await model.init(eastOnly,types);}
    else if(id==='epsilon'){model=openPrism();await model.init();}
    else if(id==='pxr'){model=openPxr();await model.init();}
    else if(isDenno(id))denno=dennoPlayer(id);
    check();progress('analysis');
    for(const {msg,events,index,legal} of plan){
      check();let result;
      if(isDenno(id))result=dennoRecommendation(denno,msg,legal);
      if(id==='epsilon'&&events.length)result=await model.feed(0,events,legal);
      if(id==='pxr'&&events.length)result=await pxrRecommendation(model,events,legal);
      if(id==='miai'&&events.length)result=await model.feed(events);
      check();
      if(index<0)continue;
      if(id==='miai'){
        types.forEach((type,i)=>results.get(type).set(index,legal.length?adviceFor(result?.[i],legal):[]));
      }else out.set(index,legal.length?adviceFor(result,legal):[]);
      done++;progress('analysis');
      if(done===matched)break;
      // Let the UI paint and cancel a local Denno replay between decisions.
      if(isDenno(id))await breathe();
    }
    if(id==='miai')return bots?results:results.get(bot);
    return out;
  } finally{
    signal?.removeEventListener('abort',abort);
    model?.close();
  }
}
