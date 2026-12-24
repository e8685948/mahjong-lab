import {matchId} from './review-history.js?v=0.36.0';
import {kindOf} from './hand-charts.js?v=0.26.0';
import {replayDiscards} from './defense.js?v=0.26.0';

const valid=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isSafeInteger);
const index=q=>4*q.zhuangfeng+q.jushu;
const seats=[0,1,2,3];

// Learn only from the local player's completed recordings. Rebuilding this
// small empirical distribution also handles deletions and the history cap.
export function learnHistory(entries,context){
  const seen=new Set(),hands=[];
  let matches=0,safe=0,choices=0;
  for(const e of entries){
    const id=matchId(e?.id);
    if(!e?.id||id===matchId(context.id)||seen.has(id)||e.finished!==true||
      e.source==='riichilab'||e.perspective||e.practice||e.rule!==context.rule||e.format!==context.format)continue;
    seen.add(id);
    const log=e.paipu?.log??e.friendReview?.log;
    const start=hands.length;
    if(Array.isArray(log))for(let i=0;i<log.length;i++){
      const q=log[i]?.[0]?.qipai,next=log[i+1]?.[0]?.qipai;
      const end=Array.isArray(log[i])?log[i].at(-1):null;
      if(!valid(q?.defen)||!seats.includes(q.jushu)||!seats.includes(q.zhuangfeng)||(!end?.hule&&!end?.pingju))continue;
      let after,repeat=false;
      if(next&&valid(next.defen)){
        const step=index(next)-index(q);
        if(step!==0&&step!==1)continue;
        repeat=step===0;
        after=seats.map(j=>next.defen[(j+4-step)%4]);
      }else if(i===log.length-1&&valid(e.paipu?.defen)&&seats.includes(e.paipu.qijia)){
        after=seats.map(j=>e.paipu.defen[(e.paipu.qijia+q.jushu+j)%4]);
        repeat=log[i].some(x=>x?.hule?.l===0)||!!end.pingju?.shoupai?.[0];
      }else continue;
      hands.push({delta:after.map((v,j)=>v-q.defen[j]),repeat});
    }
    if(hands.length>start)matches++;
    for(const f of Array.isArray(e.moments)?e.moments:[]){
      const s=f?.snapshot,p=/^d([mps][0-9]|z[1-7])_?$/.exec(f?.key??'')?.[1];
      if(!p||f.forced||s?.seats?.length!==4||s.seats[0]?.riichi||!Array.isArray(s.hand?.tiles))continue;
      const threats=s.seats.slice(1).filter(a=>a?.riichi);
      if(!threats.length||!threats.every(a=>Array.isArray(a.river)))continue;
      const legal=replayDiscards(f);
      if(!Array.isArray(legal))continue;
      const common=t=>threats.every(a=>a.river.concat(a.passed??[]).some(x=>kindOf(x)===kindOf(t)));
      if(!legal.some(t=>kindOf(t)===kindOf(p))||!legal.some(common)||!legal.some(t=>!common(t)))continue;
      choices++;if(common(p))safe++;
    }
  }
  return {matches,hands,choices,safe};
}

export function placementInput(s,format,history){
  const scores=s.seats.map(a=>a.score),starter=s.seats.findIndex(a=>a.starter);
  if(!valid(scores))return null;
  const m=/^([東南西北])([1-4])局/.exec(s.round);
  const stage=m?'東南西北'.indexOf(m[1])*4+Number(m[2])-1:-1;
  const last=format==='south'?7:format==='east'?3:-1;
  const learned=last>=0&&stage>=0&&stage<=last&&history?.matches>=3&&history.hands.length>=12;
  return {scores,starter,stage,last,hands:learned?history.hands:[]};
}

export function rankOf(scores,starter,competition=false){
  let rank=1;
  for(let i=1;i<4;i++){
    if(scores[i]>scores[0])rank++;
    else if(scores[i]===scores[0]&&!competition){
      if(starter<0)rank+=.5;
      else if((i+4-starter)%4<(4-starter)%4)rank++;
    }
  }
  return rank;
}

// Replay empirical changes by wind. This is a bootstrap estimate, not a new
// game engine. Common random draws keep candidate comparisons paired.
export function projectRank(input,outcome,rule,trial){
  const p=input.placement;
  if(!p)return null;
  const scores=p.scores.map((v,i)=>v+outcome.changes[i]);
  let stage=p.stage,dealer=(4-input.me)%4,repeat=outcome.repeat;
  let seed=(Math.imul(trial+1,2654435761)>>>0);
  for(let n=0;p.hands.length&&n<32;n++){
    if(rule['トビ終了あり']&&Math.min(...scores)<0)break;
    if(repeat&&stage===p.last&&rule['オーラス止めあり']&&scores[dealer]>=30000&&
      rankOf(seats.map(i=>scores[(i+dealer)%4]),p.starter<0?-1:(p.starter+4-dealer)%4)===1)break;
    if(!repeat){stage++;dealer=(dealer+1)%4;}
    if(stage>p.last&&(!rule['延長戦方式']||Math.max(...scores)>=30000||stage>p.last+4))break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const sample=p.hands[Math.floor(seed/4294967296*p.hands.length)];
    for(const i of seats)scores[(dealer+i)%4]+=sample.delta[i];
    repeat=sample.repeat;
  }
  return rankOf(scores,p.starter,!!rule['競技ルール']);
}

export function pushAdvice(options,results,threats,profile){
  if(!threats||results.length<2)return '';
  const byRisk=results.map((r,i)=>({...r,i})).sort((a,b)=>a.loss-b.loss||a.win-b.win);
  const safe=byRisk[0],attack=byRisk.at(-1);
  if(attack.loss-safe.loss<.02)return '候補間の放銃率の差は2ポイント未満。手の進み方も確認しよう。';
  const difference=safe.rank-attack.rank;
  const clear=safe.rank!=null&&attack.rank!=null&&Math.abs(difference)>Math.max(.03,2*attack.errors[safe.i]);
  const pointGap=attack.net-safe.net;
  const dir=clear?(difference>0?'押し寄り':'引き寄り'):'押し引きは拮抗';
  const reason=clear?'平均順位は'+options[difference>0?attack.i:safe.i].label+'が'+Math.abs(difference).toFixed(2)+'位分有利。':'順位差は試行のばらつきの範囲です。';
  const safety=options[safe.i].label+'は'+options[attack.i].label+'より放銃率が'+((attack.loss-safe.loss)*100).toFixed(1)+'ポイント低め。';
  const conflict=clear&&difference*pointGap<0?'局収支と順位で有利な選択が逆になります。':'';
  const habit=profile?.choices>=10&&profile.safe/profile.choices<.4&&threats.includes('立直')?
    '過去の対立直では共通の安全牌を選べた'+profile.choices+'回中'+(profile.choices-profile.safe)+'回で別の牌を選択。今回も安全牌を確認しよう。':'';
  return dir+'。'+safety+reason+conflict+habit;
}
