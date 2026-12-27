import { dennoRecommendation, isDenno, dennoPlayer } from './assistant-ai.js?v=0.38.0';
import { cpuAction } from './cpu.js?v=0.7.0';
const winds=['E','S','W','N','P','F','C'];
export const ordered=(a,ids)=>ids.reduce((out,id,i)=>(out[id]=a[i],out),[]);
export const strip=p=>p.slice(0,2);
export const mjaipai=p=>!p||p==='_'?'?':p[0]==='z'?winds[+p[1]-1]:p[1]==='0'?'5'+p[0]+'r':p[1]+p[0];
export const tileName=p=>{if(!p)return ''; if(p[0]==='z') return '東南西北白發中'[+p[1]-1];return (p[1]==='0'?'赤5':p[1])+({m:'萬',p:'筒',s:'索'}[p[0]]||'');};
export const fromMJ=p=>winds.includes(p)?'z'+(winds.indexOf(p)+1):/^[1-9][mps]r?$/.test(p||'')?p[1]+(p.length===3?'0':p[0]):null;
export const concealed=s=>[...s.split(',')[0].matchAll(/([mpsz])([0-9]+)/g)].flatMap(x=>[...x[2]].map(n=>x[1]+n));
export function handParts(s) {
  const p=s.toString(), all=concealed(p), draw=/^[mpsz][0-9]$/.test(s._zimo||'')?s._zimo:null;
  return { tiles:draw?all.slice(0,-1):all, draw, melds:[...s._fulou] };
}
export function meldParts(m) {
  return [...m.slice(1).matchAll(/([0-9])([-+=])?/g)].map(x=>({p:m[0]+x[1],from:x[2]||''}));
}
const sorted=a=>a.slice().sort().join(',');
function actionMatch(legal,a,txt='') {
  if(!a) a={};
  let type=a.type, p=fromMJ(a.pai);
  const reach=/^reach\+dahai\s+(\S+)/.exec(txt);
  if(reach) {type='reach';p=fromMJ(reach[1]);}
  if(type==='reach_dahai')type='reach';
  if(type==='none')return legal.find(x=>x.kind==='pass');
  if(type==='hora')return legal.find(x=>x.kind==='hora');
  if(type==='ryukyoku')return legal.find(x=>x.kind==='ryukyoku');
  if(type==='dahai'||type==='reach'){
    const choices=legal.filter(x=>x.kind===type&&strip(x.p)===p);
    const draw=a.tsumogiri?? (txt.includes('tsumogiri')?true:undefined);
    return choices.find(x=>x.p.includes('_')===draw)||choices[0];
  }
  if(['chi','pon','daiminkan','ankan','kakan'].includes(type)){
    const consumed=sorted((a.consumed||[]).map(fromMJ));
    const all=legal.filter(x=>x.kind===type);
    return all.find(x=>sorted(x.consumed)===consumed && (!p||!x.p||x.p===p)) ||
      (type==='kakan'?all.find(x=>x.p===p):undefined);
  }
}
export function adviceFor(result, legal) {
  const selected=typeof result?.recommendationKey==='string'&&legal.find(a=>a.key===result.recommendationKey);
  if(selected)return [{key:selected.key,label:selected.label,recommended:true}];
  const options=new Map();
  for(const c of result?.top_k||[]){
    const a=actionMatch(legal,c.mjai,c.label);
    if(!a||!Number.isFinite(c.prob))continue;
    if(c.prob<0||c.prob>1)continue;
    if(!options.has(a.key)||options.get(a.key).prob<c.prob)options.set(a.key,{key:a.key,label:a.label,prob:c.prob});
  }
  return [...options.values()].sort((a,b)=>b.prob-a.prob);
}
const discard=(p,reach=false)=>({key:(reach?'r':'d')+p,kind:reach?'reach':'dahai',p,label:(reach?'立直 · ':'打 ')+tileName(p)+(p.includes('_')?'（ツモ切り）':''),reply:{dapai:p+(reach?'*':'')}});
const meld=(m,kind,reaction)=>{
  const ps=meldParts(m);
  const p=kind==='kakan'?ps.at(-1).p:ps.find(x=>x.from)?.p;
  const consumed=kind==='kakan'?ps.slice(0,-1).map(x=>x.p):ps.filter(x=>!x.from).map(x=>x.p);
  return {key:kind+m,kind,p,consumed,label:({chi:'チー',pon:'ポン',daiminkan:'明槓',ankan:'暗槓',kakan:'加槓'}[kind])+' · '+ps.map(x=>tileName(x.p)).join(' '),reply:{[reaction?'fulou':'gang']:m}};
};
const special=(kind,label,reply)=>({key:kind,kind,label,reply});
export class Bridge {
  reach=null;
  constructor(seat){this.seat=seat;}
  events(msg, board) {
    const ev=[], ids=board.player_id, id=l=>ids[l];
    if(msg.kaiju)return [{type:'start_game',id:this.seat}];
    if(msg.qipai){
      const q=msg.qipai;this.reach=null;
      return [{type:'start_kyoku',bakaze:winds[q.zhuangfeng],kyoku:q.jushu+1,oya:id(0),honba:q.changbang,kyotaku:q.lizhibang,dora_marker:mjaipai(q.baopai),scores:ordered(q.defen,ids),tehais:ordered(q.shoupai.map(s=>s?concealed(s).map(mjaipai):Array(13).fill('?')),ids)}];
    }
    if (msg.zimo||msg.gangzimo||msg.fulou||msg.pingju) {
      if(this.reach!==null && !msg.pingju?.name?.startsWith('三家和')) ev.push({type:'reach_accepted',actor:this.reach});
      this.reach=null;
    }
    if(msg.zimo||msg.gangzimo){
      const t=msg.zimo||msg.gangzimo; ev.push({type:'tsumo',actor:id(t.l),pai:mjaipai(t.p)});
    }
    if(msg.dapai){
      const d=msg.dapai, actor=id(d.l);
      if(d.p.endsWith('*')){this.reach=actor;ev.push({type:'reach',actor});}
      ev.push({type:'dahai',actor,pai:mjaipai(d.p),tsumogiri:d.p.includes('_')});
    }
    if(msg.fulou){
      const f=msg.fulou,ps=meldParts(f.m), called=ps.find(x=>x.from);
      const kind=ps.length===4?'daiminkan':new Set(ps.map(x=>x.p.replace('0','5'))).size===1?'pon':'chi';
      const shift={'+':1,'=':2,'-':3}[called.from];
      ev.push({type:kind,actor:id(f.l),target:id((f.l+shift)%4),pai:mjaipai(called.p),consumed:ps.filter(x=>!x.from).map(x=>mjaipai(x.p))});
    }
    if(msg.gang){
      const g=msg.gang,ps=meldParts(g.m), added=ps.some(x=>x.from);
      ev.push(added?{type:'kakan',actor:id(g.l),pai:mjaipai(ps.at(-1).p),consumed:ps.slice(0,-1).map(x=>mjaipai(x.p))}:{type:'ankan',actor:id(g.l),consumed:ps.map(x=>mjaipai(x.p))});
    }
    if(msg.kaigang)ev.push({type:'dora',dora_marker:mjaipai(msg.kaigang.baopai)});
    return ev;
  }
}
// A bare reach announces a declaration, not which tile to discard.
// Resolve it only from the ranked legal reach actions, never hand order.
export function miaiDecision(result,legal,advice=adviceFor(result,legal)){
  const answer=result?.reply;
  const direct=actionMatch(legal,answer);
  const bare=answer?.type==='reach'&&!answer.pai;
  const id=Number.isInteger(result?.chosen_action)?result.top_k?.find(x=>x.action_id===result.chosen_action):null;
  const chosen=id&&actionMatch(legal,id.mjai,id.label);
  const ranked=bare?advice.find(x=>/^r[mpsz]/.test(x.key)):advice[0];
  const byId=chosen&&(!bare||chosen.kind==='reach')?chosen:null;
  const selected=direct??byId??legal.find(a=>a.key===ranked?.key);
  return {selected,byId:chosen?.key??null,raw:direct?.key??null,top:advice[0]?.key??null,
    source:direct?'reply':!selected?'cpu':bare?'reach':byId?'id':'policy'};
}
export class Seat extends Majiang.Player {
  constructor(seat,api,ui,engine='miai'){super();this.engine=engine;this.seat=seat;this.api=api;this.ui=ui;this.bridge=new Bridge(seat);this.queue=Promise.resolve();}
  action(msg,cb) {
    if(this.engine==='miai'&&this.seat!==0&&this.ui.audit){
      if(msg.qipai){this.auditRound=(this.auditRound??0)+1;this.auditTurn=0;this.expected=null;}
      if(msg.dapai&&msg.dapai.l===this._menfeng&&this.expected){
        const p=msg.dapai.p;
        const actual=(p.endsWith('*')?'r':'d')+p.replace(/\*$/,'');
        this.ui.audit({...this.expected,stage:'river',actual});
        this.expected=null;
      }
    }
    this.current=msg;
    if(!cb){super.action(msg);this.enqueue(msg);return;}
    super.action(msg,cb);
  }
  enqueue(msg,legal=[]) {
    if(this.seat===0){try{this.ui.observe?.(msg,this.model,legal);}catch(e){console.warn("Live advice observation:",e.message);}}
    if(isDenno(this.engine)){
      this.queue=this.queue.then(()=>dennoRecommendation(this.denno??=dennoPlayer(this.engine),msg,legal))
        .catch(e=>{this.ui.error(e,this.engine,this.seat);return null;});
      return this.queue;
    }
    const events=this.bridge.events(msg,this.model);
    if(events.length) this.queue=this.queue.then(()=>this.api.feed(this.seat,events,legal)).catch(e=>{this.ui.error(e,this.engine,this.seat);return null;});
    else this.queue=this.queue.then(()=>null);
    return this.queue;
  }
  async answer(legal=[]) {
    const reply=this._callback,snapshot=this.seat===0&&legal.length?this.ui.snapshot(this):null,msg=this.current;
    const result=await this.enqueue(msg,legal);
    if(this.ui.cancelled?.()) {reply({});return;}
    if(!legal.length){
      if(this.seat===0){
        if(msg.qipai&&this.ui.showRoundStart)await this.ui.showRoundStart();
        if((msg.hule||msg.pingju)&&this.ui.showResult)await this.ui.showResult(msg);
      }
      reply({});return;
    }
    const advice=adviceFor(result,legal);
    if(this.seat===0){this.ui.ask({legal,advice,snapshot,reply});return;}
    const decision=this.engine==='miai'?miaiDecision(result,legal,advice):null;
    let found=decision?decision.selected:actionMatch(legal,result?.reply);
    if(!decision){
      if(!found&&result?.reply?.type==='reach')found=legal.find(x=>x.kind==='reach'&&x.key===advice.find(y=>y.key.startsWith('r'))?.key)??legal.find(x=>x.kind==='reach');
      if(!found&&advice.length)found=legal.find(x=>x.key===advice[0].key);
      if(Number.isInteger(result?.legalIndex))found=legal[result.legalIndex];
    }
    if(!found) {
      if(this.engine==='miai'||this.engine==='pxr'||this.engine==='epsilon')this.ui.fallback(this.engine);
      found=cpuAction(this,legal,this.engine==='defensive'?'defensive':this.engine!=='standard');
    }
    if(decision&&this.ui.audit){
      const discard=!!found.reply.dapai;
      if(discard)this.auditTurn=(this.auditTurn??0)+1;
      const event={seat:this.seat,round:this.auditRound,turn:this.auditTurn??0,discard,
        source:decision.source,byId:decision.byId,raw:decision.raw,top:decision.top,selected:found.key};
      this.ui.audit(event);
      if(discard)this.expected=event;
    }
    reply(found.reply);
  }
  shanten(a){return Majiang.Util.xiangting(this.shoupai.clone().dapai(a.p));}
  action_kaiju(){void this.answer();}
  action_qipai(){void this.answer();}
  action_zimo(a,kan){
    if(a.l!==this._menfeng){void this.answer();return;}
    const h=this.shoupai, actions=this.get_dapai(h).flatMap(p=>[discard(p),...(this.allow_lizhi(h,p)?[discard(p,true)]:[])]);
    if(this.allow_hule(h,null,kan))actions.unshift(special('hora','ツモ',{hule:true}));
    for(const m of (this.get_gang_mianzi(h)||[])) actions.push(meld(m,/[-+=]/.test(m)?'kakan':'ankan',false));
    if(this.allow_pingju(h))actions.push(special('ryukyoku','九種九牌',{daopai:true}));
    void this.answer(actions);
  }
  action_fulou(a){
    if(a.l!==this._menfeng || meldParts(a.m).length===4){void this.answer();return;}
    void this.answer(this.get_dapai(this.shoupai).map(p=>discard(p)));
  }
  action_dapai(a){
    if(a.l===this._menfeng){void this.answer();return;}
    const h=this.shoupai,p=strip(a.p)+'_+=-'[((a.l-this._menfeng)+4)%4], opts=[];
    if(this.allow_hule(h,p))opts.push(special('hora','ロン',{hule:true}));
    for(const m of (this.get_peng_mianzi(h,p)||[]))opts.push(meld(m,'pon',true));
    for(const m of (this.get_chi_mianzi(h,p)||[]))opts.push(meld(m,'chi',true));
    for(const m of (this.get_gang_mianzi(h,p)||[]))opts.push(meld(m,'daiminkan',true));
    if(opts.length)opts.push(special('pass','スキップ',{}));
    void this.answer(opts);
  }
  action_gang(a){
    const opts=[];
    if(a.l!==this._menfeng && /[-+=]/.test(a.m)) {
      const p=a.m[0]+a.m.at(-1)+'_+=-'[(a.l-this._menfeng+4)%4];
      if(this.allow_hule(this.shoupai,p,true))opts.push(special('hora','槍槓',{hule:true}),special('pass','スキップ',{}));
    }
    void this.answer(opts);
  }
  action_hule(){void this.answer();}
  action_pingju(){void this.answer();}
  action_jieju(){void this.answer();}
}
