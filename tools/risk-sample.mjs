// Node only. Generate synthetic practice data, never read users' games.
// node tools/risk-sample.mjs <seed> <east games> > batch.json
import '../vendor/core.js';
import '../vendor/classic.js';
import {bucket,tileBucket} from '../risk-buckets.js';
import {kindOf} from '../hand-charts.js';
import {recordDiscard,passedTiles} from '../defense.js';
const seed=+process.argv[2],games=+process.argv[3];
let state=seed;
Math.random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
const U=Majiang.Util,counts={};
function add(k,hit){const a=counts[k]??=[0,0];a[0]++;if(hit)a[1]++;}
class Bot extends ClassicPlayers.efficiency{
  select_gang(){}
  select_fulou(d){
    const h=this.shoupai;
    if(h.lizhi||Math.random()>.55)return;
    const p=d.p.slice(0,2)+'_+=-'[(4+d.l-this._menfeng)%4];
    for(const m of [...this.get_peng_mianzi(h,p),...this.get_chi_mianzi(h,p)]){
      const after=h.clone().fulou(m);
      const value=after._fulou.some(f=>f[0]==="z"&&[1,this._menfeng+1,5,6,7].includes(+f[1]));
      if(!value&&/z[1-7]|[mps][0-9]*[19]/.test(after.toString())&&Math.random()>.2)continue;
      if(U.xiangting(after)<U.xiangting(h)&&after.get_dapai()?.length)return m;
    }
  }
  select_dapai(){
    const h=this.shoupai;
    const options=this.get_dapai(h);
    if(options.length===1)return options[0];
    let best=-Infinity,p;
    for(const x of options){
      const n=+kindOf(x)[1];
      const score=-U.xiangting(h.clone().dapai(x))*10+(x[0]==='z'?5:Math.abs(5-n))+Math.random()*2;
      if(score>best){best=score;p=x;}
    }
    return p+(this.allow_lizhi(h,p)&&this._id!==0?'*':'');
  }
}
let hands=0;
class Sample extends Majiang.Game{
  dapai(p){
    const m=this._model,l=m.lunban;
    const options=[...new Set(this.get_dapai().map(kindOf))];
    for(let i=0;i<4;i++)if(i!==l){
      const h=m.shoupai[i],r=m.he[i];
      const seat={riichi:h.lizhi,river:r._pai,passed:passedTiles(r),melds:h._fulou};
      const key=bucket(seat),ready=U.xiangting(h)===0;
      add(key,ready);
      const waits=ready?new Set(U.tingpai(h)):null;
      for(const x of options){
        const group=tileBucket(seat,x);
        if(group==='safe')continue;
        const hit=waits?.has(x)&&Majiang.Game.allow_hule(this._rule,h,x+'_+=-'[(4+l-i)%4],m.zhuangfeng,i,h.lizhi||!m.shan.paishu,this._neng_rong[i]);
        add(key+'/'+group,hit);
      }
    }
    recordDiscard(m.he,{l,p});super.dapai(p);
  }
}
for(let i=0;i<games;i++){
 const game=new Sample(Array.from({length:4},()=>new Bot()),()=>{},Majiang.rule({'場数':1,'延長戦方式':0}));
 hands+=game.do_sync()._paipu.log.length;
}
console.log(JSON.stringify({seed,games,hands,counts}));
