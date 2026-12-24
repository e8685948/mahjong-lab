import {archiveReceiver} from './tenhou.js?v=0.33.0';
import {reviewPackets,receiveReviewRows} from './review-book.js?v=0.32.0';
import { clockLimit, timeoutChoice } from './decision-clock.js?v=0.16.0';
import { splitReview, reviewReceiver } from './friend-review.js?v=0.15.0';
import { reactionsAfterRon } from './play-options.js?v=0.13.1';
import { publicWinResult, publicDrawResult } from './win-result.js?v=0.34.0';
const VERSION=1;
const ROOM=/^ml-[a-f0-9]{32}$/;
let library;
export const isRoomId=value=>typeof value==='string'&&ROOM.test(value);
export const roomFromURL=(value=location.href)=>{
  try{
    const l=new URL(value,location.href);
    const id=new URLSearchParams(l.hash.slice(1)).get('room');
    return isRoomId(id)?id:null;
  }catch{return null;}
};
export function friendInviteURL(page,id,{revision}={}) {
  if(!isRoomId(id))throw Error('招待番号を確認してね。');
  const url=new URL(page);
  url.search='';url.searchParams.set('openExternalBrowser','1');
  if(typeof revision==='string'&&/^\d+\.\d+\.\d+$/.test(revision))url.searchParams.set('v',revision);
  url.hash='room='+id;
  return url.href;
}
export function lineShareURL(invite) {
  return 'https://line.me/R/share?text='+encodeURIComponent('Mahjong Labで麻雀しよう！\n'+invite);
}
export function canStartFriendMatch(phase,seats,connected) {
  return (phase==='lobby'||phase==='finished')&&seats>0&&connected===seats;
}
export function cleanName(value){
  return Array.from((typeof value==='string'?value:'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,16).join('')||'友人';
}
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
export const freshRoom=()=>'ml-'+code();
// Transmit only scores for choices offered to the recipient on this turn.
export function turnAdvice(rows,legal){
  if(!Array.isArray(rows))return [];
  const offered=new Map(legal.map(a=>[a.key,a.label])),out=[];
  for(const row of rows){
    if(!offered.has(row?.key))continue;
    const key=row.key,label=offered.get(key);
    if(row.recommended===true)out.push({key,label,recommended:true});
    else if(Number.isFinite(row.prob)&&row.prob>=0&&row.prob<=1)out.push({key,label,prob:row.prob});
    else continue;
    offered.delete(key);
  }
  return out;
}
export function narrowAction(action){return {kind:action.kind,key:action.key,label:action.label,p:action.p};}
const outbound=(type,data={})=>({v:VERSION,type,...data});
const message=m=>m&&typeof m==='object'&&m.v===VERSION&&typeof m.type==='string';
const send=(connection,type,data)=>{
  if(!connection?.open)return false;
  try{connection.send(outbound(type,data));return true;}catch{return false;}
};
export function consumeChoice(pending,seat,payload,onChoice){
  const p=pending.get(seat);
  if(!p||p.token!==payload?.turn||typeof payload.key!=='string')return false;
  const choice=p.legal.find(a=>a.key===payload.key);
  if(!choice)return false;
  pending.delete(seat);
  clearTimeout(p.timer);onChoice?.(choice,p);
  p.reply(choice.reply);
  return true;
}

// Each guest can acknowledge only its own seat once, for this exact result.
export function acknowledgeResult(gate,slot,token){
  if(!gate||token!==gate.token||!gate.waiting.delete(slot))return false;
  if(!gate.waiting.size)gate.done();
  return true;
}

function getPeer(){
  if(window.peerjs?.Peer)return Promise.resolve(window.peerjs.Peer);
  return library??=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='./vendor/peerjs/peerjs.min.js?v=1.5.5';
    s.onload=()=>window.peerjs?.Peer?resolve(window.peerjs.Peer):reject(Error('接続機能を起動できませんでした'));
    s.onerror=()=>reject(Error('接続機能を読み込めませんでした'));
    document.head.append(s);
  }).catch(e=>{library=null;throw e;});
}
const directIce=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}];
export function parseRelaySettings(input,user,password){
  const urls=[...new Set(String(input||'').trim().split(/[\s,]+/).filter(Boolean))];
  if(!urls.length&&!user&&!password)return null;
  const pattern=/^turns?:(?:[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?|\[[a-f0-9:]+\])(?::([0-9]{1,5}))?(?:\?transport=(?:udp|tcp))?$/i;
  if(!urls.length||urls.length>6||urls.some(s=>{
    const m=s.match(pattern);
    return !m||s.length>240||(m[1]!=null&&(Number(m[1])<1||Number(m[1])>65535));
  }))throw Error('中継URLには turn: または turns: から始まるアドレスを入れてね。');
  const username=String(user||'').trim(),credential=String(password||'');
  if(!username||!credential||username.length>512||credential.length>512)
    throw Error('中継用のユーザー名とパスワードを入れてね。');
  return {urls,username,credential};
}
async function peerInstance(id,relay){
  const Peer=await getPeer();
  const local=location.hostname==='localhost'||location.hostname==='127.0.0.1';
  // The bundled PeerJS TURN endpoints were discontinued; let this browser
  // try a direct path first and use a user-specified relay when configured.
  const opts=local&&window.MAHJONG_TEST_PEER?window.MAHJONG_TEST_PEER:
    {config:{iceServers:relay?[...directIce,relay]:directIce}};
  return id?new Peer(id,opts):new Peer(opts);
}
const connectionHelp='ホストは部屋の画面を開いたまま、2人ともSafariやChromeで試してね。';
export const roomBadge=id=>isRoomId(id)?id.slice(-6).toUpperCase():'';
const safeState=(value,max=24)=>typeof value==='string'&&value.length<=max&&/^[a-z][a-z-]*$/i.test(value)?value:'unknown';
export function friendDiagnostic(stage,conn,error){
  const rtc=conn?.peerConnection;
  // Do not include candidate/IP data, room keys, credentials or library messages.
  return [safeState(stage),safeState(error?.type||error?.errorDetail||error?.error?.errorDetail||error?.name),
    safeState(rtc?.iceConnectionState),safeState(rtc?.connectionState),safeState(conn?.dataChannel?.readyState)].join('/');
}
const missingDelays=[600,1100,1800,2500,3800,4800,6500];
const NO_ANSWER_MS=8000, JOIN_TIMEOUT_MS=52000;

export async function hostRoom(seats,{trainingAI='off',assistantBot='B',onReady,onAvailability,onChange,onEnd,relay}={}){
  const id=freshRoom(), peer=await peerInstance(id,relay), members=new Map(), pending=new Map();
  const wanted=[...seats], waiting=new Set();
  let closed=false, phase='lobby', count=0, series=0, resultGate=null,limit=null;
  let registered=false, lastOnline=false, reconnectTimer=null, retries=0, hiddenAt=null;
  const emitAvailability=online=>{
    if(lastOnline===online)return;
    lastOnline=online;onAvailability?.(online);
  };
  const scheduleReconnect=(immediate=false)=>{
    if(closed||peer.destroyed||peer.open||!peer.disconnected)return;
    if(reconnectTimer){if(!immediate)return;clearTimeout(reconnectTimer);}
    reconnectTimer=setTimeout(()=>{
      reconnectTimer=null;
      if(closed||peer.destroyed||peer.open||!peer.disconnected)return;
      retries++;
      try{peer.reconnect();}catch{}
      // reconnect() usually flips disconnected before the next socket opens.
      if(peer.disconnected)scheduleReconnect();
    },immediate?0:Math.min(550*2**Math.min(retries,4),7000));
  };
  // An iPhone can suspend the signaling socket while visiting LINE. On return,
  // the JavaScript 'open' flag may still be stale, although the server no longer
  // knows this room. Re-register the SAME room while nobody is connected.
  function refreshInvite({manual=false}={}){
    if(closed||!registered||peer.destroyed||phase==='match'||members.size||(!manual&&waiting.size))return false;
    // Pending, unaccepted attempts can be discarded by an explicit repair.
    // Never drop an admitted guest. PeerJS close() may not emit a close event
    // for a data channel that never opened.
    if(manual)for(const c of waiting){waiting.delete(c);c.close();}
    if(peer.open){
      emitAvailability(false);
      try{peer.disconnect();}catch{return false;}
      scheduleReconnect(false);return true;
    }
    if(peer.disconnected){scheduleReconnect(true);return true;}
    return false;
  }
  const inForeground=()=>{
    if(document.visibilityState==='hidden'){hiddenAt=Date.now();return;}
    if(document.visibilityState==='visible'){
      const wasAway=hiddenAt!==null&&Date.now()-hiddenAt>=5000;
      hiddenAt=null;
      if(wasAway&&refreshInvite())return;
      if(registered&&!peer.open)emitAvailability(false);
      scheduleReconnect(true);
    }
  };
  const roster=()=>wanted.map(seat=>({seat,name:members.get(seat)?.name??null}));
  const announce=()=>{
    const list=roster();
    for(const m of members.values())send(m.conn,'roster',{list,trainingAI,assistantBot});
    onChange?.(list);
  };
  function close(reason='ホストが友人卓を閉じたよ。'){
    if(closed)return;
    closed=true;clearTimeout(timer);clearTimeout(reconnectTimer);
    document.removeEventListener('visibilitychange',inForeground);
    window.removeEventListener('online',inForeground);
    for(const m of members.values())send(m.conn,'end',{reason});
    for(const c of waiting)c.close();
    for(const p of pending.values()){clearTimeout(p.timer);p.reply({});}
    pending.clear();resultGate?.done();resultGate=null;
    setTimeout(()=>peer.destroy(),250);
  }
  const fail=reason=>{if(closed)return;close(reason);onEnd?.(reason);};
  const outcome=(seat,p,choice,timedOut)=>{
    const m=members.get(seat);
    if(m?.decisionClock&&p.deadline)
      send(m.conn,'decision-applied',{turn:p.token,action:narrowAction(choice),timedOut});
  };
  function expire(seat,deadline){
    const p=pending.get(seat);
    if(!p||closed||phase!=='match'||!deadline||p.deadline!==deadline||Date.now()<deadline)return false;
    const choice=timeoutChoice(p.legal);
    if(!choice)return false;
    pending.delete(seat);clearTimeout(p.timer);
    outcome(seat,p,choice,true);
    send(members.get(seat)?.conn,'state',{view:p.view});
    p.reply(choice.reply);
    return true;
  }
  const sendDecision=(seat,p)=>{
    const m=members.get(seat),data={view:p.view,turn:p.token,legal:p.legal.map(narrowAction)};
    if(trainingAI!=='off'&&p.advice?.length)data.advice=turnAdvice(p.advice,p.legal);
    if(m?.decisionClock&&p.deadline)data.remainingMs=Math.max(0,p.deadline-Date.now());
    return send(m?.conn,'state',data);
  };
  const timer=setTimeout(()=>fail('部屋を作れなかったよ。通信を確認して、もう一度試してね。'),16000);
  document.addEventListener('visibilitychange',inForeground);
  window.addEventListener('online',inForeground);
  peer.on('open',()=>{
    if(closed)return;
    clearTimeout(timer);clearTimeout(reconnectTimer);reconnectTimer=null;retries=0;
    if(!registered){registered=true;onReady?.(id);}
    emitAvailability(true);announce();
  });
  peer.on('disconnected',()=>{
    if(closed)return;
    if(registered)emitAvailability(false);
    scheduleReconnect();
  });
  peer.on('error',e=>{
    if(closed)return;
    if(!registered&&['browser-incompatible','invalid-id','invalid-key','unavailable-id','ssl-unavailable','server-error'].includes(e?.type)){
      fail('部屋を作れなかったよ。SafariやChromeで、新しい部屋を作り直してね。');return;
    }
    if(registered&&!peer.open)emitAvailability(false);
    scheduleReconnect();
  });
  peer.on('connection',conn=>{
    if(closed){conn.close();return;}
    waiting.add(conn);
    let seat;
    const expires=setTimeout(()=>{if(seat==null){waiting.delete(conn);conn.close();}},40000);
    conn.on('data',m=>{
      if(closed||!message(m)||seat==null&&!waiting.has(conn))return;
      if(seat!=null){
        if(m.type==='choose'&&phase==='match'&&!expire(seat,pending.get(seat)?.deadline))
          consumeChoice(pending,seat,m,(choice,p)=>outcome(seat,p,choice,false));
        if(m.type==='win-ready'&&phase==='match')acknowledgeResult(resultGate,seat,m.token);
        if(m.type==='leave')conn.close();
        return;
      }
      if(m.type!=='hello')return;
      const openSeat=wanted.find(s=>!members.has(s));
      if(phase==='match'||openSeat==null){
        clearTimeout(expires);
        send(conn,'reject',{reason:phase==='match'?'対局が始まっているよ。':'友人席が埋まっているよ。'});
        setTimeout(()=>conn.close(),160);return;
      }
      clearTimeout(expires);waiting.delete(conn);seat=openSeat;
      members.set(seat,{conn,archive:m.archive===true,reviewAI:m.reviewAI===true,views:m.views===true,share:m.share===true,name:cleanName(m.name),winCard:m.winCard===true,drawCard:m.drawCard===true,reviewParts:m.reviewParts===true,decisionClock:m.decisionClock===true});
      send(conn,'welcome',{seat});announce();
    });
    const gone=()=>{
      clearTimeout(expires);waiting.delete(conn);
      if(closed||seat==null||members.get(seat)?.conn!==conn)return;
      const name=members.get(seat).name;
      members.delete(seat);
      if(phase==='match')fail(name+'との接続が切れたため、対局を終了したよ。');
      else announce();
    };
    conn.on('close',gone);conn.on('error',gone);
  });
  return {
    id,roster,close,refreshInvite,shares:slot=>members.get(slot)?.share===true,
    begin(config){
      if(closed||!canStartFriendMatch(phase,wanted.length,members.size))return null;
      phase='match';limit=config.clockSeconds==null?null:clockLimit(config.clockSeconds);const number=++series;
      for(const m of members.values())send(m.conn,'start',{config,number});
      return {names:Object.fromEntries([...members].map(([s,m])=>[s,m.name])),number};
    },
    advance(player,index){
      if(closed||phase!=='match')return;
      for(const m of members.values())send(m.conn,'discard-lead',{number:series,player,index});
    },
    state(seat,view){if(!closed&&view&&phase==='match'&&!pending.has(seat))send(members.get(seat)?.conn,'state',{view});},
    ask(seat,view,legal,reply,advice=[]){
      if(closed||phase!=='match'){reply({});return;}
      const old=pending.get(seat);clearTimeout(old?.timer);
      const deadline=limit&&timeoutChoice(legal)?Date.now()+limit*1000:null;
      const p={token:++count,legal,reply,view,advice,deadline,timer:null};
      if(deadline){
        const check=()=>{
          const live=pending.get(seat);
          if(live?.deadline!==deadline)return;
          if(Date.now()<deadline){live.timer=setTimeout(check,Math.max(1,deadline-Date.now()));return;}
          expire(seat,deadline);
        };
        p.timer=setTimeout(check,Math.max(1,deadline-Date.now()));
      }
      pending.set(seat,p);
      if(!sendDecision(seat,p))
        fail('友人に手番を送れなかったため、対局を終了したよ。');
    },
    prioritizeRon(seat,priority){
      const p=pending.get(seat);
      if(!p||closed||phase!=='match')return;
      const legal=reactionsAfterRon(p.legal,priority);
      if(legal===p.legal||legal.length===p.legal.length)return;
      if(!legal.some(a=>a.kind==='hora')){
        pending.delete(seat);clearTimeout(p.timer);
        send(members.get(seat)?.conn,'state',{view:p.view});
        p.reply({});return;
      }
      // Use a new token; a call sent from the superseded menu cannot take effect.
      const token=++count;
      const next={...p,legal,token};pending.set(seat,next);
      if(!sendDecision(seat,next))
        fail('友人に手番を送れなかったため、対局を終了したよ。');
    },
    showWin(raw,viewers){
      const draw=raw?.kind==='draw',result=draw?publicDrawResult(raw):publicWinResult(raw);
      if(closed||phase!=='match'||!result)return null;
      const recipients=[...members].filter(([slot,m])=>(draw?m.drawCard:m.winCard)&&result.rows.some(r=>r.id===viewers[slot]));
      if(!recipients.length)return null;
      const token=++count;
      let done;
      const wait=new Promise(resolve=>{done=resolve;});
      resultGate={token,waiting:new Set(recipients.map(([slot])=>slot)),done};
      for(const [slot,m] of recipients){
        if(!send(m.conn,draw?'draw-result':'win-result',{result,token,viewer:viewers[slot],number:series})){
          fail('友人に局の結果を送れなかったため、対局を終了したよ。');break;
        }
      }
      return {wait,clear(){
        if(resultGate?.token!==token)return;
        resultGate.done();resultGate=null;
        for(const [,m] of recipients)send(m.conn,'win-clear',{token,number:series});
      }};
    },
    finish(result,detailsBySlot={},record=null){
      if(closed)return;
      phase='finished';
      for(const p of pending.values())clearTimeout(p.timer);pending.clear();
      // Old clients may still have private seats. Never send a full log in that case.
      const shareAll=[...members.values()].every(m=>m.share);
      for(const [seat,m] of members){
        const details=detailsBySlot[seat];
        let archive;
        if(record&&shareAll&&m.archive){
          const {title,name,rule,log}=record;
          if(log.every((hand,index)=>send(m.conn,'archive-hand',{number:series,index,hand})))
            archive={title,name,rule,count:log.length};
        }
        for(const part of m.reviewParts?splitReview(details?.review):[])if(!send(m.conn,'review-part',{number:series,...part}))break;
        const sendRows=(offset,rows)=>{
          if(!m.reviewAI)return;
          for(const items of reviewPackets(rows))if(!send(m.conn,'review-ai',{number:series,offset,items}))break;
        };
        sendRows(0,details?.rows);
        const players=[];
        if(m.views)for(const {offset,name,review,rows} of details?.players??[]){
          if(review)sendRows(offset,rows);
          players.push({offset,name});
          if(review)for(const part of splitReview(review)){
            if(!send(m.conn,'seat-part',{number:series,offset,...part}))break;
          }
        }
        send(m.conn,'finished',{archive,players,score:result.defen[seat],rank:result.rank[seat],number:series,
          handStats:details?.handStats,cpus:details?.cpus,point:details?.point});
      }
    },
  };
}

export async function joinRoom(id,name,{share=true,onStatus,onMessage,onEnd,onDiagnostic,relay}={}){
  if(!isRoomId(id))throw Error('招待リンクを確認してね。');
  const peer=await peerInstance(null,relay);
  const badge='（部屋番号 '+roomBadge(id)+'）';
  let archive=null;
  const shared=new Map(),scores=new Map();
  let conn,closed=false,accepted=false,missing=0,unanswered=0,retryTimer=null,answerTimer=null,matchNumber=null,receiver=null;
  const discardConnection=()=>{
    clearTimeout(answerTimer);answerTimer=null;
    const old=conn;
    conn=null;
    if(old)old.close();
  };
  const close=(notify=true)=>{
    if(closed)return;
    closed=true;clearTimeout(timer);clearTimeout(retryTimer);clearTimeout(answerTimer);
    if(notify)send(conn,'leave');
    const old=conn;conn=null;
    setTimeout(()=>{old?.close();peer.destroy();},100);
  };
  const fail=(reason,stage='signal',error)=>{
    if(closed)return;
    onDiagnostic?.(friendDiagnostic(stage,conn,error));
    close(false);onEnd?.(reason);
  };
  const networkHelp=relay?' 中継設定と招待リンクを確認してね。':' 別の回線なら、同じWi‑Fiか中継設定で試してね。';
  const timer=setTimeout(()=>fail('ホストとの通信が始まらなかったよ。'+connectionHelp+networkHelp,'timeout'),JOIN_TIMEOUT_MS);
  const retryMissing=error=>{
    if(closed||accepted||retryTimer)return;
    const delay=missingDelays[missing++];
    if(delay==null){
      fail('部屋を見つけられなかったよ。'+badge+' ホストに「招待を復旧」を押してもらい、同じ部屋番号で再参加してね。','room-missing',error);
      return;
    }
    discardConnection();
    onStatus?.('ホストがSafariに戻るのを待ちながら、部屋を探し直しているよ… '+badge);
    retryTimer=setTimeout(()=>{
      retryTimer=null;
      // A fresh signal registration may recover from a stale guest socket.
      // Do this once, rather than continually restarting its connection.
      if(missing===3&&peer.open&&typeof peer.disconnect==='function'){
        try{peer.disconnect();}catch{}
      }
      dial();
    },delay);
  };
  function dial(){
    if(closed||accepted||conn||retryTimer)return;
    if(peer.disconnected&&!peer.destroyed){try{peer.reconnect();}catch{}return;}
    if(!peer.open)return;
    if(!missing&&!unanswered)onStatus?.('ホストに接続中… '+badge);
    const attempt=peer.connect(id,{reliable:true,serialization:'json',label:'mahjong-lab-v1'});
    if(!attempt){retryMissing();return;}
    conn=attempt;
    const current=()=>!closed&&conn===attempt;
    // A dropped OFFER can leave PeerJS permanently in new/new/connecting,
    // without a peer-unavailable event. Retry only before receiving an answer;
    // let actual ICE/TURN negotiation continue without interrupting it.
    answerTimer=setTimeout(()=>{
      answerTimer=null;
      if(!current()||accepted||attempt.open||attempt.peerConnection?.remoteDescription||unanswered>=2)return;
      unanswered++;
      discardConnection();
      onStatus?.('ホストからの応答を待ち、接続し直しているよ… '+badge);
      retryTimer=setTimeout(()=>{retryTimer=null;dial();},700);
    },NO_ANSWER_MS);
    attempt.on('open',()=>{if(current()){
      clearTimeout(answerTimer);answerTimer=null;
      send(attempt,'hello',{archive:true,reviewAI:true,views:true,share,name:cleanName(name),winCard:true,drawCard:true,reviewParts:true,decisionClock:true});
    }});
    attempt.on('data',m=>{
      if(!current()||!message(m))return;
      if(m.type==='welcome'){accepted=true;clearTimeout(timer);clearTimeout(retryTimer);clearTimeout(answerTimer);}
      if(m.type==='reject'||m.type==='end'){fail(typeof m.reason==='string'?m.reason:'友人卓が閉じたよ。',m.type);return;}
      if(!accepted)return;
      if(m.type==='start'){archive=archiveReceiver();scores.clear();shared.clear();matchNumber=m.number;receiver=reviewReceiver();}
      if(m.type==='archive-hand'){
        if(m.number===matchNumber)archive?.push(m.index,m.hand);
        return;
      }
      if(m.type==='review-ai'){
        if(receiver&&m.number===matchNumber&&[0,1,2,3].includes(m.offset)){
          if(!scores.has(m.offset))scores.set(m.offset,[]);
          receiveReviewRows(scores.get(m.offset),m.items);
        }
        return;
      }
      if(m.type==='seat-part'){
        if(receiver&&m.number===matchNumber&&[1,2,3].includes(m.offset)){
          if(!shared.has(m.offset))shared.set(m.offset,reviewReceiver());
          shared.get(m.offset).push(m);
        }
        return;
      }
      if(m.type==='review-part'){
        if(m.number===matchNumber)receiver?.push(m);
        return;
      }
      if(m.type==='finished'&&m.number===matchNumber){
        const players=[];
        if(Array.isArray(m.players))for(const {offset,name} of m.players.slice(0,3).filter(Boolean)){
          if([1,2,3].includes(offset)&&!players.some(x=>x.offset===offset))
            players.push({offset,name:cleanName(name),review:shared.get(offset)?.finish()??null});
        }
        for(const player of players)if(player.review&&scores.has(player.offset))player.rows=scores.get(player.offset);
        shared.clear();
        m={...m,players,tenhou:archive?.finish(m.archive),rows:scores.get(0),review:receiver?.finish()};
        archive=null;
        scores.clear();receiver=null;matchNumber=null;
      }
      onMessage?.(m);
    });
    attempt.on('close',()=>{if(current())fail(accepted?'ホストとの接続が切れたよ。'+connectionHelp:
      '入室前に接続が切れたよ。'+connectionHelp+networkHelp,'channel-close');});
    attempt.on('error',e=>{if(current())fail(accepted?'友人卓との接続を続けられなかったよ。'+connectionHelp:
      '端末同士の通信を確立できなかったよ。'+connectionHelp+networkHelp,'channel-error',e);});
  }
  peer.on('open',dial);
  peer.on('error',e=>{
    if(closed||accepted)return;
    if(e?.type==='peer-unavailable')retryMissing(e);
    else if(e?.type==='network'||e?.type==='disconnected'||e?.type==='socket-error'||e?.type==='socket-closed'){
      discardConnection();
      onStatus?.('招待の接続サービスが切れたため、つなぎ直しているよ。'+badge);
      if(!retryTimer)retryTimer=setTimeout(()=>{retryTimer=null;dial();},1000);
    }else fail('招待の接続サービスを開始できなかったよ。SafariやChromeで、通信を確認してから試してね。','signal-error',e);
  });
  peer.on('disconnected',()=>{
    if(!closed&&!accepted){
      discardConnection();
      if(!retryTimer)retryTimer=setTimeout(()=>{retryTimer=null;dial();},700);
    }
  });
  return {close,choose:(turn,key)=>send(conn,'choose',{turn,key}),readyForNext:token=>send(conn,'win-ready',{token})};
}
