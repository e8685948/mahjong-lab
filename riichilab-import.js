// RiichiLab completed MJAI log -> a local, single-perspective practice replay.
// Protocol: https://riichi.dev/docs/protocol ; rights: https://riichi.dev/terms
// Never use this converter for ongoing games. Original logs are not included.
import {Seat,handParts,tileName,fromMJ} from './game-adapter.js?v=0.38.0';
import {matchRules,matchFormat} from './match-settings.js?v=0.12.1';
import {recordDiscard,passedTiles} from './defense.js?v=0.26.0';

const mod=n=>(n+4)%4, W='東南西北', MW='ESWN';
const terms='https://riichi.dev/terms', origin='https://riichi.dev/';
const fail=why=>{throw Error('公開牌譜を読み込めないよ：'+why);};
const need=(test,why)=>{if(!test)fail(why);};
function tile(p){
  need(typeof p==='string'&&/^(?:[1-9][mps]|5[mps]r|[ESWNPFC])$/.test(p),'未対応の牌、または伏せ牌が含まれています。');
  return fromMJ(p);
}
const seatId=p=>Number.isInteger(p)&&p>=0&&p<4;
const scores=p=>Array.isArray(p)&&p.length===4&&p.every(x=>Number.isSafeInteger(x)&&Math.abs(x)<=1000000);
const countKind=p=>p.replace('0','5');
const sortTiles=ps=>[...ps].sort().join(',');
function exact(a,b){return sortTiles(a)===sortTiles(b);}
function sameKind(a,b){return countKind(a)===countKind(b);}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const softTypes=new Set(['reach_accepted','dora','action_ack','request_action','none','hello','start_game','end_game','start_kyoku','end_kyoku','hora','ryukyoku','reach','dahai','tsumo','chi','pon','daiminkan','ankan','kakan']);
function parse(text){
  need(typeof text==='string'&&text.length>0&&text.length<=4*1024*1024,'JSONLは4MBまでです。');
  let events;
  try {
    const input=text.trim().replace(/^\uFEFF/,'');
    events=input.startsWith('[')?JSON.parse(input):input.split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x));
  }catch{fail('JSON/JSONL形式が正しくありません。');}
  need(Array.isArray(events)&&events.length>=4&&events.length<=15000&&events.every(e=>e&&typeof e==='object'&&typeof e.type==='string'),'対局イベントの形式または件数が正しくありません。');
  need(events[0].type==='start_game'&&events.at(-1).type==='end_game'&&events.filter(e=>e.type==='start_game').length===1&&events.filter(e=>e.type==='end_game').length===1,'開始から終了までの完成牌譜を選んでください。');
  // Unsupported unknown events may change game state; reject rather than
  // silently generate wrong training data. Known network bookkeeping ignored.
  need(events.every(e=>softTypes.has(e.type)),'未対応のイベントがあります（三麻など）。');
  return events;
}
function hash(text){
  // Two independently seeded 32-bit rolling hashes; include seat, length and
  // upstream game id in cache keys. Non-cryptographic cache identity only.
  let a=2166136261,b=2654435761;
  for(let i=0;i<text.length;i++){
    const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);
  }
  return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')+'-'+text.length;
}
function metadata(events,text,player,sourceUrl,finishedAt){
  const start=events[0];
  let url=origin;
  if(typeof start.game_uuid==='string'&&uuid.test(start.game_uuid))url=origin+'games/'+start.game_uuid;
  if(url===origin&&typeof sourceUrl==='string'){
    try{
      const u=new URL(sourceUrl);
      if(u.protocol==='https:'&&['riichi.dev','www.riichi.dev'].includes(u.hostname)&&!u.port&&!u.username&&!u.password&&/^\/games\/[a-f0-9-]{36}$/i.test(u.pathname)&&uuid.test(u.pathname.slice(7)))url=origin+u.pathname.slice(1);
    }catch{}
  }
  const names=Array.isArray(start.names)&&start.names.length===4&&start.names.every(x=>typeof x==='string')?start.names:['席1','席2','席3','席4'];
  const cleaned=names.map((n,i)=>n.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,80)||'席'+(i+1));
  const stamp=Number.isFinite(finishedAt)?finishedAt:Date.now();
  return {source:'riichilab',sourceUrl:url,sourceTerms:terms,sourcePlayer:player,perspective:cleaned[player],finishedAt:stamp,
    label:'RiichiLab · '+cleaned[player],id:'riichilab-'+(typeof start.game_uuid==='string'&&uuid.test(start.game_uuid)?start.game_uuid+'-':'')+hash(text)+'-p'+player,playerNames:cleaned};
}
function meldString(e,previous){
  const ps=e.consumed.map(tile);
  let out;
  if(e.type==='ankan'){
    need(ps.length===4&&ps.every(p=>sameKind(p,ps[0])),'暗槓の牌が不正です。');
    out=ps[0][0]+ps.map(p=>p[1]).sort().reverse().join('');
  }else if(e.type==='kakan'){
    const added=tile(e.pai);
    need(ps.length===3&&ps.every(p=>sameKind(p,added)),'加槓の牌が不正です。');
    const pon=previous.find(m=>/^.[0-9]{3}[+=-]$/.test(m)&&exact([...m.slice(1).matchAll(/\d/g)].map(x=>m[0]+x[0]),ps));
    need(pon,'加槓に対応するポンがありません。');out=pon+added[1];
  }else{
    const p=tile(e.pai),dir='_+=-'[mod(e.target-e.actor)];
    need(dir!=='_'&&ps.length===(e.type==='daiminkan'?3:2),'副露の対象や枚数が不正です。');
    if(e.type==='chi'){
      need(dir==='-'&&p[0]!=='z'&&ps.every(t=>t[0]===p[0]),'チーの対象が不正です。');
      const seq=[...ps.map(t=>t[1]),p[1]+'-'].sort((a,b)=>(+a[0]||5)-(+b[0]||5));
      need(seq[0]&&seq.length===3&&(+seq[1][0]||5)===(+seq[0][0]||5)+1&&(+seq[2][0]||5)===(+seq[1][0]||5)+1,'チーの牌が不正です。');
      out=p[0]+seq.join('');
    }else{
      need(ps.every(t=>sameKind(t,p)),'ポン・明槓の牌が不正です。');
      out=p[0]+ps.map(t=>t[1]).sort().reverse().join('')+p[1]+dir;
    }
  }
  const normalized=Majiang.Shoupai.valid_mianzi(out);
  need(normalized,'副露牌を変換できません。');return normalized;
}

