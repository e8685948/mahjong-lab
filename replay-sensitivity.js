// One decision only. Never send the unmasked record or change saved advice.
import {projectReplay,miaiReplay} from './replay-analysis.js?v=0.56.0';
import {adviceFor,tileName,mjaipai} from './game-adapter.js?v=0.56.0';
import {doraIndicators} from './dora-tile.js';
import {knownTiles} from './tile-analysis.js?v=0.58.6';

export function scenarios(entry,index,key){
 const frame=entry.moments[index],s=frame.snapshot;
 if(!entry.finished||entry.publicOnly||s.seats[0].riichi||!/^d[mpsz][0-9]_?$/.test(key))throw Error('対象外の判断です');
 const {plan,eastOnly}=projectReplay(entry);
 const pos=plan.findIndex(x=>x.index===index);
 if(pos<0||!plan[pos].legal.some(x=>x.key===key))throw Error('牌譜と候補を照合できません');
 const prefix=plan.slice(0,pos+1),start=prefix.findLastIndex(x=>x.msg.qipai);
 if(start<1)throw Error('局の開始を確認できません');
 const events=[plan[0],...prefix.slice(start)].map(x=>x.events).filter(a=>a.length);
 const q=events[1][0],variants=[];
 if(q.type!=='start_kyoku'||q.dora_marker!==mjaipai(s.dora[0]))throw Error('ドラ表示牌を照合できません');
 const donor=q.scores.findIndex((v,i)=>i>0&&v>=7000&&events.flat().filter(e=>e.type==='reach'&&e.actor===i).length<=1);
 if(donor>0&&q.scores.every(x=>Number.isInteger(x)&&x>=1000)){
  variants.push({name:'局開始時に自分＋5000点・'+['','下家','対面','上家'][donor]+'−5000点',
   q:{...q,scores:q.scores.map((v,i)=>v+(i===0?5000:i===donor?-5000:0))}});
 }
 const seen=knownTiles(s),tile=key.slice(1,3).replace('0','5');
 if(s.dora.length===1){
  const all=[...'mpsz'].flatMap(k=>Array.from({length:k==='z'?7:9},(_,i)=>k+(i+1)));
  const isDora=doraIndicators(s.dora).has(tile);
  const marker=all.find(p=>p[1]!=='5'&&(seen.get(p)??0)<4&&doraIndicators([p]).has(tile)!==isDora);
  if(marker)variants.push({name:'ドラ表示牌を'+tileName(s.dora[0])+'から'+tileName(marker)+'に変更',
    q:{...q,dora_marker:mjaipai(marker)}});
 }
 return {events,variants,legal:plan[pos].legal,eastOnly};
}
export async function measure(entry,index,selected,signal,open=miaiReplay){
 const {events,variants,legal,eastOnly}=scenarios(entry,index,selected.key);
 if(!variants.length)throw Error('比較できる条件がありません');
 const model=open(),abort=()=>model.close();
 signal?.addEventListener('abort',abort,{once:true});
 async function run(q){
  signal?.throwIfAborted();
  await model.init(eastOnly,['A']);
  let result;
  for(let i=0;i<events.length;i++){
   signal?.throwIfAborted();
   [result]=await model.feed(i===1?[q]:events[i]);
  }
  return adviceFor(result,legal);
 }
 try{
  const original=await run(events[1][0]),first=original[0];
  if(first?.key!==selected.key||!Number.isFinite(selected.prob)||Math.abs(first.prob-selected.prob)>0.0001)
   throw Error('元の推奨手と確率を再現できないため比較を保留しました');
  const pct=p=>(100*p).toFixed(2)+'%';
  const lines=[first.label+'の選択確率（元の条件 '+pct(first.prob)+'）'];
  for(const v of variants){
   const ranked=await run(v.q),same=ranked.find(a=>a.key===first.key);
   if(!ranked.length)throw Error('変更後の候補を取得できません');
   lines.push(v.name+' → '+(same?pct(same.prob):'候補外で確率不明')+'。第1候補は'+ranked[0].label);
  }
  return lines.join('。')+'。他の行動を固定した仮定で、和了率や選択理由を示すものではありません。';
 }finally{signal?.removeEventListener('abort',abort);model.close();}
}
