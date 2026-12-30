import {doraDisplayPairs} from './dora-tile.js?v=0.58.3';
import {tileArt} from './tile-art.js';
import {loadState,saveAnswer,deriveHypothesis,exportAnswers,TAGS,readDeck,mergeDeck,DECK_KEY,previewAnswerRestore,restoreAnswers} from './reason-quiz-store.js?v=0.58.3';
const $=id=>document.getElementById(id),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const name=p=>{const k=p?.slice(0,2);return k?.[0]==='z'?'東南西北白發中'[+k[1]-1]:k?(k[1]==='0'?'赤5':k[1])+({m:'萬',p:'筒',s:'索'}[k[0]]??''):''};
const tile=(p,extra='')=>{const e=make('span','rq-tile '+extra+(/\*/.test(p)?' declared':'')+(/[-+=]/.test(p)?' called':'')+(/_/.test(p)?' tsumogiri':''));const img=make('img');img.src=tileArt(p);img.alt=name(p);img.draggable=false;e.append(img);return e};
let cases=[],state,index=0,dirty=false,storage,pendingRestore=null;
const c=()=>cases[index];
function updateStatus(txt){$('rq-status').textContent=txt}
function renderSummary(){const items=Object.values(state.answers).filter(a=>cases.some(c=>c.id===a.id));$('rq-count').textContent=items.length+' / '+cases.length+' 問に回答済み';$('rq-progress').textContent='第'+(index+1)+'問 / 回答 '+items.length+'件';const counts={};for(const a of items)for(const tag of a.hypothesis.axes)counts[tag]=(counts[tag]??0)+1;
 $('rq-summary').replaceChildren(...Object.entries(counts).map(([tag,n])=>make('span','rq-chip',(TAGS.find(t=>t[0]===tag)?.[1]??'その他')+' '+n+'件')));$('rq-export').disabled=!items.length;
 for(let i=0;i<cases.length;i++)$('rq-select').options[i].textContent=(state.answers[cases[i].id]?'✓ ':'')+'第'+(i+1)+'問';
}
function showHypothesis(h){$('rq-hypothesis').hidden=!h;if(!h)return;$('rq-tags').replaceChildren(...h.axes.map(id=>make('span','rq-chip',TAGS.find(t=>t[0]===id)?.[1]??'その他')));$('rq-hyp-text').textContent=h.text;$('rq-plan').replaceChildren(...(h.verificationPlan??deriveHypothesis(h.text).verificationPlan).map(p=>make('li','',p)))}
function choice(r,title){const box=make('div','rq-choice'),desc=make('div');desc.append(make('strong','',title+' '+name(r.key.slice(1))),make('small','',typeof r.prob==='number'?'推奨度 '+(r.prob*100).toFixed(1)+'%':'推奨度の記録なし'),make('small','',(r.shanten===0?'聴牌':r.shanten+'向聴')+' / '+r.total+'枚'),make('small','',r.safeAgainst?.length?r.safeAgainst.join('・')+'家の現物':''));
 box.append(tile(r.key.slice(1)),desc);return box;
}
function render(){const q=c(),s=q.snapshot;const me=s.seats[0];$('rq-round').textContent=s.round+' '+s.honba+'本場 '+me.wind+'家 '+(me.river.length+1)+'巡目';$('rq-wall').textContent='残り '+s.wall+'枚 / 供託 '+s.sticks;
 $('rq-dora').replaceChildren(...doraDisplayPairs(s.dora).map(({indicator,dora})=>{const pair=make('span','rq-dora-pair');pair.append(make('span','','ドラ表示牌'),tile(indicator,'mini'),make('span','','→ ドラ'),tile(dora,'mini'));return pair}));
 $('rq-seats').replaceChildren(...[...s.seats].sort((a,b)=>'東南西北'.indexOf(a.wind)-'東南西北'.indexOf(b.wind)).map(x=>{const card=make('div','rq-seat'+(x===me?' self':'')),title=make('div','rq-seat-title');title.append(make('b','',x.wind+(x===me?'（自分）':'')),make('span','',x.score.toLocaleString()+'点'));if(x.riichi)title.append(make('span','rq-riichi','立直'));const river=make('div','rq-river');river.append(...x.river.map(p=>tile(p)));card.append(title,river);
 if(x.melds?.length){const melds=make('div','rq-melds');melds.append(make('span','','副露 '));for(const m of x.melds){for(const digit of m.slice(1).match(/[0-9]/g)??[])melds.append(tile(m[0]+digit));}card.append(melds)}return card}));
 $('rq-hand').replaceChildren(...s.hand.tiles.map(p=>tile(p)),...(s.hand.draw?[tile(s.hand.draw,'draw')]:[]));
 $('rq-candidates').replaceChildren(choice(q.selected,'Miai'),choice(q.alternative,'比較'));
 $('rq-reason').value=state.answers[q.id]?.reason??'';showHypothesis(state.answers[q.id]?.hypothesis);dirty=false;updateStatus('');$('rq-select').value=String(index);$('rq-prev').disabled=index===0;$('rq-next').disabled=index===cases.length-1;renderSummary();
}
function persist(){try{clearRestore();state=saveAnswer(storage,state,c().id,$('rq-reason').value);dirty=false;showHypothesis(state.answers[c().id].hypothesis);renderSummary();updateStatus('この端末に保存しました。仮説は検証待ちです。');return true}catch(e){updateStatus(e.message||'保存できませんでした');return false}}
function go(n){if(n<0||n>=cases.length)return;if(dirty&&!persist()){if(!confirm('保存できていない入力を破棄して移動しますか？')){$('rq-select').value=String(index);return}}index=n;render()}
$('rq-next').onclick=()=>go(index+1);$('rq-prev').onclick=()=>go(index-1);$('rq-select').onchange=()=>go(+$('rq-select').value);$('rq-reason').oninput=()=>{clearRestore();dirty=true;updateStatus('未保存')};$('rq-save').onclick=persist;
$('rq-export').onclick=async()=>{if(dirty&&!persist())return;const data=exportAnswers(state,cases),file=new File([JSON.stringify(data,null,2)],'mahjong-lab-reason-hypotheses.json',{type:'application/json'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'麻雀ラボ 打牌理由の仮説'});return}catch(e){if(e.name==='AbortError')return}}const u=URL.createObjectURL(file),a=make('a');a.href=u;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function loadCases(next){cases=next;const select=$('rq-select');select.replaceChildren();
 if(!cases.length){$('rq-loading').hidden=false;$('rq-loading').textContent='問題ファイルを読み込んでください。';$('rq-study').hidden=true;return}
 for(let i=0;i<cases.length;i++)select.append(new Option('第'+(i+1)+'問',String(i)));
 index=cases.findIndex(q=>!state.answers[q.id]);if(index<0)index=0;$('rq-loading').hidden=true;$('rq-study').hidden=false;render();
}
try{storage=localStorage;state=loadState(storage);loadCases(readDeck(storage.getItem(DECK_KEY)))}catch(e){$('rq-loading').textContent=e.message+'。再読み込みして確認してください。'}
function clearRestore(){pendingRestore=null;$('rq-restore-preview').hidden=true}
function showRestore(raw){
 const plan=previewAnswerRestore(state,cases,raw);
 pendingRestore=raw;
 $('rq-restore-summary').textContent='新規 '+plan.newAnswers.length+'件 / 同じ回答 '+plan.same.length+'件 / 競合 '+plan.conflicts.length+'件 / 未取得 '+plan.missing.length+'件 / 局面の不一致 '+plan.mismatched.length+'件';
 $('rq-restore-conflicts').replaceChildren(...plan.conflicts.map(a=>make('li','', '第'+(cases.findIndex(c=>c.id===a.id)+1)+'問: 端末「'+state.answers[a.id].reason.slice(0,120)+'」 / ファイル「'+a.reason.slice(0,120)+'」')));
 $('rq-restore-keep').disabled=!plan.newAnswers.length;
 $('rq-restore-overwrite').hidden=!plan.conflicts.length;
 $('rq-restore-preview').hidden=false;
 $('rq-import-status').textContent='回答を確認してください。まだ書き込んでいません。未取得・不一致の回答は復元対象外です。';
}
function applyRestore(overwrite){
 if(!pendingRestore)return;
 try{
  if(dirty)throw Error('先に入力中の理由を保存してください');
  const raw=pendingRestore,live=loadState(storage);
  if(JSON.stringify(live)!==JSON.stringify(state)){state=live;showRestore(raw);throw Error('端末の回答が変更されました。再確認してから復元してください')}
  if(overwrite&&!confirm('表示された競合回答をファイルの内容で上書きしますか？'))return;
  const result=restoreAnswers(storage,state,cases,raw,{overwriteConflicts:overwrite});
  state=result.state;clearRestore();
  if(cases.length)render();
  $('rq-import-status').textContent=result.restored+'件を復元・端末内に保存しました。'+(overwrite?'':'既存の競合回答は保持しました。');
 }catch(err){$('rq-import-status').textContent=err.message||'復元できませんでした。'}
}
$('rq-restore-keep').onclick=()=>applyRestore(false);
$('rq-restore-overwrite').onclick=()=>applyRestore(true);
$('rq-restore-cancel').onclick=()=>{clearRestore();$('rq-import-status').textContent='復元を取り消しました。'};
$('rq-import').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{
 clearRestore();
 if(dirty&&!persist())throw Error('先に入力中の理由を保存してください');
 if(file.size>20*1024*1024)throw Error('ファイルが大きすぎます');
 const raw=await file.text(),data=JSON.parse(raw);
 if(data?.kind==='mahjong-lab-reason-hypotheses'){state=loadState(storage);showRestore(data);return}
 const next=mergeDeck(storage,raw);loadCases(next);$('rq-import-status').textContent=next.length+'問を読み込み・端末内に保存しました。';
 }catch(err){$('rq-import-status').textContent=err.message||'読み込めませんでした。'}finally{e.target.value=''}};
