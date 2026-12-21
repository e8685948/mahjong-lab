import { reactionsAfterRon } from './play-options.js?v=0.13.1';
import { publicWinResult } from './win-result.js?v=0.12.0';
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
export function narrowAction(action){return {kind:action.kind,key:action.key,label:action.label,p:action.p};}
const outbound=(type,data={})=>({v:VERSION,type,...data});
const message=m=>m&&typeof m==='object'&&m.v===VERSION&&typeof m.type==='string';
const send=(connection,type,data)=>{
  if(!connection?.open)return false;
  try{connection.send(outbound(type,data));return true;}catch{return false;}
};
export function consumeChoice(pending,seat,payload){
  const p=pending.get(seat);
  if(!p||p.token!==payload?.turn||typeof payload.key!=='string')return false;
  const choice=p.legal.find(a=>a.key===payload.key);
  if(!choice)return false;
  pending.delete(seat);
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

export async function hostRoom(seats,{onReady,onChange,onEnd,relay}={}){
  const id=freshRoom(), peer=await peerInstance(id,relay), members=new Map(), pending=new Map();
  const wanted=[...seats], waiting=new Set();
  let closed=false, phase='lobby', count=0, series=0, resultGate=null;
  const roster=()=>wanted.map(seat=>({seat,name:members.get(seat)?.name??null}));
  const announce=()=>{
    const list=roster();
    for(const m of members.values())send(m.conn,'roster',{list});
    onChange?.(list);
  };
  function close(reason='ホストが友人卓を閉じたよ。'){
    if(closed)return;
    closed=true;clearTimeout(timer);
    for(const m of members.values())send(m.conn,'end',{reason});
    for(const c of waiting)c.close();
    for(const p of pending.values())p.reply({});
    pending.clear();resultGate?.done();resultGate=null;
    setTimeout(()=>peer.destroy(),250);
  }
  const fail=reason=>{if(closed)return;close(reason);onEnd?.(reason);};
  const timer=setTimeout(()=>fail('部屋を作れなかったよ。通信を確認して、もう一度試してね。'),16000);
  peer.on('open',()=>{if(closed)return;clearTimeout(timer);onReady?.(id);announce();});
  peer.on('error',e=>{
    if(closed)return;
    if(!peer.open&&phase==='lobby'&&members.size===0)fail('友人卓に接続できなかったよ。通信を確認してね。');
    else if(e?.type==='disconnected'&&phase!=='match'&&!peer.destroyed)peer.reconnect();
  });
  peer.on('connection',conn=>{
    if(closed){conn.close();return;}
    waiting.add(conn);
    let seat;
    const expires=setTimeout(()=>{if(seat==null)conn.close();},40000);
    conn.on('data',m=>{
      if(closed||!message(m))return;
      if(seat!=null){
        if(m.type==='choose'&&phase==='match')consumeChoice(pending,seat,m);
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
      members.set(seat,{conn,name:cleanName(m.name),winCard:m.winCard===true});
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
    id,roster,close,
    begin(config){
      if(closed||!canStartFriendMatch(phase,wanted.length,members.size))return null;
      phase='match';const number=++series;
      for(const m of members.values())send(m.conn,'start',{config,number});
      return {names:Object.fromEntries([...members].map(([s,m])=>[s,m.name])),number};
    },
    state(seat,view){if(!closed&&view&&phase==='match'&&!pending.has(seat))send(members.get(seat)?.conn,'state',{view});},
    ask(seat,view,legal,reply){
      if(closed||phase!=='match'){reply({});return;}
      const token=++count;
      pending.set(seat,{token,legal,reply,view});
      if(!send(members.get(seat)?.conn,'state',{view,turn:token,legal:legal.map(narrowAction)}))
        fail('友人に手番を送れなかったため、対局を終了したよ。');
    },
    prioritizeRon(seat,priority){
      const p=pending.get(seat);
      if(!p||closed||phase!=='match')return;
      const legal=reactionsAfterRon(p.legal,priority);
      if(legal===p.legal||legal.length===p.legal.length)return;
      if(!legal.some(a=>a.kind==='hora')){
        pending.delete(seat);
        send(members.get(seat)?.conn,'state',{view:p.view});
        p.reply({});return;
      }
      // Use a new token; a call sent from the superseded menu cannot take effect.
      const token=++count;
      pending.set(seat,{...p,legal,token});
      if(!send(members.get(seat)?.conn,'state',{view:p.view,turn:token,legal:legal.map(narrowAction)}))
        fail('友人に手番を送れなかったため、対局を終了したよ。');
    },
    showWin(raw,viewers){
      const result=publicWinResult(raw);
      if(closed||phase!=='match'||!result)return null;
      const recipients=[...members].filter(([slot,m])=>m.winCard&&result.rows.some(r=>r.id===viewers[slot]));
      if(!recipients.length)return null;
      const token=++count;
      let done;
      const wait=new Promise(resolve=>{done=resolve;});
      resultGate={token,waiting:new Set(recipients.map(([slot])=>slot)),done};
      for(const [slot,m] of recipients){
        if(!send(m.conn,'win-result',{result,token,viewer:viewers[slot],number:series})){
          fail('友人に和了結果を送れなかったため、対局を終了したよ。');break;
        }
      }
      return {wait,clear(){
        if(resultGate?.token!==token)return;
        resultGate.done();resultGate=null;
        for(const [,m] of recipients)send(m.conn,'win-clear',{token,number:series});
      }};
    },
    finish(result,detailsBySlot={}){
      if(closed)return;
      phase='finished';
      for(const [seat,m] of members)send(m.conn,'finished',{score:result.defen[seat],rank:result.rank[seat],number:series,handStats:detailsBySlot[seat]?.handStats,cpus:detailsBySlot[seat]?.cpus,point:detailsBySlot[seat]?.point});
    },
  };
}

export async function joinRoom(id,name,{onStatus,onMessage,onEnd,relay}={}){
  if(!isRoomId(id))throw Error('招待リンクを確認してね。');
  const peer=await peerInstance(null,relay);
  let conn,closed=false,accepted=false;
  const close=(notify=true)=>{
    if(closed)return;
    closed=true;clearTimeout(timer);
    if(notify)send(conn,'leave');
    setTimeout(()=>peer.destroy(),100);
  };
  const fail=reason=>{if(closed)return;close(false);onEnd?.(reason);};
  // ICE's direct-path checks and relay allocation can take longer than
  // signaling. Allow them to finish before declaring the invite failed.
  const networkHelp=relay?' 中継設定と招待リンクを確認してね。':' 別の回線なら、同じWi‑Fiか中継設定で試してね。';
  const timer=setTimeout(()=>fail('ホストにつながらなかったよ。'+connectionHelp+networkHelp),36000);
  peer.on('open',()=>{
    if(closed)return;
    onStatus?.('ホストに接続中…');
    conn=peer.connect(id,{reliable:true,serialization:'json',label:'mahjong-lab-v1'});
    conn.on('open',()=>{if(!closed)send(conn,'hello',{name:cleanName(name),winCard:true});});
    conn.on('data',m=>{
      if(closed||!message(m))return;
      if(m.type==='welcome'){accepted=true;clearTimeout(timer);}
      if(m.type==='reject'||m.type==='end'){fail(typeof m.reason==='string'?m.reason:'友人卓が閉じたよ。');return;}
      if(accepted)onMessage?.(m);
    });
    conn.on('close',()=>fail(accepted?'ホストとの接続が切れたよ。'+connectionHelp:'入室前に接続が切れたよ。'+connectionHelp));
    conn.on('error',()=>fail(accepted?'友人卓との接続を続けられなかったよ。'+connectionHelp:
      '友人卓に入る途中で接続できなかったよ。'+connectionHelp+networkHelp));
  });
  peer.on('error',e=>{
    if(e?.type==='peer-unavailable')fail('部屋が見つからなかったよ。ホストに部屋を開いてもらい、そこから新しい招待リンクを受け取ってね。');
    else if(!accepted)fail('友人卓に接続できなかったよ。同じWi‑Fiで試してね。');
  });
  return {close,choose:(turn,key)=>send(conn,'choose',{turn,key}),readyForNext:token=>send(conn,'win-ready',{token})};
}
