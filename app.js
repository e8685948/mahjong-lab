import { Seat, handParts, meldParts, tileName } from './game-adapter.js';
import { matchFormat, matchRules, openingHands, opponentHands } from './match-settings.js';
const $=id=>document.getElementById(id);
const LS='mahjonglab-reviews-v1', PREF='mahjonglab-settings-v2';
const W='東南西北', honors=['Ton','Nan','Shaa','Pei','Haku','Hatsu','Chun'];
const safeP=p=>typeof p==='string'&&/^(?:[mps][0-9]|z[1-7])/.test(p);
const classOf=p=>p[1]==='0'?5:p[1];
let library=[], game=null, current=null, pending=null, ptr=0, selected='', review=false, riichi=false, session=0;
try{const a=JSON.parse(localStorage.getItem(LS)||'[]');if(Array.isArray(a))library=a.filter(x=>x?.id&&Array.isArray(x.moments));}catch{}
const status=s=>{$('status').textContent=s;};
const create=(tag,c,s)=>{const x=document.createElement(tag);if(c)x.className=c;if(s!=null)x.textContent=s;return x;};
function tile(p, {cls='',click=null}={}){
  const el=create(click?'button':'span','tile '+cls);if(!safeP(p)){el.textContent='?';return el;}
  const src=p[0]==='z'?honors[+p[1]-1]:({m:'Man',p:'Pin',s:'Sou'}[p[0]]+classOf(p)+(p[1]==='0'?'-Dora':''));
  const img=create('img');img.src='assets/tiles/'+src+'.svg';img.alt=tileName(p);img.draggable=false;el.append(img);
  if(click){ el.type='button';el.setAttribute('aria-label',tileName(p)+(p.includes('_')?' ツモ切り':''));el.onclick=click;}
  return el;
}
function board(el,s,opts=[]){
  el.replaceChildren();if(!s)return;
  const root=create('div','board'),grid=create('div','grid');
  for(let n=0;n<4;n++){
    const p=s.seats[n], seat=create('section','seat seat'+n), header=create('div','seathead');
    header.append(create('b','',p.wind+' '+(n===0?'あなた':'Miai')),create('span','',p.score.toLocaleString('ja-JP')),p.riichi?create('span','riichi','立直'):'');
    const river=create('div','river');
    for(const d of p.river)river.append(tile(d,{cls:(d.includes('*')?'reach ':'')+(/[-+=]/.test(d)?'called':'')}));
    const melds=create('div','melds');
    for(const m of p.melds){const mel=create('div','meld');for(const {p} of meldParts(m))mel.append(tile(p));melds.append(mel);}
    seat.append(header,river,melds);grid.append(seat);
  }
  const center=create('div','center');center.append(create('b','',s.round),create('span','',s.honba+'本場 · 供託'+s.sticks+' · 残り'+s.wall));
  const dora=create('div','dora');dora.setAttribute('aria-label','ドラ表示牌');for(const p of s.dora)dora.append(tile(p));center.append(dora);grid.append(center);
  const hand=create('div','hand');hand.setAttribute('aria-label','手牌');
  for(const p of s.hand.tiles) {
    const a=opts.find(x=>x.p===p);hand.append(tile(p,{click:a?()=>choose(a):null}));
  }
  if(s.hand.draw){const p=s.hand.draw+'_',a=opts.find(x=>x.p===p);hand.append(tile(p,{cls:'drawn',click:a?()=>choose(a):null}));}
  root.append(grid,hand);el.append(root);
}
let startHands=[], latestSnapshot=null;
function drawOpponents(el, list, view, show){
  el.replaceChildren(); el.hidden=!show||!list?.length;
  if(el.hidden)return;
  for(const p of list){
    const row=create('div','opponent-row'), header=create('b','opponent-name',p.wind+' Miai'), tiles=create('div','opponent-tiles');
    const hand=view==='opening'?{tiles:p.opening}:p.hand;
    for(const x of hand.tiles)tiles.append(tile(x));
    if(hand.draw)tiles.append(tile(hand.draw,{cls:'drawn'}));
    for(const m of hand.melds||[]){
      const meld=create('span','opponent-meld');
      for(const {p:x,from} of meldParts(m))meld.append(tile(x,{cls:from?'claimed':''}));
      tiles.append(meld);
    }
    row.append(header,tiles);el.append(row);
  }
}
function paintLiveOpponents(){
  $('live-hand-view').disabled=!$('live-reveal').checked;
  drawOpponents($('live-opponents'),latestSnapshot?.opponents,$('live-hand-view').value,$('live-reveal').checked);
}
function snapshot(seat){
  const b=seat.model;if(!b.shan)return null;
  const i=seat._menfeng,maps=[0,1,2,3].map(d=>(i+d)%4);
  return { round:(W[b.zhuangfeng]||'東')+(b.jushu+1)+'局',honba:b.changbang,sticks:b.lizhibang,wall:b.shan.paishu,dora:[...b.shan.baopai],hand:handParts(seat.shoupai),opponents:opponentHands(game?.model,startHands,i),seats:maps.map(l=>({wind:W[l],score:b.defen[b.player_id[l]],river:[...b.he[l]._pai],melds:[...b.shoupai[l]._fulou],riichi:b.shoupai[l].lizhi})) };
}
function persist(){
  try{localStorage.setItem(LS,JSON.stringify(library.slice(0,10)));}catch{status('端末の容量不足。JSONで保存してね。');}
}
function advice(el,list){
  el.replaceChildren();
  if(!list?.length){el.append(create('p','micro','この場面のMiai候補はありません。'));return;}
  for(const a of list.slice(0,6)){
    const row=create('div','candidate'),bar=create('div','prob'),fill=create('i');
    const pct=Math.min(100,Math.max(0,a.prob*100));fill.style.width=pct+'%';bar.append(fill);
    row.append(create('span','',a.label),create('strong','',pct<.1?'＜0.1%':pct.toFixed(1)+'%'),bar);el.append(row);
  }
}
function liveRender(s){
  const opts=pending?.legal||[], r=opts.filter(a=>a.kind==='reach'), active=opts.filter(a=>a.kind===(riichi?'reach':'dahai'));
  latestSnapshot=s;
  board($('board'),s,active);paintLiveOpponents();
  const actions=$('actions');actions.replaceChildren();
  for(const a of opts.filter(a=>!['dahai','reach'].includes(a.kind))){
    const b=create('button',a.kind==='hora'?'primary':'',a.label);
    b.type='button';b.onclick=()=>choose(a);actions.append(b);
  }
  if(r.length){const b=create('button',riichi?'primary':'',riichi?'立直をやめる':'立直する');b.type='button';b.onclick=()=>{riichi=!riichi;liveRender(s);};actions.append(b);}
  if(pending)$('turn-text').textContent=riichi?'立直する牌を選んでね':active.length?'あなたの手番 · 捨てる牌を選んでね':'どうする？';
  else $('turn-text').textContent=game?'Miaiの手番 ／ 次の局面へ…':'対局終了';
  advice($('live-advice'),pending?.advice);$('live-advice').hidden=!pending||!$('live-hints').checked;
}
function choose(a){
  if(!pending)return;
  const p=pending;pending=null;riichi=false;
  current.moments.push({snapshot:p.snapshot,advice:p.advice,chosen:a.label,key:a.key});
  if(!library.some(x=>x.id===current.id))library.unshift(current);
  library=library.slice(0,10);persist();liveRender(p.snapshot);if(review)study();
  p.reply(a.reply);
}
function study(){
  const list=$('matches'), previous=selected;
  list.replaceChildren();
  for(const x of library){const o=create('option','',x.label+(x.finished?'':'（途中）'));o.value=x.id;list.append(o);}
  if(library.some(x=>x.id===previous))list.value=previous;
  selected=list.value;
  const entry=library.find(x=>x.id===selected), m=entry?.moments||[];
  $('analysis-page').hidden=!m.length;$('empty-study').hidden=!!m.length;$('export').hidden=!m.length;
  if(!m.length)return;
  ptr=Math.min(Math.max(ptr,0),m.length-1);
  const frame=m[ptr];$('prev').disabled=ptr===0;$('next').disabled=ptr===m.length-1;$('seek').max=m.length-1;$('seek').value=ptr;
  $('counter').textContent=(ptr+1)+' / '+m.length+' 判断';$('chosen').textContent=frame.chosen;
  if(frame.advice?.[0]?.key===frame.key)$('chosen').textContent+=' · Miai第1候補と一致';
  board($('review-board'),frame.snapshot);advice($('review-advice'),frame.advice);
  const opponents=frame.snapshot?.opponents;
  $('review-opponent-panel').hidden=!opponents?.length;
  $('review-hand-view').disabled=!$('review-reveal').checked;
  drawOpponents($('review-opponents'),opponents,$('review-hand-view').value,$('review-reveal').checked);
}
function tab(toStudy){
  review=toStudy;$('play-page').hidden=review;$('study-page').hidden=!review;
  $('play-tab').setAttribute('aria-pressed',String(!review));$('study-tab').setAttribute('aria-pressed',String(review));if(review)study();
}
$('play-tab').onclick=()=>tab(false);$('study-tab').onclick=()=>tab(true);
$('prev').onclick=()=>{ptr--;study();};$('next').onclick=()=>{ptr++;study();};
$('seek').oninput=()=>{ptr=+$('seek').value;study();};
$('matches').onchange=()=>{selected=$('matches').value;ptr=0;study();};
let prefs={};
try{prefs=JSON.parse(localStorage.getItem(PREF)||'{}')||{};}catch{}
$('match-format').value=matchFormat(prefs.format).id;
$('setup-reveal').checked=prefs.reveal!==false;
function savePrefs(){
  try{localStorage.setItem(PREF,JSON.stringify({format:$('match-format').value,reveal:$('setup-reveal').checked}));}catch{}
}
function formatLabel(f){
  $('format-badge').textContent='四人麻雀 · '+f.label;
  $('start').textContent=f.label+'を始める';
}
formatLabel(matchFormat($('match-format').value));
$('match-format').onchange=()=>{formatLabel(matchFormat($('match-format').value));savePrefs();};
$('setup-reveal').onchange=savePrefs;
$('live-reveal').onchange=()=>{$('setup-reveal').checked=$('live-reveal').checked;savePrefs();paintLiveOpponents();};
$('live-hand-view').onchange=paintLiveOpponents;
$('review-reveal').onchange=study;$('review-hand-view').onchange=study;
$('live-hints').onchange=()=>{if(game)liveRender(pending?.snapshot || (gameSeats? snapshot(gameSeats[0]):null));};
$('export').onclick=()=>{
  const item=library.find(x=>x.id===selected);if(!item)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,...item},null,2)],{type:'application/json'}));
  const a=create('a');a.href=url;a.download='mahjong-lab-'+item.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
