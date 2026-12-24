import {projectRank} from './placement.js?v=0.53.0';
import {kindOf} from './hand-charts.js?v=0.26.0';
import {meldParts} from './game-adapter.js?v=0.41.0';
import {matchRules,matchFormat} from './match-settings.js?v=0.12.1';
import {bucket} from './risk-buckets.js?v=0.51.0';
import {riskCounts} from './risk-data.js?v=0.51.0';

const kinds=[...'mpsz'].flatMap(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)));
const runs=kinds.filter(p=>p[0]!=='z'&&+p[1]<=7).map(p=>[p,p[0]+(+p[1]+1),p[0]+(+p[1]+2)]);
const groups=[...runs,...runs,...runs,...kinds.map(p=>[p,p,p])];
const hand=(tiles,melds)=>Majiang.Shoupai.fromString([tiles.join(''),...melds].join(','));

// Whitelist only the current seat's tiles and publicly visible information.
export function simulationInput(s,rows,rule){
  if(!Number.isInteger(s.wall)||s.wall<0||s.wall>70||s.seats?.length!==4||s.seats[0].riichi)return null;
  const wind='東南西北',round=wind.indexOf(s.round?.[0]),me=wind.indexOf(s.seats[0].wind);
  if(round<0||me<0)return null;
  const seats=s.seats.map(({river,melds,riichi,passed})=>({river:(river??[]).slice(),melds:(melds??[]).slice(),riichi:!!riichi,passed:riichi?[...(passed??[])]:[]}));
  seats[0].melds=s.hand.melds??seats[0].melds;
  const tiles=[...s.hand.tiles,...(s.hand.draw?[s.hand.draw]:[])];
  const options=[];
  for(const row of rows){
    if(!row||options.some(o=>o.p===row.p&&o.reach===row.reach))continue;
    const left=tiles.slice(),i=left.indexOf(row.p);
    if(i<0)continue;
    left.splice(i,1);
    options.push({p:row.p,reach:row.reach,tiles:left});
    if(options.length===3)break;
  }
  if(!options.length)return null;
  const dora=s.dora??[],reds=matchRules(matchFormat('south'),rule)['赤牌'];
  const pool=kinds.flatMap(p=>Array.from({length:4},(_,i)=>p[1]==='5'&&i<reds[p[0]]?p[0]+'0':p));
  const seen=[...tiles,...dora];
  for(const seat of seats){
    for(const p of seat.river)if(!/[+=-]/.test(p))seen.push(p.slice(0,2));
    for(const m of seat.melds)seen.push(...meldParts(m).map(t=>t.p));
  }
  for(const p of seen){
    let i=pool.indexOf(p);
    if(i<0)i=pool.findIndex(t=>kindOf(t)===kindOf(p));
    if(i<0)return null;
    pool.splice(i,1);
  }
  if(pool.length<s.wall+seats.slice(1).reduce((n,s)=>n+13-3*s.melds.length,0))return null;
  return {round,me,rule,seats,options,pool,dora,wall:s.wall,honba:s.honba||0,sticks:s.sticks||0};
}

function shuffle(a,random){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
}
function player(h,s){
  const distance=Majiang.Util.xiangting(h);
  const waits=distance===0?Majiang.Util.tingpai(h):[];
  const river=new Set([...s.river,...s.passed].map(kindOf));
  return {h,distance,waits,river,reach:s.riichi};
}

// Sample complete blocks plus a partial block for opponents likely in tenpai.
// Resample impossible shapes and riichi hands contradicting known safe tiles.
export function deal(input,random){
  const pool=input.pool.slice(),players=[null];
  shuffle(pool,random);
  const pick=a=>a[Math.floor(random()*a.length)];
  for(const s of input.seats.slice(1)){
    const [n,hits]=riskCounts[bucket(s)]??[1,0];
    const blocks=4-s.melds.length;
    const ready=s.riichi||blocks===0||random()<hits/n;
    let a;
    for(let attempt=0;attempt<48&&!a;attempt++){
      const rest=pool.slice(),tiles=[];
      function take(group){
        const copies=[];
        for(const p of group){
          const i=rest.findIndex(t=>kindOf(t)===p);
          if(i<0){rest.push(...copies);return false;}
          copies.push(...rest.splice(i,1));
        }
        tiles.push(...copies);return true;
      }
      const count=ready?blocks:Math.min(blocks,Math.floor(s.river.length/5)+1);
      for(let b=0;b<count;b++){
        let ok=false;
        for(let j=0;j<32&&!ok;j++)ok=take(pick(groups));
        if(!ok)break;
      }
      if(ready&&tiles.length!==3*blocks)continue;
      if(ready&&blocks&&random()<.8){
        rest.push(...tiles.splice(-3));
        const pair=kindOf(pick(rest)),run=pick(runs).slice();
        run.splice(Math.floor(random()*3),1);
        if(!take([pair,pair,...run]))continue;
      }
      shuffle(rest,random);
      while(tiles.length<3*blocks+1)tiles.push(rest.pop());
      const x=player(hand(tiles,s.melds),s);
      if(ready&&x.distance!==0)continue;
      if(s.riichi&&x.waits.some(p=>x.river.has(p)))continue;
      a=x;pool.splice(0,pool.length,...rest);
    }
    if(!a)return null;
    players.push(a);
  }
  return {players,wall:pool.slice(0,input.wall),ura:pool.slice(input.wall,input.wall+input.dora.length)};
}

