import {dangerLevels} from './hand-charts.js?v=0.26.0';
import {bucket,tileBucket} from './risk-buckets.js?v=0.51.0';
import {riskCounts,sampleGames,sampleHands} from './risk-data.js?v=0.51.0';

const classes={suji:'スジ',end:'無筋の一九牌',honor:'字牌',other:'その他の数牌'};
function rate(key){
  const [n,hits]=riskCounts[key]??[0,0];
  return n>=200&&hits>=8?hits/n:null;
}
function percent(x){
  if(x==null)return '資料不足';
  if(x<.001)return '0.1%未満';
  return '約'+Number((100*x).toFixed(x<.1?1:0))+'%';
}

export function opponentRisk(snapshot,p){
  if(!Array.isArray(snapshot?.seats)||snapshot.seats.length!==4||snapshot.seats.some(s=>!s))return [];
  return dangerLevels(snapshot,p).map(({seat,label,level})=>{
    const s=snapshot.seats[seat];
    if(!Array.isArray(s.river)||!Array.isArray(s.melds)||s.riichi==null)return {label,text:'情報なし'};
    const key=bucket(s),group=tileBucket(s,p);
    const calls=s.melds.filter(m=>/[+=-]/.test(m)).length;
    const state=s.riichi?'立直':calls+'副露・河'+s.river.length+'枚';
    const ready=s.riichi?'聴牌':('聴牌率 '+percent(rate(key)));
    const risk=group==='safe'?level+'でロンなし':
      '危険度 '+level+'（'+classes[group]+'）・ロン可能 '+percent(rate(key+'/'+group));
    return {label,state,text:ready+' ／ '+risk};
  });
}

export const riskNote='CPU東風戦'+sampleGames+'戦（'+sampleHands+'局）の参考値。立直の有無、未立直なら副露数と河の枚数で分類。聴牌は役なしを含みます。ロン可能は同じ牌分類でその相手がロンできた割合。実際の放銃率とは異なります。同じ局の複数の観測を含み、200件未満または該当8件未満は資料不足。危険度は見えている牌から別に判定します。';
