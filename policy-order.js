// Rank individual actions. A tile's combined probability is only a bar height.
const valid=a=>Number.isFinite(a.prob)&&a.prob>=0&&a.prob<=1;
export function orderedActions(list){
  return (list??[]).filter(a=>typeof a?.key==='string'&&(a.recommended===true||valid(a)))
    .sort((a,b)=>Number(b.recommended===true)-Number(a.recommended===true)||
      (valid(b)?b.prob:0)-(valid(a)?a.prob:0));
}
