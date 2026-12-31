import {safeExit} from './safe-exit.js?v=0.58.17';
import {drawChance} from './open-pressure.js?v=0.58.12';
import {turnWindow,bonusShift} from './turn-window.js?v=0.58.17';
import {handChange} from './hand-change.js?v=0.58.11';
import {callPath} from './call-path.js?v=0.58.9';
import {yakuPath,isolatedRuns} from './yaku-path.js?v=0.58.8';
// Public tile counts include the original 14 tiles. Never return discarded tiles
// to the pool, and subtract the hypothetical draw exactly once.
const kind=p=>p.slice(0,2).replace('0','5');
export function future(row,{melds,river,seen,score,options,window,wall}){
  const params=score?Majiang.Util.hule_param(score):null;
  // Separate scenario: tenpai must be reached on the first draw.
  // Choose one cut before any subsequent tile is known, then hold.
  const pool=window&&score?136-[...seen.values()].reduce((n,x)=>n+x,0):0;
  const remaining=Math.min(5,Math.floor(wall/4))-1;
  let income=0,points=0,example;
  const U=Majiang.Util,base=Majiang.Shoupai.fromString(row.after.join('')+melds.map(m=>','+m).join(''));
  const own=new Set([...river,row.p].map(kind));
  const choices=[];
  const routes=[],broad=[],memo=new Map();
  let weighted=0,weight=0;
  for(const t of row.tiles){
    const drawn=base.clone().zimo(t.p);
    const cuts=new Set();
    let safe,ron,bestIncome=0;
    let best=0,wide=false,route,value=0,line;
    for(const cut of drawn.get_dapai()??[]){
      const end=drawn.clone().dapai(cut);
      const key=end.toString();
      if(!memo.has(key))memo.set(key,U.xiangting(end)===row.shanten-1?U.tingpai(end):null);
      const waits=memo.get(key);
      if(!waits?.length)continue;
      // Furiten still permits tsumo. Maximize the sum of points over all
      // second draws with ONE fixed cut, without seeing the second draw.
      if(params&&row.shanten===1){
        let sum=0,win,hits=0;
        for(const p of waits){
          const n=4-(seen.get(p)??0)-Number(p===t.p);
          if(n<=0)continue;
          const pts=U.hule(end.clone().zimo(p),null,params)?.defen??0;
          if(pts&&(!win||pts>win.pts))win={draw:t.p,cut:kind(cut),p,pts};
          if(pts)hits+=n;
          sum+=n*pts;
        }
        if(pool>=wall&&hits&&remaining>=2){
          const chance=drawChance(pool-1,hits,remaining);
          if(chance!==null)bestIncome=Math.max(bestIncome,chance*sum/hits);
        }
        if(sum>value){value=sum;line=win;}
      }
      if(row.shanten===1&&waits.some(p=>own.has(p)||p===kind(cut)))continue;
      const live=waits.map(p=>4-(seen.get(p)??0)-Number(p===t.p)).filter(n=>n>0);
      const copies=live.reduce((n,v)=>n+v,0);
      if(options&&copies){
        const p=kind(cut);
        if(copies>best)cuts.clear();
        if(copies>=best)cuts.add(p);
        if(options.safe?.includes(p)&&(!safe||safe.copies<copies))safe={cut:p,copies};
        // Best ordinary ron on a live wait, with no new riichi, bonuses
        // for red fives, honba, ura or situational yaku.
        if(params&&row.shanten===1){
          for(const w of waits){
            const n=4-(seen.get(w)??0)-Number(w===t.p);
            if(n<=0)continue;
            const result=U.hule(end,w+'+',params);
            if(result?.defen>0&&(!ron||result.defen>ron.points))
              ron={cut:p,wait:w,n,points:result.defen,yaku:result.hupai.map(y=>y.name)};
          }
        }
      }
      if(row.examples&&copies>best){
        route={draw:t.p,cut:kind(cut),copies,waits:row.shanten===1?
          waits.filter(p=>4-(seen.get(p)??0)-Number(p===t.p)>0):[]};
      }
      best=Math.max(best,copies);
      if(live.length>=2&&copies>=4)wide=true;
    }
    if(options)choices.push({draw:t.p,count:t.count,best,cuts:[...cuts],safe,ron});
    if(pool)income+=bestIncome*t.count/pool;
    points+=value*t.count;
    if(line&&(!example||line.pts>example.pts))example=line;
    if(route)routes.push(route);
    if(wide)broad.push(t);
    weighted+=best*t.count;
    weight+=t.count;
  }
  return {choices,routes,broad,weighted,points,income,example,wide:broad.reduce((n,t)=>n+t.count,0),mean:weight?weighted/weight:0};
}

// One possible standard-hand decomposition. Prefer complete sets, then
// non-overlapping pairs/taatsu and finally two-sided shapes.
export function blocks(tiles){
  const memo=new Map();
  function solve(xs){
    if(!xs.length)return {sets:0,parts:[],sides:0};
    const key=xs.join('');
    if(memo.has(key))return memo.get(key);
    const [p,...rest]=xs,s=p[0],n=+p[1];
    let best=solve(rest);
    function take(need,set=false,side=false){
      const left=rest.slice();
      for(const t of need){
        const i=left.indexOf(t);
        if(i<0)return;
        left.splice(i,1);
      }
      const sub=solve(left);
      const b={sets:sub.sets+Number(set),parts:set?sub.parts:[[p,...need],...sub.parts],sides:sub.sides+Number(side)};
      const score=x=>100*x.sets+10*x.parts.length+x.sides;
      if(score(b)>score(best))best=b;
    }
    take([p,p],true);
    take([p]);
    if(s!=='z'){
      take([s+(n+1),s+(n+2)],true);
      take([s+(n+1)],false,n>=2&&n<=7);
      take([s+(n+2)]);
    }
    memo.set(key,best);
    return best;
  }
  return solve(tiles.map(kind).sort());
}

export function compareShapes(job){
  const {a,b,wall,melds}=job;
  const result={};
  if(a.shanten>=1&&a.shanten===b.shanten){
    const shape=r=>{
      const h=Majiang.Shoupai.fromString(r.after.join('')+melds.map(m=>','+m).join(''));
      if(Majiang.Util.xiangting_yiban(h)!==r.shanten)return null;
      const x=blocks(r.after);
      return {...x,sets:x.sets+melds.length};
    };
    result.blocks=[shape(a),shape(b)];
    if((a.shanten<=2&&wall>=4||job.deep&&wall>=8)&&a.tiles.length&&b.tiles.length)
      result.future=[future(a,job),future(b,job)];
    if(job.exit)result.exit=safeExit(job);
    if(job.call)result.calls=callPath(job);
    if(job.values){
      result.yaku=yakuPath(job);
      if(result.yaku)result.counter=yakuPath({...job,a:b,b:a});
      if(!result.yaku)result.runs=isolatedRuns(job);
      if(job.equal&&!result.yaku&&!result.runs&&!result.calls&&!job.defense)result.change=handChange(job);
      if(job.window&&!result.counter&&!result.change)result.window=turnWindow(job);
      if(job.bonus&&!result.counter)result.bonus=bonusShift(job);
    }
  }
  return result;
}