// Fixed policy after the initial choice. Keep tenpai, otherwise improve
// shanten and prefer discarding isolated honors and terminals on ties.
function advance(a,draw){
  if(a.reach||!a.distance)return draw;
  const U=Majiang.Util,h=a.h.clone().zimo(draw);
  if(U.xiangting(h)>=a.distance)return draw;
  let best,score=-Infinity;
  for(const p of h.get_dapai()){
    const next=h.clone().dapai(p),d=U.xiangting(next);
    if(d>=a.distance)continue;
    const v=-d*20+(p[0]==='z'?5:Math.abs(+kindOf(p)[1]-5))-(p[1]==='0'?6:0);
    if(v>score){best={h:next,distance:d,p:p.slice(0,2)};score=v;}
  }
  if(!best)return draw;
  a.h=best.h;a.distance=best.distance;
  if(!a.distance)a.waits=U.tingpai(a.h);
  return best.p;
}

export function play(input,world,option,rule){
  const {me,round,dora,honba}=input;
  const players=world.players.map(a=>a&&({...a,river:new Set(a.river)}));
  players[0]=player(hand(option.tiles,input.seats[0].melds),input.seats[0]);
  let deposit=0,remaining=input.wall;
  function win(i,from,p){
    const a=players[i],tsumo=i===from;
    if(!a.waits.includes(kindOf(p))||(!tsumo&&a.waits.some(t=>a.river.has(t))))return null;
    const params=Majiang.Util.hule_param({rule,zhuangfeng:round,menfeng:(me+i)%4,
      baopai:dora,fubaopai:a.reach&&rule['裏ドラあり']?world.ura:null,
      lizhi:a.reach?1:0,haidi:remaining?0:tsumo?1:2,changbang:honba,lizhibang:input.sticks+deposit});
    const r=Majiang.Util.hule(tsumo?a.h.clone().zimo(p):a.h,tsumo?null:p+'_+=-'[(4+from-i)%4],params);
    if(!r?.defen)return null;
    const changes=players.map((_,j)=>r.fenpei[(me+j)%4]-(j?0:1000*deposit));
    return {changes,repeat:rule['連荘方式']>0&&(me+i)%4===0,points:i===0?r.defen:0,loss:from===0&&i!==0,net:r.fenpei[me]-1000*deposit};
  }
  function discard(i,p){
    players[i].river.add(kindOf(p));
    for(let j=1;j<4;j++){
      const r=win((i+j)%4,i,p);
      if(r)return r;
    }
  }
  const hit=discard(0,option.p);
  if(hit)return hit;
  if(option.reach){players[0].reach=true;deposit=1;}
  for(const draw of world.wall){
    const i=(input.wall-remaining+1)%4;
    remaining--;
    const result=win(i,i,draw)||discard(i,advance(players[i],draw));
    if(result)return result;
  }
  const ready=players.filter(a=>a.distance===0).length;
  const changes=players.map((a,j)=>{
    const payment=rule['ノーテン罰あり']&&ready&&ready<4?
      (a.distance===0?3000/ready:-3000/(4-ready)):0;
    return payment-(j?0:1000*deposit);
  });
  const repeat=rule['連荘方式']===3||(rule['連荘方式']===2&&players[(4-me)%4].distance===0);
  return {changes,repeat,points:0,loss:false,net:changes[0]};
}

export function simulate(input,trials=256,progress=()=>{},seed=73129){
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rule=matchRules(matchFormat('south'),input.rule);
  const totals=input.options.map(()=>({wins:0,losses:0,points:0,net:0}));
  const ranks=totals.map(()=>0),pairSquares=totals.map(()=>totals.map(()=>0));
  let n=0,squares=0;
  for(let attempt=0;n<trials&&attempt<trials*3;attempt++){
    const world=deal(input,random);
    if(!world)continue;
    let first;
    const sample=[];
    input.options.forEach((option,i)=>{
      const r=play(input,world,option,rule),t=totals[i];
      if(input.placement){
        sample[i]=projectRank(input,r,rule,n);
        ranks[i]+=sample[i];
        for(let j=0;j<i;j++)pairSquares[j][i]=pairSquares[i][j]+=(sample[i]-sample[j])**2;
      }
      if(i===0)first=r.net;
      if(i===1)squares+=(r.net-first)**2;
      if(r.points)t.wins++;
      if(r.loss)t.losses++;
      t.points+=r.points;t.net+=r.net;
    });
    if(++n%16===0)progress(n);
  }
  if(n!==trials)throw Error('Insufficient valid samples');
  const delta=(totals[0].net-(totals[1]?.net??0))/n;
  const error=totals.length>1&&n>1?Math.sqrt(Math.max(0,squares/n-delta**2)/(n-1)):null;
  return totals.map((t,i)=>({
    rank:input.placement?ranks[i]/n:null,
    errors:input.placement?pairSquares[i].map((v,j)=>Math.sqrt(Math.max(0,v/n-((ranks[i]-ranks[j])/n)**2)/Math.max(1,n-1))):[],
    win:t.wins/n,loss:t.losses/n,average:t.wins?t.points/t.wins:null,net:t.net/n,error}));
}
