import {Seat,adviceFor,fromMJ,strip} from './game-adapter.js?v=0.7.0';
import {cpuAction} from './cpu.js?v=0.7.0';
import {isDenno,dennoPlayer} from './assistant-ai.js?v=0.38.0';
import {engineOf,botOf} from './miai-types.js?v=0.21.0';
import {matchFormat,matchRules} from './match-settings.js';
import {ruleIds} from './rule-ids.js';
import {openPxr} from './pxr-client.js';
import {openPrism} from './epsilon-client.js?v=0.38.0';
import {statsFromPaipu} from './match-stats.js?v=0.38.0';

export const benchmarkModels=Object.freeze(['miai-A','miai','miai-C','miai-H','epsilon','pxr','denno','efficiency','pressure','strong','standard','defensive']);
export const MAX_BENCHMARK_GAMES=12;
const neural=id=>['miai','pxr','epsilon'].includes(engineOf(id));
const isAbort=e=>e?.name==='AbortError';
const abortError=()=>Object.assign(Error('AI比較を中止しました'),{name:'AbortError'});
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));

function openMiai(){
  const worker=new Worker(new URL('./miai-worker.js?v=0.21.0',import.meta.url),{type:'module'});
  const requests=new Map();let seq=0,closed;
  const close=(reason=abortError())=>{
    if(closed)return;closed=reason;worker.terminate();
    for(const p of requests.values()){clearTimeout(p.timer);p.reject(reason);}
    requests.clear();
  };
  worker.onmessage=({data:m})=>{
    const p=requests.get(m.id);if(!p)return;
    requests.delete(m.id);clearTimeout(p.timer);
    m.error?p.reject(Error(m.error)):p.resolve(m.data);
  };
  worker.onerror=()=>close(Error('Miaiを起動できませんでした'));
  function rpc(data,ms){
    return new Promise((resolve,reject)=>{
      if(closed)return reject(closed);
      const id=++seq,timer=setTimeout(()=>close(Error('Miaiの応答がありません')),ms);
      requests.set(id,{resolve,reject,timer});worker.postMessage({id,...data});
    });
  }
  return {init:(eastOnly,bots)=>rpc({op:'init',eastOnly,bots},135000),
    feed:(seat,events)=>rpc({op:'feed',seat,events},20000),close};
}

// Independent workers: never use or terminate the human game's inference clients.
// pxr uses a fresh worker per game so its accumulated observer state cannot
// carry over into another match. Model downloads use the existing asset/cache code.
export function openBenchmarkClients(models,onDetail){
  const clients={};let closed;
  function close(reason=abortError()){if(closed)return;closed=reason;for(const c of Object.values(clients))c.close(reason);}
  return {
    async init(format){
      try{
        for(const id of new Set(models.map(engineOf).filter(neural))){
          if(closed)throw closed;
          onDetail(id+'を準備中');
          if(closed)throw closed;
          const c=id==='miai'?openMiai():id==='pxr'?openPxr(s=>onDetail('pxr: '+s)):openPrism();
          clients[id]=c;
          if(id==='miai')await c.init(format==='east',models.map(botOf));else await c.init();
        }
      }catch(e){close(e);throw e;}
    },
    feed(seat,events,legal){
      const c=clients[engineOf(models[seat])];
      if(!c)throw Error('モデルが起動していません');
      return c.feed(seat,events,legal);
    },
    close
  };
}

// Prefer the actual reply / legal index. If the model reports a ranked list,
// its best legal recommendation is also a model decision, not an invented
// CPU substitute. A forced single action needs no model recommendation.
export function benchmarkChoice(result,legal){
  if(!legal.length)return null;
  if(Number.isInteger(result?.legalIndex)){
    if(!legal[result.legalIndex])return null;
    return legal[result.legalIndex];
  }
  if(legal.length===1)return legal[0];
  const a=result?.reply||{};
  let type=a.type==='reach_dahai'?'reach':a.type;
  let p=fromMJ(a.pai);
  let chosen;
  if(type==='none')chosen=legal.find(x=>x.kind==='pass');
  else if(type==='hora'||type==='ryukyoku')chosen=legal.find(x=>x.kind===type);
  else if(type==='dahai'||type==='reach'){
    const options=legal.filter(x=>x.kind===type&&p&&strip(x.p)===p);
    chosen=typeof a.tsumogiri==='boolean'?options.find(x=>x.p.includes('_')===a.tsumogiri):options[0];
  }else if(['chi','pon','daiminkan','ankan','kakan'].includes(type)){
    const consumed=(a.consumed||[]).map(fromMJ).sort().join(',');
    chosen=legal.find(x=>x.kind===type&&(!p||!x.p||p===x.p)&&(x.consumed||[]).slice().sort().join(',')===consumed);
    if(!chosen&&type==='kakan'&&p)chosen=legal.find(x=>x.kind===type&&x.p===p);
  }
  if(chosen)return chosen;
  const order=adviceFor(result,legal);
  const ranked=type==='reach'?order.find(x=>legal.some(a=>a.kind==='reach'&&a.key===x.key)):order[0];
  return legal.find(x=>x.key===ranked?.key)||null;
}

