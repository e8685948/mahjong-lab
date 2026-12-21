export const BAD_RELATIVE_CUTOFF=.20;

const actionKey=/^(?:[dr](?:[mps][0-9]|z[1-7])_?|(?:chi|pon|daiminkan|ankan|kakan).+|pass|hora)$/;
const scoreKey=key=>typeof key==='string'&&actionKey.test(key)?key.replace(/^([dr].*)_$/,'$1'):null;

export function gradeReviewDecision(frame,advice,{probabilistic=false,reevaluated=false}={}){
  const chosen=scoreKey(frame?.key);
  if(!chosen||frame?.forced===true||frame?.snapshot?.seats?.[0]?.riichi||!Array.isArray(advice))return null;
  // Old records have no "forced" flag. A single recorded pass/win gives no
  // evidence that an actual choice existed; do not count it in their rates.
  const keys=new Map();
  for(const a of advice){
    const key=scoreKey(a?.key);
    if(!key)continue;
    if(probabilistic){
      if(!Number.isFinite(a.prob)||a.prob<0||a.prob>1)continue;
      keys.set(key,Math.max(keys.get(key)??0,a.prob));
    }else if(a.recommended===true&&!keys.has(key))keys.set(key,1);
  }
  if(!keys.size||(!reevaluated&&frame.forced==null&&keys.size===1&&['pass','hora'].includes(chosen)))return null;
  const ranked=[...keys].sort((a,b)=>b[1]-a[1]), best=ranked[0][1];
  if(best<=0)return null;
  const known=keys.get(chosen), match=known===best;
  if(!probabilistic)return {match,bad:null,points:null};
  // This is a rubric, not a claim about missing model probabilities.
  // An action outside the returned list earns 0 review points.
  const ratio=(known??0)/best;
  return {match,bad:ratio<BAD_RELATIVE_CUTOFF,points:ratio*100,outside:known==null};
}
export function summarizeReview(moments,adviceForIndex,options){
  const grades=new Map();
  let matches=0,bad=0,scored=0,points=0,outside=0;
  (moments||[]).forEach((frame,i)=>{
    const grade=gradeReviewDecision(frame,adviceForIndex(i),options);
    if(!grade)return;
    grades.set(i,grade);
    if(grade.match)matches++;
    if(grade.points!=null){scored++;points+=grade.points;if(grade.bad)bad++;if(grade.outside)outside++;}
  });
  return {grades,checked:grades.size,matches,bad,scored,points:scored?points/scored:null,outside};
}
