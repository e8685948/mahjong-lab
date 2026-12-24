import {kindOf} from './hand-charts.js?v=0.26.0';
export function bucket(seat){
  if(seat.riichi)return 'R';
  const calls=seat.melds.filter(m=>/[+=-]/.test(m)).length;
  return Math.min(3,calls)+'-'+Math.min(2,Math.floor(seat.river.length/6));
}
export function tileBucket(seat,p){
  const tile=kindOf(p);
  if(!tile)return null;
  const safe=new Set([...seat.river,...(seat.riichi?seat.passed??[]:[])].map(kindOf));
  if(safe.has(tile))return 'safe';
  if(tile[0]==='z')return 'honor';
  const n=+tile[1],ends=[n-3,n+3].filter(x=>x>=1&&x<=9);
  if(ends.every(x=>safe.has(tile[0]+x)))return 'suji';
  return n===1||n===9?'end':'other';
}
