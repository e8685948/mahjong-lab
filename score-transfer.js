// Rows are in wind order, while the table is laid out relative to the viewer.
export function transferSeats(result,viewer){
  return result.rows.map((row,wind)=>({...row,wind:'東南西北'[wind],
    seat:(row.id-viewer+4)%4,after:row.before+row.change}))
    .sort((a,b)=>a.seat-b.seat);
}
// Monotonic count-up/down, clamped to the authoritative final score.
export function transferScore(row,progress){
  const t=Math.max(0,Math.min(1,progress));
  if(t===1)return row.before+row.change;
  const distance=Math.min(Math.abs(row.change),Math.floor(Math.abs(row.change)*(1-(1-t)**3)/100)*100);
  return row.before+Math.sign(row.change)*distance;
}
