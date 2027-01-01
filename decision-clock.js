export const CLOCK_LIMITS=Object.freeze([15,30,60,999,0]);
// Only an explicit zero disables the clock. Missing settings still use 30s.
export const clockLimit=value=>CLOCK_LIMITS.find(n=>value===n||value===String(n))??30;
export const decisionDeadline=(seconds,legal)=>seconds&&timeoutChoice(legal)?Date.now()+seconds*1000:null;
const calls=new Set(['pon','chi','daiminkan','ankan','kakan']);
export const isCall=kind=>calls.has(kind);
export function timeoutChoice(legal=[]){
  const discards=legal.filter(a=>a.kind==='dahai');
  return discards.find(a=>a.p?.endsWith('_'))??discards[0]??legal.find(a=>a.kind==='pass')??null;
}
export const remainingSeconds=(deadline,now=Date.now())=>Math.max(0,Math.ceil((deadline-now)/1000));