const network=new Set(['action_ack','request_action','none','hello','reach_accepted']);
function splitLog(events,player){
  const start=events[0],rounds=[];let hand=null,finishedRound=false,full=[],dealer,firstDealer=null,pendingReach=null,kanDraw=null,lastDiscard=null,active=null,terminal=false,inventory=new Map(),red=new Map();
  const addTile=p=>{
    const k=countKind(p),n=(inventory.get(k)||0)+1;inventory.set(k,n);
    need(n<=4,'同じ牌が5枚以上あります。');
    if(p[1]==='0'){const r=(red.get(p[0])||0)+1;red.set(p[0],r);need(r<=1,'赤牌枚数が天鳳四麻と異なります。');}
    return p;
  };
  const relative=a=>mod(a-dealer);
  // Ranked RiichiLab uses hanchan even if bankruptcy ends it in East.
  let format='south';
  for(const e of events.slice(1,-1)){
    if(network.has(e.type))continue;
    if(e.type==='start_kyoku'){
      need(!hand&&(!rounds.length||finishedRound),'前の局が終了していません。');
      need(e.tehais?.length===4&&e.tehais.every(h=>Array.isArray(h)&&h.length===13)&&scores(e.scores)&&seatId(e.oya)&&Number.isInteger(e.kyoku)&&e.kyoku>=1&&e.kyoku<=4&&typeof e.bakaze==='string'&&e.bakaze.length===1&&MW.includes(e.bakaze)&&Number.isInteger(e.honba)&&e.honba>=0&&Number.isInteger(e.kyotaku)&&e.kyotaku>=0,'四麻の完全な配牌・局情報が必要です。');
      dealer=e.oya;
      if(firstDealer===null){need(e.kyoku===1&&e.bakaze==='E','東1局からの牌譜が必要です。');firstDealer=dealer;}
      need(mod(firstDealer+e.kyoku-1)===dealer,'局番号と親が一致していません。');

      inventory=new Map();red=new Map();
      full=e.tehais.map(h=>new Majiang.Shoupai(h.map(p=>addTile(tile(p)))));
      const baopai=addTile(tile(e.dora_marker));
      const order=[0,1,2,3].map(i=>mod(dealer+i));
      hand=[{qipai:{zhuangfeng:MW.indexOf(e.bakaze),jushu:e.kyoku-1,changbang:e.honba,lizhibang:e.kyotaku,baopai,
        defen:order.map(a=>e.scores[a]),shoupai:order.map(a=>a===player?full[a].toString():'')}}];
      finishedRound=false;pendingReach=null;kanDraw=null;lastDiscard=null;active=null;terminal=false;
      continue;
    }
    need(hand,'局外に対局イベントがあります。');
    if(e.type==='end_kyoku'){
      need(terminal,'和了または流局の記録がありません。');
      // Terminal concealed hands/score metadata are deliberately not needed
      // for replay inference. Round marker only, next qipai gives true scores.
      rounds.push(hand);hand=null;finishedRound=true;continue;
    }
    if(terminal){
      need(e.type==='hora','終局後に対局イベントがあります。');
    }
    if(['tsumo','dahai','chi','pon','daiminkan','ankan','kakan','reach','hora'].includes(e.type))need(seatId(e.actor),'席番号が不正です。');
    const l=relative(e.actor);
    if(e.type==='tsumo'){
      need((kanDraw!==null?e.actor===kanDraw:lastDiscard?e.actor===mod(lastDiscard.actor+1):active===null?e.actor===dealer:false),'ツモ順が不正です。');
      need(pendingReach===null,'立直打牌がありません。');
      const p=addTile(tile(e.pai));full[e.actor].zimo(p);
      hand.push({[kanDraw===e.actor?'gangzimo':'zimo']:{l,p:e.actor===player?p:''}});
      kanDraw=null;active=e.actor;lastDiscard=null;
    }else if(e.type==='reach'){
      need(active===e.actor&&!lastDiscard&&pendingReach===null&&!full[e.actor].lizhi,'立直順が不正です。');pendingReach=e.actor;
    }else if(e.type==='dahai'){
      need(active===e.actor&&!lastDiscard&&kanDraw===null,'打牌順が不正です。');
      need(pendingReach===null||pendingReach===e.actor,'立直打牌の席が不正です。');
      const p=tile(e.pai),h=full[e.actor];
      need(typeof e.tsumogiri==='boolean','ツモ切り・手出しの情報がありません。');
      need(!e.tsumogiri||h._zimo===p,'ツモ切り牌が一致しません。');
      const marked=p+(e.tsumogiri?'_':'')+(pendingReach!==null?'*':'');
      need(h.get_dapai(false)?.includes(p+(e.tsumogiri?'_':'')),'打牌が手牌にありません。');
      h.dapai(marked);
      hand.push({dapai:{l,p:marked}});
      pendingReach=null;lastDiscard={actor:e.actor,p,raw:hand.at(-1)};active=null;
    }else if(['chi','pon','daiminkan','ankan','kakan'].includes(e.type)){
      need(Array.isArray(e.consumed),'副露の構成牌がありません。');
      const closed=['ankan','kakan'].includes(e.type);
      if(closed)need(active===e.actor&&!lastDiscard&&kanDraw===null&&pendingReach===null,'槓の順番が不正です。');
      else need(lastDiscard&&e.target===lastDiscard.actor&&e.actor!==e.target&&tile(e.pai)===lastDiscard.p,'鳴いた牌が直前の打牌と一致しません。');
      const h=full[e.actor],m=meldString(e,h._fulou);
      if(closed)h.gang(m);else h.fulou(m);
      hand.push({[closed?'gang':'fulou']:{l,m}});
      kanDraw=e.type.endsWith('kan')?e.actor:null;active=e.actor;lastDiscard=null;
    }else if(e.type==='dora'){
      const p=addTile(tile(e.dora_marker));hand.push({kaigang:{baopai:p}});
    }else if(e.type==='hora'){
      need(seatId(e.target),'和了対象が不正です。');
      if(e.target!==e.actor&&lastDiscard){
        need(e.target===lastDiscard.actor&&(!e.pai||tile(e.pai)===lastDiscard.p),'ロンの対象が直前の打牌と一致しません。');
        lastDiscard.raw.observedRon=true;
      }else if(e.target!==e.actor){
        need(kanDraw===e.target,'ロンの対象が打牌または槓と一致しません。');
      }else need(active===e.actor&&!lastDiscard&&kanDraw===null,'ツモ和了の順番が不正です。');
      if(!terminal){hand.push({hule:{}});terminal=true;}
    }else if(e.type==='ryukyoku'){
      // Triple-ron abort and penalty rounds are not binary outcome samples.
      if(lastDiscard&&!['fanpai','exhaustive','exhaustive_draw','suufonrenta','suufonrenda','suuchariichi','suuchariichi_draw','suukansanra','suukansansen','nagashi_mangan','kyushukyuhai','kyushu_kyuhai'].includes(e.reason))lastDiscard.raw.ambiguousRon=true;
      hand.push({pingju:{name:'流局',shoupai:['','','',''],fenpei:[0,0,0,0]}});terminal=true;
    }else fail('局内に未対応のイベントがあります。');
  }
  need(!hand&&rounds.length>0&&finishedRound,'最終局まで終了していません。');
  return {rounds,firstDealer,format,final:scores(events.at(-1).scores)?events.at(-1).scores:null};
}
class Observer extends Seat {
  constructor(){super(0,{},{},'off');}
  answer(legal=[]){this.options=legal;this.currentView=this.viewSnapshot();}
  step(msg){this.options=[];this.currentView=null;Majiang.Player.prototype.action.call(this,msg,()=>{});return this.options;}
  viewSnapshot(){
    const b=this.model;if(!b.shan)return null;
    const me=this._menfeng,maps=[0,1,2,3].map(i=>mod(me+i));
    const seats=maps.map(l=>{const h=b.shoupai[l],id=b.player_id[l];return {
      wind:W[l],playerId:id,starter:id===b.qijia,active:b.lunban===l,name:b.player[id],score:b.defen[id],river:[...b.he[l]._pai],passed:passedTiles(b.he[l]),melds:[...h._fulou],riichi:h.lizhi
    };});
    return {round:W[b.zhuangfeng]+(b.jushu+1)+'局',honba:b.changbang,sticks:b.lizhibang,wall:b.shan.paishu,dora:[...b.shan.baopai],hand:handParts(this.shoupai),
      ronBlocked:this._neng_rong===false,seats,opponents:maps.slice(1).map(l=>{
        const h=b.shoupai[l],count=13-h._fulou.length*3,draw=typeof h._zimo==='string'&&(h._zimo==='_'||h._zimo.length===2);
        return {hand:{tiles:Array(Math.max(0,count+Number(typeof h._zimo==='string'&&h._zimo.length>2))).fill(null),draw:draw?'_':null,melds:[...h._fulou]}};
      })};
  }
}
// Match replay-analysis.js delivery order so reanalysis sees the same state.
function* delivered(hand){
  for(let i=0;i<hand.length;i++){
    const e=hand[i],next=hand[i+1];
    if(next?.kaigang&&(e?.dapai||e?.gang||e?.gangzimo)){yield next;i++;}
    yield e;
  }
}
export function importRiichiLab(text,{player=0,sourceUrl='',finishedAt}={}){
  need(seatId(player),'視点は1〜4席から選んでください。');
  const events=parse(text),meta=metadata(events,text,player,sourceUrl,finishedAt);
  let data;
  try{data=splitLog(events,player);}catch(e){if(e?.message?.startsWith('公開牌譜'))throw e;fail('牌の移動が正しくありません。');}
  const {rounds,firstDealer,format,final}=data,qijia=mod(firstDealer-player);
  const names=[0,1,2,3].map(i=>meta.playerNames[mod(player+i)]);
  const o=new Observer(),moments=[];
  try {
    o.step({kaiju:{id:0,rule:matchRules(matchFormat(format),'tenhou'),qijia,player:names,title:'RiichiLab'}});
    for(const round of rounds){
      let options=[],view=null,last=null;
      for(const e of delivered(round)){
        if(e.hule||e.pingju)break;
        const d=e.dapai,me=o._menfeng;
        if(d&&d.l===me){
          const reach=d.p.endsWith('*'),p=d.p.replace(/\*$/,''),key=(reach?'r':'d')+p;
          const chosen=options.find(a=>a.key===key);
          // Rules may differ in edge cases; keep the observed discard visible,
          // but never invent candidates or label it an illegal/bad move.
          need(view,'打牌前の局面がありません。');
          moments.push({snapshot:{...view,lastDiscard:last},advice:[],chosen:chosen?.label||((reach?'立直 · ':'打 ')+tileName(p)),
            key,forced:!chosen||options.length<2,canReach:options.some(a=>a.kind==='reach'),discards:options.filter(a=>a.kind==='dahai').map(a=>a.p),
            observedRon:e.ambiguousRon?undefined:Boolean(e.observedRon)});
        }
        const legal=o.step(e);
        if(e.qipai){last=null;options=[];view=null;}
        if(e.fulou)last=null;
        if(d){recordDiscard(o.model.he,d);last={seat:mod(d.l-o._menfeng),index:o.model.he[d.l]._pai.length-1};}
        if(!e.kaigang){options=legal;view=o.currentView;}
      }
    }
  }catch(e){if(e?.message?.startsWith('公開牌譜'))throw e;fail('牌譜と練習卓の局面を照合できません。');}
  need(moments.length>0,'指定された席の打牌がありません。');
  // Do not expose other players' concealed hands even in completed archive.
  // Exclude observed outcome marker from the replay event stream.
  const log=rounds.map(round=>round.map(({observedRon,ambiguousRon,...event})=>event));
  return {...meta,format,rule:'tenhou',finished:true,assistant:'off',moments,paipu:{qijia,log,player:names,title:'RiichiLab'},finalScores:final?[0,1,2,3].map(i=>final[mod(player+i)]):undefined};
}
