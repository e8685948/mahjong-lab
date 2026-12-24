// Independent, explanatory single-ron scenarios, inspired by the public
// Mortal AI Coach project's distinction between AI recommendation and score
// transitions: https://github.com/tetsue-1113/mortal-ai-coach
// No opponent hands, learned probabilities, or future events are used.
import {dangerLevels,opponentOrder} from './hand-charts.js?v=0.26.0';

const formatPoints=n=>n.toLocaleString('ja-JP');
const validContext=s=>s?.seats?.length===4&&s.seats.every(x=>Number.isInteger(x.score)&&/^[東南西北]$/.test(x.wind))&&
  Number.isInteger(s.honba)&&s.honba>=0&&Number.isInteger(s.sticks)&&s.sticks>=0;

// The current score snapshot already reflects accepted riichi deposits.
// If all players' initial seating is known, ties are decided by starting
// order; otherwise retain the ambiguity rather than guessing.
export function currentRank(s,scores){
  const starter=s.seats.findIndex(x=>x.starter===true);
  const tied=scores.slice(1).some(x=>x===scores[0]);
  const order=i=>(i-starter+4)%4;
  const rank=1+scores.slice(1).filter((x,j)=>x>scores[0]||
    (starter>=0&&x===scores[0]&&order(j+1)<order(0))).length;
  return {rank,ambiguous:tied&&starter<0};
}

export function singleRon(s,winner,loser,base){
  if(!validContext(s)||![winner,loser].every(i=>Number.isInteger(i)&&i>=0&&i<4)||
    winner===loser||!Number.isInteger(base)||base<=0)return null;
  const scores=s.seats.map(x=>x.score),before=currentRank(s,scores);
  const payment=base+300*s.honba,deposit=1000*s.sticks;
  scores[winner]+=payment+deposit;
  scores[loser]-=payment;
  return {scores,before,after:currentRank(s,scores),payment,deposit,delta:scores[0]-s.seats[0].score};
}

const pointsFor=dealer=>dealer?[5800,12000,18000]:[3900,8000,12000];
const isThreat=s=>s.riichi||(s.melds??[]).filter(m=>/[+=-]/.test(m)).length>=2;
export function outcomeScenarios(s,p){
  if(!validContext(s)||s.seats[0].riichi)return [];
  const levels=p?dangerLevels(s,p):[];
  const own=s.seats[0],ownValues=pointsFor(own.wind==='東');
  const opponents=opponentOrder.map(({seat,label})=>({
    seat,label,op:s.seats[seat],safety:levels.find(x=>x.seat===seat)
  }));
  const targets=opponents.filter(x=>isThreat(x.op));
  // If no obvious attack exists, use the closest score rival as a study
  // example; this does not imply they are ready or dangerous.
  if(!targets.length)targets.push(opponents.slice().sort((a,b)=>
    Math.abs(a.op.score-own.score)-Math.abs(b.op.score-own.score))[0]);
  return targets.map(({seat,label,op,safety})=>{
    const oppValues=pointsFor(op.wind==='東');
    const safe=Boolean(safety?.known&&['現物','立直後に通過'].includes(safety.level));
    return {seat,label,wind:op.wind,threat:isThreat(op),riichi:!!op.riichi,safe,
      lines:['中打点例','満貫','跳満'].map((label,i)=>({
        label,winBase:ownValues[i],lossBase:oppValues[i],
        win:singleRon(s,0,seat,ownValues[i]),loss:singleRon(s,seat,0,oppValues[i])
      }))};
  });
}
const rankText=x=>x.rank+'位'+(x.ambiguous?'相当（同点）':'');
const movement=x=>rankText(x.before)+'→'+rankText(x.after)+'・'+formatPoints(x.scores[0])+'点（'+(x.delta>=0?'+':'−')+formatPoints(Math.abs(x.delta))+'）';
export function outcomeLines(s,p){
  return outcomeScenarios(s,p).map(x=>({
    heading:x.label+'（'+x.wind+'家'+(x.riichi?'・立直':x.threat?'・2副露以上':'・点差の近い相手')+'）',
    note:x.safe?'この打牌はこの相手への現物等。放銃側は別の打牌をした場合の仮定。':x.riichi?'立直者。実際の打点やこの牌で放銃するかは不明。':'相手の聴牌・打点や放銃の発生は未確定。',
    lines:x.lines.map(y=>y.label+'：ロン '+formatPoints(y.winBase)+'点 → '+movement(y.win)+' ／ 放銃 '+formatPoints(y.lossBase)+'点 → '+movement(y.loss))
  }));
}

export function pressureNote(s,p){
  const scenarios=outcomeScenarios(s,p);
  const changes=scenarios.filter(x=>x.threat&&!x.safe).map(x=>({x,m:x.lines[1].loss}))
    .filter(({m})=>m.after.rank>m.before.rank).sort((a,b)=>b.m.after.rank-a.m.after.rank||b.m.payment-a.m.payment);
  if(!changes.length)return '';
  const {x,m}=changes[0];
  return x.label+'（'+x.wind+'家）へ満貫を放銃すると、'+formatPoints(m.payment)+'点の失点で'+rankText(m.before)+'から'+rankText(m.after)+'に後退する。実際の打点・放銃率は不明。';
}
