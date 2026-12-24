import {knownTiles} from './tile-analysis.js?v=0.25.0';
import {tileName} from './game-adapter.js?v=0.41.0';
import {matchRules,matchFormat} from './match-settings.js?v=0.12.1';

const kinds=[...'mpsz'].flatMap(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)));
const role=n=>({'断幺九':'タンヤオ','門前清自摸和':'門前ツモ'}[n]||n.replace(/^翻牌 /,'役牌 '));
const sum=items=>items.reduce((n,t)=>n+t.count,0);

// Pass only public counts and this seat's hand to the independent calculation.
export function futureInput(s,row,rule){
  if(!row||![0,1,2].includes(row.shanten)||row.reach||s.seats?.[0]?.riichi)return null;
  const wind=w=>w?'東南西北'.indexOf(w):-1;
  const round=wind(row.roundWind),seat=wind(row.seatWind);
  if(round<0||seat<0||!Number.isFinite(s.wall)||s.wall<4*(1+Math.max(1,row.shanten)))return null;
  const tiles=[...s.hand.tiles];
  if(s.hand.draw)tiles.push(s.hand.draw);
  const i=row.key.endsWith('_')?tiles.length-1:s.hand.tiles.indexOf(row.p);
  if(i<0||tiles[i]!==row.p)return null;
  tiles.splice(i,1);
  const seen=knownTiles(s);
  return {hand:tiles.join('')+(s.hand.melds??[]).map(m=>','+m).join(''),round,seat,rule,
    dora:s.dora??[],distance:row.shanten,discard:row.p,
    remaining:Object.fromEntries(kinds.map(p=>[p,Math.max(0,4-(seen.get(p)||0))]))};
}

export function futureLines(input){
  if(!input)return [];
  const {hand,round,seat,rule,dora,distance,remaining}=input;
  const U=Majiang.Util,base=Majiang.Shoupai.fromString(hand);
  if(U.xiangting(base)!==distance)return [];
  const params=U.hule_param({rule:matchRules(matchFormat('south'),rule),zhuangfeng:round,menfeng:seat,baopai:dora});
  const available=(h,left)=>(U.tingpai(h)??[]).filter(p=>left[p]>0);
  function finish(h,left){
    const wins=[];
    for(const p of available(h,left)){
      const result=U.hule(h.clone().zimo(p),null,params);
      if(!result?.defen)continue;
      const roles=result.hupai.filter(y=>!y.name.includes('ドラ')).map(y=>role(y.name));
      wins.push({p,count:left[p],roles,points:result.defen});
    }
    wins.sort((a,b)=>b.points-a.points||b.count-a.count);
    return {wins,total:sum(wins),types:wins.length};
  }
  const current=distance===0?finish(base,remaining):null;
  const lines=[],frontier=[];
  function expand(h,left,steps,n){
    const draws=n?available(h,left):kinds.filter(p=>left[p]>0&&!current.wins.some(w=>w.p===p));
    for(const draw of draws){
      const next={...left,[draw]:left[draw]-1},drawn=h.clone().zimo(draw);
      for(const cut of new Set((drawn.get_dapai()??[]).map(x=>x.slice(0,2)))){
        if(cut===draw)continue;
        const end=drawn.clone().dapai(cut);
        if(U.xiangting(end)!==Math.max(0,n-1))continue;
        const path=[...steps,{draw,cut}];
        if(n===2){
          const width=available(end,next).reduce((v,p)=>v+next[p],0);
          if(width)frontier.push({end,next,path,width});
          continue;
        }
        const final=finish(end,next);
        if(!final.total)continue;
        if(current&&final.total<=current.total&&final.wins[0].points<=(current.wins[0]?.points??0))continue;
        lines.push({...final,path,current});
      }
    }
  }
  expand(base,remaining,[],distance);
  // Limit branching for two-shanten. Prefer different first draws.
  const used=new Set();
  for(const f of frontier.sort((a,b)=>b.width-a.width)){
    if(used.has(f.path[0].draw))continue;
    used.add(f.path[0].draw);
    expand(f.end,f.next,f.path,1);
    if(used.size===6)break;
  }
  const byWidth=(a,b)=>b.total-a.total||b.types-a.types||b.wins[0].points-a.wins[0].points;
  const wide=lines.sort(byWidth)[0];
  if(!wide)return [];
  const high=lines.sort((a,b)=>b.wins[0].points-a.wins[0].points||byWidth(a,b))[0];
  return high.wins[0].points>wide.wins[0].points?[wide,high]:[wide];
}

export function describeFuture(line,i){
  const path=line.path.map(x=>tileName(x.draw)+'ツモ → 打'+tileName(x.cut)).join(' → ');
  const w=line.wins[0],count=x=>x.types+'種'+x.total+'枚';
  return (i||(line.current&&line.total<=line.current.total)?'打点の例':'待ちの例')+'　'+path+'。ツモで和了できる待ちは'+
    (line.current?count(line.current)+'から':'')+count(line)+'。'+tileName(w.p)+'ツモなら'+
    w.roles.join('・')+'で'+w.points.toLocaleString('ja-JP')+'点（ドラ込み）。';
}
