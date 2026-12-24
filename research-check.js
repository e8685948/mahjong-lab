// Completed-game audits: public facts are calculated from a snapshot only.
// Observed ron belongs to the historical outcome, never to a live recommendation.
import {analyzeDiscards} from './tile-analysis.js?v=0.25.0';
import {defenseChoices} from './defense.js?v=0.26.0';

const bucketNames=['安全（現物・通過）','低め','中くらい','高め'];
const bucket=score=>score===0?0:score>=.53?3:score>=.29?2:1;
const keyPattern=/^[dr]((?:[mps][0-9]|z[1-7])_?)$/;
export function auditResearch(entry){
  const result={total:0,efficiency:0,bestShanten:0,bestUkeire:0,defense:0,safest:0,observed:0,ron:0,
    buckets:bucketNames.map(label=>({label,observed:0,ron:0})),examples:[]};
  if(entry?.source!=='riichilab'||entry.finished!==true)return result;
  for(const [index,frame] of (entry.moments??[]).entries()){
    const pick=keyPattern.exec(frame.key??'');
    if(!pick||frame.forced||frame.snapshot?.seats?.[0]?.riichi||!Array.isArray(frame.discards))continue;
    const s=frame.snapshot,legal=[...new Set(frame.discards)];
    if(!legal.includes(pick[1])||legal.length<2)continue;
    result.total++;
    const rows=analyzeDiscards(s,legal.map(p=>({key:'d'+p})));
    const chosen=rows.find(r=>r.key==='d'+pick[1]);
    if(chosen&&rows.length===legal.length){
      const min=Math.min(...rows.map(r=>r.shanten));
      const max=Math.max(...rows.filter(r=>r.shanten===min).map(r=>r.total));
      result.efficiency++;
      if(chosen.shanten===min)result.bestShanten++;
      if(chosen.shanten===min&&chosen.total===max)result.bestUkeire++;
      else if(result.examples.length<12)result.examples.push({index,reason:chosen.shanten>min?'向聴数の異なる選択':'受入れ枚数の少ない選択'});
    }
    // Compare only riichi opponents (open-hand threat is not assured tenpai).
    if(s.seats.slice(1).some(o=>o.riichi)){
      const report=defenseChoices(s,legal);
      const row=report?.choices.find(r=>r.p.slice(0,2)===pick[1].slice(0,2));
      if(!row)continue;
      result.defense++;
      if(row.worst===report.top.worst)result.safest++;
      if(typeof frame.observedRon==='boolean'){
        const group=result.buckets[bucket(row.worst)],ron=Number(frame.observedRon);
        // observedRon means immediate ron by any opponent; a safe tile against riichi
        // can still deal into another player. Never call the group a per-opponent probability.
        group.observed++;group.ron+=ron;result.observed++;result.ron+=ron;
      }
    }
  }
  return result;
}
export async function readResearchFile(file){
  const max=4*1024*1024;
  if(!file||!Number.isFinite(file.size)||file.size<1||file.size>max)throw Error('4MB以下の牌譜ファイルを選んでね。');
  const header=new Uint8Array(await file.slice(0,2).arrayBuffer());
  if(header[0]!==31||header[1]!==139)return file.text();
  if(typeof DecompressionStream!=='function')throw Error('この端末はgzipに未対応。解凍したJSONLを選んでね。');
  const reader=file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder=new TextDecoder();let bytes=0,text='';
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>max)throw Error('解凍後の牌譜が4MBを超えています。1対局ずつ読み込んでね。');
      text+=decoder.decode(value,{stream:true});
    }
    return text+decoder.decode();
  }finally{await reader.cancel().catch(()=>{});}
}
