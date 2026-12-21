// Advice keys distinguish normal discard (d), riichi discard (r), and the drawn copy (_).
const discardKey=/^([dr])([mps][0-9]|z[1-7])(_?)$/;

export function recommendedDiscard(advice,{riichiOnly=false}={}){
  let best=null;
  for(const a of advice||[]){
    const m=discardKey.exec(a?.key||'');
    if(!m||(riichiOnly&&m[1]!=='r')||!Number.isFinite(a.prob)||a.prob<0||a.prob>1)continue;
    if(!best||a.prob>best.prob)best={tile:m[2]+m[3],riichi:m[1]==='r',prob:a.prob};
  }
  return best;
}

export function displayProbability(prob){
  if(prob===0)return '0%';
  return prob<.001?'0.1%未満':(prob*100).toFixed(1)+'%';
}

const meldAction=new Set(['chi','pon','daiminkan','ankan','kakan']);
export function meldProbabilities(actions,advice){
  // Include passing only while a meld is on offer, and do not fill in
  // missing scores or renormalize after game rules remove an option.
  if(!actions.some(a=>meldAction.has(a.kind)))return new Map();
  const allowed=new Set(actions.filter(a=>meldAction.has(a.kind)||a.kind==='pass').map(a=>a.key));
  const probabilities=new Map();
  for(const a of advice||[]){
    if(allowed.has(a?.key)&&Number.isFinite(a.prob)&&a.prob>=0&&a.prob<=1&&!probabilities.has(a.key))
      probabilities.set(a.key,a.prob);
  }
  return probabilities;
}
