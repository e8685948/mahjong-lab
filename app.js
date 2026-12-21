import { openPxr } from './pxr-client.js';
import { cpuSpeed, paceCpuDiscards } from './cpu-pace.js?v=0.5.2';
import { Seat, handParts, meldParts, tileName } from './game-adapter.js?v=0.8.0';
import { matchFormat, matchRules, openingHands, opponentHands, rulePreset, ruleLabel } from './match-settings.js?v=0.7.0';
import { automaticAction, humanOptions, normalizeCallSwitch, keepTileOrder, cpuTypes, cpuType, cpuLabel } from './play-options.js?v=0.8.0';
import { SEAT_ROTATIONS, opponentRack, isStartingSeat } from './table-layout.js?v=0.7.0';
import { analyzeDiscards, explainDiscard, shantenLabel } from './tile-analysis.js?v=0.7.0';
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

  }
}
function board(el,s,opts=[],display={}){
  if(!s){el.replaceChildren();return;}
  const root=create('div','board'),table=create('div','table');
  for(let n=0;n<4;n++){
    const p=s.seats[n], seat=create('section','table-seat table-seat-'+n), header=create('div','seathead');
    seat.style.setProperty('--seat-rotation',SEAT_ROTATIONS[n]+'deg');
    header.append(create('b','seat-wind',p.wind),create('span','seat-name',n===0?'あなた':cpuLabel(p.cpu)),create('span','',p.score.toLocaleString('ja-JP')),p.riichi?create('span','riichi','立直'):'');
    if(isStartingSeat(p,s.round)){
      const marker=create('span','seat-starter','起家');marker.title='起家（東1局の親）';header.insertBefore(marker,header.children[1]);
    }
    const river=create('div','river'+(p.river.length>24?' river-dense':''));
    river.style.setProperty('--river-rows',Math.max(4,Math.ceil(p.river.length/6)));

    river.setAttribute('aria-label',p.wind+'家の捨て牌');
    for(const d of p.river){
      const reach=d.includes('*');
      const cell=create('span','river-cell'+(reach?' reach-cell':''));
      cell.append(tile(d,{cls:(reach?'reach ':'')+(/[-+=]/.test(d)?'called':'')}));
      river.append(cell);
    }
    seat.append(header,river);
    const melds=p.melds??[];
    if(melds.length){const corner=create('div','corner-melds');corner.setAttribute('aria-label',p.wind+'家の副露');addMelds(corner,melds);seat.append(corner);}
    if(n!==0)seat.append(create('div','opponent-rack'));
    table.append(seat);
  }
  const center=create('div','center');
  const counters=create('span','center-counters');
  counters.append(create('span','',s.honba+'本場'),create('span','','供託'+s.sticks));
  center.append(create('b','',s.round),counters,create('span','center-wall','残り '+s.wall));table.append(center);
  const info=create('section','round-info');info.setAttribute('aria-label','対局情報');
  const dora=create('div','dora');dora.setAttribute('aria-label','ドラ表示牌');for(const p of s.dora)dora.append(tile(p));
  info.append(create('b','','ドラ表示牌'),dora,create('span','round-counters',s.honba+'本場 · 供託 '+s.sticks+'本'));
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
  const hadAutoFocus=display.controls?.contains(document.activeElement)?document.activeElement:null;
  if(display.controls){display.controls.hidden=false;own.append(display.controls);}
  own.append(hand);
  const stage=create('div','stage');stage.append(table);
  root.append(info,stage,own);el.replaceChildren(root);
  if(hadAutoFocus)hadAutoFocus.focus({preventScroll:true});
}
let startHands=[], latestSnapshot=null, handOrder=[], autoTimer=null;
function liveRackOptions(){return {show:$('live-reveal').checked,view:$('live-hand-view').value};}
function paintLiveOpponents(){
  const {show,view}=liveRackOptions();
  $('live-hand-view').disabled=!show;
  if(latestSnapshot)paintRacks($('board'),latestSnapshot,show,view);
}
function snapshot(seat){
  const b=seat.model;if(!b.shan)return null;
  const i=seat._menfeng,maps=[0,1,2,3].map(d=>(i+d)%4);
  const hand=handParts(seat.shoupai);
  handOrder=auto.sort?hand.tiles:keepTileOrder(handOrder,hand.tiles);
  return { round:(W[b.zhuangfeng]||'東')+(b.jushu+1)+'局',honba:b.changbang,sticks:b.lizhibang,wall:b.shan.paishu,dora:[...b.shan.baopai],hand:{...hand,tiles:[...handOrder]},opponents:opponentHands(game?.model,startHands,i),seats:maps.map(l=>({wind:W[l],starter:b.player_id[l]===b.qijia,cpu:current?.cpus?.[b.player_id[l]-1],score:b.defen[b.player_id[l]],river:[...b.he[l]._pai],melds:[...b.shoupai[l]._fulou],riichi:b.shoupai[l].lizhi})) };
}
function persist(){
  try{localStorage.setItem(LS,JSON.stringify(library.slice(0,10)));}catch{status('端末の容量不足。JSONで保存してね。');}
}
function advice(el,list,snapshot){
  el.replaceChildren();
  if(!list?.length){el.append(create('p','micro','この場面のMiai候補はありません。'));return;}
  const visible=list.slice(0,6), breakdown=analyzeDiscards(snapshot,visible), explained=explainDiscard(breakdown);
  if(explained){
    const reason=create('section','discard-explanation');
    reason.append(create('h3','','打牌理由と狙い（推測）'));
    if(visible[0]?.key!==explained.row.key)reason.append(create('p','micro','Miaiの第1候補は「'+visible[0].label+'」。以下は打牌を選ぶ場合の解説。'));
    reason.append(create('b','',explained.row.label+'：'+explained.direction),create('p','',explained.facts.join(' ')),
      create('p','micro','手牌と公開情報からの推測で、Miai自身の説明ではないよ。'));
    el.append(reason);
  }
  for(const a of visible){
    const row=create('div','candidate'),bar=create('div','prob'),fill=create('i');
    const pct=Math.min(100,Math.max(0,a.prob*100));fill.style.width=pct+'%';bar.append(fill);
    row.append(create('span','',a.label),create('strong','',pct<.1?'＜0.1%':pct.toFixed(1)+'%'),bar);el.append(row);
  }
  if(breakdown.length){
    const efficiency=create('section','discard-efficiency');
    efficiency.append(create('h3','','打牌ごとの受け入れ'),
      create('p','micro','自分の牌・河・副露・ドラ表示牌を除いた最大枚数。聴牌時は形の上の待ちで、役の有無は未判定。'));
    for(const x of breakdown){
      const row=create('div','efficiency-row');
      const header=create('div','efficiency-head');
      header.append(create('b','',x.label),create('span','',shantenLabel(x.shanten)+' · '+x.tiles.length+'種 '+x.total+'枚'+(x.furiten?' · フリテン':'')));
      const tiles=create('div','efficiency-tiles');tiles.setAttribute('aria-label',x.shanten===0?'待ち牌と枚数':'有効牌と枚数');
      for(const t of x.tiles){
        const chip=create('span','efficiency-tile');chip.append(tile(t.p),create('span','',t.count+'枚'));tiles.append(chip);
      }
      if(!x.tiles.length)tiles.append(create('span','micro','残っている有効牌なし'));
      row.append(header,tiles);efficiency.append(row);
    }
    el.append(efficiency);
  }
}
function liveRender(s){
  const opts=humanOptions(pending?.legal||[],auto), r=opts.filter(a=>a.kind==='reach'), active=opts.filter(a=>a.kind===(riichi?'reach':'dahai'));
  latestSnapshot=s;
  const candidates=pending?.advice?.filter(a=>opts.some(o=>o.key===a.key));
  const hint=$('live-hints').checked?recommendedDiscard(candidates,{riichiOnly:riichi}):null;
  board($('board'),s,active,{...liveRackOptions(),hint,controls:autoBar});$('live-hand-view').disabled=!$('live-reveal').checked;
  const actions=$('actions');actions.replaceChildren();
  for(const a of opts.filter(a=>!['dahai','reach'].includes(a.kind))){
    const b=create('button',a.kind==='hora'?'primary':'',a.label);
    b.type='button';b.onclick=()=>choose(a);actions.append(b);
  }
  if(r.length){const b=create('button',riichi?'primary':'',riichi?'立直をやめる':'立直する');b.type='button';b.onclick=()=>{riichi=!riichi;liveRender(s);};actions.append(b);}
  if(pending)$('turn-text').textContent=riichi?'立直する牌を選んでね':active.length?'あなたの手番 · 捨てる牌を選んでね':'どうする？';
  else $('turn-text').textContent=game?'相手の手番 ／ 次の局面へ…':'対局終了';
  $('live-advice').hidden=!pending||!$('live-hints').checked;
  if(!$('live-advice').hidden)advice($('live-advice'),candidates,s);
}
function choose(a){
  if(!pending)return;
  clearTimeout(autoTimer);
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
  advice($('review-advice'),frame.advice,frame.snapshot);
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
$('live-hints').checked=prefs.hints??true;
$('match-rule').value=prefs.rule==null?'soul':rulePreset(prefs.rule);
$('cpu-speed').value=cpuSpeed(prefs.speed);
$('cpu-speed').onchange=savePrefs;
const cpuInputs=[1,2,3].map(i=>$('cpu-'+i));
for(const [i,select] of cpuInputs.entries()){
  for(const id of cpuTypes){const o=create('option','',cpuLabel(id));o.value=id;select.append(o);}
  select.value=cpuType(prefs.cpus?.[i]);select.onchange=()=>{savePrefs();updatePxrNote();};
}
function updatePxrNote(){$('pxr-note').hidden=!cpuInputs.some(x=>x.value==='pxr');}
updatePxrNote();
const auto={noCalls:normalizeCallSwitch(prefs.auto),tsumogiri:false,win:prefs.auto?.win===true,sort:prefs.auto?.sort!==false};
const autoBar=$('auto-controls');
const autoButtons=[...autoBar.querySelectorAll('[data-auto]')];
function paintAuto(){for(const button of autoButtons){
  const on=auto[button.dataset.auto];
  button.setAttribute('aria-pressed',String(on));
  button.dataset.state=on?'ON':'OFF';
  if(button.dataset.auto==='noCalls')button.title='鳴きなし：'+(on?'オン':'オフ');
}}
function scheduleAuto() {
  clearTimeout(autoTimer);
  if(!pending || $('quit-dialog').open)return;
  const p=pending,a=automaticAction(humanOptions(p.legal,auto),auto);
  if(a)autoTimer=setTimeout(()=>{if(pending===p&&!$('quit-dialog').open)choose(a);},a.kind==='pass'?0:270);
}
for(const button of autoButtons)button.onclick=()=>{
  const key=button.dataset.auto;auto[key]=!auto[key];paintAuto();savePrefs();
  if(!game)return;
  if(key==='sort'&&gameSeats){
    const snap=snapshot(gameSeats[0]);
    if(pending && snap)pending.snapshot={...pending.snapshot,hand:snap.hand};
    liveRender(pending?.snapshot||snap);
  }else if(pending) {
    if(key==='noCalls')riichi=false;
    liveRender(pending.snapshot);
  }
  scheduleAuto();
};
paintAuto();
let tilt=prefs.tilt===true;
function updateTilt(){document.documentElement.dataset.tilt=tilt?'on':'off';$('tilt-toggle').setAttribute('aria-pressed',String(tilt));$('tilt-toggle').textContent=tilt?'平面卓':'立体卓';}
$('tilt-toggle').onclick=()=>{tilt=!tilt;savePrefs();updateTilt();};updateTilt();
let layoutPreference=['wide','stacked'].includes(prefs.layout)?prefs.layout:null;
const landscape=window.matchMedia('(orientation: landscape)');
const compactLandscape=window.matchMedia('(orientation: landscape) and (max-height: 600px)');
function savePrefs(){
  try{localStorage.setItem(PREF,JSON.stringify({format:$('match-format').value,reveal:$('setup-reveal').checked,hints:$('live-hints').checked,rule:$('match-rule').value,cpus:cpuInputs.map(x=>x.value),speed:$('cpu-speed').value,auto:{...auto,tsumogiri:false},tilt,layout:layoutPreference}));}catch{}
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
function formatLabel(f){
  $('format-badge').textContent='四人麻雀 · '+f.label+' · '+ruleLabel($('match-rule').value);
  $('start').textContent=f.label+'を始める';
}
formatLabel(matchFormat($('match-format').value));
$('match-format').onchange=()=>{formatLabel(matchFormat($('match-format').value));savePrefs();};
$('setup-reveal').onchange=savePrefs;
$('match-rule').onchange=()=>{formatLabel(matchFormat($('match-format').value));savePrefs();};
$('live-reveal').onchange=()=>{$('setup-reveal').checked=$('live-reveal').checked;savePrefs();paintLiveOpponents();};
$('live-hand-view').onchange=paintLiveOpponents;
$('review-reveal').onchange=study;$('review-hand-view').onchange=study;
$('live-hints').onchange=()=>{savePrefs();if(game&&latestSnapshot)liveRender(pending?.snapshot||latestSnapshot);};
$('export').onclick=()=>{
  const item=library.find(x=>x.id===selected);if(!item)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,...item},null,2)],{type:'application/json'}));
  const a=create('a');a.href=url;a.download='mahjong-lab-'+item.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
