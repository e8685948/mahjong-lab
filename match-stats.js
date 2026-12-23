import { ruleIds } from './rule-ids.js';
export const STATS_KEY='mahjonglab-results-v1';
const counters=['hands','wins','deals','riichi','calls','tsumo','winPoints','dealPoints','draws','tenpai'];
const zero=()=>Object.fromEntries(counters.map(k=>[k,0]));
const seat=value=>Number.isInteger(value)&&value>=0&&value<4;
const formats=['east','south'], rules=ruleIds;
const cpus=['miai','strong','standard','defensive','denno','efficiency','pressure','epsilon','pxr','friend'];
const known=(list,allowed)=>[...new Set(Array.isArray(list)?list.filter(x=>allowed.includes(x)):[])];

// Only compare ended hands. qijia and jushu locate a player ID in this hand's winds.
export function statsFromPaipu(paipu,id=0){
  if(!seat(id)||!seat(paipu?.qijia)||!Array.isArray(paipu.log))return null;
  const out=zero();
  for(const events of paipu.log){
    if(!Array.isArray(events))continue;
    const jushu=events[0]?.qipai?.jushu;
    if(!seat(jushu))continue;
    const me=(id-paipu.qijia-jushu+8)%4;
    let win=false,tsumo=false,deal=false,call=false,riichi=false,lastDiscard=null,draw=null,won=0,lost=0;
    for(const ev of events){
      if(ev?.dapai){
        lastDiscard=ev.dapai;
        if(lastDiscard.l===me&&typeof lastDiscard.p==='string'&&lastDiscard.p.endsWith('*'))riichi=true;
      }
      if(ev?.fulou?.l===me)call=true;
      if(ev?.hule){
        const {l,baojia,defen}=ev.hule;
        if(l===me){win=true;tsumo=baojia==null;won+=defen||0;}
        if(baojia===me){deal=true;lost+=defen||0;}
      }
      if(ev?.pingju)draw=ev.pingju;
    }
    const end=events.at(-1);
    if(!end?.hule&&!end?.pingju)continue;
    // A winning call on the declaration discard means that riichi did not take effect.
    if(lastDiscard?.l===me&&typeof lastDiscard.p==='string'&&lastDiscard.p.endsWith('*')&&(deal||draw?.name==='三家和'))riichi=false;
    out.hands++;out.wins+=Number(win);out.deals+=Number(deal);out.riichi+=Number(riichi);out.calls+=Number(call);
    out.tsumo+=Number(tsumo);out.winPoints+=won;out.dealPoints+=lost;
    if(draw?.name==='荒牌平局'){
      out.draws++;out.tenpai+=Number(Boolean(draw.shoupai?.[me]));
    }
  }
  return out.hands?out:null;
}

export function validHandStats(value){
  if(!value||!counters.every(k=>Number.isSafeInteger(value[k])&&value[k]>=0))return null;
  if(!value.hands||['wins','deals','riichi','calls','draws'].some(k=>value[k]>value.hands)
    ||value.tsumo>value.wins||value.tenpai>value.draws)return null;
  return Object.fromEntries(counters.map(k=>[k,value[k]]));
}
function legacyTime(id){
  if(typeof id!=='string')return 0;
  const norm=id.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d\d\d)Z$/,'T$1:$2:$3.$4Z');
  return Date.parse(norm)||0;
}
export function statRecord(value){
  if(typeof value?.id!=='string'||!Number.isInteger(value.rank)||!seat(value.rank-1)||!Number.isSafeInteger(value.score))return null;
  return {id:value.id,rank:value.rank,score:value.score,format:formats.includes(value.format)?value.format:null,
    rule:rules.includes(value.rule)?value.rule:null,friends:value.friends===true,
    cpus:known(value.cpus,cpus),at:Number.isSafeInteger(value.at)&&value.at>=0&&value.at<=8.64e15?value.at:legacyTime(value.id),
    hands:validHandStats(value.hands),point:typeof value.point==='number'&&Number.isFinite(value.point)&&Math.abs(value.point)<10000?value.point:null};
}
export function statFromEntry(entry){
  if(entry?.finished!==true)return null;
  return statRecord({...entry,rank:entry.result?.rank?.[0]??entry.paipu?.rank?.[0],
    score:entry.result?.scores?.[0]??entry.paipu?.defen?.[0],at:entry.finishedAt,
    hands:validHandStats(entry.handStats)??statsFromPaipu(entry.paipu),point:entry.result?.point});
}
export function mergeStats(saved,entries){
  const out=new Map();
  for(const rec of Array.isArray(saved)?saved:[]){
    const clean=statRecord(rec);if(clean)out.set(clean.id,clean);
  }
  for(const entry of Array.isArray(entries)?entries:[]){
    const rec=statFromEntry(entry);if(!rec)continue;
    const older=out.get(rec.id);
    if(!older||(!older.hands&&rec.hands))out.set(rec.id,rec);
  }
  return [...out.values()].sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id));
}
export function filterStats(records,{format='',opponent='',rule=''}={}){
  return records.filter(r=>(!format||r.format===format)&&(!rule||r.rule===rule)&&
    (!opponent||(opponent==='friend'?r.friends:opponent==='solo'?!r.friends:r.cpus.includes(opponent))));
}
export function summarizeStats(list){
  const total=zero();let position=0,first=0,last=0,covered=0;
  for(const row of list){
    position+=row.rank;first+=Number(row.rank===1);last+=Number(row.rank===4);
    if(row.hands){covered++;for(const c of counters)total[c]+=row.hands[c];}
  }
  return {matches:list.length,covered,position,first,last,...total};
}
