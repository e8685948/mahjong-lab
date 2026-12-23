// Convert the observer's masked MJAI stream to EpsilonJAX state v1.
const kind=p=>p.length===1?27+'ESWNPFC'.indexOf(p):9*'mps'.indexOf(p[1])+Number(p[0])-1;
const red=p=>Number(p.endsWith('r'));
const tile=p=>p[0]==='z'?26+Number(p[1]):9*'mps'.indexOf(p[0])+(Number(p[1])||5)-1;
const rows=(n,w)=>Array.from({length:n},()=>Array(w).fill(-1));
const call={chi:1,pon:2,daiminkan:3,ankan:4,kakan:5};
function option(a,i,turn){
  const k=a.kind, t=a.p?tile(a.p):-1;
  if(k==='reach'||k==='dahai')return [k==='reach'?6:0,t,1+Number(a.p[1]==='0')+2*Number(a.p.includes('_')),-1,i];
  if(k==='chi'||k==='pon')return [call[k],t,a.consumed.some(p=>p[1]==='0')?2:1,k==='chi'?Math.min(t,...a.consumed.map(tile)):-1,i];
  return [call[k]??({pass:9,hora:turn?7:8,ryukyoku:10})[k],t,0,-1,i];
}
export class PrismState{
  constructor(seat){this.seat=seat;}
  event(e){
    const a=e.actor,p=e.pai,k=e.type;
    if(k==='start_game')return;
    if(k==='start_kyoku'){
      this.q=e;this.hand=e.tehais[this.seat].slice();this.scores=e.scores.slice();
      this.riichi=[0,0,0,0];this.ippatsu=Array(4).fill(false);this.melds=Array.from({length:4},()=>[]);
      this.log=[];this.wall=70;this.sticks=e.kyotaku;this.declare=false;this.pending=0;this.kan=false;this.furiten=false;
      return;
    }
    if(k==='reach'){this.declare=true;return;}
    if(k==='reach_accepted'){this.scores[a]-=1000;this.sticks++;return;}
    if(k==='dora'){this.pending=Math.max(0,this.pending-1);this.log.push([6,-1,kind(e.dora_marker),red(e.dora_marker),0,0,-1,-1,-1,-1]);return;}
    this.last=e;
    if(k==='tsumo'){
      this.rinshan=this.kan;this.kan=false;this.wall--;
      if(a===this.seat){this.hand.push(p);if(!this.riichi[a])this.furiten=false;}
      return;
    }
    const remove=x=>{if(a===this.seat){const i=this.hand.indexOf(x);if(i<0)throw Error('手牌を照合できません');this.hand.splice(i,1);}};
    if(k==='dahai'){
      remove(p);
      if(this.declare)this.riichi[a]=this.log.every(x=>x[0]===0&&x[1]!==a)?2:1;
      this.ippatsu[a]=this.declare;
      this.log.push([0,a,kind(p),red(p),+e.tsumogiri,+this.declare,-1,-1,-1,-1]);
      this.declare=false;return;
    }
    const type=call[k];if(!type)return;
    this.ippatsu.fill(false);
    if(type>=3){this.kan=true;this.pending++;}
    const sets=this.melds[a];
    if(k==='kakan'){
      remove(p);
      const m=sets.find(x=>x[0]===1&&x[1]===kind(p));
      m[0]=4;if(red(p))m[4]=3;
      this.log.push([5,a,m[1],0,0,0,-1,m[2],(a+m[3])%4,m[4]]);return;
    }
    e.consumed.forEach(remove);
    const closed=k==='ankan',from=closed?-1:e.target,called=closed?-1:kind(p);
    const base=Math.min(...e.consumed.map(kind),closed?34:called);
    const aka=!closed&&red(p)?1:e.consumed.some(red)?2:0;
    if(!closed)this.log.findLast(x=>x[0]===0)[6]=a;
    this.log.push([type,a,base,0,0,0,-1,called,from,aka]);
    sets.push([type-1,base,called,closed?-1:(4+from-a)%4,aka]);
  }
  state(actions){
    const q=this.q,me=this.seat,rel=x=>x<0?-1:(x+4-me)%4,order=x=>x.slice(me).concat(x.slice(0,me));
    const e=this.last,turn=e.actor===me,post=turn&&e.type!=='tsumo',kan=e.type==='kakan';
    const round=[turn?(post?3:0):kan?2:1,me,rel(q.oya),4*'ESWN'.indexOf(q.bakaze)+q.kyoku-1,q.honba,this.sticks,this.wall,+this.furiten,
      post?0:turn?1:kan?3:2,post?-1:rel(e.actor),post?-1:kind(e.pai),post?0:red(e.pai),+(turn&&!post&&this.rinshan),kan?1:-1,this.pending];
    const hand=Array(34).fill(0),hand_red=[false,false,false];
    for(const p of this.hand){hand[kind(p)]++;if(red(p))hand_red[Math.floor(kind(p)/9)]=true;}
    const events=rows(128,10),legal=rows(32,5);
    this.log.forEach((x,i)=>{const y=x.slice();y[1]=rel(y[1]);y[6]=rel(y[6]);y[8]=rel(y[8]);events[i]=y;});
    actions.forEach((a,i)=>legal[i]=option(a,i,turn));
    const melds=order(this.melds).map(m=>m.concat(rows(4-m.length,5)));
    const state={round,hand,hand_red,events,event_head:0,event_count:this.log.length,legal,legal_count:actions.length,
      melds,scores:order(this.scores),riichi:order(this.riichi),ippatsu:order(this.ippatsu),initial_indicator:[kind(q.dora_marker),red(q.dora_marker)]};
    if(!turn&&actions.some(a=>a.kind==='hora'))this.furiten=true;
    return state;
  }
}
export function openPrism(){
  const worker=new Worker(new URL('./epsilon/worker.js?v=0.38.0',import.meta.url));
  const seats=Array.from({length:4},(_,i)=>new PrismState(i)),requests=new Map();
  let seq=0,closed;
  function close(reason=Error('Epsilon を終了しました')){
    closed=reason;worker.terminate();
    for(const job of requests.values()){clearTimeout(job.timer);job.reject(reason);}
    requests.clear();
  }
  worker.onmessage=({data})=>{
    const job=requests.get(data.id);if(!job)return;
    clearTimeout(job.timer);requests.delete(data.id);
    if(data.error)job.reject(Error(data.error));else job.resolve(data.chosen);
  };
  worker.onerror=()=>close(Error('Epsilon を起動できませんでした'));
  const request=state=>new Promise((resolve,reject)=>{
    if(closed)return reject(closed);
    const id=++seq,timer=setTimeout(()=>close(Error('Epsilon の応答がありません')),state?30000:150000);
    requests.set(id,{resolve,reject,timer});worker.postMessage({id,state});
  });
  return {init:()=>request(null),close,async feed(seat,events,legal){
    const view=seats[seat];
    for(const e of events)view.event(e);
    if(!legal.length)return null;
    const legalIndex=legal.length===1?0:await request(view.state(legal));
    return {legalIndex,recommendationKey:legal[legalIndex].key};
  }};
}
