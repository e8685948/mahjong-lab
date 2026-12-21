import { Seat, handParts, meldParts, tileName } from './game-adapter.js';
import { matchFormat, matchRules, openingHands, opponentHands } from './match-settings.js';
import { SEAT_ROTATIONS, opponentRack } from './table-layout.js';
import { recommendedDiscard, displayProbability } from './recommendation.js';
const $=id=>document.getElementById(id);
const LS='mahjonglab-reviews-v1', PREF='mahjonglab-settings-v2';
const W='東南西北', honors=['Ton','Nan','Shaa','Pei','Haku','Hatsu','Chun'];
const safeP=p=>typeof p==='string'&&/^(?:[mps][0-9]|z[1-7])/.test(p);
const classOf=p=>p[1]==='0'?5:p[1];
let library=[], game=null, current=null, pending=null, ptr=0, selected='', review=false, riichi=false, session=0;
try{const a=JSON.parse(localStorage.getItem(LS)||'[]');if(Array.isArray(a))library=a.filter(x=>x?.id&&Array.isArray(x.moments));}catch{}
const status=s=>{$('status').textContent=s;};
const create=(tag,c,s)=>{const x=document.createElement(tag);if(c)x.className=c;if(s!=null)x.textContent=s;return x;};
function tile(p, {cls='',click=null,hint=null}={}){
  const el=create(click?'button':'span','tile '+cls);if(!safeP(p)){el.textContent='?';return el;}
  const src=p[0]==='z'?honors[+p[1]-1]:({m:'Man',p:'Pin',s:'Sou'}[p[0]]+classOf(p)+(p[1]==='0'?'-Dora':''));
  const img=create('img');img.src='assets/tiles/'+src+'.svg';img.alt=tileName(p);img.draggable=false;el.append(img);
  const label=tileName(p)+(p.includes('_')?' ツモ切り':'');
  if(click){el.type='button';el.setAttribute('aria-label',label);el.onclick=click;}
  if(hint){
    const name=hint.riichi?'Miai 推奨立直打牌':'Miai 推奨打牌';
    const description=name+' '+displayProbability(hint.prob);
    const arrow=create('span','hint-arrow');arrow.setAttribute('aria-hidden','true');el.append(arrow);
    el.classList.add('recommended');if(hint.riichi)el.classList.add('recommended-riichi');
    el.title=description;
    if(click)el.setAttribute('aria-label',label+'、'+description);
    else img.alt=label+'、'+description;
  }
  return el;
}
function tileBack(cls=''){
  const back=create('span','tile tile-back '+cls);
  back.setAttribute('aria-hidden','true');return back;
}
function addMelds(target,melds){
  for(const m of melds){
    const group=create('span','rack-meld'), pieces=meldParts(m), closed=pieces.length===4&&pieces.every(x=>!x.from);
    for(const [i,p] of pieces.entries()){
      group.append(closed&&(i===0||i===3)?tileBack():tile(p.p,{cls:p.from?'claimed':''}));
    }
    target.append(group);
  }
}
function paintRacks(root,s,show,view){
  const racks=root.querySelectorAll('.opponent-rack');
  for(const [n,rack] of racks.entries()){
    const p=s.seats[n+1], op=s.opponents?.[n], choices=opponentRack(op,{show,view,publicMelds:p.melds});
    rack.replaceChildren();
    rack.setAttribute('aria-label',p.wind+'家の手牌');
    const tiles=create('div','rack-concealed');
    for(const x of choices.tiles)tiles.append(x===null?tileBack():tile(x));
    if(choices.draw)tiles.append(choices.draw.face===null?tileBack('drawn'):tile(choices.draw.face,{cls:'drawn'}));
    rack.append(tiles);
    if(choices.melds.length){const m=create('div','rack-melds');addMelds(m,choices.melds);rack.append(m);}
  }
}
function board(el,s,opts=[],display={}){
  if(!s){el.replaceChildren();return;}
  const root=create('div','board'),table=create('div','table');
  for(let n=0;n<4;n++){
    const p=s.seats[n], seat=create('section','table-seat table-seat-'+n), header=create('div','seathead');
    seat.style.setProperty('--seat-rotation',SEAT_ROTATIONS[n]+'deg');
    header.append(create('b','seat-wind',p.wind),create('span','seat-name',n===0?'あなた':'Miai'),create('span','',p.score.toLocaleString('ja-JP')),p.riichi?create('span','riichi','立直'):'');
    const river=create('div','river');
    river.setAttribute('aria-label',p.wind+'家の捨て牌');
    for(const d of p.river){
      const reach=d.includes('*');
      const cell=create('span','river-cell'+(reach?' reach-cell':''));
      cell.append(tile(d,{cls:(reach?'reach ':'')+(/[-+=]/.test(d)?'called':'')}));
      river.append(cell);
    }
    seat.append(header,river);
    if(n!==0)seat.append(create('div','opponent-rack'));
    table.append(seat);
  }
  const center=create('div','center');
  center.append(create('b','',s.round),create('span','center-count',s.honba+'本場 · 供託'+s.sticks),create('span','center-wall','残り '+s.wall));
  const dora=create('div','dora');dora.setAttribute('aria-label','ドラ表示牌');for(const p of s.dora)dora.append(tile(p));center.append(dora);table.append(center);
  paintRacks(table,s,display.show,display.view);
  const own=create('div','own');
  const hand=create('div','hand');hand.setAttribute('aria-label','自分の手牌');
  let placed=false;
  function addOwnTile(p,cls=''){
    const a=opts.find(x=>x.p===p), marked=!placed&&display.hint?.tile===p;
    hand.append(tile(p,{cls,click:a?()=>choose(a):null,hint:marked?display.hint:null}));
    if(marked)placed=true;
  }
  for(const p of s.hand.tiles)addOwnTile(p);
  if(s.hand.draw)addOwnTile(s.hand.draw+'_','drawn');
  own.append(hand);
  if(s.hand.melds?.length){const bottomMelds=create('div','bottom-melds');addMelds(bottomMelds,s.hand.melds);own.append(bottomMelds);}
  root.append(table,own);el.replaceChildren(root);
}
let startHands=[], latestSnapshot=null;
function liveRackOptions(){return {show:$('live-reveal').checked,view:$('live-hand-view').value};}
function paintLiveOpponents(){
  const {show,view}=liveRackOptions();
  $('live-hand-view').disabled=!show;
  if(latestSnapshot)paintRacks($('board'),latestSnapshot,show,view);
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
  const hint=$('tile-hint').checked?recommendedDiscard(pending?.advice,{riichiOnly:riichi}):null;
  board($('board'),s,active,{...liveRackOptions(),hint});$('live-hand-view').disabled=!$('live-reveal').checked;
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
  const opponents=frame.snapshot?.opponents, show=$('review-reveal').checked;
  $('review-opponent-panel').hidden=!opponents?.length;
  $('review-hand-view').disabled=!show;
  board($('review-board'),frame.snapshot,[],{show,view:$('review-hand-view').value,hint:recommendedDiscard(frame.advice)});
  advice($('review-advice'),frame.advice);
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
$('tile-hint').checked=prefs.tileHint!==false;
let layoutPreference=['wide','stacked'].includes(prefs.layout)?prefs.layout:null;
const landscape=window.matchMedia('(orientation: landscape)');
const compactLandscape=window.matchMedia('(orientation: landscape) and (max-height: 600px)');
function savePrefs(){
  try{localStorage.setItem(PREF,JSON.stringify({format:$('match-format').value,reveal:$('setup-reveal').checked,tileHint:$('tile-hint').checked,layout:layoutPreference}));}catch{}
}
function updateLayout(){
  const useWide=layoutPreference?layoutPreference==='wide':compactLandscape.matches;
  document.documentElement.dataset.layout=useWide?'wide':'stacked';
  $('layout-toggle').setAttribute('aria-pressed',String(useWide));
  $('layout-toggle').textContent=useWide?'縦画面':'横画面';
  $('layout-toggle').setAttribute('aria-label',useWide?'縦画面レイアウトに切り替え':'横画面レイアウトに切り替え');
  $('rotate-note').hidden=!(useWide&&!landscape.matches);
}
$('layout-toggle').onclick=()=>{layoutPreference=document.documentElement.dataset.layout==='wide'?'stacked':'wide';savePrefs();updateLayout();};
for(const mq of [landscape,compactLandscape]) {
  if(mq.addEventListener)mq.addEventListener('change',updateLayout);else mq.addListener(updateLayout);
}
updateLayout();
$('tile-hint').onchange=()=>{savePrefs();if(game&&latestSnapshot)liveRender(latestSnapshot);};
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
