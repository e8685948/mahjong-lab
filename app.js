import {learnHistory} from './placement.js?v=0.53.0';
import {simulationPanel} from './simulation-panel.js?v=0.53.0';
import {futureInput} from './future-lines.js?v=0.49.0';
import {auditResearch,readResearchFile} from './research-check.js?v=0.45.0';
import {transferSeats,transferScore} from './score-transfer.js?v=0.40.0';
import {REVIEW_FILTERS,reviewNavigation,reviewStatus} from './review-navigator.js?v=0.54.0';
import {showCoach,voteGroups} from './coach.js?v=0.50.0';
import {compareEvidence,situationContext,recordedComparison,acceptanceCount,positionReasons} from './advice-comparison.js?v=0.48.0';
import {attackProjectionLines} from './attack-projection.js?v=0.44.0';
import {openPrism} from './epsilon-client.js?v=0.38.0';
import {matchId,reviewDay,historyList,belongsToMatch} from './review-history.js?v=0.36.0';
import {makeRecord,nagaLinks} from './tenhou.js?v=0.33.0';
import {reviewBook,backgroundReview,applyReview} from './review-book.js?v=0.32.0';
import {ADVANCE_MS,discardSlot} from './discard-motion.js?v=0.31.2';
import {friendPerspective} from './replay-analysis.js?v=0.38.0';
import {tileArt,tileImage,tilesReady} from './tile-art.js?v=0.29.0';
import {bookmarks,loadBookmarks,saveBookmarks,removeBookmarks,renderTools} from './study-tools.js?v=0.36.1';
import {locateDecision,seekGame} from './retry.js?v=0.27.0';
import { defenseChoices, recordDiscard, passedTiles, replayDiscards } from './defense.js?v=0.26.0';
import { yakuGuide } from './yaku-guide.js?v=0.25.0';
import { waitingHand, pointTargets } from './table-aids.js?v=0.24.0';
import { sound, enableSound, stopSounds } from './table-sound.js?v=0.28.0';
import {cachedTypes} from './miai-compare.js?v=0.22.0';
import { miaiTypes, miaiType, engineOf, botOf, miaiOption, sessionBots, analysisKey } from './miai-types.js?v=0.21.0';
import { spatialFrames } from './spatial-table.js?v=0.35.0';
import { captureOpponentGaps, opponentGapReceiver, withoutOpponentGaps, gapEnd } from './opponent-hand-gap.js?v=0.17.10';
import { handDiscardPlan, handReflowTargets } from './hand-reflow.js?v=0.16.4';
import { seatDeclaration, publicDeclaration, declarationLabel } from './seat-declaration.js?v=0.16.1';
import { clockLimit, isCall, timeoutChoice, remainingSeconds } from './decision-clock.js?v=0.16.0';
import { discardSwipe, discardOffset } from './discard-input.js?v=0.16.0';
import { playerReview } from './friend-review.js?v=0.15.0';
import { summarizeReview } from './review-metrics.js?v=0.14.0';
import { assistantId, assistantLabel, reportsProbabilities, pxrRecommendation, isDenno, dennoPlayer } from './assistant-ai.js?v=0.38.0';
import { buildWinResult, buildDrawResult, limitName, publicWinResult, publicDrawResult, scoreChange } from './win-result.js?v=0.34.0';
import { STATS_KEY, filterStats, mergeStats, statsFromPaipu, summarizeStats, validHandStats } from './match-stats.js?v=0.38.0';
import { doraIndicators, doraForTile } from './dora-tile.js';
import { layoutMeld } from './meld-layout.js';
import { turnAdvice, hostRoom, joinRoom, isRoomId, roomFromURL, cleanName, friendInviteURL, lineShareURL, parseRelaySettings, roomBadge } from './friend-room.js?v=0.53.2';
import { openPxr } from './pxr-client.js';
import { cpuSpeed, paceCpuDiscards } from './cpu-pace.js?v=0.36.2';
import { Seat, adviceFor, handParts, meldParts, tileName } from './game-adapter.js?v=0.41.0';
import { matchFormat, matchRules, competitionPreset, openingHands, opponentHands, rulePreset, ruleLabel } from './match-settings.js?v=0.12.1';
import { automaticAction, humanOptions, ROUND_AUTO_DEFAULTS, keepTileOrder, cpuTypes, cpuType, cpuLabel, cpuSeatLabel, afterRiichi, showDiscardHints, reactionsAfterRon, seatOpponents, resultsByRoomSlot } from './play-options.js?v=0.38.0';
import { SEAT_ROTATIONS, opponentRack, isStartingSeat } from './table-layout.js?v=0.7.0';
import { analyzeDiscards, adviceSummary, shantenLabel } from './tile-analysis.js?v=0.25.0';
import { displayProbability, meldProbabilities } from './recommendation.js?v=0.13.4';
import {opponentRisk} from './opponent-risk.js?v=0.51.1';
import { chartForHand, hasDiscardAdvice } from './hand-charts.js?v=0.26.0';
const $=id=>document.getElementById(id);
const LS='mahjonglab-reviews-v1', PREF='mahjonglab-settings-v2';
const W='東南西北';
const safeP=p=>typeof p==='string'&&/^(?:[mps][0-9]|z[1-7])/.test(p);
const trainingEngine=value=>['miai','denno','efficiency','pressure','epsilon','pxr'].includes(value)?value:'off';
const engineLabel=(engine,bot)=>engine==='miai'?'Miai '+miaiType(bot):assistantLabel(engine);
const roomMode=(value,bot)=>trainingEngine(value)==='off'?'通常対局 · 終局後にMiai '+miaiType(bot)+'で検討':'練習対局 · '+engineLabel(value,bot);
function recordedEngine(entry){
  if(!entry.friends)return assistantId(entry.assistant);
  if(!entry.finished&&entry===current&&!$('live-hints').checked)return 'off';
  return trainingEngine(entry.finished?entry.reviewAI??entry.assistant:entry.assistant);
}
const classOf=p=>p[1]==='0'?5:p[1];
let researchEntries=[], gameResearchBusy=false, auditCache=new WeakMap(), benchmarkJob=null;
let library=[], game=null, current=null, pending=null, ptr=0, selected='', review=false, statsOpen=false, riichi=false, session=0;
let lobby=null, guest=null, guestMatch=false, playingFriends=false, friendNames={}, roomConfig=null, friendRound=0;
try{const a=JSON.parse(localStorage.getItem(LS)||'[]');if(Array.isArray(a))library=a.filter(x=>x?.id&&Array.isArray(x.moments));}catch{}
let results=[], statsLimit=20;
function savedResults(){
  try{return JSON.parse(localStorage.getItem(STATS_KEY)||'[]');}catch{return [];}
}
function cacheResults(entries=[]){
  const saved=savedResults();
  results=mergeStats([...results,...(Array.isArray(saved)?saved:[])],entries);
  try{
    if(results.length)localStorage.setItem(STATS_KEY,JSON.stringify(results));
    $('stats-save-warning').hidden=true;
  }catch{$('stats-save-warning').hidden=false;}
}
function reviewEntries(){
  // Keep the live replay in memory without consuming a saved history slot.
  const live=current&&!current.finished&&!current.practice&&current.moments.length?current:null;
  const older=[...bookmarks.values()].filter(row=>row.id!==live?.id&&!library.some(x=>x.id===row.id)&&!researchEntries.some(x=>x.id===row.id));
  return [...(live?[live]:[]),...library,...researchEntries,...older.map(row=>row.entry)];
}
const bookmarkReady=loadBookmarks().then(()=>{if(review)study();}).catch(()=>{});
function recordFinished(entry){
  if(!entry.finished)return;
  entry.finishedAt=Date.now();
  const saved=bookmarks.get(entry.id);
  if(saved)saveBookmarks(entry,saved.indices).catch(()=>status('保存局面の牌譜を更新できなかったよ。'));
  if(!library.some(x=>x.id===entry.id)&&entry.moments?.length)library.unshift(entry);
  library=library.slice(0,10);cacheResults([entry]);persist();
  if(statsOpen)paintStats();
}
const status=s=>{const el=$('status');el.textContent=s;el.toggleAttribute('data-playing',s==='対局中'||s==='友人卓 · 対局中');};
const create=(tag,c,s)=>{const x=document.createElement(tag);if(c)x.className=c;if(s!=null)x.textContent=s;return x;};
// Do not hold up a game on a slow or offline connection.
async function prepareTiles(){
  let timer;
  await Promise.race([tilesReady,new Promise(resolve=>{timer=setTimeout(resolve,1500);})]);
  clearTimeout(timer);
}
function tile(p, {cls='',click=null,mark=null,annotation='',dora=null}={}){
  const el=create(click?'button':'span','tile '+cls),src=tileArt(p);if(!src){el.textContent='?';return el;}
  const img=tileImage(src,tileName(p));el.append(img);
  const label=tileName(p)+(p.includes('_')?' ツモ切り':'');
  if(click){el.type='button';el.setAttribute('aria-label',label);el.onclick=click;}
  if(dora){
    el.classList.add('dora-glow');
    if(dora.red)el.classList.add('dora-red');
    el.dataset.doraCount=String(dora.count);
    const shine=create('span','dora-shine');shine.setAttribute('aria-hidden','true');el.append(shine);
    const description=(dora.red?'赤ドラ':'ドラ')+(dora.count>1?' · ドラ合計'+dora.count:'');
    if(click)el.setAttribute('aria-description',description);
    else img.alt+='、'+description;
  }
  if(mark){
    el.classList.add('recommended');
    if(mark.riichi)el.classList.add('recommended-riichi');
  }
  if(annotation){
    if(click)el.setAttribute('aria-label',label+'、'+annotation);
    else img.alt=img.alt+'、'+annotation;
  }
  return el;
}
function chartTile(p,el,analysis,drawn){
  const slot=create('span','hand-chart-slot'+(drawn?' chart-drawn':''));
  slot.dataset.tile=p;
  const top=create('span','policy-track');top.setAttribute('aria-hidden','true');
  if(analysis?.policy?.prob>0){
    const bar=create('i','policy-bar');
    bar.style.setProperty('--score',(analysis.policy.prob*100)+'%');top.append(bar);
  }
  if(analysis?.recommended)top.append(create('i','policy-pick'));
  const bottom=create('span','opponent-tracks');bottom.setAttribute('aria-hidden','true');
  for(const d of analysis?.danger??[]){
    const channel=create('i','risk-track risk-'+d.color);
    channel.dataset.opponent=d.label;
    const bar=create('i','risk-bar');
    bar.style.setProperty('--score',(d.score*100)+'%');channel.append(bar);bottom.append(channel);
  }
  slot.append(top,el,bottom);return slot;
}
function graphLegend(engine){
  const info=create('div','graph-legend');
  const top=create('span',(reportsProbabilities(engine)?'graph-key policy-key':'graph-key pick-key'),reportsProbabilities(engine)?'上：Miai推奨度':'上：'+assistantLabel(engine)+'の推奨打牌');
  const order=create('span','graph-order');
  order.append(create('span','','下：放銃危険度（目安）'),create('span','graph-key risk-left','上家'),
    create('span','graph-key risk-middle','対面'),create('span','graph-key risk-right','下家'));
  info.append(top,order);return info;
}
function tileBack(cls=''){
  const back=create('span','tile tile-back '+cls);
  back.setAttribute('aria-hidden','true');return back;
}
function addMelds(target,melds,doras){
  for(const m of melds){
    const group=create('span','rack-meld'), pieces=layoutMeld(meldParts(m));
    const closed=pieces.length===4&&pieces.every(x=>!x.from);
    for(const [i,p] of pieces.entries()){
      const face=closed&&(i===0||i===3)?tileBack():tile(p.p,{cls:p.from?'claimed':'',dora:doraForTile(p.p,doras)});
      if(p.from){
        const slot=create('span','meld-called');slot.dataset.from=p.from;
        const source=({'-':'上家','=':'対面','+':'下家'})[p.from];
        const img=face.querySelector('img');if(img&&source)img.alt+= '（'+source+'から鳴いた牌）';
        slot.append(face);group.append(slot);
      }else group.append(face);
    }
    target.append(group);
  }
}
const points=$('points-dialog');
const numberText=n=>n.toLocaleString('ja-JP');
const speedBar=$('live-speed');
function canSetSpeed(){
  return Boolean(game&&!guestMatch&&current?.cpus.some(type=>type!=='friend'));
}
function paintSpeed(){
  speedBar.hidden=!canSetSpeed();
  if(speedBar.hidden)return;
  for(const button of speedBar.querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button.dataset.speed===current.speed));
  }
}
speedBar.onclick=e=>{
  const button=e.target.closest('button[data-speed]');
  if(!button||!canSetSpeed())return;
  const speed=cpuSpeed(button.dataset.speed);
  current.speed=speed;
  if(lobby&&roomConfig)roomConfig.speed=speed;
  $('cpu-speed').value=speed;
  savePrefs();paintSpeed();
};
function paintPoints(s){
  paintSpeed();
  const fmt=n=>n==null?'役満超':numberText(n);
  $('points-round').textContent=s.round+'　'+s.honba+'本場　供託 '+s.sticks+'本';
  const rows=pointTargets(s,current?.rule);
  $('points-list').replaceChildren(...rows.map(({seat,i,gap,ahead,direct,other,draw},rank)=>{
    const row=create('section',i?'':'points-me'),top=create('div','points-row');
    const name=seat.name||(i?cpuSeatLabel(seat.cpu,seat.playerId??i):'あなた');
    top.append(create('b','',rank+1+'位　'+seat.wind+' '+name),create('strong','',numberText(seat.score)),
      create('span','',!i?'基準':gap===0?'同点':(gap>0?'+':'−')+numberText(Math.abs(gap))));
    row.append(top);
    if(i&&!ahead){
      const line=create('div','points-need');
      const tsumo=!draw?'役満超':s.seats[0].wind==='東'?fmt(draw.child)+'オール':fmt(draw.child)+' / '+fmt(draw.parent);
      for(const [label,value] of [['直撃',fmt(direct)],['他家ロン',fmt(other)],['ツモ',tsumo]]){
        const item=create('span','');item.append(create('small','',label),create('b','',value));line.append(item);
      }
      row.append(line);
    }
    return row;
  }));
  $('points-clock').textContent=clockView.hidden?'対局は進行中':'残り '+clockValue.textContent+'秒';
}
$('points-close').onclick=()=>points.close();
points.onclick=e=>{if(e.target===points)points.close();};
function showWaits(root){
  const bar=root.querySelector('.wait-strip');
  if(!bar)return;
  const discard=root.querySelector('.discard-armed[data-discard]')?.dataset.discard;
  let data;
  try{data=waitingHand(latestSnapshot,discard);}catch{data=null;}
  bar.hidden=!data;
  if(!data)return;
  const title=create('strong','',discard?'打'+tileName(discard)+' 待ち':'待ち');
  bar.replaceChildren(title);
  if(data.warning)bar.append(create('b','wait-warning',data.warning));
  const list=create('span','wait-list');
  for(const {p,count} of data.waits){
    const item=create('span',count?'':'wait-empty'),img=tileImage(tileArt(p),tileName(p));
    item.append(img,document.createTextNode('×'+count));list.append(item);
  }
  bar.append(list,create('b','wait-count','計'+data.total+'枚'));
  bar.title='手牌、河、副露、ドラ表示牌から見えていない枚数。役の有無は別判定。';
}
function playEvent(ev){
  if(ev?.dapai)sound('discard');
  if(ev?.zimo||ev?.gangzimo)sound('draw');
}
function animateScores(rows){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const cells=[...$('win-scores').rows].map(tr=>tr.lastElementChild);
  const start=performance.now();
  function step(now){
    if(!$('win-dialog').open||!cells[0]?.isConnected)return;
    const t=Math.min(1,Math.max(0,(now-start-400)/650));
    cells.forEach((cell,i)=>{const r=rows[i];cell.textContent=numberText(r.before+(t===1?r.change:Math.round(r.change*(1-(1-t)**3)/100)*100));});
    if(t<1)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
const roundCue=$('round-announcement');
const ROUND_CUE_MS=2300, DECLARATION_MS=500;
let winDecision=null, guestWinToken=null, roundCueWait=null, winGeneration=0;
function clearRoundCue(showResult){
  const wait=roundCueWait;roundCueWait=null;
  roundCue.hidden=true;
  roundCue.classList.remove('score-transfer','round-start-cue');
  roundCue.setAttribute('aria-live','polite');
  roundCue.replaceChildren();
  if(wait){clearTimeout(wait.timer);wait.resolve(showResult);}
}
// The opening announcement is visual only. The host waits for it before
// acknowledging the deal; guests clear it as soon as a legal decision arrives.
function announceRoundStart(view){
  if(!view?.round||!['東','南','西','北'].some(w=>view.round.startsWith(w)))return Promise.resolve();
  clearRoundCue(false);
  const panel=create('div','round-start-panel');
  panel.append(create('strong','round-start-title',view.round));
  if(Number.isSafeInteger(view.honba)&&view.honba>0)
    panel.append(create('small','round-start-honba',view.honba+'本場'));
  roundCue.classList.add('round-start-cue');
  roundCue.dataset.result='start';roundCue.replaceChildren(panel);roundCue.hidden=false;
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?800:1250;
  return new Promise(resolve=>{
    roundCueWait={kind:'start',resolve,timer:setTimeout(()=>clearRoundCue(true),duration)};
  });
}
function layDownHands(result,viewer){
  const root=$('board').querySelector('.board');
  if(!root)return;
  clearTimeout(rackGapTimer);
  const frame=spatialFrames.get(root);
  const start=performance.now()+120;
  for(const {id,settlement:s} of result.rows){
    if(!s?.faces.length)continue;
    const seat=(id-viewer+4)%4;
    const line=root.querySelector(seat?'.table-seat-'+seat+' .rack-concealed':'.own .hand');
    if(!line)continue;
    const pieces=s.hit?[...s.faces,s.hit]:s.faces;
    const melds=line.querySelector('.own-meld-line');
    line.replaceChildren(...pieces.map((p,i)=>{
      const hit=i===s.faces.length;
      const face=tile(p,{cls:hit?'drawn winning-face':''});
      face.style.setProperty('--fall-delay',(120+i*9)+'ms');
      return face;
    }));
    if(melds)line.append(melds);
    line.classList.remove('hand-with-charts');
    line.classList.add('lay-down');
    if(seat&&frame){
      frame.seats[seat].drawn=!!s.hit;
      frame.seats[seat].rack=pieces.map((p,i)=>({art:tileArt(p),latest:i===s.faces.length,
        fallAt:rackMotion.matches?start+i*9:undefined}));
    }
  }
}
function paintWaits(result,viewer){
  const list=$('win-waits');
  list.replaceChildren();
  list.hidden=!result.rows.some(row=>row.settlement);
  if(list.hidden)return;
  list.append(create('h3','','各家の待ち牌'));
  result.rows.forEach(({name,id,settlement:s},i)=>{
    const line=create('div','wait-row'+(viewer===id?' wait-self':''));
    const label=create('b','',W[i]+' '+(name||'選手'));
    label.title=label.textContent;
    const faces=create('div','wait-faces');
    if(!s?.waits.length)faces.append(create('small','',s?'ノーテン':'判定なし'));
    else{
      for(const p of s.waits){
        const hit=s.hit&&tileFamily(s.hit)===tileFamily(p);
        faces.append(tile(hit?s.hit:p,{cls:hit?'winning-face':'',annotation:hit?'和了牌':''}));
      }
      if(s.hit)faces.append(create('strong','',result.from==null?'ツモ':'ロン'));
      if(s.furiten)faces.append(create('small','wait-warning','フリテン'));
    }
    line.append(label,faces);list.append(line);
  });
  list.append(create('p','micro','手牌の形で判定。役の有無・残り枚数は含みません。'));
}
function announceRound(title,kind,result,viewer){
  resetRoundOptions();stopOwnReflow();clearSeatDeclarations();analysisOpen=false;tab(false);scrollSurface();
  points.close();if(kind!=='draw')sound(kind);
  layDownHands(result,viewer);
  roundCue.dataset.result=kind;roundCue.hidden=false;
  roundCue.replaceChildren(create('span','',title));
  if(document.documentElement.dataset.layout!=='wide')
    roundCue.scrollIntoView({block:'nearest'});
  return new Promise(resolve=>{
    roundCueWait={resolve,timer:setTimeout(()=>clearRoundCue(true),ROUND_CUE_MS)};
  });
}
// Keep the engine paused until the table-side settlement is complete.
function showScoreTransfer(result,viewer,waiting){
  const rows=transferSeats(result,viewer),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  roundCue.classList.add('score-transfer');
  roundCue.dataset.result='transfer';
  roundCue.setAttribute('aria-live','off');
  const grid=create('div','transfer-grid'),center=create('div','transfer-center');
  const heading=create('strong','',rows.some(r=>r.change)?'点数移動':'点数移動なし');
  const phase=create('small','transfer-phase','精算中');
  center.append(heading,phase);
  const net=rows.reduce((n,r)=>n+r.change,0);
  if(net>0&&result.kind!=='draw'&&result.sticks)
    center.append(create('small','transfer-pool','供託 '+scoreChange(net)));
  grid.append(center);
  const cells=rows.map(row=>{
    const card=create('div','transfer-seat'),label=create('div','transfer-label');
    card.dataset.seat=row.seat;
    card.dataset.change=row.change>0?'gain':row.change<0?'loss':'even';
    label.append(create('b','',row.wind),create('small','transfer-name',row.name||(row.seat===0?'あなた':'選手')));
    const score=create('strong','transfer-score',numberText(reduced?row.after:row.before));
    const change=create('div','transfer-delta',scoreChange(row.change));
    card.append(label,score,change);
    grid.append(card);
    return score;
  });
  roundCue.replaceChildren(grid);roundCue.hidden=false;
  if(document.documentElement.dataset.layout!=='wide')roundCue.scrollIntoView({block:'nearest'});
  return new Promise(resolve=>{
    const wait={resolve,timer:null};
    roundCueWait=wait;
    const start=performance.now();
    function paint(progress){
      const top=$('mobile-scores');
      cells.forEach((cell,i)=>{
        const row=rows[i],value=numberText(transferScore(row,progress));
        cell.textContent=value;
        const label=$('board').querySelector('.hub-bearing-'+row.seat+' .seat-score');
        if(label)label.textContent=value;
        const compact=top.children[row.seat+2];
        if(compact)compact.textContent=row.wind+' '+value;
      });
    }
    function frame(now){
      if(roundCueWait!==wait||wait.complete)return;
      const progress=Math.max(0,Math.min(1,(now-start-300)/850));
      paint(progress);
      if(progress<1)requestAnimationFrame(frame);
      else phase.textContent='精算後';
    }
    if(!reduced)requestAnimationFrame(frame);
    else{paint(1);phase.textContent='精算後';}
    wait.timer=setTimeout(()=>{
      if(roundCueWait!==wait)return;
      wait.complete=true;paint(1);
      // Only the visible score labels change. The engine applies its own settlement.
      if(waiting){phase.textContent='ほかの人の確認待ち';resolve(true);}
      else clearRoundCue(true);
    },reduced?1100:2100);
  });
}
function dismissWin(){
  ++winGeneration;clearRoundCue(false);
  const active=winDecision;winDecision=null;
  if($('win-dialog').open)$('win-dialog').close();
  active?.(false);guestWinToken=null;
}
async function showWinCard(r,viewer,{waiting=false}={}){
  dismissWin();
  const generation=winGeneration;
  const draw=r.kind==='draw', kind=draw?'draw':r.from==null?'tsumo':'ron';
  const title=draw?'流局':r.from==null?'ツモ':'ロン';
  if(quit.open)await new Promise(resolve=>quit.addEventListener('close',resolve,{once:true}));
  if(generation!==winGeneration||!await announceRound(title,kind,r,viewer)||generation!==winGeneration)return false;
  const dialog=$('win-dialog'), next=$('win-next'), who=$('win-who'),hand=$('win-hand');
  const nameAt=wind=>r.rows[wind].name||(r.rows[wind].id===viewer?'あなた':'友人');
  const winner=r.rows[r.winner];
  dialog.dataset.result=kind;
  $('win-title').textContent=title;
  $('win-before').textContent=draw?'流局前':'和了前';
  $('win-after').textContent=draw?'流局後':'和了後';
  $('win-details').setAttribute('aria-label',draw?'流局内容':'和了内容');
  for(const id of ['win-hand','win-yaku','win-indicators'])$(id).hidden=draw;
  $('win-round').textContent=r.round+(r.honba?' · '+r.honba+'本場':'')+(r.sticks?' · 供託 '+r.sticks+'本':'');
  who.replaceChildren(document.createTextNode(draw?(r.reason&&r.reason!=='流局'?r.reason:''):W[r.winner]+'家 '+nameAt(r.winner)));
  if(!draw&&r.from!=null)who.append(create('span','win-payer',' ← '+W[r.from]+'家 '+nameAt(r.from)));
  hand.replaceChildren();
  if(r.hand){
    const h=handParts(Majiang.Shoupai.fromString(r.hand)), d=doraIndicators([...r.dora,...r.ura]);
    const closed=create('span','win-closed');
    for(const p of h.tiles)closed.append(tile(p,{dora:doraForTile(p,d)}));
    if(h.draw)closed.append(tile(h.draw,{cls:'win-drawn',dora:doraForTile(h.draw,d)}));
    if(closed.childElementCount)hand.append(closed);
    if(h.melds.length){
      const melds=create('span','win-melds');addMelds(melds,h.melds,d);hand.append(melds);
    }
  }
  $('win-yaku').replaceChildren(...(r.yaku??[]).map((y,i)=>{
    const li=create('li','');li.style.setProperty('--reveal',Math.min(i,5)*60+'ms');li.append(create('span','',y.name),create('small','',typeof y.han==='string'?
      (y.han.length===1?'役満':y.han.length+'倍役満'):y.han+'翻'));return li;
  }));
  $('win-total').replaceChildren();
  $('win-indicators').replaceChildren();
  if(!draw){
    const label=limitName(r);
    $('win-total').replaceChildren(create('span','',[r.fu?r.fu+'符':'',r.han?r.han+'翻':'',label].filter(Boolean).join(' ')),
      create('strong','',scoreChange(winner.change)+'点'));
    if(winner.change!==r.base)$('win-total').append(create('small','micro','和了点 '+r.base.toLocaleString('ja-JP')+'点＋本場・供託'));
    for(const [label,arr] of [['ドラ表示',r.dora],['裏ドラ表示',r.ura]]){
      if(!arr.length)continue;
      const div=create('div','');div.append(create('small','',label),...arr.map(p=>tile(p)));$('win-indicators').append(div);
    }
  }else $('win-total').textContent=r.rows.some(row=>row.change!==0)?'点数移動':'点数移動なし';
  paintWaits(r,viewer);
  $('win-scores').replaceChildren(...r.rows.map((row,i)=>{
    const tr=create('tr',row.id===viewer?'win-you':'');const th=create('th','',W[i]+' '+nameAt(i));th.scope='row';
    tr.append(th,create('td','',row.before.toLocaleString('ja-JP')),
      create('td',row.change>0?'win-positive':row.change<0?'win-negative':'win-zero',scoreChange(row.change)),
      create('td','',(row.before+row.change).toLocaleString('ja-JP')));
    return tr;
  }));
  next.textContent='点数移動へ';next.disabled=false;$('win-wait').hidden=true;
  dialog.showModal();animateScores(r.rows);$('win-content').scrollTop=0;next.focus({preventScroll:true});
  return new Promise(resolve=>{
    winDecision=resolve;
    next.onclick=()=>{
      if(!winDecision)return;
      winDecision=null;
      dialog.close();
      void showScoreTransfer(r,viewer,waiting).then(resolve);
    };
  });
}
$('win-dialog').addEventListener('cancel',e=>e.preventDefault());
$('win-dialog').addEventListener('close',()=>{
  // Closing programmatically ends the pending decision. Ignore an earlier close
  // event if the next winning hand already opened a new card (double ron).
  if(!$('win-dialog').open&&winDecision){const done=winDecision;winDecision=null;done(false);}
});
const seatDeclarations=new Map();
function clearSeatDeclarations(){
  seatDeclarations.clear();renderSeatDeclarations();
}
function showSeatDeclaration(input){
  const cue=publicDeclaration(input);
  if(!cue)return;
  sound(cue.kind);
  const entry={...cue,shownAt:performance.now(),duration:cue.kind==='riichi'?850:DECLARATION_MS};
  seatDeclarations.set(cue.seat,entry);
  renderSeatDeclarations();
  setTimeout(()=>{
    if(seatDeclarations.get(cue.seat)===entry){
      seatDeclarations.delete(cue.seat);renderSeatDeclarations();
    }
  },entry.duration);
}
function renderSeatDeclarations(){
  const live=$('board');
  if(!live)return;
  live.querySelectorAll('.seat-declaration').forEach(el=>el.remove());
  if(roundCueWait||$('win-dialog').open||$('live').hidden)return;
  for(const cue of seatDeclarations.values()){
    const elapsed=Math.max(0,performance.now()-cue.shownAt);
    if(elapsed>=cue.duration)continue;
    const center=cue.kind==='riichi';
    const at=live.querySelector(center?'.stage':cue.seat===0?'.own .hand':'.table-seat-'+cue.seat+' .opponent-rack');
    if(!at)continue;
    const mark=create('span','seat-declaration'+(center?' table-riichi-cue':''),center?['あなた','下家','対面','上家'][cue.seat]+'　立直':declarationLabel(cue.kind));
    mark.dataset.kind=cue.kind;
    mark.style.setProperty('--declaration-duration',cue.duration+'ms');
    mark.style.setProperty('--declaration-delay',(-elapsed)+'ms');
    mark.style.setProperty('--declaration-upright',(center?0:-SEAT_ROTATIONS[cue.seat])+'deg');
    at.append(mark);
    if(center)continue;
    // A large label at either side stays centered unless it would clip the edge.
    const surface=live.querySelector('.board')?.getBoundingClientRect();
    if(surface){
      const box=mark.getBoundingClientRect(), inset=4;
      const dx=Math.max(0,surface.left+inset-box.left)+Math.min(0,surface.right-inset-box.right);
      const dy=Math.max(0,surface.top+inset-box.top)+Math.min(0,surface.bottom-inset-box.bottom);
      if(dx||dy){
        const local=discardOffset(dx,dy,document.documentElement.dataset.rotated==='true');
        const a=-SEAT_ROTATIONS[cue.seat]*Math.PI/180;
        const c=Math.cos(a),s=Math.sin(a);
        mark.style.translate=(local.x*c-local.y*s)+'px '+(local.x*s+local.y*c)+'px';
      }
    }
  }
}
const RACK_GAP=Symbol('discard slot');
let rackGapTimer=null;
const rackMotion=matchMedia('(prefers-reduced-motion: no-preference)');
rackMotion.addEventListener?.('change',()=>paintLiveOpponents());
function rackSlots(tiles,gap,now=performance.now()){
  if(!Number.isSafeInteger(gap?.index)||!Number.isSafeInteger(gap?.size)||
    gap.index<0||gap.index>=gap.size||gap.size>14||!Number.isFinite(gap.expiresAt)||gapEnd(gap,rackMotion.matches)<=now)return tiles;
  const slots=[...tiles];slots.splice(Math.min(gap.index,slots.length),0,RACK_GAP);
  return slots;
}
function scheduleRackGapExpiry(s){
  clearTimeout(rackGapTimer);rackGapTimer=null;
  const now=performance.now();
  const expiry=Math.min(...(s?.opponents??[]).flatMap(op=>[op?.discardGap?.slidesAt,gapEnd(op?.discardGap,rackMotion.matches)])
    .filter(t=>Number.isFinite(t)&&t>now));
  if(Number.isFinite(expiry))rackGapTimer=setTimeout(()=>paintLiveOpponents(),Math.ceil(expiry-now)+2);
}
const lastDiscards=new WeakMap();
function trackDiscard(model,event){
  if(!event||event.fulou){lastDiscards.delete(model);return;}
  if(event.dapai){
    recordDiscard(model.he,event.dapai);
    const {l}=event.dapai;
    lastDiscards.set(model,{wind:l,index:model.he[l]._pai.length-1});
  }
}
function latestRiverTile(s,seat,index,tile){
  return s.lastDiscard?.seat===seat&&s.lastDiscard?.index===index&&!/[-+=]/.test(tile);
}
let dealRound,dealAt;
function cacheSpatialFrame(root,s,show,view){
  if(root.id==='board'){
    const key=[current?.id,s.round,s.honba].join('/');
    if(dealRound!==key){
      dealRound=key;
      dealAt=s.wall>=69&&rackMotion.matches&&tilt?performance.now():null;
    }
  }
  const doras=doraIndicators(s.dora);
  const face=p=>({art:tileArt(p),glow:Boolean(doraForTile(p,doras))});
  spatialFrames.set(root,{dealAt:root.id==='board'&&rackMotion.matches?dealAt:null,indicators:s.dora.map(tileArt),seats:s.seats.map((seat,i)=>{
    const op=s.opponents?.[i-1];
    const rack=i?opponentRack(op,{show,view,publicMelds:seat.melds}):null;
    const gap=show&&view==='opening'?null:op?.discardGap;
    const melds=(seat.melds??[]).map(m=>{
      const parts=layoutMeld(meldParts(m)), closed=parts.length===4&&parts.every(p=>!p.from);
      return parts.map((piece,j)=>({...(closed&&(j===0||j===3)?face(null):face(piece.p)),side:Boolean(piece.from)}));
    });
    return {riichi:seat.riichi,melds,
      river:seat.river.map((p,j)=>({...face(p),fromHand:!p.includes('_'),family:tileFamily(p),side:p.includes('*'),called:/[-+=]/.test(p),latest:latestRiverTile(s,i,j,p)})),
      rack:rack?[...rackSlots(rack.tiles,gap).map(p=>p===RACK_GAP?{gap:true,expiresAt:gapEnd(gap,rackMotion.matches),slidesAt:rackMotion.matches?gap.slidesAt:undefined}:face(p)),...(rack.draw?[face(rack.draw.face)]:[])]:[],
      drawn:Boolean(rack?.draw)};
  })});
}
function paintRacks(root,s,show,view){
  const racks=root.querySelectorAll('.opponent-rack'),doras=doraIndicators(s.dora);
  for(const [n,rack] of racks.entries()){
    const p=s.seats[n+1], op=s.opponents?.[n], choices=opponentRack(op,{show,view,publicMelds:p.melds});
    rack.replaceChildren();
    rack.setAttribute('aria-label',p.wind+'家の手牌');
    const tiles=create('div','rack-concealed');
    const gap=show&&view==='opening'?null:op?.discardGap, now=performance.now();
    for(const x of rackSlots(choices.tiles,gap,now)){
      const el=x===RACK_GAP?create('span','tile rack-gap'):x===null?tileBack():tile(x,{dora:doraForTile(x,doras)});
      if(x===RACK_GAP){
        el.setAttribute('aria-hidden','true');
        if(rackMotion.matches&&Number.isFinite(gap.slidesAt)){
          el.classList.add('rack-gap-slide');
          el.style.setProperty('--rack-slide-delay',(gap.slidesAt-now)+'ms');
          el.style.setProperty('--rack-slide-duration',(gap.expiresAt-gap.slidesAt)+'ms');
        }
      }
      tiles.append(el);
    }
    if(choices.draw)tiles.append(choices.draw.face===null?tileBack('drawn'):tile(choices.draw.face,{cls:'drawn',dora:doraForTile(choices.draw.face,doras)}));
    rack.append(tiles);

  }
}
let outgoing=null;
function advanceDiscard(player,index){
  if(!rackMotion.matches||review||statsOpen||document.documentElement.dataset.screen==='analysis')return;
  const root=$('board').querySelector('.board');
  const seat=latestSnapshot?.seats?.findIndex(p=>p.playerId===player);
  if(!root||!(seat>=0)||!Number.isInteger(index)||index<0||index>13)return;
  let el;
  if(seat===0){
    const slot=outgoing?.slot??index;
    el=handDomTiles(root)[slot];
  }else{
    if(!playingFriends&&$('live-reveal').checked&&$('live-hand-view').value==='opening')return;
    const rack=root.querySelector('.table-seat-'+seat+' .rack-concealed');
    el=rack?.children[index];
    const item=spatialFrames.get(root)?.seats[seat]?.rack[index];
    if(item){
      item.advanceAt=performance.now();
      root.dataset.advance=String(item.advanceAt);
    }
  }
  if(!el?.animate)return;
  const raised=seat===0&&outgoing?.raised;
  el.style.zIndex='3';
  el.animate([{translate:raised?'0 -9px':'0 0'},{translate:seat?'0 -52%':'0 -48%',offset:.8},{translate:seat?'0 -52%':'0 -48%'}],
    {duration:ADVANCE_MS,easing:'ease-out',fill:'forwards'});
}
const HOLD_REFLOW=270, SLIDE_REFLOW=175;
let ownReflow=null;
function stopOwnReflow(){
  if(!ownReflow)return;
  cancelAnimationFrame(ownReflow.frame);
  ownReflow.layer.remove();ownReflow=null;
  $('board').removeAttribute('data-hand-reflow');
}
function localTileBox(el,container,rotated){
  const a=el.getBoundingClientRect(),b=container.getBoundingClientRect();
  if(rotated)return {x:a.top-b.top,y:b.right-a.right,w:a.height,h:a.width};
  return {x:a.left-b.left,y:a.top-b.top,w:a.width,h:a.height};
}
function handDomTiles(root){
  return [...root.querySelectorAll('.own .hand > .tile,.own .hand > .hand-chart-slot > .tile')];
}
function positionGhost(el,box){
  el.style.left=box.x+'px';el.style.top=box.y+'px';
  el.style.width=box.w+'px';el.style.height=box.h+'px';
}
function startOwnReflow(p,a,preferred){
  stopOwnReflow();
  const items=handDiscardPlan(p.snapshot?.hand,a,preferred);
  const surface=$('board').querySelector('.board');
  if(!items?.length||!surface||document.documentElement.dataset.screen==='analysis')return;
  const nodes=handDomTiles(surface),expected=p.snapshot.hand.tiles.length+Number(Boolean(p.snapshot.hand.draw));
  if(nodes.length!==expected||nodes.some(x=>!x.offsetWidth))return;
  const rotated=document.documentElement.dataset.rotated==='true';
  const layer=create('div','hand-reflow');layer.setAttribute('aria-hidden','true');
  surface.append(layer);
  const doras=doraIndicators(p.snapshot.dora);
  const origin=items.map(({face,index})=>{
    const ghost=tile(face,{dora:doraForTile(face,doras)});
    const box=localTileBox(nodes[index],layer,rotated);
    positionGhost(ghost,box);layer.append(ghost);
    return {ghost,box};
  });
  const active={items,origin,layer,rotated,target:null,start:performance.now(),movingAt:null,frame:0};
  ownReflow=active;$('board').setAttribute('data-hand-reflow','');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawFrame(now){
    if(ownReflow!==active)return;
    if(now-active.start>880||rotated!==(document.documentElement.dataset.rotated==='true')||
      roundCueWait||$('win-dialog').open){stopOwnReflow();return;}
    if(active.target&&now-active.start>=HOLD_REFLOW){
      if(reduce){stopOwnReflow();return;}
      active.movingAt??=now;
      const part=Math.min(1,(now-active.movingAt)/SLIDE_REFLOW),ease=1-(1-part)**3;
      if(part===1){stopOwnReflow();return;}
      for(const [i,{ghost,box}] of active.origin.entries()){
        const next=active.target[i],mix=k=>box[k]+(next[k]-box[k])*ease;
        positionGhost(ghost,{x:mix('x'),y:mix('y'),w:mix('w'),h:mix('h')});
      }
    }
    active.frame=requestAnimationFrame(drawFrame);
  }
  active.frame=requestAnimationFrame(drawFrame);
}
function updateOwnReflow(root,s,opts){
  const r=ownReflow;
  if(!r)return;
  if(!root||!s||opts.length||document.documentElement.dataset.screen==='analysis'||
    r.rotated!==(document.documentElement.dataset.rotated==='true')){
    stopOwnReflow();return;
  }
  if(r.layer.parentElement!==root)root.append(r.layer);
  if(r.movingAt!=null||s.hand.draw)return;
  const indices=handReflowTargets(r.items,s.hand.tiles),nodes=handDomTiles(root);
  if(indices&&nodes.length===s.hand.tiles.length)
    r.target=indices.map(i=>localTileBox(nodes[i],r.layer,r.rotated));
}
function setBoardRoot(el,root=null){
  if(el!==$('board')){el.replaceChildren(...(root?[root]:[]));return;}
  // Leave the announcement mounted when a view option re-renders the table.
  for(const child of [...el.children])if(child!==roundCue)child.remove();
  if(root)el.insertBefore(root,roundCue);else stopOwnReflow();
}
let armedDiscard=null;
const quickDiscardAllowed=legal=>$('quick-discard').checked&&!riichi&&!legal.some(x=>x.kind==='hora');
const tileFamily=p=>safeP(p)?p[0]+classOf(p):'';
function markDiscards(){
  const root=$('board').querySelector('.board');
  if(!root)return;
  const family=root.querySelector('.hand .discard-armed')?.dataset.family||'';
  root.dataset.selectedFamily=family;
  showWaits(root);
  for(const tile of root.querySelectorAll('.river .tile')){
    tile.classList.toggle('same-discard',!!family&&tile.dataset.family===family);
  }
  if(!family)$('selected-tile').textContent='';
}
$('board').addEventListener('click',e=>{
  if(!e.target.closest('.stage')||e.target.closest('button')||previewTouch)return;
  armedDiscard=null;previewKey=null;
  for(const el of $('board').querySelectorAll('.hand .discard-armed')){
    el.classList.remove('discard-armed');el.setAttribute('aria-pressed','false');
  }
  markDiscards();
});
function discardButton(el,a,slot,turn){
  const key=JSON.stringify([slot,a.key]);
  const valid=()=>el.isConnected&&turn&&pending===turn&&turn.legal.some(x=>x.key===a.key);
  const selected=()=>armedDiscard?.turn===turn&&armedDiscard.key===key;
  const paint=(button,on)=>{
    button.classList.toggle('discard-armed',on);
    if(on)$('selected-tile').textContent=(riichi?'立直 · ':'')+button.dataset.tileName+' を選択中　再タップで打牌';
    button.setAttribute('aria-pressed',String(on));
  };
  const confirm=()=>{
    if(valid())choose(a,slot);
  };
  el.dataset.discard=a.p;
  el.dataset.tileName=tileName(a.p);
  el.classList.add('discard-gesture');paint(el,selected());
  let gesture=null,suppressClick=false;
  const rotated=()=>document.documentElement.dataset.rotated==='true';
  const resetGesture=()=>{
    gesture=null;el.classList.remove('discard-drag');
    el.style.removeProperty('--drag-x');el.style.removeProperty('--drag-y');
  };
  el.onclick=()=>{
    if(suppressClick){suppressClick=false;return;}
    if(!valid())return;
    if(selected()||quickDiscardAllowed(turn.legal)){confirm();return;}
    armedDiscard={turn,key};
    for(const button of el.closest('.hand').querySelectorAll('.discard-gesture'))paint(button,button===el);
    markDiscards();
  };
  el.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    if(e.repeat)e.preventDefault();else suppressClick=false;
  });
  el.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!valid())return;
    suppressClick=false;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{
    if(e.pointerId!==gesture?.id)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    const travel=Math.hypot(dx,dy);
    gesture.moved ||= travel>=10;
    if(travel>=3||el.classList.contains('discard-drag')){
      const offset=discardOffset(dx,dy,rotated());
      el.style.setProperty('--drag-x',offset.x+'px');
      el.style.setProperty('--drag-y',(offset.y-(selected()?5:0))+'px');
      el.classList.add('discard-drag');
    }
  });
  el.addEventListener('pointerup',e=>{
    if(e.pointerId!==gesture?.id)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    suppressClick=gesture.moved||Math.hypot(dx,dy)>=10;
    resetGesture();
    if(discardSwipe(dx,dy,{rotated:rotated()})){e.preventDefault();confirm();}
  });
  el.addEventListener('pointercancel',e=>{if(e.pointerId===gesture?.id){suppressClick=true;resetGesture();}});
  el.addEventListener('lostpointercapture',e=>{if(e.pointerId===gesture?.id){suppressClick=true;resetGesture();}});
}
let previewKey=null,previewTouch=null,suppressPreviewClick=false;
function previewTileByKey(key){
  return [...$('board').querySelectorAll('[data-preview-key]')].find(x=>x.dataset.previewKey===key);
}
function paintPreviewButton(el,key){
  el.classList.toggle('discard-armed',previewKey===key);
  el.setAttribute('aria-pressed',String(previewKey===key));
  if(previewTouch?.key===key&&previewTouch.dragging){
    el.classList.add('discard-drag');
    const d=discardOffset(previewTouch.dx,previewTouch.dy,document.documentElement.dataset.rotated==='true');
    el.style.setProperty('--drag-x',d.x+'px');
    el.style.setProperty('--drag-y',(d.y-(previewKey===key?5:0))+'px');
  }else{
    el.classList.remove('discard-drag');
    el.style.removeProperty('--drag-x');el.style.removeProperty('--drag-y');
  }
}
function previewButton(el,key){
  el.dataset.previewKey=key;el.classList.add('discard-gesture');
  const description=el.getAttribute('aria-description');
  el.setAttribute('aria-description',(description?description+'。':'')+'確認用。自分の手番だけ打牌できます。');
  paintPreviewButton(el,key);
  el.onclick=()=>{
    if(!el.isConnected||(!game&&!guestMatch)||roundCueWait||$('win-dialog').open)return;
    previewKey=previewKey===key?null:key;
    for(const b of el.closest('.hand').querySelectorAll('[data-preview-key]'))paintPreviewButton(b,b.dataset.previewKey);
    markDiscards();
  };
  el.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||roundCueWait||$('win-dialog').open)return;
    previewTouch={id:e.pointerId,key,x:e.clientX,y:e.clientY,dx:0,dy:0,dragging:false};
  });
}
document.addEventListener('pointerdown',()=>{suppressPreviewClick=false;},true);
document.addEventListener('pointermove',e=>{
  const t=previewTouch;if(t?.id!==e.pointerId)return;
  t.dx=e.clientX-t.x;t.dy=e.clientY-t.y;
  t.dragging ||= Math.hypot(t.dx,t.dy)>=3;
  const el=previewTileByKey(t.key);
  if(el)paintPreviewButton(el,t.key);
},true);
for(const name of ['pointerup','pointercancel'])document.addEventListener(name,e=>{
  const t=previewTouch;if(t?.id!==e.pointerId)return;
  suppressPreviewClick=t.dragging||name==='pointercancel';
  previewTouch=null;
  const el=previewTileByKey(t.key);
  if(el)paintPreviewButton(el,t.key);
},true);
document.addEventListener('click',e=>{
  if(suppressPreviewClick&&e.detail!==0&&e.target.closest?.('#board .own .hand .tile')){
    suppressPreviewClick=false;e.preventDefault();e.stopPropagation();
  }
},true);
function alignHandActions(){
  const own=handDock.closest('.own'), hand=own?.querySelector('.hand');
  const last=hand&&[...hand.children].findLast(el=>el.matches('.tile,.hand-chart-slot'));
  if(!last||!own.clientWidth)return;
  // Layout coordinates ignore the app's simulated 90-degree rotation and
  // ignore tile lift/drag transforms, which must not move the action buttons.
  const end=hand.offsetLeft+last.offsetLeft+last.offsetWidth;
  own.style.setProperty('--hand-actions-end',Math.max(3,own.clientWidth-end)+'px');
}
const handActionsObserver=typeof ResizeObserver==='function'?new ResizeObserver(alignHandActions):null;
window.addEventListener('resize',alignHandActions,{passive:true});
function board(el,s,opts=[],display={}){
  if(!s){if(el===$('board'))handActionsObserver?.disconnect();setBoardRoot(el);return;}
  const root=create('div','board'),table=create('div','table'),doras=doraIndicators(s.dora);
  if(el===$('board')){
    const scores=$('mobile-scores');
    const round=create('span','wide-round',s.round+' · 残り'+s.wall);
    const indicators=create('span','wide-indicators');
    indicators.setAttribute('aria-label','ドラ表示牌');
    for(const p of s.dora)indicators.append(tile(p));
    scores.replaceChildren(round,indicators,...s.seats.map((seat,i)=>{
      const item=create('span',i?'':'my-score',seat.wind+' '+seat.score.toLocaleString('ja-JP'));
      if(seat.active)item.setAttribute('aria-current','true');
      return item;
    }));
  }
  const center=create('div','center center-hub');center.setAttribute('aria-label','局・席順と持ち点');
  for(let n=0;n<4;n++){
    const p=s.seats[n], seat=create('section','table-seat table-seat-'+n), header=create('div','seathead'+(p.active?' seat-active':''));
    if(p.active)header.setAttribute('aria-current','true');
    seat.style.setProperty('--seat-rotation',SEAT_ROTATIONS[n]+'deg');
    const label=p.name||(n===0?'あなた':cpuSeatLabel(p.cpu,p.playerId??n));
    const nameClass='seat-name'+(/^Miai (?:[1-3]|[ABCH][1-3]?)$/.test(label)?' seat-name-miai':'');
    const start=isStartingSeat(p,s.round);
    header.setAttribute('aria-label',p.wind+'家 '+label+' '+p.score.toLocaleString('ja-JP')+'点'+(start?' 起家':'')+(p.riichi?' 立直':''));
    header.title=label;
    const wind=create('b','seat-wind',p.wind);
    if(start){wind.dataset.starter='true';wind.title='起家（東1局の親）';}
    if(p.riichi)wind.dataset.riichi='true';
    const identity=create('span','seat-identity');
    identity.append(create('span',nameClass,label),create('span','seat-score',p.score.toLocaleString('ja-JP')));
    header.append(wind,identity);
    const river=create('div','river'+(p.river.length>24?' river-dense':''));
    river.style.setProperty('--river-rows',Math.max(2,Math.ceil(p.river.length/6)));
    const reachIndex=p.river.findIndex(p=>p.includes('*'));
    if(reachIndex!==-1){
      const col=reachIndex%6;
      river.style.setProperty('--landscape-river-columns',Array.from({length:6},(_,i)=>
        i===col?'var(--landscape-riichi-width)':'var(--river-tile-width)').join(' '));
    }

    river.setAttribute('aria-label',p.wind+'家の捨て牌');
    for(const [i,d] of p.river.entries()){
      const reach=d.includes('*');
      const cell=create('span','river-cell'+(reach?' reach-cell':''));
      const face=tile(d,{cls:(reach?'reach ':'')+(/[-+=]/.test(d)?'called':''),dora:doraForTile(d,doras)});
      const origin=d.includes('_')?'ツモ切り':'手出し';
      face.title=tileName(d)+' · '+origin;
      face.querySelector('img').alt+='（'+origin+'）';
      face.append(create('i',d.includes('_')?'draw-mark':'hand-mark'));
      if(latestRiverTile(s,n,i,d)){
        face.classList.add('latest-discard');
        const img=face.querySelector('img');if(img)img.alt+='（直前の捨て牌）';
      }
      face.dataset.family=tileFamily(d);
      cell.append(face);
      river.append(cell);
    }
    const bearing=create('div','hub-bearing hub-bearing-'+n);
    bearing.style.setProperty('--seat-rotation',SEAT_ROTATIONS[n]+'deg');
    bearing.append(header);center.append(bearing);
    seat.append(river);
    const melds=p.melds??[], rail=create('div','seat-rack-line');
    if(n!==0)rail.append(create('div','opponent-rack'));
    if(melds.length){
      const corner=create('div','corner-melds');corner.dataset.count=String(melds.length);rail.style.setProperty('--calls',melds.length);
      corner.setAttribute('aria-label',p.wind+'家の副露');addMelds(corner,melds,doras);rail.append(corner);
    }
    seat.append(rail);
    table.append(seat);
  }
  const centerInfo=create('div','center-hub-info');
  const counters=create('span','center-counters');
  counters.append(create('span','',s.honba+'本場'),create('span','','供託'+s.sticks));
  center.append(centerInfo);
  const zoom=create('button','score-zoom');
  zoom.type='button';zoom.setAttribute('aria-label','選手名と点数を拡大・縮小');
  zoom.setAttribute('aria-expanded','false');
  zoom.onclick=()=>zoom.setAttribute('aria-expanded',String(center.classList.toggle('scores-open')));
  if(el===$('board')){
    zoom.setAttribute('aria-label','点差・打牌速度・効果音の設定を開く');
    zoom.setAttribute('aria-haspopup','dialog');zoom.removeAttribute('aria-expanded');
    zoom.onclick=()=>{paintPoints(s);points.showModal();points.scrollTop=0;};
  }
  center.append(zoom);table.append(center);
  const info=create('section','round-info');info.setAttribute('aria-label','対局情報');
  const dora=create('div','dora');dora.setAttribute('aria-label','ドラ表示牌');for(const p of s.dora)dora.append(tile(p));
  const middleDora=create('div','dora center-dora');middleDora.setAttribute('aria-label','中央のドラ表示牌');
  for(const p of s.dora)middleDora.append(tile(p));
  centerInfo.append(create('b','',s.round),counters,middleDora,create('span','center-wall','残り '+s.wall));
  info.append(create('strong','mobile-round',s.round+'  残り'+s.wall),create('b','','ドラ表示牌'),dora,create('span','round-counters',s.honba+'本場 · 供託 '+s.sticks+'本'));
  paintRacks(table,s,display.show,display.view);
  cacheSpatialFrame(root,s,display.show,display.view);
  const own=create('div','own');
  const graph=display.graph,hand=create('div','hand'+(graph?' hand-with-charts':''));
  const previewable=el===$('board')&&Boolean(game||guestMatch)&&!opts.length&&
    !pending?.sent&&!roundCueWait&&!$('win-dialog').open;
  if(el===$('board')&&opts.length)previewKey=null;
  hand.setAttribute('aria-label','自分の手牌');
  if(graph)root.classList.add('has-hand-charts');
  function addOwnTile(p,cls=''){
    const a=opts.find(x=>x.p===p), analysis=graph?.tiles.get(p);
    const mark=graph?.best?.tile===p?graph.best:null;
    const annotation=analysis?[analysis.policy?'Miai推奨度 '+displayProbability(analysis.policy.prob):analysis.recommended?assistantLabel(display.assistant)+'の推奨打牌':'',
      ...analysis.danger.map(x=>x.label+' '+x.level)].filter(Boolean).join('、'):'';
    const dora=doraForTile(p,doras);
    const face=tile(p,{cls:graph?'':cls,click:a||previewable?()=>{}:null,mark,annotation,dora});
    if(dora){
      const sparkle=create('span','hand-dora-twinkle');sparkle.setAttribute('aria-hidden','true');
      // Keep the animation in phase when the board redraws between turns.
      sparkle.style.setProperty('--twinkle-phase',-(performance.now()%3200)+'ms');
      face.append(sparkle);
    }
    face.dataset.family=tileFamily(p);
    if(riichi&&opts.length&&!a&&el===$('board'))face.classList.add('reach-blocked');
    if(a)discardButton(face,a,hand.childElementCount,pending);
    else if(previewable)previewButton(face,JSON.stringify([hand.childElementCount,p]));
    hand.append(graph?chartTile(p,face,analysis,cls==='drawn'):face);
  }
  for(const p of s.hand.tiles)addOwnTile(p);
  if(s.hand.draw)addOwnTile(s.hand.draw+'_','drawn');
  const hadAutoFocus=display.controls&&(display.controls.contains(document.activeElement)||
    reachControl===document.activeElement)?document.activeElement:null;
  const ownMelds=s.seats[0].melds??[];
  if(ownMelds.length){
    const line=create('div','own-meld-line');
    line.setAttribute('aria-label','自分の副露');addMelds(line,ownMelds,doras);hand.append(line);
  }
  if(display.controls){
    display.controls.hidden=false;own.append(display.controls,clockView,handDock);
    own.style.setProperty('--hand-count',s.hand.tiles.length+Number(Boolean(s.hand.draw)));
    own.toggleAttribute('data-draw',Boolean(s.hand.draw));
  }
  if(display.publicOnly)hand.append(create('span','micro','手牌は非公開です'));
  own.append(hand);
  if(graph)own.append(graphLegend(display.assistant));
  const stage=create('div','stage');
  stage.append(table);
  if(display.controls){
    const waits=create('div','wait-strip');waits.hidden=true;waits.setAttribute('role','status');
    const locked=afterRiichi(s);
    waits.classList.toggle('riichi-waits',locked);
    const side=locked&&document.documentElement.dataset.screen==='table';
    (side?stage:own).append(waits);
  }
  root.append(info,stage,own);setBoardRoot(el,root);
  if(el===$('board')){
    handActionsObserver?.disconnect();
    if(display.controls){alignHandActions();handActionsObserver?.observe(own);}
    markDiscards();
    updateOwnReflow(root,s,opts);renderSeatDeclarations();scheduleRackGapExpiry(s);
  }
  if(hadAutoFocus)hadAutoFocus.focus({preventScroll:true});
}
let startHands=[], latestSnapshot=null, handOrder=[], autoTimer=null, opponentGaps=null;
const receiveOpponentGaps=opponentGapReceiver();
function liveRackOptions(){return {show:!playingFriends&&$('live-reveal').checked,view:$('live-hand-view').value};}
function paintLiveOpponents(){
  const {show,view}=liveRackOptions();
  $('live-hand-view').disabled=!show;
  if(latestSnapshot){
    const root=$('board').querySelector('.board');
    if(root){cacheSpatialFrame(root,latestSnapshot,show,view);paintRacks(root,latestSnapshot,show,view);renderSeatDeclarations();scheduleRackGapExpiry(latestSnapshot);}
  }
}
function maskedHands(board,maps){
  return maps.slice(1).map(l=>{
    const h=board.shoupai[l], count=13-h._fulou.length*3;
    const draw=typeof h._zimo==='string'&&(h._zimo==='_'||h._zimo.length===2);
    const afterCall=typeof h._zimo==='string'&&h._zimo.length>2;
    return {hand:{tiles:Array(Math.max(0,count+Number(afterCall))).fill(null),draw:draw?'_':null,melds:[...h._fulou]}};
  });
}
function snapshot(seat){
  const b=seat.model;if(!b.shan)return null;
  const i=seat._menfeng,maps=[0,1,2,3].map(d=>(i+d)%4);
  const hand=handParts(seat.shoupai);
  if(seat.seat===0){
    handOrder=auto.sort?hand.tiles:keepTileOrder(handOrder,hand.tiles);
    hand.tiles=[...handOrder];
  }
  // The network view's hand remains masked. Only the coarse public rack
  // location and a bounded lifetime travel to another device.
  const rest=playingFriends?maskedHands(b,maps):opponentHands(game?.model,startHands,i);
  const opponents=rest.map((op,n)=>{
    const discardGap=opponentGaps?.get(b.player_id[maps[n+1]],{wire:playingFriends&&seat.seat!==0});
    return discardGap?{...op,discardGap}:op;
  });
  const last=lastDiscards.get(b);
  return {ronBlocked:seat._neng_rong===false,lastDiscard:last?{seat:maps.indexOf(last.wind),index:last.index}:null,round:(W[b.zhuangfeng]||'東')+(b.jushu+1)+'局',honba:b.changbang,sticks:b.lizhibang,wall:b.shan.paishu,
    dora:[...b.shan.baopai],hand,
    opponents,
    seats:maps.map(l=>{const id=b.player_id[l];return {wind:W[l],playerId:id,starter:id===b.qijia,cpu:current?.cpus?.[id-1],
      active:b.lunban===l,name:game.model.player[id],score:b.defen[id],river:[...b.he[l]._pai],passed:passedTiles(b.he[l]),melds:[...b.shoupai[l]._fulou],riichi:b.shoupai[l].lizhi};})};
}
function persist(){
  try{localStorage.setItem(LS,JSON.stringify(library.slice(0,10)));}catch{status('端末の容量不足。JSONで保存してね。');}
}
function guideText(guide){
  if(guide.names.length)return guide.names.join('・');
  if(!guide.waits.length)return '手役はまだ絞れません';
  return guide.waits.some(w=>w.count)?'通常の役なし':'待ち牌はすべて見えています';
}
function paintOpponentRisk(detail,snapshot,p){
  const estimates=opponentRisk(snapshot,p);
  if(!estimates.length)return;
  const panel=create('details','decision-more future-panel');
  panel.append(create('summary','','他家の聴牌と打'+tileName(p)+'の放銃リスク（CPU参考値）'));
  const list=create('ul','advice-details');
  for(const {label,state,text} of estimates){
    const item=create('li','');
    item.append(create('strong','',label),document.createTextNode(state??''),create('br',''),document.createTextNode(text));
    list.append(item);
  }
  panel.append(list);
  detail.append(panel);
}

