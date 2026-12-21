// This is display-only: keep the original meld string and tile order for the game and AI.
const sourcePosition=Object.freeze({'-':0,'=':1,'+':2});
const tileKind=p=>p[0]+(p[1]==='0'?'5':p[1]);

export function layoutMeld(pieces){
  if(pieces.length!==3)return [...pieces];
  const sideways=pieces.findIndex(x=>Object.hasOwn(sourcePosition,x.from));
  if(sideways<0)return [...pieces];
  const called=pieces[sideways];
  const pon=pieces.every(x=>tileKind(x.p)===tileKind(called.p));
  const rest=pieces.filter((_,i)=>i!==sideways);
  rest.splice(pon?sourcePosition[called.from]:0,0,called);
  return rest;
}
