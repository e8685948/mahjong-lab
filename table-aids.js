import {knownTiles} from './tile-analysis.js?v=0.24.0';
const family=p=>p.slice(0,2).replace('0','5');

// Counts use the original snapshot: a hypothetical discard is still visible.
export function waitingHand(s,discard=null){
  if(s?.settled||!s?.hand?.tiles||!s.seats?.[0])return null;
  const {tiles,draw,melds=[]}=s.hand, concealed=[...tiles];
  if(draw)concealed.push(draw);
  const count=concealed.length+3*melds.length;
  if(count===14){
    if(!discard&&s.seats[0].riichi&&draw)discard=draw+'_';
    if(!discard)return null;
    const i=discard.endsWith('_')?concealed.length-1:concealed.indexOf(discard);
    if(i<0||concealed[i]!==discard.slice(0,2))return null;
    concealed.splice(i,1);
  }else if(count!==13||discard)return null;
  const hand=Majiang.Shoupai.fromString(concealed.join('')+melds.map(m=>','+m).join(''));
  if(Majiang.Util.xiangting(hand)!==0)return null;
  const seen=knownTiles(s);
  const waits=(Majiang.Util.tingpai(hand)??[]).map(p=>({p,count:Math.max(0,4-(seen.get(p)||0))}));
  if(!waits.length)return null;
  const river=new Set(s.seats[0].river.map(family));
  if(discard)river.add(family(discard));
  const own=waits.some(x=>river.has(x.p));
  const blocked=s.ronBlocked&&(!discard||s.seats[0].riichi);
  return {waits,total:waits.reduce((sum,t)=>sum+t.count,0),
    warning:own?'フリテン':blocked?s.seats[0].riichi?'立直後フリテン':'同巡フリテン':''};
}

const hundred=value=>Math.ceil(value/100)*100;
// 20 fu pinfu tsumo starts at 2 han. Seven pairs starts at 2 (3 on tsumo).
function basicPoints(tsumo,kiriage){
  const values=new Set([2000,3000,4000,6000,8000]);
  for(const fu of [20,25,30,40,50,60,70,80,90,100,110]){
    if(!tsumo&&fu===20)continue;
    const min=fu===25?(tsumo?3:2):fu===20||(tsumo&&fu===110)?2:1;
    for(let han=min;han<=4;han++){
      const base=fu*2**(han+2);
      if(base<2000&&!(kiriage&&base===1920))values.add(base);
    }
  }
  return [...values].sort((a,b)=>a-b);
}
export function pointTargets(s,rule){
  const {seats,honba=0,sticks=0}=s,me=seats[0],dealer=me.wind==='東';
  const first=seats.findIndex(x=>x.starter);
  const order=i=>(i-Math.max(first,0)+4)%4;
  const ron=basicPoints(false,rule==='saikouisen').map(b=>hundred(b*(dealer?6:4)));
  const tsumo=basicPoints(true,rule==='saikouisen').map(b=>({
    child:hundred(b*(dealer?2:1)),parent:hundred(b*2)
  }));
  return seats.map((seat,i)=>{
    const gap=seat.score-me.score,priority=order(0)<order(i);
    const needed=gap+(priority?0:100)-sticks*1000;
    const direct=ron.find(v=>2*(v+honba*300)>=needed);
    const other=ron.find(v=>v+honba*300>=needed);
    const draw=tsumo.find(({child,parent})=>
      child*2+parent+(seat.wind==='東'?parent:child)+honba*400>=needed);
    return {seat,i,gap,ahead:gap<0||(gap===0&&priority),direct,other,draw};
  }).sort((a,b)=>b.gap-a.gap||order(a.i)-order(b.i));
}
