// Only public actions and counts, never an opponent's hand or policy vector.
// Keep detailed exceptions bounded independently of match length.
export function recordMiai(audit,event){
  if(event.stage==='river'){
    audit.observed++;
    if(event.actual===event.selected)return;
    audit.riverMismatch++;
  }else{
    audit.decisions++;
    if(event.discard)audit.discards++;
    if(event.byId&&event.discard){
      audit.identified++;
      if(event.byId!==event.selected)audit.idMismatch++;
    }
    if(event.source==='cpu')audit.cpu++;
    if(event.source==='policy')audit.recovered++;
    if(event.source==='reach')audit.reach++;
    if(event.raw&&event.top){
      audit.compared++;
      if(event.raw!==event.top)audit.diff++;
    }
    if(event.top&&event.discard){
      audit.ranked++;
      if(event.top!==event.selected)audit.disagree++;
    }
    if((!event.byId||event.byId===event.selected)&&event.source==='reply'&&(!event.top||event.raw===event.top))return;
    if(event.source==='reach'&&event.selected===event.top)return;
  }
  audit.history.push(event);
  if(audit.history.length>60)audit.history.shift();
}
export function newAudit(){
  return {identified:0,idMismatch:0,decisions:0,discards:0,ranked:0,disagree:0,observed:0,riverMismatch:0,
    compared:0,diff:0,cpu:0,recovered:0,reach:0,history:[]};
}

export function auditLines(a,tileName){
  const lines=['モデルの選択IDと打牌の不一致 '+a.idMismatch+' / '+a.identified+'件',
    '選択した打牌と河の不一致 '+a.riverMismatch+' / '+a.observed+'件',
    '第1候補と選択した打牌の違い '+a.disagree+' / '+a.ranked+'件',
    '牌指定なしの立直を候補から補完 '+a.reach+'件、回答の代わりに候補を採用 '+a.recovered+'件、代替CPU '+a.cpu+'件'];
  const label=k=>!k?'不明':/^[dr][mpsz][0-9]_?$/.test(k)?
    (k[0]==='r'?'立直・':'')+'打'+tileName(k.slice(1,3))+(k.endsWith('_')?'（ツモ切り）':''):
    ({pass:'見送り',hora:'和了',ryukyoku:'流局',chi:'チー',pon:'ポン',ankan:'暗槓',daiminkan:'明槓',kakan:'加槓'})[k.match(/^[a-z]+?(?=[mpsz][0-9]|$)/)?.[0]]??'その他';
  for(const e of a.history.slice().reverse()){
    const reason=e.stage==='river'?'河の不一致':e.source==='cpu'?'代替CPU':e.source==='policy'?'候補から補完':e.source==='id'?'選択IDから補完':e.byId&&e.byId!==e.selected?'選択IDと異なる回答':'第1候補と異なる回答';
    lines.push('第'+e.round+'局目・席'+e.seat+'・'+e.turn+'巡目　'+reason+'（'+label(e.stage==='river'?e.selected:e.byId&&e.byId!==e.selected?e.byId:e.top)+' → '+label(e.actual??e.selected)+'）');
  }
  return lines;
}