class BenchSeat extends Seat{
  enqueue(msg,legal=[]){return neural(this.engine)?super.enqueue(msg,legal):Promise.resolve(null);}
  // Keep the established Seat legal action generation and masked event bridge.
  // Avoid regular UI/CPU fallbacks: invalid neural output fails this game.
  async answer(legal=[]){
    const reply=this._callback,msg=this.current;
    try{
      const model=neural(this.engine);
      const result=model?await this.enqueue(msg,legal):null;
      if(this.ui.cancelled())return;
      if(!legal.length){reply({});return;}
      const choice=model?benchmarkChoice(result,legal):cpuAction(this,legal,this.engine==='defensive'?'defensive':this.engine!=='standard');
      if(!choice)throw Error('合法手を選択できませんでした');
      reply(choice.reply);
    }catch(e){this.ui.error(e,this.engine,this.seat);}
  }
  action(msg,cb){
    try{super.action(msg,cb);}catch(e){this.ui.error(e,this.engine,this.seat);}
  }
}

// Same rule engine as the table. Only remove UI delays and yield between
// batches of events. Every player receives the core's own masked message.
class BenchGame extends Majiang.Game{
  constructor(players,done,rule,fail,round){
    super(players,done,rule,'麻雀ラボ AI比較');
    this.live=true;this.fail=fail;this.round=round;this.steps=0;
  }
  safe(fn){if(!this.live)return;try{fn();}catch(e){this.fail(e);}}
  delay(fn){queueMicrotask(()=>this.safe(fn));}
  notify_players(type,msg){
    this.safe(()=>{for(let l=0;l<4;l++)this._players[this._model.player_id[l]].action(msg[l]);});
  }
  call_players(type,msg){
    if(!this.live)return;
    if(++this.steps>20000){this.fail(Error('対局が長すぎるため中断しました'));return;}
    this._status=type;this._reply=[];
    if(type==='qipai')this.safe(()=>this.round(this._model));
    const replies=this._reply;
    this.safe(()=>{
      for(let l=0;l<4;l++){
        if(!this.live)break;
        const id=this._model.player_id[l];
        this._players[id].action(msg[l],reply=>{
          if(!this.live||this._reply!==replies||replies[id])return;
          replies[id]=reply||{};
          if(replies.filter(Boolean).length===4){
            const advance=()=>this.safe(()=>this.next());
            if(this.steps%16===0)setTimeout(advance,0);else queueMicrotask(advance);
          }
        });
      }
    });
  }
}
const rotate=(models,n)=>models.map((_,i)=>models[(i+n)%4]);
const blank=model=>({model,games:0,top:0,last:0,rankSum:0,scoreSum:0,pointSum:0,hands:0,wins:0,deals:0,tsumo:0,riichi:0,calls:0});
const validResult=p=>Array.isArray(p?.rank)&&p.rank.length===4&&p.rank.every(x=>Number.isInteger(x)&&x>=1&&x<=4)
  &&Array.isArray(p.defen)&&p.defen.length===4&&p.defen.every(Number.isSafeInteger)&&Array.isArray(p.point)&&p.point.length===4&&p.point.every(x=>Number.isFinite(Number(x)));