function paintGuide(detail,row,guide){
  const section=create('div','yaku-plan');
  section.append(create('b','',row.shanten?'狙える役（推測）':'待ち牌ごとの役'));
  const plans=create('ul','advice-details');
  for(const plan of guide.plans){
    const line=create('li','');
    line.append(create('strong','',plan.name),document.createTextNode(plan.why));
    plans.append(line);
  }
  if(plans.childElementCount)section.append(plans);
  if(guide.broken)section.append(create('p','yaku-warning',guide.broken));
  if(row.shanten&&!guide.plans.length)section.append(create('p','','手役はまだ絞れません。受け入れと他家の動きも確認しましょう。'));
  for(const w of guide.waits){
    const line=create('div','yaku-wait');
    const ron=row.furiten?'フリテン':w.ron.join('・')||'役なし';
    const tsumo=w.tsumo.join('・')||'役なし';
    const text=create('div','');
    if(w.count===0)text.textContent='残り0枚';
    else if(ron===tsumo)text.textContent='ロン・ツモ　'+ron;
    else text.append(create('span','', 'ロン　'+ron),create('span','','ツモ　'+tsumo));
    line.append(tile(w.p),text);section.append(line);
  }
  detail.append(section);
}
function paintDefense(detail,s,plan,row,rows,name){
  const {top,choices,targets}=plan;
  const ai=choices.find(c=>c.p.slice(0,2)===row?.p);
  const section=create('section','defense');
  section.append(create('div','def-targets',targets));
  const line=(choice,title)=>{
    const item=create('div','def-item'),caption=create('div','def-caption');
    caption.append(tile(choice.p),create('strong','',title+'　打'+tileName(choice.p)));
    item.append(caption);
    for(const r of choice.risks){
      const p=create('p','');
      p.append(create('b','',r.label+(r.score>0?'・危険度'+r.level:'')+'　'),document.createTextNode(r.why));
      p.dataset.risk=r.score===0?'safe':r.level==='高め'?'high':'other';
      item.append(p);
    }
    return item;
  };
  section.append(line(top,ai===top?'守備候補・AIと一致':'守備優先なら'));
  if(!plan.hasCommon)section.append(create('p','def-caution','対象者全員に通ると判断できる牌はありません。候補にも放銃の可能性があります。'));
  const safeRow=rows.find(x=>x.p===top.p.slice(0,2))??analyzeDiscards(s,[{key:'d'+top.p}])[0];
  if(ai&&ai!==top)section.append(line(ai,name+'推奨'));
  const other=rows.filter(x=>x.p!==safeRow?.p).sort((a,b)=>a.shanten-b.shanten||b.total-a.total)[0];
  const compare=ai===top?other:row;
  if(safeRow&&compare){
    const loss=safeRow.shanten>compare.shanten?(compare.shanten===0?'聴牌を崩して守る選択です。':'向聴数を戻して守る選択です。'):
      safeRow.shanten===compare.shanten&&safeRow.total<compare.total?'受け入れを減らして守る選択です。':
      safeRow.shanten===compare.shanten?'向聴数を保ちながら守れます。':'';
    const metrics=x=>'打'+tileName(x.p)+'は'+shantenLabel(x.shanten)+'・'+(x.shanten===0?'待ち':'受け入れ')+x.total+'枚';
    section.append(create('p','def-trade',loss+metrics(safeRow)+'、'+metrics(compare)+'。'));
  }
  const rest=choices.filter(c=>c!==top&&c!==ai);
  if(rest.length){
    const extra=create('details','');
    extra.append(create('summary','','ほかの'+rest.length+'種を安全度順に見る'));
    for(const c of rest)extra.append(line(c,'候補'));
    section.append(extra);
  }
  detail.append(section);
}
function wideGuide(s,list,enabled,defense){
  const button=$('yaku-shortcut');button.hidden=true;
  if(!enabled)return;
  if(defense){
    const {top}=defense;
    const reason=top.common?(top.risks.length>1?'共通の安全牌':top.risks[0].label+'の'+top.risks[0].level):top.risks.map(x=>x.label+' '+x.level).join(' / ');
    button.textContent='守備なら打'+tileName(top.p)+'　'+reason+' ›';
    button.setAttribute('aria-label',button.textContent+'　安全度の理由を開く');
    button.hidden=false;
    return;
  }
  if(!list?.length)return;
  const best=list.reduce((a,b)=>b.prob>a.prob?b:a);
  const row=analyzeDiscards(s,[best])[0];
  if(!row)return;
  const guide=yakuGuide(s,row,current?.rule);
  const heading=(row.reach?'立直・':'')+'打'+tileName(row.p);
  button.textContent=heading+'　'+(row.shanten?'狙い（推測）':'待ちの役 ')+guideText(guide)+' ›';
  button.setAttribute('aria-label',button.textContent+'　詳細を開く');
  button.hidden=false;
}
$('yaku-shortcut').onclick=()=>$('screen-switch').click();
function futurePanel(detail,s,rows,rule){
  const inputs=rows.map(r=>futureInput(s,r,rule)).filter(Boolean);
  if(!inputs.length)return;
  const panel=create('details','decision-more future-panel');
  panel.append(create('summary','','手役と待ちの変化を見る'));
  const body=create('ul','advice-details');panel.append(body);detail.append(panel);
  let worker,observer,done=0;
  const stop=()=>{worker?.terminate();worker=null;observer?.disconnect();};
  const fail=()=>{stop();body.replaceChildren(create('li','','先読みを計算できませんでした。閉じて開くと再試行できます。'));};
  panel.ontoggle=()=>{
    if(!panel.open||!panel.isConnected){stop();return;}
    if(done===inputs.length||worker)return;
    done=0;
    const busy=create('li','','手変わりを確認中…');
    body.replaceChildren(busy);
    try{
      worker=new Worker(new URL('./future-worker.js?v=0.49.0',import.meta.url),{type:'module'});
      observer=new MutationObserver(()=>{if(!panel.isConnected)stop();});
      observer.observe(document.body,{childList:true,subtree:true});
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        const input=inputs[done++];
        const item=create('li','');
        item.append(create('strong','','打'+tileName(input.discard)+'の後'));
        for(const line of data.lines?.length?data.lines:[data.failed?'この候補は計算できませんでした。':'探索した範囲に該当する変化はありません。'])
          item.append(create('p','',line));
        body.insertBefore(item,busy);
        if(done===inputs.length){busy.remove();stop();}
      };
      worker.postMessage(inputs);
    }catch{fail();}
  };
}
function advice(el,list,snapshot,engine,bot,rule=current?.rule,defense=null,deep=false,played='',matchEntry=current){
  const name=engineLabel(engine,bot);
  el.replaceChildren();
  if(!list?.length){if(defense)paintDefense(el,snapshot,defense,null,[],name);el.append(create('p','micro','この場面の'+name+'の候補はないよ。'));return;}
  const visible=list.slice(0,6), rows=analyzeDiscards(snapshot,list);
  const breakdown=rows.filter(x=>visible.some(a=>a.key===x.key));
  const guides=new Map();
  const guideFor=row=>{
    if(!guides.has(row))guides.set(row,yakuGuide(snapshot,row,rule));
    return guides.get(row);
  };
  const summary=adviceSummary(snapshot,list,rows,{includeShapes:false});
  if(summary){
    const {best,next,row,turn,phase,intent}=summary;
    const detail=create('section','discard-explanation');
    const meta=[snapshot?.round,turn==null?'':turn+'巡目',phase].filter(Boolean);
    detail.append(create('h3','',[meta.slice(0,-1).join(' '),phase].filter(Boolean).join(' ・ ')));
    const probFor=a=>reportsProbabilities(engine)&&a.recommended!==true&&
      Number.isFinite(a.prob)&&a.prob>=0&&a.prob<=1?displayProbability(a.prob).replace(/\.0%$/,'%'):'';
    const bestProb=probFor(best);
    const label=a=>a.label.replace(/^打 +/,'打');
    detail.append(create('b','advice-recommendation','おすすめ：'+label(best)+'（'+name+(bestProb?' '+bestProb:'')+'）'));
    const reasons=create('ul','advice-details discard-reasons');
    if(row)detail.append(create('p','discard-count',shantenLabel(row.shanten)+' · '+(row.shanten?'受け入れ':'待ち')+' '+acceptanceCount(row)));
    for(const fact of intent)reasons.append(create('li','',fact));
    const lines=create('ul','advice-details');
    if(next){const prob=probFor(next);lines.append(create('li','advice-next','次点：'+label(next)+(prob?' '+prob:'')));}
    if(row){
      const comparison=deep?recordedComparison(snapshot,row,played):null;
      if(comparison){
        const other=comparison.row;
        const groups=compareEvidence(snapshot,row,other,{deep});
        const focus=create('div','decision-focus');
        const title=x=>(x.reach?'立直・':'')+'打'+tileName(x.p);
        focus.append(create('strong','',title(row)+' と '+title(other)+'（'+comparison.source+'）'));
        const reasonsForPair=positionReasons(snapshot,row,other);
        reasons.prepend(...reasonsForPair.map(fact=>create('li','',fact)));
        const more=create('details','decision-more');
        more.append(create('summary','','受け入れ・打点・安全度を比較'));
        for(const group of groups){
          const facts=create('ul','advice-details');
          for(const fact of group.facts)facts.append(create('li','',fact));
          if(facts.childElementCount)more.append(create('b','',group.title),facts);
        }
        focus.append(more);
        detail.append(focus);
      }
      futurePanel(detail,snapshot,deep&&comparison?[row,comparison.row]:[row],rule);
      const defensive=defense?.top?.p;
      let fallback=defensive&&defensive.slice(0,2)!==row.p?
        {p:defensive.slice(0,2),reach:false}:null;
      if(defensive&&!fallback&&!comparison&&rows.every(r=>r.p===row.p)){
        const legal=defense.choices.filter(c=>c.p.slice(0,2)!==row.p).map(c=>({key:'d'+c.p}));
        fallback=analyzeDiscards(snapshot,legal).sort((a,b)=>a.shanten-b.shanten||b.total-a.total)[0];
      }
      simulationPanel(detail,snapshot,[row,comparison?.row,fallback,...rows.slice().sort((a,b)=>(b.prob??0)-(a.prob??0))],
        rule,played,matchEntry,library,defense);
      if(deep&&row.shanten<=1){
        const model=create('details','attack-projection');
        model.append(create('summary','','短期ツモ期待値（仮定）'));
        const body=create('ul','advice-details');model.append(body);
        model.ontoggle=()=>{
          if(!model.open||body.childElementCount)return;
          const options=[row,...(comparison?.row?.shanten<=1?[comparison.row]:[])];
          const result=attackProjectionLines(snapshot,options,rule);
          for(const line of result.length?result:['この局面では計算対象がありません。'])body.append(create('li','',line));
        };
        detail.append(model);
      }
      const context=situationContext(snapshot);
      if(context)lines.append(create('li','','局面：'+context));
    }

    const anchor=detail.querySelector('.decision-focus, .future-panel, .attack-projection');
    if(reasons.childElementCount){
      detail.insertBefore(create('b','reason-heading','打牌理由（推測）'),anchor);
      detail.insertBefore(reasons,anchor);
    }
    if(defense)paintDefense(detail,snapshot,defense,row,rows,name);
    if(row){
      paintGuide(detail,row,guideFor(row));
      paintOpponentRisk(detail,snapshot,row.p);
    }
    if(lines.childElementCount)detail.insertBefore(lines,detail.querySelector('.attack-projection'));

    el.append(detail);
  }
  for(const a of visible){
    const row=create('div','candidate');
    if(a.recommended===true){
      row.classList.add('deterministic');row.append(create('span','',a.label),create('strong','candidate-value','推奨'));
      el.append(row);continue;
    }
    const bar=create('div','prob'),fill=create('i');
    const prob=Math.min(1,Math.max(0,a.prob));
    fill.style.width=(prob*100)+'%';bar.append(fill);
    bar.setAttribute('role','img');bar.setAttribute('aria-label',name+'推奨度 '+displayProbability(prob));
    row.append(create('span','',a.label),bar,create('strong','candidate-value',displayProbability(prob)));el.append(row);
  }
  if(breakdown.length){
    const efficiency=create('section','discard-efficiency');
    efficiency.append(create('h3','','打牌ごとの受け入れ'));
    for(const x of breakdown){
      const row=create('div','efficiency-row efficiency-head');
      row.append(create('b','',x.label),create('span','',acceptanceCount(x)));
      efficiency.append(row);
    }
    el.append(efficiency);
  }
}
const clockView=$('decision-clock'),clockValue=$('decision-seconds');
let clockTick=null;
function paintDecisionClock(){
  const p=pending;
  if(points.open)$('points-clock').textContent=p?.deadline&&!p.sent?'残り '+remainingSeconds(p.deadline)+'秒':'対局は進行中';
  if(!p?.deadline||p.sent){
    clockView.hidden=true;clearInterval(clockTick);clockTick=null;return;
  }
  const seconds=remainingSeconds(p.deadline);
  clockView.hidden=false;clockView.dataset.urgent=String(seconds<=5);
  if(clockValue.textContent!==String(seconds)){
    clockValue.textContent=String(seconds);clockView.setAttribute('aria-label','残り'+seconds+'秒');
  }
  if(seconds===0&&!p.remote){
    const fallback=timeoutChoice(p.legal);
    if(fallback)completeChoice(fallback,true);
  }
}
function refreshDecisionClock(){
  if(pending?.deadline&&!pending.sent&&clockTick==null)
    clockTick=setInterval(paintDecisionClock,100);
  paintDecisionClock();
}
function liveRender(s){
  if(outgoing&&s?.seats[0].river.length>outgoing.p.snapshot.seats[0].river.length){
    const {p,a,slot}=outgoing;outgoing=null;
    startOwnReflow(p,a,slot);
  }
  const locked=afterRiichi(pending?.snapshot||s);
  const analysis=document.documentElement.dataset.screen==='analysis';
  const tableOnly=document.documentElement.dataset.screen==='table';
  const assistant=assistantId(current?.assistant);
  const hintsEnabled=$('live-hints').checked&&assistant!=='off';
  $('live-hint-controls').hidden=assistant==='off';
  $('live-hints-label').textContent=(playingFriends&&assistant!=='off'?'練習対局 · ':'')+engineLabel(assistant,current?.assistantBot)+'の候補・グラフ';
  const showHints=showDiscardHints(s,{enabled:hintsEnabled,pending:Boolean(pending)});
  $('live').toggleAttribute('data-hints-enabled',hintsEnabled);
  const opts=humanOptions(pending?.sent?[]:pending?.legal||[],auto,locked), r=opts.filter(a=>a.kind==='reach'), active=opts.filter(a=>a.kind===(riichi?'reach':'dahai'));
  if(points.open){
    if(!s||pending&&s!==latestSnapshot)points.close();
    else paintPoints(s);
  }
  latestSnapshot=s;
  const candidates=pending?.advice?.filter(a=>opts.some(o=>o.key===a.key));
  const defense=showHints&&!pending.sent&&!riichi&&!opts.some(a=>a.kind==='hora')?
    defenseChoices(s,active.map(a=>a.p)):null;
  wideGuide(s,riichi?candidates?.filter(a=>a.key.startsWith('r')):candidates,
    tableOnly&&showHints&&(assistant==='miai'||defense)&&active.length&&!pending?.sent,defense);
  const graph=s&&active.length&&showHints&&(reportsProbabilities(assistant)||hasDiscardAdvice(candidates))
    ?chartForHand(s,candidates,{riichiOnly:riichi,actionable:active.map(a=>a.p)}):null;
  board($('board'),s,analysis?[]:active,{...liveRackOptions(),graph,assistant,controls:autoBar});$('live-hand-view').disabled=!$('live-reveal').checked;
  $('board').toggleAttribute('data-my-turn',Boolean(active.length));
  $('actions').replaceChildren();turnChoices.replaceChildren();
  const meldOdds=tableOnly&&showHints&&reportsProbabilities(assistant)?meldProbabilities(opts,candidates):null;
  for(const a of opts.filter(a=>!['dahai','reach'].includes(a.kind))){
    const b=create('button',a.kind==='hora'?'primary':isCall(a.kind)?'call-choice':'',a.label);
    b.dataset.action=a.kind;
    if(isCall(a.kind)){
      const parts=meldParts(a.key.slice(a.kind.length));
      const consumed=a.consumed??(a.kind==='kakan'?parts.slice(0,-1):parts.filter(x=>!x.from)).map(x=>x.p);
      const group=create('span','call-tiles');
      group.setAttribute('aria-hidden','true');
      for(const p of consumed){
        group.append(tileImage(tileArt(p)));
      }
      b.replaceChildren(create('b','',a.label.split(' · ')[0]),group);
      b.setAttribute('aria-label',a.label);
    }
    if(meldOdds?.has(a.key)){
      const label=displayProbability(meldOdds.get(a.key));
      b.classList.add('has-call-prob');
      b.append(create('span','call-prob',label));
      b.setAttribute('aria-label',a.label+'、'+assistantLabel(assistant)+'推奨度 '+label);
    }
    b.type='button';b.onclick=()=>choose(a);turnChoices.append(b);
  }
  reachControl.hidden=!r.length;
  handDock.hidden=!r.length&&!turnChoices.childElementCount;
  reachControl.textContent=riichi?'取消':'立直';
  reachControl.setAttribute('aria-label',riichi?'立直をやめる':'立直する');
  reachControl.setAttribute('aria-pressed',String(riichi));
  reachControl.onclick=()=>{if(!pending||reachControl.hidden)return;riichi=!riichi;armedDiscard=null;liveRender(s);};
  $('turn-text').toggleAttribute('data-quiet',Boolean(
    pending?(!riichi&&active.length&&!opts.some(a=>a.kind==='hora')):game||guestMatch));
  if(pending)$('turn-text').textContent=riichi?'立直する牌を選んでね':locked&&active.length
    ?opts.some(a=>a.kind==='hora')?'立直中 · ツモ和了できるよ':'立直中 · 自動ツモ切り'
    :active.length?(quickDiscardAllowed(opts)?'あなたの手番 · 1タップで打牌':'あなたの手番 · 2回タップか、卓へスライドで打牌'):'どうする？';
  else $('turn-text').textContent=(game||guestMatch)?'相手の手番 ／ 次の局面へ…':'対局終了';
  $('live-advice').hidden=!showHints||tableOnly;
  if(!$('live-advice').hidden)advice($('live-advice'),candidates,s,assistant,current?.assistantBot,current?.rule,defense);
  else $('live-advice').replaceChildren();
  const note=$('live-advice-note');
  note.hidden=!analysis||review||showHints;
  if(!note.hidden)note.textContent=playingFriends&&assistant==='off'?'通常対局では推奨打牌を表示しません。':
    assistant==='off'?'アシスタントAIなしで対局中だよ。':
    locked?'立直後は候補・グラフを表示しないよ。':
    !$('live-hints').checked?(playingFriends?'候補は非表示。対局後の牌譜用に解析中です。':'チェックを入れると候補・グラフが表示されるよ。'):'自分の手番になったら候補を表示するよ。';
  refreshDecisionClock();
}
function choose(a,slot=null){
  const p=pending;
  if(!p||p.sent)return;
  if(p.deadline&&Date.now()>=p.deadline){paintDecisionClock();return;}
  if(p.remote){
    p.sent=true;p.pickSlot=slot;clearTimeout(autoTimer);
    liveRender(p.snapshot);p.reply(a.reply,a.key);return;
  }
  completeChoice(a,false,slot);
}
function completeChoice(a,timedOut=false,slot=null){
  if(!pending)return;
  clearTimeout(autoTimer);
  const p=pending;
  if(a.kind==='dahai'||a.kind==='reach'){
    const index=discardSlot(p.snapshot.hand,a.p,timedOut?null:slot??p.pickSlot);
    outgoing={p,a,slot:index>=0?index:null,raised:!!armedDiscard};
  }
  pending=null;riichi=false;armedDiscard=null;previewKey=null;previewTouch=null;
  if(current.practice){
    current.practice.first=false;
    liveRender(p.snapshot);p.reply(a.reply,a.key);return;
  }
  current.moments.push({canReach:p.legal.some(x=>x.kind==='reach'),canCall:p.legal.some(x=>['chi','pon','daiminkan'].includes(x.kind)),discards:p.snapshot?.hand?.draw?undefined:p.legal.filter(x=>x.kind==='dahai').map(x=>x.p),snapshot:withoutOpponentGaps(p.snapshot),advice:afterRiichi(p.snapshot)?[]:p.advice,chosen:a.label,key:a.key,forced:timedOut||humanOptions(p.legal,auto,afterRiichi(p.snapshot)).length<2});
  liveRender(p.snapshot);if(review)study();
  if(!p.remote)p.reply(a.reply,a.key);
}
const REPLAY_CACHE_KEY='mahjonglab-reanalysis-v1';
const replayCache=new Map();
try{
  const saved=JSON.parse(localStorage.getItem(REPLAY_CACHE_KEY)||'[]');
  if(Array.isArray(saved))for(const [key,rows] of saved.slice(-6)){
    if(typeof key==='string'&&Array.isArray(rows))replayCache.set(key,new Map(rows));
  }
}catch{}
function rememberReplay(results){
  for(const [key,outcome] of results){
    replayCache.delete(key);
    replayCache.set(key,outcome);
  }
  while(replayCache.size>6)replayCache.delete(replayCache.keys().next().value);
  const data=Array.from(replayCache,([k,v])=>[k,[...v]]);
  // This optional cache must not push the original snapshots out of storage.
  while(data.length){
    const payload=JSON.stringify(data);
    if(payload.length<=280000){
      try{localStorage.setItem(REPLAY_CACHE_KEY,payload);return;}catch{}
    }
    data.shift();
  }
}
let replayEntryId='',replayEngine='recorded',replayJob=null,replayError='';
const replayKey=(entry,engine)=>analysisKey(entry.id,engine,botOf(replayEngine));
const canReplay=entry=>Boolean(entry?.finished&&(entry.friends?entry.friendReview?.log?.length:entry.paipu?.log?.length));
function cancelReplay(){
  const job=replayJob;
  replayJob=null;
  job?.controller.abort();
}
function configureReplayEntry(entry){
  if(replayEntryId===(entry?.id||''))return;
  cancelReplay();
  replayEntryId=entry?.id||'';
  replayEngine='recorded';replayError='';
}
let compareBot='B';
const allTypes=[...miaiTypes,'pxr','epsilon'];
const typeEngine=t=>miaiTypes.includes(t)?'miai':t;
const typeLabel=t=>engineLabel(typeEngine(t),t);
function multiMaps(entry){
  const maps=cachedTypes(replayCache,entry.id);
  for(const t of ['pxr','epsilon']){
    const map=replayCache.get(analysisKey(entry.id,t));
    if(map)maps.set(t,map);
  }
  return maps;
}
function replayChoice(entry){
  if(['multi','compare'].includes(replayEngine)){
    const multi=replayEngine==='multi',types=multi?allTypes:miaiTypes;
    if(!types.includes(compareBot))compareBot='B';
    const maps=multi?multiMaps(entry):cachedTypes(replayCache,entry.id),map=maps.get(compareBot);
    return {engine:typeEngine(compareBot),types,multi,bot:compareBot,maps,map,forIndex:i=>map?.get(i)};
  }
  const recorded=replayEngine==='recorded';
  const engine=recorded?recordedEngine(entry):assistantId(engineOf(replayEngine));
  const map=!recorded?replayCache.get(replayKey(entry,engine)):null;
  return {recorded,engine,map,bot:recorded?miaiType(entry.assistantBot):botOf(replayEngine),forIndex:i=>recorded?(engine==='off'?[]:entry.moments[i]?.advice):map?.get(i)};
}
function renderReplayReport(entry,data,summary){
  const select=$('review-engine'), m=entry.moments.length;
  select.value=replayEngine;
  $('review-type-note').hidden=data.engine!=='miai';
  select.options[0].textContent=(entry.reviewAI?'自動解析（':'対局時のAI（')+engineLabel(recordedEngine(entry),entry.assistantBot)+'）';
  for(let i=1;i<select.options.length;i++)select.options[i].disabled=!canReplay(entry);
  select.disabled=!canReplay(entry);
  const ready=data.maps?data.maps.size===data.types.length:Boolean(data.map);
  $('compare-focus').hidden=!data.maps;
  $('compare-focus').textContent=data.maps?'集計・グラフの対象　'+typeLabel(data.bot):'';
  $('analysis-links').hidden=!!entry.publicOnly||!entry.finished;
  $('quick-goku').hidden=$('quick-naga').hidden=entry.source==='riichilab';
  $('quick-miai').disabled=!!(game||guestMatch||replayJob||benchmarkJob||!canReplay(entry));
  $('review-run').textContent=data.multi?'3種のAIを比較':data.maps?'4タイプを比較':'このAIで解析';
  $('review-run').hidden=(data.engine==='miai'&&!data.maps)||data.recorded||ready||!canReplay(entry)||Boolean(replayJob);
  $('review-run').disabled=Boolean(game||guestMatch||benchmarkJob);
  $('review-cancel').hidden=!replayJob;
  const checked=summary.checked;
  $('review-match-rate').textContent=checked?statPercent(summary.matches,checked):'—';
  $('review-bad-rate').textContent=summary.scored?statPercent(summary.bad,summary.scored):'—';
  $('review-points').textContent=summary.points==null?'—':summary.points.toFixed(1)+' / 100';
  $('review-progress').textContent=entry.publicOnly?'手牌が非公開のため、打牌のみ確認できます。':replayError||
    (replayJob?'解析中… '+replayJob.done+' / '+(replayJob.total||m)+'手確認':
      entry.friends&&!entry.finished&&entry===current&&data.engine==='off'?'対局終了後にAIの候補を表示します。':
      entry.friends&&!checked&&!canReplay(entry)?'この友人卓には再解析用の記録がないよ。更新後に最後まで対局すれば解析できるよ。':
      !canReplay(entry)?(checked?'記録された '+checked+' / '+m+'手を集計。':'集計できる候補の記録がないよ。')+' 完了した練習対局なら別のAIでも確認できるよ。':
      !data.recorded&&!ready?game||guestMatch?'対局を終えてから解析できるよ。':data.multi?'Epsilon、pxr（非商用）、Miai 4タイプの順で解析します。初回はWi-Fi推奨。解析済みの結果は中止しても表示できます。':data.maps?'「4タイプを比較」で未解析のタイプをまとめて解析します。':data.engine==='miai'?'「Miaiで解析」で選んだタイプの候補を確認できます。':'「このAIで解析」を押すと、選んだAIで牌譜を振り返れるよ。':
      checked?'評価できた '+checked+' / '+m+'手を集計。'+(!reportsProbabilities(data.engine)?' このAIは一致度のみ。':''):
      entry.friends&&data.recorded&&data.engine==='off'?'AIの記録がありません。検討するAIを選んで再解析できます。':'集計できる候補がないよ。別のAIで解析してみてね。');
}
async function runMulti(entry){
  if(replayJob)return;
  const controller=new AbortController(),job={controller,done:0,total:0};
  replayJob=job;replayError='';study();
  const maps=multiMaps(entry),failed=[];
  try{
    const {analyzeReplay}=await import('./replay-analysis.js?v=0.38.0');
    for(const engine of ['epsilon','pxr','miai']){
      if(replayJob!==job)return;
      const bots=engine==='miai'?miaiTypes.filter(b=>!maps.has(b)):undefined;
      if(bots?!bots.length:maps.has(engine))continue;
      const name=assistantLabel(engine);
      try{
        const result=await analyzeReplay(entry,engine,{bots,signal:controller.signal,onProgress:({done,total,matched,phase})=>{
          if(replayJob!==job)return;
          job.done=done;job.total=matched||total;
          $('review-progress').textContent=name+(phase==='loading'?' を準備中…':' 解析中 '+done+' / '+job.total);
        }});
        if(replayJob!==job)return;
        if(!maps.has(compareBot))compareBot=bots?bots[0]:engine;
        if(bots)for(const [t,v] of result)maps.set(t,v);
        else maps.set(engine,result);
        rememberReplay([...maps].map(([t,v])=>[analysisKey(entry.id,typeEngine(t),t),v]));
        if(review)study();
      }catch(e){if(replayJob!==job)return;failed.push(name);console.warn(e.message);}
    }
    if(failed.length)replayError=failed.join('・')+' の解析に失敗しました。比較ボタンで未完了分を再試行できます。';
  }catch(e){if(replayJob===job)replayError=e.message;}
  finally{if(replayJob===job){replayJob=null;if(review)study();}}
}
async function runReplay(){
  const entry=activeReview;
  if(!canReplay(entry)||game||guestMatch||benchmarkJob||replayEngine==='recorded')return;
  if(replayEngine==='multi')return runMulti(entry);
  const engine=replayEngine==='compare'?'miai':assistantId(engineOf(replayEngine)), key=replayKey(entry,engine);
  const maps=replayEngine==='compare'?cachedTypes(replayCache,entry.id):null;
  const bots=maps?miaiTypes.filter(bot=>!maps.has(bot)):undefined;
  if(replayJob||(maps?!bots.length:replayCache.has(key)))return;
  const bot=botOf(replayEngine);
  const controller=new AbortController(), job={controller,done:0,total:0};
  replayError='';replayJob=job;study();
  try{
    const {analyzeReplay}=await import('./replay-analysis.js?v=0.38.0');
    if(replayJob!==job)return;
    const outcome=await analyzeReplay(entry,engine,{bot,bots,signal:controller.signal,onProgress:({done,total,matched,phase})=>{
      if(replayJob!==job)return;
      job.done=done;job.total=matched||total;
      if(review&&activeReview===entry)$('review-progress').textContent=phase==='loading'?assistantLabel(engine)+'を準備中…':'解析中… '+done+' / '+job.total+'手確認';
    }});
    if(replayJob!==job)return;
    if(maps){
      for(const [type,rows] of outcome)maps.set(type,rows);
      rememberReplay([...maps].map(([type,rows])=>[analysisKey(entry.id,'miai',type),rows]));
    }else rememberReplay([[key,outcome]]);
  }catch(e){
    if(replayJob!==job)return;
    replayError=e?.name==='AbortError'?'解析を中止したよ。':'解析できなかったよ。'+(e?.message||'もう一度試してね。');
  }finally{
    if(replayJob===job){replayJob=null;if(review)study();}
  }
}
$('review-engine').onchange=event=>{
  cancelReplay();replayError='';
  replayEngine=event.target.value;
  study();
};
$('review-run').onclick=()=>void runReplay();
$('review-cancel').onclick=()=>{cancelReplay();replayError='解析を中止したよ。';study();};
let navEntry=null,navFilter='all';
function moveReview(i){
  if(!Number.isInteger(i)||i<0||i>=(activeReview?.moments?.length??0))return;
  ptr=i;study();focusReviewBoard();
}
function reviewJumps(entry,moments,grades){
  const rounds=$('review-round'),filter=$('review-filter'),prev=$('review-filter-prev'),next=$('review-diff'),timeline=$('review-timeline');
  if(navEntry!==entry.id){navEntry=entry.id;navFilter='all';}
  const stars=bookmarks.get(entry.id)?.indices||[];
  const nav=reviewNavigation(moments,grades,ptr,stars,navFilter);
  rounds.replaceChildren(...nav.rounds.map(r=>new Option(r.label.replace(/ 0本場$/,'').replace(/本場$/,'本'),String(r.start))));
  rounds.value=String(nav.current?.start??0);
  rounds.onchange=()=>{ptr=Number(rounds.value);study();rounds.focus({preventScroll:true});};
  filter.replaceChildren(...REVIEW_FILTERS.map(([key,label])=>new Option(label+' '+nav.groups[key].length+'件',key)));
  filter.value=navFilter;
  filter.onchange=()=>{navFilter=filter.value;study();filter.focus({preventScroll:true});};
  const jump=i=>moveReview(i);
  prev.disabled=nav.previous==null||nav.previous===ptr;
  next.disabled=nav.next==null||nav.next===ptr;
  prev.onclick=()=>jump(nav.previous);
  next.onclick=()=>jump(nav.next);
  const pos=nav.hits.indexOf(ptr);
  $('review-nav-count').textContent=nav.hits.length?(pos>=0?(pos+1)+' / '+nav.hits.length+'件':nav.hits.length+'件 · 現在は対象外'):'該当なし';
  const names={match:'一致',different:'不一致',bad:'悪手',unknown:'評価なし'};
  const activeStatus=reviewStatus(grades.get(ptr)),badge=$('review-current-status');
  badge.dataset.status=activeStatus;badge.textContent=names[activeStatus];
  for(const [id,key] of [['review-next-different','different'],['review-next-bad','bad']]){
    const btn=$(id),target=nav.forward[key];
    btn.disabled=target==null;
    btn.onclick=()=>jump(target);
  }
  const oldFocus=timeline.contains(document.activeElement);
  timeline.replaceChildren(...nav.visible.map(i=>{
    const f=moments[i],status=reviewStatus(grades.get(i)),number=(nav.current?.indices.indexOf(i)??0)+1;
    const b=create('button','review-step',String(number));b.type='button';
    b.dataset.status=status;b.dataset.index=String(i);
    if(i===ptr)b.setAttribute('aria-current','step');
    if(stars.includes(i))b.append(create('small','review-star','★'));
    b.setAttribute('aria-label','局内の判断 '+number+'、'+(f.chosen||'')+'、'+names[status]);
    b.onclick=()=>{jump(i);timeline.querySelector('[aria-current=step]')?.focus({preventScroll:true});};
    return b;
  }));
  const active=timeline.querySelector('[aria-current=step]');
  if(active){
    timeline.scrollLeft=active.offsetLeft-(timeline.clientWidth-active.offsetWidth)/2;
    if(oldFocus)active.focus({preventScroll:true});
  }
}
function renderComparison(data,moments,locked){
  const panel=$('compare-panel'),maps=data.maps;
  panel.hidden=!maps;
  if(!maps)return;
  const {types,multi}=data,frame=moments[ptr],ready=maps.size===types.length;
  const excluded=locked||frame.forced;
  const choices=types.map(t=>maps.get(t)?.get(ptr)?.[0]);
  const groups=voteGroups(types,maps,moments);
  const jump=list=>{ptr=list.find(i=>i>ptr)??list[0];study();};
  const next=$('compare-next');
  next.disabled=!groups.split.length;
  next.textContent='意見が分かれた手 '+groups.split.length+'件 ›';
  next.onclick=()=>jump(groups.split);
  const filters=$('vote-filters');
  filters.replaceChildren();
  for(const [label,list] of [['全員一致',groups.same],['自分だけ違う',groups.alone],['押し引きの相違',groups.risk]]){
    const btn=create('button','',label+' '+list.length);
    btn.disabled=!list.length;btn.onclick=()=>jump(list);filters.append(btn);
  }
  $('compare-state').textContent=excluded?'比較対象外':!ready?(replayJob?'解析中…':'比較待ち'):
    groups.split.includes(ptr)?'推奨が分かれた手':groups.same.includes(ptr)?'全員一致':'一部候補なし';
  $('compare-help').textContent='自分の選択　'+frame.chosen+' ｜ 下段は自分との一致率。タップで集計を切替。'+(multi?' 一致・相違の分類は6候補が揃った手のみ。':'')+' 押し引きは立直・2副露以上に対する推奨牌の危険度の差。';
  const grid=$('compare-grid');
  grid.classList.toggle('multi',!!multi);
  grid.replaceChildren(...types.map((bot,i)=>{
    const button=create('button','compare-card'),a=excluded?null:choices[i];
    button.type='button';
    button.setAttribute('aria-pressed',String(compareBot===bot));
    button.append(create('b','',bot==='epsilon'?'Epsilon':typeLabel(bot)));
    const face=create('span','compare-face');
    const discard=/^([dr])([mpsz]\d)_?$/.exec(a?.key);
    if(discard){
      const img=tileImage(tileArt(discard[2]));
      face.append(img,create('span','',(discard[1]==='r'?'立直 ':'打 ')+tileName(discard[2])));
    }else face.textContent=a?.label||'—';
    const score=summarizeReview(moments,j=>maps.get(bot)?.get(j),{probabilistic:typeEngine(bot)==='miai',reevaluated:true});
    button.append(face,create('small','',!a?'—':Number.isFinite(a.prob)?displayProbability(a.prob):'推奨手'),
      create('strong','',score.checked?statPercent(score.matches,score.checked):'—'));
    button.onclick=()=>{compareBot=bot;study();grid.children[i].focus({preventScroll:true});};
    return button;
  }));
}
function jumpReview(id,i){
  viewOffset=0;selected=id;ptr=i;tab(true);
  $('analysis-page').scrollIntoView({block:'start'});
}
function finishPractice(){
  const {id,index}=current.practice;
  current=null;goHome();jumpReview(id,index);
}
async function practiceHand(entry,index){
  if(game||guestMatch||guest||lobby||replayJob)return;
  enableSound(soundSetting.checked);
  try{
    const target=locateDecision(entry,index);
    const config={...setupChoice(),format:entry.format,rule:entry.rule,cpus:Array(3).fill('standard'),assistant:'off'};
    await startMatch(config,null,{target,id:entry.id,index,first:true});
  }catch(e){
    if(current?.practice)finishPractice();
    $('study-note').textContent='この局面は復元できないよ。別の判断を選んでね。';
    console.warn(e);
  }
}
let activeReview,reviewBase,viewOffset=0;
const perspectives=new WeakMap();
function reviewView(base){
  if(reviewBase!==base){reviewBase=base;viewOffset=0;}
  const menu=$('review-player'),seats=base?.moments?.[0]?.snapshot?.seats||[];
  const players=base?.finished&&base.friends&&!base.perspective&&base.friendReview?
    base.players??seats.flatMap((seat,i)=>i&&(seat.cpu==='friend'||seat.playerId===0)?[{offset:i,name:seat.name||'友人'}]:[]):[];
  $('player-review').hidden=!players.length;
  menu.replaceChildren(new Option('自分 · '+(seats[0]?.name||'あなた'),'0'));
  const relation=['自分','下家','対面','上家'];
  for(const x of players)menu.add(new Option(x.name+'（'+relation[x.offset]+'）',String(x.offset)));
  menu.value=String(viewOffset);
  const player=players.find(x=>x.offset===viewOffset);
  $('player-note').textContent='友人卓の手牌は対局終了後に自動共有されます。';
  if(!player)return base;
  if(!perspectives.has(base))perspectives.set(base,new Map());
  const cache=perspectives.get(base);
  try{
    if(!cache.has(viewOffset)){
      const view=friendPerspective(base,player);
      if(view&&player.review)applyReview(view,player.rows,recordedEngine(base)==='off'?'miai':recordedEngine(base),base.assistantBot);
      cache.set(viewOffset,view);
    }
    const view=cache.get(viewOffset);
    if(view){
      $('player-note').textContent=view.publicOnly?'公開情報のみ · 手牌は非公開です。':'共有された手牌と打牌 · AIを選んで再解析できます。';
      return view;
    }
  }catch(e){console.warn(e);}
  menu.value='0';viewOffset=0;
  $('player-note').textContent='友人の打牌を復元できなかったため、自分の牌譜を表示中です。';
  return base;
}
$('review-player').onchange=()=>{
  viewOffset=Number($('review-player').value);ptr=0;study();
};
let filterDay='',deleting=false;
const dateLabel=day=>day==='unknown'?'日付不明':day.replaceAll('-','/');
function historyLabel(entry,includeDay){
  const day=reviewDay(entry);
  const label=String(entry.label||'対局').replace(/\d{4}\/\d{1,2}\/\d{1,2}\s*/,'');
  return (includeDay?dateLabel(day)+'　':'')+label+(entry.finished?'':'（途中）');
}
const playingRecord=id=>Boolean((game||guestMatch)&&current&&matchId(current.id)===matchId(id));
function paintHistory(){
  const entries=reviewEntries(),{days,day,visible,entry}=historyList(entries,filterDay,selected);
  const list=$('matches'),dates=$('review-day');
  filterDay=day;
  dates.replaceChildren(new Option('すべての日付（'+entries.length+'件）',''),
    ...Array.from(days,([d,n])=>new Option(dateLabel(d)+'（'+n+'件）',d)));
  dates.value=day;
  list.replaceChildren(...visible.map(x=>new Option(historyLabel(x,!day),x.id)));
  if(selected!==entry?.id)ptr=0;
  selected=list.value=entry?.id||'';
  $('history-controls').hidden=!entry;
  $('remove-review').disabled=!entry||playingRecord(selected)||deleting;
  return entry;
}
$('review-day').onchange=()=>{
  filterDay=$('review-day').value;selected='';ptr=0;study();
};
const removeDialog=$('remove-dialog');
$('remove-review').onclick=()=>{
  if(!reviewBase||playingRecord(selected)||deleting)return;
  const id=matchId(selected);
  const target=reviewEntries().find(e=>e.id===id)||reviewBase;
  $('remove-target').textContent=historyLabel(target,true);
  $('remove-error').textContent='';
  $('remove-confirm').onclick=()=>void removeReview(id);
  removeDialog.showModal();
};
$('remove-cancel').onclick=()=>removeDialog.close();
removeDialog.addEventListener('cancel',e=>{if(deleting)e.preventDefault();});
async function removeReview(id){
  if(deleting||playingRecord(id)||matchId(selected)!==id)return;
  deleting=true;
  $('remove-confirm').disabled=$('remove-cancel').disabled=true;
  cancelReplay();
  const keep=e=>matchId(e.id)!==id;
  try{
    await bookmarkReady;
    // Remove only this match from storage, preserving other tabs' recordings.
    const old=localStorage.getItem(LS),stored=JSON.parse(old||'[]');
    const next=JSON.stringify(stored.filter(keep));
    if(stored.some(e=>!keep(e)))localStorage.setItem(LS,next);
    try{await removeBookmarks(id);}
    catch(error){
      if(old&&localStorage.getItem(LS)===next)localStorage.setItem(LS,old);
      throw error;
    }
    library=library.filter(keep);researchEntries=researchEntries.filter(keep);
    for(const key of replayCache.keys())if(belongsToMatch(key,id))replayCache.delete(key);
    try{
      const cache=JSON.parse(localStorage.getItem(REPLAY_CACHE_KEY)||'[]');
      localStorage.setItem(REPLAY_CACHE_KEY,JSON.stringify(cache.filter(([key])=>!belongsToMatch(key,id))));
    }catch{localStorage.removeItem(REPLAY_CACHE_KEY);}
    if(current&&matchId(current.id)===id){
      $('actions').querySelectorAll('[data-record]').forEach(b=>b.remove());
      current=null;
    }
    selected='';ptr=0;viewOffset=0;
    removeDialog.close();
  }catch{
    $('remove-error').textContent='削除できませんでした。ブラウザの保存設定を確認してね。';
  }finally{
    deleting=false;
    $('remove-confirm').disabled=$('remove-cancel').disabled=false;
    if(review)study();
    if(statsOpen)paintStats();
  }
}
function study(){
  const entry=reviewView(paintHistory()),m=entry?.moments||[];
  activeReview=entry;
  refreshResearch(entry);
  $('choice-heading').textContent=entry?.perspective?entry.perspective+'の打牌':'自分の選択';
  configureReplayEntry(entry);
  $('study-tools').hidden=$('review-jumps').hidden=!m.length;
  $('analysis-page').hidden=!m.length;$('empty-study').hidden=!!m.length;$('export').hidden=!m.length||playingRecord(selected)||entry?.source==='riichilab';$('review-report').hidden=!m.length;
  updateLayout();
  if(!m.length){refreshTopOptions();return;}
  const data=replayChoice(entry), assistant=data.engine, name=engineLabel(assistant,data.bot), numeric=reportsProbabilities(assistant);
  const summary=summarizeReview(m,data.forIndex,{probabilistic:numeric,reevaluated:!data.recorded});
  renderReplayReport(entry,data,summary);
  ptr=Math.min(Math.max(ptr,0),m.length-1);
  reviewJumps(entry,m,summary.grades);
  renderTools({entry,ptr,summary,data,temporary:playingRecord(selected),blocked:game||guestMatch||guest||lobby||replayJob||entry.source==='riichilab',
    refresh:study,jump:jumpReview,retry:practiceHand});
  const frame=m[ptr], frameAdvice=data.forIndex(ptr), locked=afterRiichi(frame.snapshot), grade=summary.grades.get(ptr);
  renderComparison(data,m,locked);
  showCoach({entry,ptr,locked,frameAdvice,name,summary,maps:data.maps,typeLabel});
  $('prev').disabled=ptr===0;$('next').disabled=ptr===m.length-1;$('seek').max=m.length-1;$('seek').value=ptr;
  $('counter').textContent=(ptr+1)+' / '+m.length+' 判断';$('chosen').textContent=frame.chosen+(/^[dr][mpsz]/.test(frame.key)&&!frame.chosen.includes('ツモ切り')?(frame.key.endsWith('_')?'（ツモ切り）':'（手出し）'):'');
  $('review-judgment').hidden=!grade;
  if(grade){
    $('review-judgment').dataset.grade=grade.match?'match':grade.bad?'bad':'different';
    $('review-judgment').textContent=(grade.match?name+'の第1候補と一致':grade.bad?grade.outside?'候補外 · 悪手判定':'悪手判定':name+'の第1候補とは異なる')+
      (grade.points==null?'':' · '+grade.points.toFixed(1)+'点');
  }
  $('review-candidates').hidden=locked||!!entry.publicOnly;
  $('review-engine').closest('.review-model-bar').hidden=!!entry.publicOnly;
  $('review-assistant-title').textContent=assistant==='off'?'打牌ヒント':name+'の候補';
  const opponents=frame.snapshot?.opponents, show=!entry.friends&&entry.source!=='riichilab'&&$('review-reveal').checked;
  refreshTopOptions(Boolean(opponents?.length&&!entry.friends&&entry.source!=='riichilab'));
  $('review-hand-view').disabled=!show;
  const graph=!locked&&assistant!=='off'&&frame.snapshot&&hasDiscardAdvice(frameAdvice)?chartForHand(frame.snapshot,frameAdvice):null;
  board($('review-board'),frame.snapshot,[],{publicOnly:entry.publicOnly,show,view:$('review-hand-view').value,graph,assistant});
  if(entry.source==='riichilab'){ $('study-retry').disabled=true;$('study-note').textContent='公開牌譜は検討専用（山の再現・成績・外部への書き出し対象外）。'; }
  if(locked)$('review-advice').replaceChildren();
  else if(entry.friends&&!entry.finished&&entry===current&&assistant==='off')$('review-advice').replaceChildren();
  else if(entry.perspective&&data.recorded&&assistant==='off')$('review-advice').replaceChildren(create('p','micro','検討するAIを選んで「このAIで解析」を押してね。'));
  else if(entry.friends&&data.recorded&&assistant==='off')$('review-advice').replaceChildren(create('p','micro','自動解析の記録がありません。検討するAIを選んで再解析できます。'));
  else if(assistant==='off')$('review-advice').replaceChildren(create('p','micro','アシスタントAIなしの対局だよ。'));
  else if(!data.recorded&&!data.map)$('review-advice').replaceChildren(create('p','micro',replayJob?'解析結果を準備中だよ。':'解析すると、ここに候補が表示されるよ。'));
  else advice($('review-advice'),frameAdvice,frame.snapshot,assistant,data.bot,entry.rule,defenseChoices(frame.snapshot,replayDiscards(frame)),true,frame.key,entry);
}
// Research is separate from the player's own match history and statistics.
const researchBlocked=()=>Boolean(game||guestMatch||guest||lobby||replayJob||benchmarkJob||gameResearchBusy);
function researchCard(parent,title,value,detail){
  const card=create('div','research-data-row');
  card.append(create('small','micro',title),create('strong','',value));
  if(detail)card.append(create('small','micro',detail));
  parent.append(card);
}
const ratioText=(n,d)=>d?n+' / '+d:'—';
function refreshResearch(entry=activeReview){
  $('research-import').disabled=researchBlocked();
  const source=entry?.source==='riichilab';
  $('research-audit').hidden=!source;
  const link=$('research-source-link');
  if(source){link.href=/^https:\/\/riichi\.dev\/games\/[a-f0-9-]{36}$/i.test(entry.sourceUrl||'')?entry.sourceUrl:'https://riichi.dev/games';link.textContent='原典：RiichiLab ↗';}
  $('research-audit-run').disabled=researchBlocked();
  $('benchmark-run').disabled=researchBlocked();
  $('benchmark-cancel').hidden=!benchmarkJob;
  if(source)paintResearchAudit(entry);
}
function paintResearchAudit(entry){
  const el=$('research-audit-result');el.replaceChildren();
  const r=auditCache.get(entry);
  if(!r)return;
  const grid=create('div','research-data-grid');
  researchCard(grid,'向聴数が最小の打牌',ratioText(r.bestShanten,r.efficiency),'比較できた打牌 '+r.efficiency+'手');
  researchCard(grid,'最小向聴・受入れ最多',ratioText(r.bestUkeire,r.efficiency),'同じ向聴数の候補で比較');
  researchCard(grid,'立直者への最小危険度',ratioText(r.safest,r.defense),'危険度は推定指標');
  researchCard(grid,'実際にロンされた打牌',ratioText(r.ron,r.observed),'対立直・結果が確認できる手');
  el.append(grid,create('p','micro','対立直時の危険度別実績（実際に切った牌のみ、全他家への即時ロンを集計）。現物でも別の相手への放銃はあり得ます。'));
  const risks=create('div','research-data-grid');
  for(const g of r.buckets)researchCard(risks,g.label,ratioText(g.ron,g.observed),'放銃 / 観測');
  el.append(risks,create('p','micro','選択された打牌・少数局面の観測値であり、個別の放銃確率やAIの強さではありません。受入れ重視以外の合理的な選択もあります。'));
  for(const {index,reason} of r.examples.slice(0,5)){
    const f=entry.moments[index],b=create('button','research-jump',f.snapshot.round+' · '+f.chosen+' · '+reason);
    b.type='button';b.onclick=()=>{ptr=index;study();$('review-board').scrollIntoView({block:'start'});};el.append(b);
  }
}
$('research-import').onclick=async()=>{
  if(researchBlocked())return;
  const notice=$('research-import-status'),file=$('research-file').files[0];
  if(!file){notice.textContent='RiichiLabからダウンロードした終了済み牌譜を選んでね。';return;}
  gameResearchBusy=true;refreshResearch();notice.textContent='牌譜を確認中…';
  try{
    const {importRiichiLab}=await import('./riichilab-import.js?v=0.45.0');
    const raw=await readResearchFile(file);
    const id=file.name?.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0];
    const e=importRiichiLab(raw,{player:Number($('research-seat').value),sourceUrl:id?'https://riichi.dev/games/'+id:''});
    if(game||guestMatch||guest||lobby||!review)throw Error('対局を終了してから読み込んでね。');
    researchEntries=[e,...researchEntries.filter(x=>x.id!==e.id)].slice(0,8);
    if(!e.perspective)e.perspective=e.moments[0].snapshot.seats[0].name||'研究対象';
    filterDay='';selected=e.id;ptr=0;viewOffset=0;
    notice.textContent=e.label+' · '+e.moments.length+'手を読み込みました。AIを選んで解析できます。';
    study();
  }catch(e){notice.textContent=e?.message||'牌譜を読み込めませんでした。';}
  finally{gameResearchBusy=false;refreshResearch();}
};
$('research-audit-run').onclick=async()=>{
  const entry=activeReview;if(researchBlocked()||entry?.source!=='riichilab')return;
  gameResearchBusy=true;refreshResearch();
  $('research-audit-result').textContent='集計中…';
  await new Promise(resolve=>setTimeout(resolve,0));
  try{auditCache.set(entry,auditResearch(entry));if(activeReview===entry)paintResearchAudit(entry);}
  catch(e){$('research-audit-result').textContent='集計できませんでした。'+(e?.message||'');}
  finally{gameResearchBusy=false;refreshResearch();}
};
const benchmarkChoices=['standard','strong','defensive','denno','efficiency','pressure','miai','miai-A','miai-C','miai-H','epsilon','pxr'];
const benchmarkName=id=>engineOf(id)==='miai'?'Miai '+botOf(id):cpuLabel(id);
const benchmarkInputs=Array.from({length:4},(_,i)=>{
  const label=create('label','','席 '+(i+1)),select=create('select');
  select.replaceChildren(...benchmarkChoices.map(id=>new Option(benchmarkName(id),id)));
  select.value=['standard','strong','defensive','denno'][i];
  label.append(select);$('benchmark-models').append(label);return select;
});
function cancelBenchmark(){benchmarkJob?.controller.abort();}
function paintBenchmark(data){
  const el=$('benchmark-results');el.replaceChildren();
  if(!data?.summary?.length)return;
  const grid=create('div','research-data-grid');
  for(const r of data.summary){
    if(!r.games)continue;
    researchCard(grid,benchmarkName(r.model), (r.rankSum/r.games).toFixed(2)+'位',
      r.games+'席戦 · トップ '+ratioText(r.top,r.games)+' · ラス '+ratioText(r.last,r.games)+' · 平均 '+Math.round(r.scoreSum/r.games).toLocaleString('ja-JP')+'点 · 和了 '+ratioText(r.wins,r.hands)+' · 放銃 '+ratioText(r.deals,r.hands));
  }
  el.append(grid,create('p','micro','同じモデルを複数席に置いた場合は合算。完了した対戦だけ集計。公式RiichiLabのレートとは別です。'));
}
$('benchmark-run').onclick=async()=>{
  if(researchBlocked())return;
  const status=$('benchmark-status'),controller=new AbortController(),job={controller};
  benchmarkJob=job;refreshResearch();
  benchmarkInputs.forEach(el=>el.disabled=true);
  $('benchmark-format').disabled=$('benchmark-games').disabled=true;
  $('benchmark-results').replaceChildren();status.textContent='AIを準備中…';
  try{
    const {runBenchmark}=await import('./ai-benchmark.js?v=0.45.0');
    const r=await runBenchmark({models:benchmarkInputs.map(el=>el.value),format:$('benchmark-format').value,
      games:Number($('benchmark-games').value),rule:'tenhou',signal:controller.signal,onProgress:p=>{
        if(benchmarkJob!==job)return;
        status.textContent=(p.phase==='loading'?'AIを準備中…':p.detail||'自動対戦中…')+' '+p.completed+' / '+p.total+'戦';
        paintBenchmark(p);
      }});
    paintBenchmark(r);status.textContent=(r.status==='cancelled'?'中止しました':'完了しました')+' · '+r.completed+' / '+r.total+'戦';
  }catch(e){if(e?.benchmark)paintBenchmark(e.benchmark);status.textContent=controller.signal.aborted?'中止しました。':'対戦を完了できませんでした。'+(e?.message||'');}
  finally{
    if(benchmarkJob===job)benchmarkJob=null;
    benchmarkInputs.forEach(el=>el.disabled=false);
    $('benchmark-format').disabled=$('benchmark-games').disabled=false;
    refreshResearch();if(review)study();
  }
};
$('benchmark-cancel').onclick=cancelBenchmark;
const statPercent=(n,d)=>d?(n/d*100).toFixed(1)+'%':'—';
const statPoints=(n,d)=>d?Math.round(n/d).toLocaleString('ja-JP')+'点':'—';
const dateFormat=new Intl.DateTimeFormat('ja-JP',{dateStyle:'short',timeStyle:'short'});
const statFilters=['stats-format','stats-opponent','stats-rule'];
function rankReport(list){
  $('stats-reset').hidden=!statFilters.some(id=>$(id).value);
  $('rank-report').hidden=!list.length;
  $('stats-overview').hidden=$('stats-data-note').hidden=!list.length;
  if(!list.length)return;
  $('rank-title').textContent='順位分布 · '+list.length+'戦';
  const counts=[0,0,0,0];
  for(const rec of list)counts[rec.rank-1]++;
  $('rank-list').replaceChildren(...counts.map((n,i)=>{
    const row=create('div','rank-row'),track=create('span','rank-track'),bar=create('span');
    row.dataset.rank=i+1;bar.style.width=100*n/list.length+'%';track.append(bar);
    row.append(create('b','',(i+1)+'位'),track,create('span','',n+'戦'),create('strong','',statPercent(n,list.length)));
    return row;
  }));
  const recent=list.slice(0,10).reverse();
  $('recent-count').textContent='直近'+recent.length+'戦の順位';
  $('recent-ranks').replaceChildren(...recent.map(r=>{
    const item=create('li','',String(r.rank));item.dataset.rank=r.rank;
    item.setAttribute('aria-label',r.rank+'位');return item;
  }));
}
$('stats-reset').onclick=()=>{for(const id of statFilters)$(id).value='';statsLimit=20;paintStats();};
function paintStats(){
  const list=filterStats(results,{format:$('stats-format').value,opponent:$('stats-opponent').value,rule:$('stats-rule').value});
  rankReport(list);
  const learning=$('learning-history');
  learning.replaceChildren(create('summary','','保存牌譜からの学習'));
  const ids=new Set(list.map(r=>r.id));
  const records=library.filter(e=>ids.has(e.id));
  const groups=new Map(records.map(e=>[e.format+'-'+e.rule,e]));
  for(const e of groups.values()){
    const profile=learnHistory(records,{format:e.format,rule:e.rule});
    const active=profile.matches>=3&&profile.hands.length>=12;
    const block=create('section','');
    block.append(create('strong','',matchFormat(e.format).label+' · '+ruleLabel(e.rule)),
      create('p','',profile.matches+'戦・'+profile.hands.length+'局'+(active?'　終局予測に利用可能':'　3戦・12局から終局予測')));
    if(profile.choices)block.append(create('p','','対立直で全立直者に通る牌を選べた'+profile.choices+'回のうち、選んだのは'+profile.safe+'回'));
    learning.append(block);
  }
  if(!groups.size)learning.append(create('p','','対局を終えると、この端末の保存牌譜から自動で集計します。'));
  const a=summarizeStats(list), m=a.matches, h=a.hands;
  const rows=[
    ['平均順位',m?(a.position/m).toFixed(2)+'位':'—',m+'戦'],
    ['トップ率',statPercent(a.first,m),a.first+' / '+m+'戦'],
    ['ラス率',statPercent(a.last,m),a.last+' / '+m+'戦'],
    ['和了率',statPercent(a.wins,h),a.wins+' / '+h+'局'],
    ['放銃率',statPercent(a.deals,h),a.deals+' / '+h+'局'],
    ['立直率',statPercent(a.riichi,h),a.riichi+' / '+h+'局'],
    ['副露率',statPercent(a.calls,h),a.calls+' / '+h+'局'],
    ['ツモ率',statPercent(a.tsumo,a.wins),a.tsumo+' / '+a.wins+'和了'],
    ['平均打点',statPoints(a.winPoints,a.wins),'和了1回あたり'],
    ['平均放銃点',statPoints(a.dealPoints,a.deals),'放銃1局あたり'],
    ['流局時聴牌率',statPercent(a.tenpai,a.draws),a.tenpai+' / '+a.draws+'回']
  ];
  $('stats-overview').replaceChildren(...rows.map(([label,value,detail])=>{
    const card=create('div','stats-metric'), number=create('dd','',value);
    card.append(create('dt','',label),number,create('dd','micro',detail));
    return card;
  }));
  $('stats-data-note').textContent=(m&&a.covered<m?'局ごとの成績は記録が残る '+a.covered+' / '+m+' 戦から集計。':'')+
    '流局時聴牌率は荒牌流局のみ。打点は本場・供託を除くよ。';
  const empty=$('stats-empty');empty.hidden=Boolean(m);
  empty.textContent=results.length?'この条件に合う対局はないよ。':'対局を終えると、ここに成績がたまるよ。';
  const reviewable=new Set(reviewEntries().filter(x=>x.moments?.length).map(x=>x.id));
  $('stats-results').replaceChildren(...list.slice(0,statsLimit).map(rec=>{
    const li=create('li','stats-result'), rank=create('span','stats-rank',rec.rank+'位'), details=create('div');
    rank.dataset.rank=String(rec.rank);
    const tags=[rec.at?dateFormat.format(rec.at):'',rec.format?matchFormat(rec.format).label:'形式不明',
      rec.rule?ruleLabel(rec.rule):'ルール不明',rec.friends?'友人卓':rec.cpus.map(cpuLabel).join('・')||'CPU・AI卓'];
    details.append(create('strong','',rec.score.toLocaleString('ja-JP')+'点'+(rec.point==null?'':' · '+formatLeaguePoint(rec.point))),create('small','micro',tags.filter(Boolean).join(' · ')));
    li.append(rank,details);
    if(reviewable.has(rec.id)){
      const button=create('button','','牌譜を見る');button.type='button';
      button.onclick=()=>{viewOffset=0;selected=rec.id;ptr=0;tab(true);scrollSurface();};
      li.append(button);
    }
    return li;
  }));
  $('stats-more').hidden=list.length<=statsLimit;
}
function showStats(){
  if(roundCueWait)return;
  cancelBenchmark();
  statsOpen=true;review=false;
  $('play-page').hidden=true;$('study-page').hidden=true;$('stats-page').hidden=false;
  $('play-tab').setAttribute('aria-pressed','false');$('study-tab').setAttribute('aria-pressed','false');
  $('stats-tab').setAttribute('aria-pressed','true');
  if(!game&&!guestMatch)releaseOrientation();
  updateLayout();cacheResults(library);refreshTopOptions();paintStats();scrollSurface();
}
function refreshTopOptions(replayVisible=false){
  syncScreen();
  const showLive=!statsOpen&&!review&&(!playingFriends||trainingEngine(current?.assistant)!=='off')&&!$('live').hidden&&document.documentElement.dataset.screen!=='table';
  const showReview=review&&replayVisible;
  $('live-view-options').toggleAttribute('data-solo',!playingFriends);
  $('live-view-options').hidden=!showLive;$('review-opponent-panel').hidden=!showReview;
  $('view-options').hidden=!showLive&&!showReview;
}
function tab(toStudy){
  if(toStudy&&roundCueWait)return;
  if(!toStudy)cancelBenchmark();
  statsOpen=false;$('stats-page').hidden=true;$('stats-tab').setAttribute('aria-pressed','false');
  analysisOpen=toStudy||analysisOpen;
  if(review&&!toStudy&&!game&&!guestMatch)releaseOrientation();
  review=toStudy;$('play-page').hidden=review;$('study-page').hidden=!review;
  $('play-tab').setAttribute('aria-pressed',String(!review));$('study-tab').setAttribute('aria-pressed',String(review));if(review)study();else{updateLayout();refreshTopOptions();}
}
$('play-tab').onclick=()=>tab(false);$('study-tab').onclick=()=>tab(true);$('stats-tab').onclick=showStats;
for(const id of statFilters)$(id).onchange=()=>{statsLimit=20;paintStats();};
$('stats-more').onclick=()=>{statsLimit+=20;paintStats();};
window.addEventListener('storage',e=>{if(e.key===STATS_KEY){results=mergeStats(savedResults(),[]);if(statsOpen)paintStats();}});
$('prev').onclick=()=>moveReview(ptr-1);$('next').onclick=()=>moveReview(ptr+1);
$('seek').oninput=()=>{ptr=+$('seek').value;study();};
$('matches').onchange=()=>{selected=$('matches').value;ptr=0;study();};
let prefs={};
try{prefs=JSON.parse(localStorage.getItem(PREF)||'{}')||{};}catch{}
const displayName=fallback=>prefs.joinName?.trim()?cleanName(prefs.joinName):fallback;
$('player-name').value=prefs.joinName??'';
$('player-name').oninput=()=>{
  prefs.joinName=$('player-name').value.trim()?cleanName($('player-name').value):'';
  savePrefs();
};
$('match-format').value=matchFormat(prefs.format).id;
const soundSetting=$('sound-setting'),soundLive=$('sound-live');
soundSetting.checked=soundLive.checked=prefs.sound===true;
for(const toggle of [soundSetting,soundLive])toggle.onchange=()=>{
  soundSetting.checked=soundLive.checked=toggle.checked;
  enableSound(toggle.checked);savePrefs();
  if(toggle.checked)sound('discard');
};
for(const id of ['start','join-start','room-start'])$(id).addEventListener('click',()=>enableSound(soundSetting.checked));
$('quick-discard').checked=prefs.quickDiscard===true;
$('quick-discard').onchange=savePrefs;
$('table-options').onclick=()=>{
  const button=$('table-options');
  button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));
};
$('setup-reveal').checked=prefs.reveal!==false;
$('live-hints').checked=prefs.hints??true;
$('match-rule').value=prefs.rule==null?'soul':rulePreset(prefs.rule);
$('cpu-speed').value=cpuSpeed(prefs.speed);
$('cpu-speed').onchange=savePrefs;
$('decision-limit').value=String(clockLimit(prefs.clockSeconds));
$('decision-limit').onchange=savePrefs;
function addMiaiTypes(select,prefix=''){
  const base=select.querySelector('option[value="miai"]');
  base.replaceWith(...miaiTypes.map(bot=>new Option(prefix+'Miai '+bot,miaiOption(bot))));
}
for(const id of ['assistant-ai','review-engine','friend-assist'])addMiaiTypes($(id),id==='friend-assist'?'練習対局 · ':'');
const normalReview=$('normal-review-ai');
addMiaiTypes(normalReview);
normalReview.value=miaiOption(prefs.normalReviewBot);
normalReview.onchange=()=>{savePrefs();updatePxrNote();};
function restoreAI(value,normalize){
  const engine=normalize(engineOf(value));
  return engine==='miai'?miaiOption(botOf(value)):engine;
}
$('assistant-ai').value=restoreAI(prefs.assistant,assistantId);
$('assistant-ai').onchange=()=>{savePrefs();updatePxrNote();};
const cpuInputs=[1,2,3].map(i=>$('cpu-'+i));
for(const [i,select] of cpuInputs.entries()){
  for(const id of cpuTypes){const o=create('option','',cpuLabel(id));o.value=id;select.append(o);}
  addMiaiTypes(select);
  select.value=restoreAI(prefs.cpus?.[i],cpuType);select.onchange=()=>{savePrefs();updatePxrNote();formatLabel(matchFormat($('match-format').value));};
}
for(const id of cpuTypes.filter(x=>x!=='friend'))$('stats-opponent').append(new Option(cpuLabel(id)+'を含む',id));
function updatePxrNote(){
  const withFriend=cpuInputs.some(x=>x.value==='friend');
  $('solo-assistant').hidden=withFriend;
  $('setup-reveal').closest('label').hidden=withFriend;
  $('friend-assist-options').hidden=!withFriend;
  const engine=engineOf($(withFriend?'friend-assist':'assistant-ai').value);
  const normal=withFriend&&engine==='off';
  $('normal-review-options').hidden=!normal;
  $('miai-guide').hidden=!normal&&engine!=='miai'&&!cpuInputs.some(x=>engineOf(x.value)==='miai');
  $('friend-assist-note').textContent=engine==='off'?'対局中のヒントはオフ。ホスト側でMiai '+botOf(normalReview.value)+'が裏で解析し、終局後に牌譜に反映します。初回のモデル読み込みは約52MBです。':'推奨表示をオフにしても、ホスト側で解析して対局後の牌譜に残します。';
  $('pxr-note').hidden=!cpuInputs.some(x=>x.value==='pxr')&&engine!=='pxr';
}
$('friend-assist').onchange=updatePxrNote;
updatePxrNote();
const auto={...ROUND_AUTO_DEFAULTS,tsumogiri:false,win:prefs.auto?.win===true};
const autoBar=$('auto-controls'),reachControl=$('reach-action'),handDock=$('hand-actions'),turnChoices=$('turn-choices');
const autoButtons=[...autoBar.querySelectorAll('[data-auto]')];
function paintAuto(){for(const button of autoButtons){
  const on=auto[button.dataset.auto];
  button.setAttribute('aria-pressed',String(on));
  button.dataset.state=on?'ON':'OFF';
  button.dataset.caption=({sort:'自動理牌',noCalls:on?'鳴きなし':'鳴きあり',win:'自動和了',tsumogiri:'ツモ切り'})[button.dataset.auto];
  if(button.dataset.auto==='noCalls')button.title='鳴きなし：'+(on?'オン':'オフ');
}}
function resetRoundOptions(){Object.assign(auto,ROUND_AUTO_DEFAULTS);paintAuto();}
function scheduleAuto() {
  clearTimeout(autoTimer);
  if(!pending||pending.sent||current?.practice?.first||$('quit-dialog').open)return;
  const p=pending,locked=afterRiichi(p.snapshot),a=automaticAction(humanOptions(p.legal,auto,locked),{...auto,locked});
  if(a)autoTimer=setTimeout(()=>{if(pending===p&&!$('quit-dialog').open)choose(a);},a.kind==='pass'?0:270);
}
for(const button of autoButtons)button.onclick=()=>{
  const key=button.dataset.auto;auto[key]=!auto[key];paintAuto();if(key==='win')savePrefs();
  if(!game&&!guestMatch)return;
  if(key==='sort'&&guestMatch&&latestSnapshot){
    const view=withGuestOrder(latestSnapshot);
    if(pending)pending.snapshot=view;
    liveRender(view);
  }else if(key==='sort'&&gameSeats){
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
const tiltButtons=[$('tilt-toggle'),$('review-tilt')];
const layoutButtons=[$('layout-toggle'),$('review-layout')];
function updateTilt(){
  if(tilt)void import('./webgl-table.js?v=0.54.0').catch(()=>{});
  document.documentElement.dataset.tilt=tilt?'on':'off';
  for(const button of tiltButtons){
    button.setAttribute('aria-pressed',String(tilt));
    button.textContent=tilt?'平面卓':'立体卓';
  }
}
for(const button of tiltButtons)button.onclick=()=>{
  tilt=!tilt;savePrefs();updateTilt();
  if(review)focusReviewBoard();
};
updateTilt();
let layoutPreference=['wide','stacked'].includes(prefs.layout)?prefs.layout:null;
const landscape=window.matchMedia('(orientation: landscape)');
const compactLandscape=window.matchMedia('(orientation: landscape) and (max-height: 600px)');
let analysisOpen=false, openedFullscreen=false, orientationRequest=0;
const surface=$('app-surface');
const reviewingBoard=()=>review&&!$('analysis-page').hidden;
function focusReviewBoard(){
  requestAnimationFrame(()=>{
    if(reviewingBoard())$('analysis-page').scrollIntoView({block:'start',behavior:'instant'});
  });
}
function syncScreen(){
  const html=document.documentElement;
  const inMatch=!$('live').hidden;
  const showMatchTools=reviewingBoard()||(inMatch&&Boolean(game||guestMatch)&&!review&&!statsOpen);
  $('layout-toggle').hidden=!showMatchTools;$('tilt-toggle').hidden=!showMatchTools;
  const split=html.dataset.layout==='wide'&&(inMatch||review||statsOpen);
  const mode=split?(review||statsOpen||analysisOpen?'analysis':'table'):'regular';
  html.dataset.screen=mode;
  $('compact-home').hidden=mode!=='table';
  const b=$('screen-switch');
  b.hidden=!split;
  b.textContent=mode==='table'?'分析・設定':'対局画面へ';
  if(!inMatch&&mode==='analysis')b.textContent='タイトルへ';
}
function scrollSurface(){surface.scrollTop=0;window.scrollTo(0,0);}
function refreshLayoutContent(){
  if(statsOpen){refreshTopOptions();paintStats();}
  else if(review)study();else{
    refreshTopOptions();
    if(!$('live').hidden&&latestSnapshot&&(game||guestMatch))liveRender(pending?.snapshot||latestSnapshot);
    else if(!$('live').hidden)$('live-advice-note').hidden=document.documentElement.dataset.screen!=='analysis';
  }
}
$('screen-switch').onclick=()=>{
  if(roundCueWait)return;
  if(document.documentElement.dataset.screen==='table'){
    analysisOpen=true;refreshLayoutContent();
  }else{
    analysisOpen=false;tab(false);refreshLayoutContent();
  }
  scrollSurface();$('screen-switch').focus({preventScroll:true});
};
$('compact-home').onclick=()=>$('home').click();
function savePrefs(){
  try{localStorage.setItem(PREF,JSON.stringify({normalReviewBot:botOf(normalReview.value),clockSeconds:clockLimit($('decision-limit').value),joinName:prefs.joinName,format:$('match-format').value,sound:soundSetting.checked,quickDiscard:$('quick-discard').checked,reveal:$('setup-reveal').checked,hints:playingFriends?prefs.hints:$('live-hints').checked,friendHints:prefs.friendHints,rule:$('match-rule').value,cpus:cpuInputs.map(x=>x.value),assistant:$('assistant-ai').value,speed:$('cpu-speed').value,auto:{win:auto.win},tilt,layout:layoutPreference}));}catch{}
}
function updateLayout(){
  const useWide=Boolean(game||guestMatch||reviewingBoard())&&(layoutPreference?layoutPreference==='wide':compactLandscape.matches);
  const html=document.documentElement;
  html.dataset.layout=useWide?'wide':'stacked';
  html.dataset.rotated=String(useWide&&!landscape.matches);
  for(const button of layoutButtons){
    button.setAttribute('aria-pressed',String(useWide));
    button.textContent=useWide?'縦画面':'横画面';
    button.setAttribute('aria-label',button.textContent+'レイアウトに切り替え');
  }
  syncScreen();
}
async function lockLandscape(n){
  const orientation=screen.orientation;
  if(!orientation?.lock||!window.matchMedia('(pointer: coarse)').matches||landscape.matches)return;
  if(!document.fullscreenElement&&!navigator.standalone&&!window.matchMedia('(display-mode: standalone)').matches){
    if(!document.documentElement.requestFullscreen)return;
    try{await document.documentElement.requestFullscreen({navigationUI:'hide'});openedFullscreen=true;}catch{return;}
  }
  if(n!==orientationRequest){if(openedFullscreen&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});return;}
  try{
    await orientation.lock('landscape');
    if(n!==orientationRequest)orientation.unlock?.();
  }catch{
    if(openedFullscreen&&document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
  }
}
function releaseOrientation(){
  ++orientationRequest;
  try{screen.orientation?.unlock?.();}catch{}
  if(openedFullscreen&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
  openedFullscreen=false;
}
for(const button of layoutButtons)button.onclick=()=>{
  const enable=document.documentElement.dataset.layout!=='wide', n=++orientationRequest;
  layoutPreference=enable?'wide':'stacked';analysisOpen=false;
  if(enable)void lockLandscape(n);else releaseOrientation();
  savePrefs();updateLayout();refreshLayoutContent();
  if(review)focusReviewBoard();else scrollSurface();
};
let layoutFrame;
for(const mq of [landscape,compactLandscape]){
  const onChange=()=>{cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(()=>{
    updateLayout();refreshLayoutContent();
    if(review)focusReviewBoard();
  });};
  if(mq.addEventListener)mq.addEventListener('change',onChange);else mq.addListener(onChange);
}
updateLayout();
function formatLeaguePoint(n){return (n>0?'+':'')+n.toFixed(1)+'P';}
function formatLabel(f){
  $('competition-note').hidden=!competitionPreset($('match-rule').value);
  $('format-badge').textContent='四人麻雀 · '+f.label+' · '+ruleLabel($('match-rule').value);
  $('start').textContent=cpuInputs.some(x=>x.value==='friend')?'友人卓を作る':f.label+'を始める';
}
formatLabel(matchFormat($('match-format').value));
$('match-format').onchange=()=>{formatLabel(matchFormat($('match-format').value));savePrefs();};
$('setup-reveal').onchange=savePrefs;
$('match-rule').onchange=()=>{formatLabel(matchFormat($('match-format').value));savePrefs();};
$('live-reveal').onchange=()=>{$('setup-reveal').checked=$('live-reveal').checked;savePrefs();paintLiveOpponents();};
$('live-hand-view').onchange=paintLiveOpponents;
$('review-reveal').onchange=study;$('review-hand-view').onchange=study;
$('live-hints').onchange=()=>{if(playingFriends)prefs.friendHints=$('live-hints').checked;savePrefs();if((game||guestMatch)&&latestSnapshot)liveRender(pending?.snapshot||latestSnapshot);};
function downloadJSON(file,data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  const a=create('a');a.href=url;a.download=file+'.json';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const services={
  goku:{name:'極雀',url:'https://gokujan.com/',tip:'「カスタム」にJSONを貼り付け、RIGELなどのAIを選択します。'},
  naga:{name:'NAGA',url:'https://naga.dmv.nico/naga_report/top/',tip:'「カスタム牌譜解析」にURLを貼り付けます。全局の場合は1局ずつ改行しています。'}
};
for(const id of Object.keys(services)){
  $('quick-'+id).onclick=()=>openArchive(reviewBase,activeReview,id);
}
$('quick-miai').onclick=()=>{
  if(!canReplay(activeReview)||game||guestMatch||replayJob||benchmarkJob)return;
  const data=replayChoice(activeReview);
  replayEngine=miaiOption(data.engine==='miai'?data.bot:activeReview.assistantBot);
  replayError='';
  study();
  void runReplay();
  $('review-progress').scrollIntoView({block:'nearest'});
};
function openArchive(base,view=base,service=''){
  if(!base)return;
  const record=base.finished&&(base.tenhou||makeRecord(base.paipu,base.format,base.rule));
  const dialog=$('archive-dialog'),select=$('archive-round'),note=$('archive-status'),manual=$('archive-manual');
  const reset=()=>{note.textContent='';manual.hidden=true;manual.value='';};
  reset();
  const target=services[service],link=$('archive-site');
  $('archive-title').textContent=target?target.name+'で解析':'牌譜保存';
  $('archive-save').hidden=$('archive-local').hidden=!!target;
  for(const id of Object.keys(services)){
    const button=$('archive-'+id);
    button.hidden=!!target&&service!==id;
    button.nextElementSibling.hidden=!!target;
    button.textContent=(target?'① ':'')+services[id].name+'用の'+(id==='goku'?'JSON':'URL')+'をコピー';
  }
  link.hidden=$('archive-tip').hidden=!target;
  if(target){
    link.href=target.url;
    link.textContent='② '+target.name+'を開く ↗';
    $('archive-tip').textContent=target.tip+' 料金やポイントは解析前に先方の画面でご確認ください。';
  }
  $('archive-options').hidden=!record;
  $('archive-missing').hidden=!!record;
  $('archive-local').onclick=()=>{
    const {players,tenhou,...item}=view;
    downloadJSON('mahjong-lab-'+item.id,{version:1,...item});
  };
  if(record){
    select.replaceChildren(new Option('全局（'+record.log.length+'局）','all'));
    record.log.forEach(([[n,h]],i)=>select.add(new Option('東南西北'[Math.floor(n/4)]+(n%4+1)+'局 '+h+'本場',String(i))));
    const anon=$('archive-anon');
    anon.checked=!!target;anon.onchange=select.onchange=reset;
    const output=()=>({...record,name:anon.checked?['東家','南家','西家','北家']:record.name,
      log:select.value==='all'?record.log:[record.log[Number(select.value)]]});
    $('archive-save').onclick=()=>downloadJSON('tenhou-'+base.id+'-'+select.value,output());
    const copy=async text=>{
      reset();
      try{await navigator.clipboard.writeText(text);note.textContent='コピーしました。';}
      catch{manual.hidden=false;manual.value=text;manual.focus();manual.select();note.textContent='下のテキストを選択してコピーしてください。';}
    };
    $('archive-naga').onclick=()=>copy(nagaLinks(output()));
    $('archive-goku').onclick=()=>copy(JSON.stringify(output()));
  }else $('archive-missing').textContent=base.finished?'全員分の記録がない過去の牌譜は外部解析用に変換できません。':'外部解析用の牌譜は対局終了後に保存できます。';
  dialog.showModal();
}
$('export').onclick=()=>openArchive(reviewEntries().find(x=>x.id===selected),activeReview);
let worker, req=0, requests=new Map(),gameSeats,pxr,prism;
function closePrism(reason){prism?.close(reason);prism=null;}
function closePxr(reason){pxr?.close(reason);pxr=null;}
function resetWorker(err) {
  for(const r of requests.values()){clearTimeout(r.timer);r.reject(err);}requests.clear();worker?.terminate();worker=null;
}
function rpc(data){
  if(!worker){
    worker=new Worker('./miai-worker.js?v=0.21.0',{type:'module'});
    worker.onmessage=({data:m})=>{const r=requests.get(m.id);if(!r)return;requests.delete(m.id);clearTimeout(r.timer);m.error?r.reject(Error(m.error)):r.resolve(m.data);};
    worker.onerror=()=>resetWorker(Error('Miaiを起動できませんでした。'));
  }
  return new Promise((resolve,reject)=>{
    const id=++req;
    const timer=setTimeout(()=>resetWorker(Error('Miaiから応答がありません。')),data.op==='init'?135000:20000);
    requests.set(id,{resolve,reject,timer});worker.postMessage({id,...data});
  });
}
function setupChoice(){
  const friendMode=$('friend-assist').value;
  const assistant=cpuInputs.some(x=>x.value==='friend')
    ?(friendMode==='off'?normalReview.value:friendMode):$('assistant-ai').value;
  return {format:$('match-format').value,rule:$('match-rule').value,trainingAI:trainingEngine(engineOf(friendMode)),
    opponentBots:cpuInputs.map(x=>botOf(x.value)),assistantBot:botOf(assistant),
    cpus:cpuInputs.map(x=>cpuType(engineOf(x.value))),assistant:assistantId(engineOf($('assistant-ai').value)),speed:cpuSpeed($('cpu-speed').value),clockSeconds:clockLimit($('decision-limit').value)};
}
function disableSetup(locked){
  $('start').disabled=locked;
  for(const el of $('setup-options').querySelectorAll('select,input'))el.disabled=locked;
  if(!locked)updatePxrNote();
}
function setPrivateMode(active){
  if(active!==playingFriends){
    if(active){prefs.hints=$('live-hints').checked;$('live-hints').checked=prefs.friendHints??true;}
    else $('live-hints').checked=prefs.hints??true;
  }
  playingFriends=active;
  $('live-hint-controls').hidden=active;$('live-opponent-panel').hidden=active;
  $('live-reveal').checked=!active&&$('setup-reveal').checked;refreshTopOptions();
}
function lobbyStatus(list){
  $('room-seats').replaceChildren(...list.map(({name},i)=>create('li','','友人 '+(i+1)+'：'+(name||'参加待ち'))));
  const missing=!list.length||list.some(x=>!x.name),busy=$('room-start').dataset.busy==='1';
  $('room-start').disabled=busy||missing;
  $('invite-recover').disabled=busy||!lobby||list.some(x=>x.name);
  const next=$('next-room-match');
  if(next){
    next.disabled=busy||missing;
    const notice=$('series-wait');
    if(notice)notice.textContent=missing?'空いた席があるよ。「招待リンク」で、同じ部屋に友人を呼べる。':'部屋はそのまま。ホストが次の対局を始められるよ。';
  }
}
function failRoom(message){
  goHome();status(message);
}
let relaySettings=null;
const relayDialog=$('relay-dialog'), relayFields=['relay-url','relay-user','relay-password'].map($);
for(const button of document.querySelectorAll('[data-relay-open]'))button.onclick=()=>{
  if(relayDialog.open)return;
  [relayFields[0].value,relayFields[1].value,relayFields[2].value]=relaySettings?
    [relaySettings.urls.join('\n'),relaySettings.username,relaySettings.credential]:['','',''];
  $('relay-status').textContent='';
  relayDialog.showModal();
};
function setRelaySettings(value){
  relaySettings=value;
  for(const button of document.querySelectorAll('[data-relay-open]')){
    button.textContent=value?'友人卓の中継設定（設定済み）':'友人卓の中継設定';
  }
  for(const input of relayFields)input.value='';
  relayDialog.close();
}
$('relay-clear').onclick=()=>setRelaySettings(null);
$('relay-form').onsubmit=e=>{
  if(e.submitter?.value==='close'){for(const input of relayFields)input.value='';return;}
  e.preventDefault();
  try{setRelaySettings(parseRelaySettings(...relayFields.map(x=>x.value)));}
  catch(err){$('relay-status').textContent=err.message;}
};
relayDialog.addEventListener('close',()=>{for(const input of relayFields)input.value='';});
async function showHost(config){
  const attempt=++session;
  const seats=config.cpus.flatMap((x,i)=>x==='friend'?[i+1]:[]);
  $('friend-mode-label').textContent=roomMode(config.trainingAI,config.assistantBot);
  roomConfig=config;friendRound=0;disableSetup(true);
  $('start-pane').hidden=true;$('friend-lobby').hidden=false;
  $('invite-link').value='';$('invite-copy').disabled=true;$('invite-line').hidden=true;$('invite-line').removeAttribute('href');$('lobby-status').textContent='部屋を作成中…';
  $('room-start').textContent='対局開始';$('room-connection').textContent='';
  lobbyStatus(seats.map(seat=>({seat,name:null})));
  try {
    const room=await hostRoom(seats,{trainingAI:config.trainingAI,assistantBot:config.assistantBot,
      relay:relaySettings,
      onReady(id){if(attempt!==session)return;
        const link=friendInviteURL(location.href,id,{revision:'0.54.0'});
        $('invite-link').value=link;
        $('invite-line').href=lineShareURL(link);
        $('room-connection').dataset.badge=roomBadge(id);
        $('lobby-status').textContent='友人の参加を待っているよ。';},
      onAvailability(online){if(attempt!==session)return;
        $('invite-copy').disabled=!online;
        $('invite-line').hidden=!online;
        if(online)$('lobby-status').textContent='友人の参加を待っているよ。';
        $('room-connection').textContent=(online?'招待を受け付け中':'招待サービスに接続し直しているよ')+
          ' · 部屋番号 '+$('room-connection').dataset.badge;},
      onChange(list){if(attempt===session)lobbyStatus(list);},
      onEnd(reason){if(lobby?.id&&lobby.id===room.id)failRoom(reason);}
    });
    if(attempt!==session){room.close();return;}
    lobby=room;lobbyStatus(room.roster());
  }catch(e){if(attempt===session){goHome();status(e.message);}}
}
$('invite-copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('invite-link').value);$('lobby-status').textContent='コピーしたよ。LINEのトークに貼り付けてね。';}
  catch{$('invite-link').focus();$('invite-link').select();$('invite-link').setSelectionRange(0,$('invite-link').value.length);$('lobby-status').textContent='リンクをコピーして、LINEのトークに貼ってね。';}
};
$('invite-recover').onclick=()=>{
  if(lobby?.refreshInvite({manual:true})){
    $('invite-copy').disabled=true;$('invite-line').hidden=true;
    $('lobby-status').textContent='招待の登録を復旧中… 同じ招待リンクで参加できます。';
  }else $('lobby-status').textContent='参加者がいない時に、招待を復旧できるよ。';
};
$('lobby-exit').onclick=()=>goHome();
$('room-start').onclick=()=>{if(lobby&&roomConfig)void startMatch(roomConfig,lobby);};
function setJoining(busy){
  for(const id of ['join-start','join-name','join-code'])$(id).disabled=busy;
}
function showJoin(prefill=''){
  tab(false);$('start-pane').hidden=true;$('friend-join').hidden=false;
  $('join-code').value=prefill;$('join-name').value=prefs.joinName??'';
  $('join-status').textContent='';$('join-diagnostic').hidden=true;setJoining(false);
}
$('join-open').onclick=()=>showJoin();
$('join-exit').onclick=()=>goHome();
$('join-start').onclick=async()=>{
  const input=$('join-code').value.trim(), id=isRoomId(input)?input:roomFromURL(input);
  if(!id){$('join-status').textContent='友人から届いた招待リンクを入れてね。';return;}
  const attempt=++session,name=cleanName($('join-name').value);
  prefs.joinName=$('join-name').value.trim()?name:'';
  $('player-name').value=prefs.joinName;savePrefs();
  setJoining(true);$('join-diagnostic').hidden=true;$('join-status').textContent='接続を準備中…';
  try{
    await prepareTiles();
    if(attempt!==session)return;
    const connection=await joinRoom(id,name,{
      relay:relaySettings,
      onStatus(value){if(attempt===session)$('join-status').textContent=value;},
      onDiagnostic(value){if(attempt===session&&!guestMatch){
        $('join-diagnostic').textContent='接続コード：'+value;
        $('join-diagnostic').hidden=false;
      }},
      onMessage(m){if(attempt===session)handleGuestMessage(m);},
      onEnd(reason){if(attempt!==session)return;
        if(guestMatch){failRoom(reason);return;}
        guest=null;setJoining(false);$('join-status').textContent=reason;}
    });
    if(attempt!==session){connection.close();return;}
    guest=connection;
  }catch(e){if(attempt===session){setJoining(false);$('join-status').textContent=e.message;}}
};
$('join-code').onkeydown=e=>{if(e.key==='Enter')$('join-start').click();};
$('join-name').onkeydown=$('join-code').onkeydown;
function withGuestOrder(view){
  if(!view?.hand)return view;
  const natural=view.hand.tiles;
  const order=auto.sort?[...natural].sort((a,b)=>'mpsz'.indexOf(a[0])-'mpsz'.indexOf(b[0])||
    (+a[1]||5)-(+b[1]||5)||(+a[1])-(+b[1])):keepTileOrder(handOrder,natural);
  handOrder=order;
  return {...view,hand:{...view.hand,tiles:[...order]}};
}
let guestRoundKey=null;
function handleGuestMessage(m){
  if(m.type==='welcome')$('join-status').textContent='入室したよ。ホストの開始を待っている。';
  if(m.type==='roster'&&Array.isArray(m.list)){
    $('join-status').textContent=roomMode(m.trainingAI,m.assistantBot)+' · 友人席 '+m.list.filter(x=>x?.name).length+' / '+m.list.length+' 人。ホストの開始を待っている。';
  }
  if(m.type==='start'){
    friendRound=Number.isSafeInteger(m.number)&&m.number>0?m.number:1;
    clearSeatDeclarations();guestMatch=true;receiveOpponentGaps.clear();setPrivateMode(true);pending=null;latestSnapshot=null;guestRoundKey=null;handOrder=[];riichi=false;auto.tsumogiri=false;resetRoundOptions();
    const f=matchFormat(m.config?.format),rule=rulePreset(m.config?.rule);
    $('format-badge').textContent='友人卓 '+friendRound+'戦目 · '+f.label+' · '+ruleLabel(rule);
    current={id:new Date().toISOString().replace(/[:.]/g,'-'),label:'友人卓 '+friendRound+'戦目 · '+f.label+' · '+new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}),format:f.id,rule,assistant:trainingEngine(m.config?.trainingAI),assistantBot:miaiType(m.config?.assistantBot),friends:true,moments:[]};
    $('friend-join').hidden=true;$('live').hidden=false;$('turn-text').removeAttribute('data-quiet');$('turn-text').textContent='対局を準備中…';$('match-message').textContent='';
    status('友人卓 · 対局中');analysisOpen=false;tab(false);updateLayout();refreshTopOptions();return;
  }
  if(!guestMatch)return;
  if(m.type==='discard-lead'){
    if(m.number===friendRound)advanceDiscard(m.player,m.index);
    return;
  }
  if(m.type==='decision-applied'){
    if(pending?.remote&&pending.turn===m.turn){
      const choice=pending.legal.find(x=>x.key===m.action?.key);
      if(choice)completeChoice(choice,Boolean(m.timedOut));
    }
    return;
  }
  if((m.type==='win-result'||m.type==='draw-result')&&m.number===friendRound&&Number.isSafeInteger(m.token)){
    const result=m.type==='draw-result'?publicDrawResult(m.result):publicWinResult(m.result);
    if(!result||!result.rows.some(r=>r.id===m.viewer)){failRoom('局の結果を受け取れなかったよ。');return;}
    const decision=showWinCard(result,m.viewer,{waiting:true});
    guestWinToken=m.token;
    void decision.then(ok=>{if(ok&&guestWinToken===m.token&&!guest?.readyForNext(m.token))failRoom('ホストとの接続が切れたよ。');});
    return;
  }
  if(m.type==='win-clear'&&m.number===friendRound&&m.token===guestWinToken){dismissWin();return;}
  if(m.type==='state'&&m.view?.hand&&Array.isArray(m.view.seats)&&m.view.seats.length===4){
    const round=m.view.round+'/'+m.view.honba,newRound=guestRoundKey!==round;
    if(newRound){sound('shuffle');guestRoundKey=round;resetRoundOptions();handOrder=[];stopOwnReflow();clearSeatDeclarations();}
    const view=receiveOpponentGaps.apply(withGuestOrder(m.view));riichi=false;
    const valid=Number.isSafeInteger(m.turn)&&Array.isArray(m.legal)&&m.legal.length;
    const ms=Number.isSafeInteger(m.remainingMs)&&m.remainingMs>=0&&m.remainingMs<=999000?m.remainingMs:null;
    pending=valid?{legal:m.legal,advice:current.assistant==='off'?[]:turnAdvice(m.advice,m.legal),snapshot:view,turn:m.turn,remote:ms!=null,
      deadline:ms==null?null:Date.now()+ms,reply:(_,key)=>{if(!guest?.choose(m.turn,key))failRoom('ホストとの接続が切れたよ。');}}:null;
    $('match-message').textContent=typeof m.view.resultMessage==='string'?m.view.resultMessage:'';
    if(view.tableSound==='draw'||view.tableSound==='discard')sound(view.tableSound);
    if(valid&&roundCueWait?.kind==='start')clearRoundCue(true);
    liveRender(view);
    if(newRound&&!valid){
      analysisOpen=false;tab(false);scrollSurface();
      void announceRoundStart(view);
    }
    showSeatDeclaration(view.declaration);scheduleAuto();
  }
  if(m.type==='finished'){
    if(m.number!=null&&m.number!==friendRound)return;
    dismissWin();
    clearTimeout(autoTimer);pending=null;guestMatch=false;current.finished=true;current.result={rank:[m.rank],scores:[m.score]};
    if(competitionPreset(current.rule)&&typeof m.point==='number'&&Number.isFinite(m.point))current.result.point=m.point;
    current.handStats=validHandStats(m.handStats);
    if(m.review)current.friendReview=m.review;
    if(m.tenhou)current.tenhou=m.tenhou;
    applyReview(current,m.rows,current.assistant==='off'?'miai':current.assistant,current.assistantBot);
    if(m.players?.length)current.players=m.players;
    if(Array.isArray(m.cpus))current.cpus=m.cpus.filter(x=>cpuTypes.includes(x));
    refreshDecisionClock();recordFinished(current);
    endScreen(m.rank,m.score,current.result.point);
  }
}
const initialRoom=roomFromURL();
if(initialRoom)showJoin(location.href);
$('start').onclick=()=>{
  const config=setupChoice();
  if(config.cpus.includes('friend'))void showHost(config);else void startMatch(config);
};
class FriendSeat extends Seat {
  constructor(i,room,slot,api,ui,assistant){
    super(i,api,ui,assistant);this.room=room;this.slot=slot;
    const show=event=>{
      trackDiscard(this.model,event);
      const view=snapshot(this);
      if(view&&event?.dapai)view.tableSound='discard';
      if(view&&(event?.zimo||event?.gangzimo))view.tableSound='draw';
      const declaration=seatDeclaration(event,this._menfeng);
      if(view&&declaration)view.declaration=declaration;
      if(view&&event?.hule){
        const h=event.hule, id=this.model.player_id[h.l];
        view.resultMessage=(game.model.player[id])+'の'+(h.baojia==null?'ツモ':'ロン')+' · '+h.defen+'点';
      }else if(view&&event?.pingju)view.resultMessage=event.pingju.name||'流局';
      this.room.state(this.slot,view);
    };
    this.view={kaiju(){},redraw:()=>show(),update:show,summary(){}};
  }
  async answer(legal=[]){
    const reply=this._callback;
    // Keep the per-seat model in sync even when the player has no choice.
    const result=await this.enqueue(this.current,legal);
    if(this.ui.cancelled()||!legal.length){reply({});return;}
    const view=snapshot(this),priority=game?.ronPriority(this.seat);
    const options=reactionsAfterRon(humanOptions(legal,{},afterRiichi(view)),priority);
    if(!options.length||priority!=null&&options.every(a=>a.kind==='pass')){reply({});return;}
    const rows=afterRiichi(view)?[]:adviceFor(result,options);
    this.ui.record(this.seat,view,rows);
    this.room.ask(this.slot,view,options,reply,rows);
  }
}
async function startMatch(config,host=null,practice=null){
  cancelReplay();cancelBenchmark();
  const s=host?session:++session,f=matchFormat(config.format),preset=rulePreset(config.rule),speed=cpuSpeed(config.speed),clockSeconds=clockLimit(config.clockSeconds);
  if(host&&$('room-start').dataset.busy==='1')return;
  const out=host?($('live').hidden?$('lobby-status'):$('match-message')):$('start-status');
  if(host){
    if(host.roster().some(x=>!x.name)){out.textContent='友人席がそろってから始めてね。';return;}
    $('room-start').dataset.busy='1';lobbyStatus(host.roster());out.textContent='友人卓を準備中…';
  }
  disableSetup(true);
  const seating=seatOpponents(config.cpus), cpus=seating.map(x=>x.type);
  const assistant=host?trainingEngine(config.trainingAI):assistantId(config.assistant);
  const bots=sessionBots(seating,config.opponentBots,config.assistantBot);
  let loading='Miai';
  try {
    if(assistant==='miai'||cpus.includes('miai')){
      out.textContent='Miaiのモデルを読み込み中…';
      await rpc({op:'init',eastOnly:f.eastOnly,bots});
    }
    if(s!==session)return;
    if(assistant==='epsilon'||cpus.includes('epsilon')){
      loading='Epsilon-Prism';out.textContent=loading+' のモデルを準備中…';
      prism=openPrism();await prism.init();
      if(s!==session)return;
    }
    if(assistant==='pxr'||cpus.includes('pxr')){
      loading='pxr';out.textContent='pxrのモデルを読み込み中…';
      pxr=openPxr(message=>{if(s===session)out.textContent='pxr：'+message+'…';});
      await pxr.init();
    }
    if(s!==session)return;
    out.textContent='牌を準備中…';
    await prepareTiles();
    if(s!==session)return;
    if(host){
      loading='友人卓';
      const series=host.begin({format:f.id,rule:preset,clockSeconds,trainingAI:assistant,assistantBot:bots[0]});
      if(!series)throw Error('まだ友人席がそろっていないよ。');
      friendNames=Object.fromEntries(seating.flatMap(({slot},i)=>series.names[slot]?[[i+1,series.names[slot]]]:[]));
      friendRound=series.number;
    }
  }catch(e){
    if(s!==session)return;
    closePrism(e);closePxr(e);
    if(loading==='Miai')resetWorker(e);
    out.textContent=loading+'を開始できなかったよ。'+e.message;
    if(host){delete $('room-start').dataset.busy;lobbyStatus(host.roster());}
    else disableSetup(false);
    return;
  }
  out.textContent='';$('start-pane').hidden=true;$('friend-lobby').hidden=true;$('live').hidden=false;$('match-message').textContent='';
  delete $('room-start').dataset.busy;
  analysisOpen=false;tab(false);setPrivateMode(Boolean(host));status(host?'友人卓 · 対局中':'対局中');selected='';ptr=0;
  startHands=[];handOrder=[];latestSnapshot=null;pending=null;riichi=false;auto.tsumogiri=false;resetRoundOptions();formatLabel(f);
  if(host)$('format-badge').textContent='友人卓 '+friendRound+'戦目 · '+f.label+' · '+ruleLabel(preset);
  $('live-hand-view').value='current';paintLiveOpponents();
  current={id:new Date().toISOString().replace(/[:.]/g,'-'),label:(host?'友人卓 '+friendRound+'戦目 · ':'')+new Date().toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'})+' '+f.label+' · '+ruleLabel(preset),format:f.id,rule:preset,cpus,assistant,assistantBot:bots[0],bots,speed,friends:Boolean(host),moments:[]};
  if(practice)current.practice=practice;
  let seeking=!!practice,openingCue=Promise.resolve();
  const walls=[];
  const book=host?reviewBook():null;
  const match=current;
  const passive=host&&assistant==='off'?backgroundReview(
    ()=>cpus.includes('miai')?null:rpc({op:'init',eastOnly:f.eastOnly,bots}),
    (seat,events)=>rpc({op:'feed',seat,events}),
    ()=>s===session&&current===match
  ):null;
  const warned=new Set();
  const roomViewers=Object.fromEntries(seating.map(({slot},i)=>[slot,i+1]));
  const resolveLocalReaction=()=>{
    if(!pending||s!==session||!game)return false;
    const priority=game.ronPriority(0);
    const legal=reactionsAfterRon(pending.legal,priority);
    if(priority==null||legal===pending.legal)return false;
    pending.legal=legal;
    const skip=legal.find(a=>a.kind==='pass');
    if(!legal.some(a=>a.kind==='hora')&&!$('quit-dialog').open){
      if(skip)choose(skip);
      else{const p=pending;pending=null;liveRender(p.snapshot);p.reply({});}
      return true;
    }
    return false;
  };
  const ui={
    record:book?.record,snapshot,cancelled:()=>s!==session,ask(p){
      if(s!==session)return;
      book?.record(0,p.snapshot,p.advice);
      if(!practice&&timeoutChoice(p.legal))p.deadline=Date.now()+clockSeconds*1000;
      pending=p;
      if(!resolveLocalReaction()){liveRender(p.snapshot);scheduleAuto();}
    },
    showRoundStart:()=>openingCue,
    async showResult(event){
      if(s!==session||!game)return;
      const model=game.model;
      const build=event.hule?buildWinResult:buildDrawResult;
      const result=build(event.hule??event.pingju,model,{round:(W[model.zhuangfeng]||'東')+(model.jushu+1)+'局',
        nameFor:id=>model.player[id]});
      if(!result)return;
      const guests=host?.showWin(result,roomViewers);
      if(s!==session)return;
      const decision=showWinCard(result,0,{waiting:Boolean(guests)});
      if(guests){await Promise.all([decision,guests.wait]);guests.clear();dismissWin();}
      else await decision;
    },
    error(e,engine='miai',seat){
      if(s!==session)return;
      const name=cpuLabel(engine);
      status(name+'にエラー');
      $('match-message').textContent=seat===0?name+'はこの場面で推奨を出せなかったよ。対局は続行できるよ。':['epsilon','pxr'].includes(engine)?name+'を続けられないため、CPU 強めで続行するよ。':'Miaiで解析できない場面があったよ。対局は続行できる。';
      console.warn(name+': '+e.message);
      if(['epsilon','pxr'].includes(engine)){
        if(engine==='epsilon')closePrism(e);else closePxr(e);
        for(const [i,cpu] of cpus.entries())if(cpu===engine){cpus[i]='strong';game.model.player[i+1]=cpuLabel('strong');}
      }
    },
    fallback(engine){if(!warned.has(engine)){warned.add(engine);status(cpuLabel(engine)+'の一部の手は代替CPUで続行');}}
  };
  const api={feed(seat,events,legal){
    if(s!==session)return Promise.resolve(null);
    if(seat&&cpus[seat-1]==='pxr'&&pxr)return pxr.feed(seat,events,legal);
    const human=seat===0||cpus[seat-1]==='friend';
    if(prism&&(human?assistant:cpus[seat-1])==='epsilon')return prism.feed(seat,events,legal);
    if(human&&passive){
      const view=legal?.length?snapshot(gameSeats[seat]):null;
      passive.push(seat,events,view?result=>book.record(seat,view,adviceFor(result,legal)):null);
      return Promise.resolve(null);
    }
    if(human&&assistant==='pxr'&&pxr)return pxrRecommendation(pxr,events,legal,seat);
    if(worker&&((human&&assistant==='miai')||cpus[seat-1]==='miai'))return rpc({op:'feed',seat,events});
    return Promise.resolve(null);
  }};
  gameSeats=[0,1,2,3].map(i=>i&&cpus[i-1]==='friend'?new FriendSeat(i,host,seating[i-1].slot,api,ui,assistant):i&&isDenno(cpus[i-1])?dennoPlayer(cpus[i-1]):new Seat(i,api,ui,i?cpus[i-1]:assistant));
  const hostRender=()=>{if(!seeking&&!pending)liveRender(snapshot(gameSeats[0]));};
  gameSeats[0].view={
    kaiju(){},redraw(){
      if(s!==session)return;
      if(!seeking)sound('shuffle');
      resetRoundOptions();trackDiscard(gameSeats[0].model);handOrder=[];stopOwnReflow();clearSeatDeclarations();$('match-message').textContent='';
      if(!host)startHands=openingHands(game?.model);
      hostRender();
      if(!seeking){
        analysisOpen=false;tab(false);scrollSurface();
        openingCue=announceRoundStart(latestSnapshot);
      }
    },update(ev){
      if(s!==session)return;
      if(seeking){trackDiscard(gameSeats[0].model,ev);return;}
      playEvent(ev);trackDiscard(gameSeats[0].model,ev);
      hostRender();showSeatDeclaration(seatDeclaration(ev,gameSeats[0]._menfeng));
      if(ev?.hule){
        const b=gameSeats[0].model,h=ev.hule,n=b.player_id[h.l];
        $('match-message').textContent=(game.model.player[n])+'の'+(h.baojia==null?'ツモ':'ロン')+' · '+h.defen+'点';
      }
      if(ev?.pingju)$('match-message').textContent=ev.pingju.name||'流局';
    },summary(){}
  };
  const rules=matchRules(f,preset);
  game=new Majiang.Game(gameSeats,async paipu=>{
    if(s!==session)return;
    if(passive){
      await passive.finish();
      if(s===session&&current===match&&requests.size)resetWorker(Error('自動解析を終了しました'));
    }
    if(s!==session||current!==match)return;
    current.finished=true;current.result={scores:paipu.defen,rank:paipu.rank};
    if(competitionPreset(preset))current.result.point=Number(paipu.point[0]);
    // A network table never persists the host's omniscient log.
    if(!host){current.paipu=paipu;current.walls=walls;}
    else current.friendReview=playerReview(paipu,0);
    current.handStats=statsFromPaipu(paipu);
    if(host){
      // Keep masked views for replay analysis. Export the complete table separately.
      const humans=[0,...cpus.flatMap((type,i)=>type==='friend'?[i+1]:[])];
      applyReview(current,book.rows(0),assistant==='off'?'miai':assistant,bots[0]);
      const playersFor=viewer=>humans.filter(id=>id!==viewer).map(id=>{
        const shared=id===0||host.shares(seating[id-1].slot);
        const review=shared?playerReview(paipu,id):null;
        return {name:paipu.player[id],offset:(id-viewer+4)%4,review,
          rows:review?book.rows(id):undefined};
      });
      current.players=playersFor(0);
      const bySlot=Object.fromEntries(seating.flatMap(({slot},i)=>cpus[i]==='friend'?[[slot,{
        players:playersFor(i+1),rows:book.rows(i+1),review:playerReview(paipu,i+1),point:competitionPreset(preset)?Number(paipu.point[i+1]):undefined,handStats:statsFromPaipu(paipu,i+1),cpus:['friend',...cpus.filter((_,n)=>n!==i)]
      }]]:[]));
      if(humans.every(id=>id===0||host.shares(seating[id-1].slot)))
        current.tenhou=makeRecord(paipu,f.id,preset);
      host.finish(resultsByRoomSlot(seating,paipu),bySlot,current.tenhou);
    }
    closePrism();closePxr();recordFinished(current);game=null;endScreen(paipu.rank[0],paipu.defen[0],current.result.point);
  },rules,'Mahjong Lab · '+f.label);
  game.onRonClaim=()=>queueMicrotask(()=>{
    if(s!==session||!game)return;
    if(pending&&!resolveLocalReaction()){liveRender(pending.snapshot);scheduleAuto();}
    if(host)for(const [slot,id] of Object.entries(roomViewers))host.prioritizeRon(Number(slot),game.ronPriority(id));
  });
  let resume;
  if(practice){
    game.last=()=>{if(s===session)finishPractice();};
    resume=seekGame(game,practice.target);
    seeking=false;
    $('format-badge').textContent='打ち直し · 成績対象外';
    status('打ち直し · この局のみ');
  }else if(!host){
    const deal=game.qipai.bind(game);
    game.qipai=()=>{
      const shan=new Majiang.Shan(rules);
      walls.push(shan._pai.slice());
      deal(shan);
    };
  }
  opponentGaps=captureOpponentGaps(game,hand=>hand?handParts(hand):null);
  // Commit the discard after its short lead-in. No reaction timer starts
  // until the rules engine has actually placed the tile in the river.
  const placeDiscard=game.dapai.bind(game);
  game.dapai=discard=>{
    if(ui.cancelled())return;
    const model=game.model,wind=model.lunban,id=model.player_id[wind];
    const index=discardSlot(handParts(model.shoupai[wind]),discard);
    if(index<0||(!host&&!rackMotion.matches))return placeDiscard(discard);
    host?.advance(id,index);
    advanceDiscard(id,index);
    setTimeout(()=>{if(!ui.cancelled())placeDiscard(discard);},ADVANCE_MS);
  };
  paceCpuDiscards(game,()=>match.speed,{
    isCpu:id=>id>0&&cpus[id-1]!=='friend',cancelled:ui.cancelled
  });
  game.model.player=[displayName(host?'ホスト':'あなた'),...cpus.map((c,i)=>{
    if(c!=='miai')return friendNames[i+1]||cpuSeatLabel(c,i+1);
    const duplicate=cpus.some((other,j)=>i!==j&&other===c&&bots[j+1]===bots[i+1]);
    return engineLabel(c,bots[i+1])+(duplicate?String(i+1):'');
  })];
  game.dwell=0;game.wait=0;updateLayout();refreshTopOptions();if(resume)resume();else game.kaiju();
}
function endScreen(rank,score,point){
  handDock.hidden=true;turnChoices.replaceChildren();
  stopOwnReflow();
  releaseOrientation();updateLayout();
  $('turn-text').removeAttribute('data-quiet');
  analysisOpen=false;if(!review)refreshTopOptions();
  $('turn-text').textContent=(playingFriends?friendRound+'戦目終了':'対局終了')+' · あなたは '+rank+' 位（'+score+' 点'+(Number.isFinite(point)?' · '+formatLeaguePoint(point):'')+'）';
  const reviewButton=create('button',lobby?'':'primary','この対局を検討');
  reviewButton.dataset.record='';reviewButton.type='button';reviewButton.onclick=()=>{selected=current.id;ptr=0;tab(true);};
  const exit=create('button','','タイトルに戻る');exit.type='button';exit.onclick=()=>goHome();
  const choices=[reviewButton,exit];
  if(current.tenhou||current.paipu){
    const save=create('button','','牌譜保存');
    save.dataset.record='';save.type='button';save.onclick=()=>openArchive(current);
    choices.splice(1,0,save);
  }
  if(lobby&&roomConfig){
    const next=create('button','primary','同じ部屋で次の対局');next.id='next-room-match';next.type='button';
    next.onclick=()=>{if(lobby&&roomConfig)void startMatch(roomConfig,lobby);};
    const invite=create('button','','招待リンク');invite.type='button';invite.onclick=()=>{
      if(!lobby)return;
      $('live').hidden=true;$('friend-lobby').hidden=false;$('room-start').textContent='次の対局を始める';
      $('lobby-status').textContent='同じ招待リンクを使えるよ。';lobbyStatus(lobby.roster());refreshTopOptions();
    };
    const note=create('span','micro');note.id='series-wait';
    if(playingFriends)$('match-message').textContent='';
    choices.unshift(next,invite);
    $('actions').replaceChildren(...choices,note);lobbyStatus(lobby.roster());
  }else{
    if(guest&&playingFriends)$('match-message').textContent='この部屋のまま、ホストが次の対局を始められるよ。';
    $('actions').replaceChildren(...choices);
  }
  $('live-advice-note').textContent='対局が終わったよ。「牌譜検討」で振り返れる。';
  if(review)study();
}
function goHome(){
  outgoing=null;stopSounds();
  points.close();++session;clearTimeout(autoTimer);clearTimeout(rackGapTimer);dismissWin();clearSeatDeclarations();stopOwnReflow();
  const old=pending;pending=null;armedDiscard=null;previewKey=null;previewTouch=null;refreshDecisionClock();
  if(game){game.stop();game=null;old?.reply({});}
  if(current&&!current.finished){
    bookmarks.delete(current.id);
    if(selected===current.id){selected='';ptr=0;activeReview=reviewBase=null;}
    current=null;
  }
  lobby?.close();lobby=null;guest?.close();guest=null;guestMatch=false;friendNames={};roomConfig=null;friendRound=0;
  closePrism();closePxr();resetWorker(Error('対局を終了しました'));
  latestSnapshot=null;gameSeats=null;riichi=false;handOrder=[];opponentGaps=null;receiveOpponentGaps.clear();
  $('live').hidden=true;$('start-pane').hidden=false;$('friend-lobby').hidden=true;$('friend-join').hidden=true;
  handActionsObserver?.disconnect();handDock.hidden=true;turnChoices.replaceChildren();
  setBoardRoot($('board'));$('actions').replaceChildren();$('start-status').textContent='';delete $('room-start').dataset.busy;
  disableSetup(false);setPrivateMode(false);formatLabel(matchFormat($('match-format').value));
  if(roomFromURL()){const url=new URL(location.href);url.hash='';history.replaceState(null,'',url);}
  status('');analysisOpen=false;releaseOrientation();updateLayout();tab(false);scrollSurface();$('home').focus();
}
const quit=$('quit-dialog');
$('home').onclick=()=>{
  if(roundCueWait)return;
  if(game||guestMatch){
    if(quit.open)return;
    $('quit-desc').textContent=current?.practice?'打ち直しを終了して元の局面に戻るよ。':playingFriends?'退出すると全員の対局が終了します。今回の対局の牌譜とお気に入りは保存されません。':'途中で終了すると、今回の対局の牌譜とお気に入りは保存されません。';
    quit.querySelector('[value="quit"]').textContent=current?.practice?'終了して牌譜へ':'終了してタイトルへ';
    quit.returnValue='stay';clearTimeout(autoTimer);quit.showModal();
  }else goHome();
};
quit.onclose=()=>{if(quit.returnValue==='quit'){if(current?.practice)finishPractice();else goHome();}else scheduleAuto();};
cacheResults(library);

function refreshSetupSummary(){
  const label=id=>$(id).selectedOptions[0]?.textContent||'';
  const friends=cpuInputs.filter(x=>x.value==='friend').length;
  $('opponent-summary').textContent=friends?'友人 '+friends+'人と対局':new Set(cpuInputs.map(x=>x.value)).size===1?label('cpu-1')+' × 3':'AI 3人・個別設定';
  $('assist-summary').textContent=label(friends?'friend-assist':'assistant-ai');
  $('play-summary').textContent=label('cpu-speed')+' · '+label('decision-limit')+($('quick-discard').checked?' · 1タップ':' · 2タップ');
}
$('setup-options').addEventListener('change',refreshSetupSummary);
refreshSetupSummary();
$('jump-board').onclick=focusReviewBoard;
$('jump-reason').onclick=()=>document.querySelector('.review-side').scrollIntoView({block:'start'});