let worker, req=0, requests=new Map(),gameSeats,pxr;
function closePxr(reason){pxr?.close(reason);pxr=null;}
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
  const s=++session, btn=$('start'), f=matchFormat($('match-format').value), preset=rulePreset($('match-rule').value), cpus=cpuInputs.map(x=>cpuType(x.value));
  const speed=cpuSpeed($('cpu-speed').value);
  for(const el of $('setup-options').querySelectorAll('select,input'))el.disabled=true;
  btn.disabled=true;$('match-format').disabled=true;$('start-status').textContent='Miaiのモデルを読み込み中…';
  let loading='Miai';
  try {
    await rpc({op:'init',eastOnly:f.eastOnly});
    if(s!==session)return;
    if(cpus.includes('pxr')){
      loading='pxr';
      $('start-status').textContent='pxrのモデルを読み込み中…';
      pxr=openPxr(message=>{if(s===session)$('start-status').textContent='pxr：'+message+'…';});
      await pxr.init();
    }
  }catch(e){
    if(s!==session)return;
    closePxr(e);
    if(loading==='Miai')resetWorker(e);
    $('start-status').textContent=loading+'を読み込めなかったよ。再試行するか、対戦相手を変更してね。('+e.message+')';
    btn.disabled=false;
    for(const el of $('setup-options').querySelectorAll('select,input'))el.disabled=false;
    return;
  }
  if(s!==session)return;
  $('start-status').textContent='';$('start-pane').hidden=true;$('live').hidden=false;$('match-message').textContent='';
  status('対局中'); selected=''; ptr=0;
  startHands=[];handOrder=[];latestSnapshot=null;pending=null;riichi=false;auto.tsumogiri=false;paintAuto();formatLabel(f);
  $('live-reveal').checked=$('setup-reveal').checked;$('live-hand-view').value='current';paintLiveOpponents();
  current={id:new Date().toISOString().replace(/[:.]/g,'-'),label:new Date().toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'})+' '+f.label+' · '+ruleLabel(preset),format:f.id,rule:preset,cpus,speed,moments:[]};
  const warned=new Set();
  const ui={
    resultPause:1200,snapshot,cancelled:()=>s!==session,ask(p){if(s!==session)return;pending=p;liveRender(p.snapshot);scheduleAuto();},
    error(e,engine='miai'){
      if(s!==session)return;
      const name=cpuLabel(engine);
      status(name+'にエラー');
      $('match-message').textContent=engine==='pxr'?'pxrを続けられないため、CPU 強めで続行するよ。':'Miaiで解析できない場面があったよ。対局は続行できる。';
      console.warn(name+': '+e.message);
      if(engine==='pxr'){
        closePxr(e);
        for(const [i,cpu] of cpus.entries())if(cpu==='pxr'){cpus[i]='strong';game.model.player[i+1]=cpuLabel('strong');}
      }
    },
    fallback(engine){if(!warned.has(engine)){warned.add(engine);status(cpuLabel(engine)+'の一部の手は代替CPUで続行');}}
  };
  const api={feed(seat,events,legal){
    if(s!==session)return Promise.resolve(null);
    if(seat&&cpus[seat-1]==='pxr'&&pxr)return pxr.feed(seat,events,legal);
    if(worker&&(seat===0||cpus[seat-1]==='miai'))return rpc({op:'feed',seat,events});
    return Promise.resolve(null);
  }};
  gameSeats=[0,1,2,3].map(i=>i&&cpus[i-1]==='denno'?new DennoPlayer():new Seat(i,api,ui,i?cpus[i-1]:'miai'));
  const hostRender=()=>{if(!pending)liveRender(snapshot(gameSeats[0]));};
  gameSeats[0].view={
    kaiju(){},redraw(){if(s!==session)return;handOrder=[];startHands=openingHands(game?.model);hostRender();},update(ev){
      if(s!==session)return;
      hostRender();
      if(ev?.hule){
        const b=gameSeats[0].model,h=ev.hule,n=b.player_id[h.l];
        $('match-message').textContent=(n===0?'あなた':cpuLabel(cpus[n-1]))+'の'+(h.baojia==null?'ツモ':'ロン')+' · '+h.defen+'点';
      }
      if(ev?.pingju)$('match-message').textContent=ev.pingju.name||'流局';
    },summary(){}
  };
  const rules=matchRules(f,preset);
  game=new Majiang.Game(gameSeats,paipu=>{
    if(s!==session)return;
    current.finished=true;current.result={scores:paipu.defen,rank:paipu.rank};current.paipu=paipu;
    closePxr();persist();game=null;$('turn-text').textContent='対局終了 · あなたは '+paipu.rank[0]+' 位（'+paipu.defen[0]+' 点）';
    const b=create('button','primary','この対局を検討');b.type='button';b.onclick=()=>{selected=current.id;ptr=0;tab(true);};
    const replay=create('button','','もう一度打つ'); replay.type='button';replay.onclick=goHome;
    $('actions').replaceChildren(b,replay);if(review)study();
  },rules,'Mahjong Lab · '+f.label);
  paceCpuDiscards(game,speed,{cancelled:ui.cancelled});
  game.model.player=['あなた',...cpus.map(cpuLabel)];game.dwell=0;game.wait=0;game.kaiju();
};

function goHome(){
  if(game){
    ++session;game.stop();game=null;clearTimeout(autoTimer);
    const old=pending;pending=null;old?.reply({});
    resetWorker(Error('対局を終了しました'));closePxr();
  }
  latestSnapshot=null;gameSeats=null;riichi=false;handOrder=[];
  $('live').hidden=true;$('start-pane').hidden=false;
  $('board').replaceChildren();$('actions').replaceChildren();$('start').disabled=false;
  for(const el of $('setup-options').querySelectorAll('select,input'))el.disabled=false;
  status('');tab(false);$('home').focus();
}
const quit=$('quit-dialog');
$('home').onclick=()=>{
  if(game){
    if(quit.open)return;
    quit.returnValue='stay';clearTimeout(autoTimer);quit.showModal();
  }else if($('start').disabled && !$('start-pane').hidden){
    ++session;resetWorker(Error('読み込みを中止しました'));closePxr();$('start-status').textContent='';goHome();
  }else goHome();
};
quit.onclose=()=>{if(quit.returnValue==='quit')goHome();else scheduleAuto();};