let worker, req=0, requests=new Map(),gameSeats;
function resetWorker(err) {
  for(const r of requests.values()){clearTimeout(r.timer);r.reject(err);}requests.clear();worker?.terminate();worker=null;
}
function rpc(data){
  if(!worker){
    worker=new Worker('./miai-worker.js',{type:'module'});
    worker.onmessage=({data:m})=>{const r=requests.get(m.id);if(!r)return;requests.delete(m.id);clearTimeout(r.timer);m.error?r.reject(Error(m.error)):r.resolve(m.data);};
    worker.onerror=()=>resetWorker(Error('Miaiを起動できませんでした。'));
  }
  return new Promise((resolve,reject)=>{
    const id=++req;
    const timer=setTimeout(()=>resetWorker(Error('Miaiから応答がありません。')),data.op==='init'?135000:20000);
    requests.set(id,{resolve,reject,timer});worker.postMessage({id,...data});
  });
}
$('start').onclick=async ()=>{
  const s=++session, btn=$('start'), f=matchFormat($('match-format').value);
  btn.disabled=true;$('match-format').disabled=true;$('start-status').textContent='Miaiのモデルを読み込み中…';
  try{await rpc({op:'init',eastOnly:f.eastOnly});}catch(e){resetWorker(e);$('start-status').textContent='読み込めなかったよ。再試行してね。('+e.message+')';btn.disabled=false;$('match-format').disabled=false;return;}
  $('start-status').textContent='';$('start-pane').hidden=true;$('live').hidden=false;$('match-message').textContent='';
  status('Miai × 3 · 読み込み完了'); selected=''; ptr=0;
  startHands=[];latestSnapshot=null;pending=null;riichi=false;formatLabel(f);
  $('live-reveal').checked=$('setup-reveal').checked;$('live-hand-view').value='current';paintLiveOpponents();
  current={id:new Date().toISOString().replace(/[:.]/g,'-'),label:new Date().toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'})+' '+f.label,format:f.id,moments:[]};
  let warned=false;
  const ui={
    speed:60,snapshot,ask(p){if(s!==session)return;pending=p;liveRender(p.snapshot);},
    error(e){if(s!==session)return;status('Miai解析にエラー');$('match-message').textContent='解析できない場面があったよ。対局は続行できる。';console.warn(e.message);},
    fallback(){if(!warned){warned=true;status('一部の手は代替CPUで続行');}}
  };
  const api={feed:(seat,events)=>worker?rpc({op:'feed',seat,events}):Promise.resolve(null)};
  gameSeats=[0,1,2,3].map(i=>new Seat(i,api,ui));
  const hostRender=()=>{if(!pending)liveRender(snapshot(gameSeats[0]));};
  gameSeats[0].view={
    kaiju(){},redraw(){startHands=openingHands(game?.model);hostRender();},update(ev){
      hostRender();
      if(ev.hule){
        const b=gameSeats[0].model,h=ev.hule,n=b.player_id[h.l];
        $('match-message').textContent=(n===0?'あなた':'Miai')+'の'+(h.baojia==null?'ツモ':'ロン')+' · '+h.defen+'点';
      }
      if(ev.pingju)$('match-message').textContent=ev.pingju.name||'流局';
    },summary(){}
  };
  const rules=matchRules(f);
  game=new Majiang.Game(gameSeats,paipu=>{
    if(s!==session)return;
    current.finished=true;current.result={scores:paipu.defen,rank:paipu.rank};current.paipu=paipu;
    persist();game=null;$('turn-text').textContent='対局終了 · あなたは '+paipu.rank[0]+' 位（'+paipu.defen[0]+' 点）';
    const b=create('button','primary','この対局を検討');b.type='button';b.onclick=()=>{selected=current.id;ptr=0;tab(true);};
    const replay=create('button','','もう一度打つ'); replay.type='button';replay.onclick=()=>{$('live').hidden=true;$('start-pane').hidden=false;btn.disabled=false;$('match-format').disabled=false;};
    $('actions').replaceChildren(b,replay);if(review)study();
  },rules,'Mahjong Lab · '+f.label);
  game.model.player=['あなた','Miai 1','Miai 2','Miai 3'];game.dwell=0;game.wait=0;game.kaiju();
};