function oneMatch(models,rule,clients,signal,timeoutMs,onDetail){
  return new Promise((resolve,reject)=>{
    let game,timer,finished=false;
    function end(error,paipu){
      if(finished)return;finished=true;
      if(game)game.live=false;
      clearTimeout(timer);signal?.removeEventListener('abort',cancel);
      error?reject(error):resolve(paipu);
    }
    const cancel=()=>end(abortError());
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted){cancel();return;}
    timer=setTimeout(()=>end(Error('対局の制限時間を超えました')),timeoutMs);
    const ui={cancelled:()=>finished,error(e,engine,seat){end(Error(models[seat]+'：'+(e?.message||e)));}};
    try{
      const players=models.map((value,id)=>isDenno(value)?dennoPlayer(value):new BenchSeat(id,clients,ui,engineOf(value)));
      game=new BenchGame(players,p=>{
        if(!validResult(p)){end(Error('対局結果を確認できません'));return;}
        end(null,p);
      },rule,e=>end(e),m=>onDetail(('東南西北'[m.zhuangfeng]||'東')+(m.jushu+1)+'局 '+m.changbang+'本場 · 自動対局中'));
      game.model.player=models.slice();
      game.dwell=0;game.wait=0;
      onDetail('自動対局中');
      // The model positions rotate after each completed game; a fixed qijia
      // makes exactly four games balance the starting dealer seat.
      game.kaiju(0);
    }catch(e){end(e);}
  });
}

// API for the analysis UI. This returns completed results only. It never
// writes localStorage or uploads logs; failed/aborted games are not counted.
export async function runBenchmark({models,games=1,format='east',rule='lab',signal,onProgress=()=>{},
  createClients=openBenchmarkClients,timeoutMs=1200000}={}){
  if(!Array.isArray(models)||models.length!==4||models.some(x=>!benchmarkModels.includes(x)))throw Error('4席の対戦AIを選んでください');
  if(!Number.isInteger(games)||games<1||games>MAX_BENCHMARK_GAMES)throw Error('対局回数は1〜'+MAX_BENCHMARK_GAMES+'戦です');
  if(!['east','south'].includes(format)||!ruleIds.includes(rule))throw Error('対局形式・ルールを確認してください');
  models=models.slice();
  const summary=new Map([...new Set(models)].map(m=>[m,blank(m)])),matches=[];
  const report=(status='complete')=>({status,completed:matches.length,total:games,summary:[...summary.values()].map(s=>({...s})),
    matches:matches.map(m=>({...m,models:m.models.slice(),scores:m.scores.slice(),ranks:m.ranks.slice(),points:m.points.slice()}))});
  const progress=(phase,detail)=>onProgress({...report('running'),phase,detail});
  for(let n=0;n<games;n++){
    if(signal?.aborted)return report('cancelled');
    const order=rotate(models,n);
    let clients;
    const stop=()=>clients?.close(abortError());
    signal?.addEventListener('abort',stop,{once:true});
    try{
      clients=createClients(order,detail=>progress('loading',detail));
      if(signal?.aborted){stop();return report('cancelled');}
      progress('loading','第'+(n+1)+'戦の準備');
      // The existing clients reject pending requests when closed on abort.
      await clients.init(format);
      if(signal?.aborted)return report('cancelled');
      const result=await oneMatch(order,matchRules(matchFormat(format),rule),clients,signal,timeoutMs,detail=>progress('playing',detail));
      if(signal?.aborted)return report('cancelled');
      const points=result.point.map(Number);
      const handStats=order.map((_,id)=>statsFromPaipu(result,id));
      if(handStats.some(s=>!s))throw Error('局別成績を確認できません');
      for(let id=0;id<4;id++){
        const s=summary.get(order[id]),h=handStats[id],rank=result.rank[id];
        s.games++;s.top+=Number(rank===1);s.last+=Number(rank===4);s.rankSum+=rank;s.scoreSum+=result.defen[id];s.pointSum+=points[id];
        for(const k of ['hands','wins','deals','tsumo','riichi','calls'])s[k]+=h[k];
      }
      matches.push({models:order,scores:result.defen.slice(),ranks:result.rank.slice(),points});
      progress('finished','第'+(n+1)+'戦完了');
    }catch(e){
      if(signal?.aborted||isAbort(e))return report('cancelled');
      // Keep only fully completed games visible to the UI on failure.
      e.benchmark=report('failed');throw e;
    }finally{signal?.removeEventListener('abort',stop);clients?.close();}
    await pause();
  }
  return report('complete');
}
