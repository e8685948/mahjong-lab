import {outcomeLines} from './advice-outcomes.js?v=0.43.0';
import {compareDiscards,situationContext,positionReasons} from './advice-comparison.js?v=0.48.0';
import {tileName} from './game-adapter.js?v=0.38.0';
import {defenseChoices,replayDiscards} from './defense.js?v=0.26.0';
import {analyzeDiscards,shantenLabel} from './tile-analysis.js?v=0.25.0';
import {yakuGuide} from './yaku-guide.js?v=0.25.0';
import {pointTargets} from './table-aids.js?v=0.24.0';
import {matchFormat,matchRules} from './match-settings.js?v=0.12.1';

const norm=k=>k?.replace(/^([dr][mpsz]\d)_$/,'$1');
export function voteGroups(types,maps,moments){
  const groups={split:[],same:[],alone:[],risk:[]};
  moments.forEach((f,i)=>{
    if(f.forced||f.snapshot?.seats?.[0]?.riichi)return;
    const keys=types.map(t=>norm(maps.get(t)?.get(i)?.[0]?.key));
    if(!keys.every(Boolean))return;
    if(new Set(keys).size===1){
      groups.same.push(i);
      if(f.key&&norm(f.key)!==keys[0])groups.alone.push(i);
      return;
    }
    groups.split.push(i);
    if(!keys.every(k=>/^[dr][mpsz]/.test(k)))return;
    const def=defenseChoices(f.snapshot,replayDiscards(f));
    if(!def)return;
    const risks=keys.map(k=>def.choices.find(c=>c.p.slice(0,2)===k.slice(1))?.worst);
    if(risks.every(Number.isFinite)&&new Set(risks).size>1)groups.risk.push(i);
  });
  return groups;
}
const tileList=ps=>ps.map(tileName).join(' ')||'なし';
const label=r=>(r.reach?'立直・':'')+'打'+tileName(r.p);
const stats=r=>label(r)+'なら'+shantenLabel(r.shanten)+'、'+(r.shanten?'受け入れ':'待ち')+r.tiles.length+'種'+r.total+'枚'+(r.furiten?'（フリテン）':'')+'。';
const seatNames=['自分','下家','対面','上家'];
export function questionText(f,votes,question){
  const s=f.snapshot;
  return ['四人麻雀の検討です。公開情報から判断し、確定事項と推測を区別して日本語で簡潔に説明してください。',
    s.round+' '+s.honba+'本場　供託'+s.sticks+'本　残り'+s.wall+'枚　ドラ表示牌 '+tileList(s.dora),
    '手牌 '+tileList(s.hand.tiles)+'　ツモ '+(tileName(s.hand.draw)||'なし'),
    ...s.seats.map((x,i)=>seatNames[i]+' '+x.wind+'家 '+x.score+'点 '+(x.riichi?'立直 ':'')+'副露・槓 '+(x.melds?.join(' ')||'なし')+'　河 '+tileList(x.river||[])),
    '選択 '+f.chosen,...votes,'質問 '+question].join('\n');
}
function scoreRange(row,s,entry){
  if(row.shanten)return 'まだ聴牌前です。打点は待ちと役が決まってから比較できます。';
  const original=[...s.hand.tiles,...(s.hand.draw?[s.hand.draw]:[])];
  original.splice(original.indexOf(row.p),1);
  const h=Majiang.Shoupai.fromString(original.join('')+(s.hand.melds??[]).map(m=>','+m).join(''));
  const wind='東南西北',param=Majiang.Util.hule_param({rule:matchRules(matchFormat(entry.format),entry.rule),zhuangfeng:wind.indexOf(row.roundWind),menfeng:wind.indexOf(row.seatWind),lizhi:row.reach?1:0,baopai:s.dora});
  const lines=[];
  for(const t of row.tiles.filter(x=>x.count)){
    const ron=!row.furiten&&Majiang.Util.hule(h,t.p+'+',param)?.defen;
    const tsumo=Majiang.Util.hule(h.clone().zimo(t.p),null,param)?.defen;
    lines.push(tileName(t.p)+'　ロン '+(ron||'—')+' ／ ツモ計 '+(tsumo||'—'));
  }
  return lines.length?lines.join('\n')+'\n通常牌での概算（裏ドラ・一発・本場・供託を除く）。':'待ち牌の残りは見えている範囲で0枚です。';
}
function explain(topic,ctx){
  const {entry,ptr,frameAdvice,name,summary,locked}=ctx;
  const f=entry.moments[ptr],s=f.snapshot,a=frameAdvice?.[0];
  const prefix=a?name+'の第一候補は「'+a.label+'」。':'この手のAI候補は未取得です。';
  if(topic===4){
    const indices=[];
    for(let i=ptr;i>=0;i--){
      const v=entry.moments[i].snapshot;
      if(v.round!==s.round||v.honba!==s.honba||v.wall<s.wall)break;
      if(summary.grades.has(i))indices.push(i);
    }
    const diff=indices.filter(i=>!summary.grades.get(i).match).reverse();
    return !indices.length?'この局のここまでの判断は未評価です。AIを選んで解析してください。':
      s.round+'のここまでに'+name+'と一致した判断は'+(indices.length-diff.length)+' / '+indices.length+'手。'+
      (diff.length?'\n見直す候補　'+diff.slice(-4).map(i=>(i+1)+'手目 '+entry.moments[i].chosen).join('、')+'。違いは必ずしも悪手ではありません。':'');
  }
  if(topic===3){
    const targets=pointTargets(s,entry.rule).filter(t=>t.i&&!t.ahead);
    const guide=targets.length?targets.map(t=>seatNames[t.i]+'との差 '+t.gap+'点。直撃 '+(t.direct??'範囲外')+' ／ 他家から '+(t.other??'範囲外')+' ／ ツモ '+(t.draw?t.draw.child+(s.seats[0].wind==='東'?'オール':'・'+t.draw.parent):'範囲外')).join('\n')+'\n本場・供託を考慮した相手別の逆転目安。連荘や終局条件は含みません。':'現在トップ。点差と親番を確認し、失点した場合の順位変動に注意しましょう。';
    const scenarios=outcomeLines(s,/^[dr][mpsz]/.test(a?.key??'')?a.key.slice(1,3):null);
    return guide+(scenarios.length?'\n\n単独ロンを仮定した点棒・着順の変動（本場・供託込み、発生確率ではありません）\n'+scenarios.map(x=>[x.heading,x.note,...x.lines].join('\n')).join('\n\n'):'');

  }
  if(locked)return '立直後のため通常の打牌選択はできません。直前の立直判断を確認してみましょう。';
  const legal=replayDiscards(f);
  const list=[a,{key:f.key},...legal.map(p=>({key:'d'+p}))].filter(Boolean);
  const rows=analyzeDiscards(s,list),row=rows.find(r=>r.key===a?.key)||rows.find(r=>r.key===f.key);
  if(!row)return prefix+'\n自分の選択は「'+f.chosen+'」。打牌の比較は手牌が揃った打牌局面で確認できます。';
  const d=defenseChoices(s,legal);
  if(topic===1){
    if(!d)return prefix+'\n立直・2副露以上の相手はいません。安全が確定したわけではありません。'+stats(row);
    const safe=d.top,other=rows.find(r=>r.p===safe.p.slice(0,2));
    const risk=d.choices.find(c=>c.p.slice(0,2)===row.p);
    return prefix+'\n'+d.targets+'。守備を優先するなら打'+tileName(safe.p)+'が候補です。\n'+safe.risks.map(x=>x.label+'　'+x.why).join('\n')+
      '\n'+stats(row)+(other&&other.p!==row.p?stats(other):'')+(risk&&risk.worst>safe.worst?' 推奨手には守備候補より高い危険度が見込まれます。':'')+' 危険度は公開情報からの推定です。';
  }
  const g=yakuGuide(s,row,entry.rule);
  if(topic===2)return stats(row)+'\n'+(row.shanten?'狙える役（推測）':'待ちの役候補')+'　'+(g.names.join('・')||'未確定')+'\n'+g.plans.slice(0,2).map(x=>x.why).join('\n')+'\n'+scoreRange(row,s,entry);
  const played=rows.find(r=>r.key===f.key);
  const alt=played&&norm(played.key)!==norm(row.key)?played:rows.filter(r=>r.p!==row.p).sort((x,y)=>x.shanten-y.shanten||y.total-x.total)[0];
  const facts=[stats(row),alt&&stats(alt),...positionReasons(s,row,alt),...(alt?compareDiscards(s,row,alt,{deep:true}).slice(2):[]),
    situationContext(s),g.names.length?'役の候補は'+g.names.join('・')+'。':''];
  return prefix+'\n打牌理由（推測）\n'+facts.filter(Boolean).map(x=>'・'+x).join('\n');

}
export function localQuestion(query,ctx){
  const q=query.normalize('NFKC').trim(),f=ctx.entry.moments[ctx.ptr];
  if(!q)return '質問を入力してください。';
  const s=f.snapshot,m=q.match(/(赤?)([1-9一二三四五六七八九])([萬万筒索mps])/i);
  const honor=q.match(/([東南西北白發発中])(?:を?切|打|は|の安全)/);
  if((m||honor)&&!ctx.locked){
    const num=m&&(Number(m[2])||'一二三四五六七八九'.indexOf(m[2])+1);
    const p=m?({萬:'m',万:'m',筒:'p',索:'s'}[m[3]]||m[3].toLowerCase())+(m[1]?'0':num)
      :'z'+('東南西北白發中'.indexOf(honor[1].replace('発','發'))+1);
    const legal=replayDiscards(f),option=legal.find(x=>x.slice(0,2)===p);
    if(!option)return tileName(p)+'はこの局面の打牌候補にありません。';
    const a=ctx.frameAdvice?.[0];
    const [row,alt]=analyzeDiscards(s,[{key:'d'+option},...(a?[a]:[])]);
    if(!row)return 'この手の枚数を計算できません。';
    const d=defenseChoices(s,legal)?.choices.find(x=>x.p.slice(0,2)===p);
    return stats(row)+(alt?'\n'+ctx.name+'は'+stats(alt):a?'\n'+ctx.name+'の候補は'+a.label+'。':'')+
      (d?'\n'+d.risks.map(x=>x.label+'　'+x.why).join('\n'):'')+
      (row.shanten===0?'\n'+scoreRange(row,s,ctx.entry):'');
  }
  const topic=[/なぜ|なに切|何切|理由|受け入れ|何を切/,/押|降|オリ|安全|危険|守備/,/役|打点|染め|ホンイツ|混一色|ダマ|リーチ|立直/,/着順|逆転|順位|条件|点差|オーラス/,/反省|復習|振り返/].findIndex(re=>re.test(q));
  return topic>=0?explain(topic,ctx):'端末では打牌候補・押し引き・役・着順などを確認できます。さらに詳しい質問は局面と一緒にコピーして相談してください。';
}
const $=id=>document.getElementById(id);
let topic=0,previous;
export function showCoach(ctx){
  const {entry,ptr,maps,typeLabel,name,frameAdvice}=ctx,f=entry.moments[ptr];
  const panel=$('coach');
  panel.hidden=!entry.finished||!!entry.publicOnly||!f.snapshot?.hand;
  if(panel.hidden)return;
  if(previous!==f){$('coach-query').value='';previous=f;}
  $('coach-status').textContent='';$('coach-manual').hidden=true;
  const buttons=[...$('coach-topics').children];
  const render=()=>{
    if(!panel.open)return;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===topic)));
    $('coach-answer').textContent=explain(topic,ctx);
  };
  buttons.forEach((b,i)=>b.onclick=()=>{topic=i;render();});
  panel.ontoggle=render;render();
  $('coach-ask').onclick=()=>{$('coach-status').textContent=localQuestion($('coach-query').value,ctx);};
  $('coach-copy').onclick=async()=>{
    const votes=maps?[...maps].map(([t,m])=>typeLabel(t)+' '+(m.get(ptr)?.[0]?.label||'候補なし')):[name+' '+(frameAdvice?.[0]?.label||'候補なし')];
    const text=questionText(f,votes,$('coach-query').value.trim()||buttons[topic].textContent);
    try{await navigator.clipboard.writeText(text);$('coach-status').textContent='コピーしました。質問先に貼り付けてください。';}
    catch{const box=$('coach-manual');box.hidden=false;box.value=text;box.focus();box.select();$('coach-status').textContent='選択した内容をコピーしてください。';}
  };
}
