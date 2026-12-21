// A replay delivered to a friend is rebased to player ID 0 and contains only
// that player's concealed information plus public actions. Never copy raw
// record objects: terminal events and future record fields may carry hands.
const wind=x=>Number.isInteger(x)&&x>=0&&x<4;
const roundWind=x=>wind(x);
const tile=/^(?:[mps][0-9]|z[1-7])$/;
const hand=/^(?:[mpsz][0-9]+)+$/;
const discard=/^(?:[mps][0-9]|z[1-7])_?\*?$/;
const meld=/^[mpsz][0-9+\-=]{3,6}$/;
const integer=x=>Number.isSafeInteger(x)&&Math.abs(x)<10000000;
const points=x=>Array.isArray(x)&&x.length===4&&x.every(integer);
const MAX_HANDS=256, MAX_EVENTS=256;
const PART=6500, MAX_PARTS=256;

export function playerReview(paipu,viewer=0){
  if(!wind(paipu?.qijia)||!wind(viewer)||!Array.isArray(paipu.log)||!paipu.log.length||paipu.log.length>MAX_HANDS)return null;
  const qijia=(paipu.qijia-viewer+4)%4, log=[];
  for(const round of paipu.log){
    const q=round?.[0]?.qipai;
    if(!Array.isArray(round)||round.length>MAX_EVENTS||!q||!wind(q.jushu)||!roundWind(q.zhuangfeng)||
      !integer(q.changbang)||!integer(q.lizhibang)||!points(q.defen)||!tile.test(q.baopai)||!Array.isArray(q.shoupai)||q.shoupai.length!==4)return null;
    const me=(8-qijia-q.jushu)%4, own=q.shoupai[me];
    if(typeof own!=='string'||own.length>40||!hand.test(own))return null;
    const shoupai=['','','',''];shoupai[me]=own;
    const events=[{qipai:{jushu:q.jushu,zhuangfeng:q.zhuangfeng,changbang:q.changbang,lizhibang:q.lizhibang,
      defen:[...q.defen],baopai:q.baopai,shoupai}}];
    for(const item of round.slice(1)){
      if(item?.hule){events.push({hule:{}});break;}
      if(item?.pingju){
        const d=item.pingju;
        events.push({pingju:{name:String(d.name??'').slice(0,32),shoupai:['','','',''],fenpei:points(d.fenpei)?[...d.fenpei]:[0,0,0,0]}});
        break;
      }
      if(item?.kaigang){if(!tile.test(item.kaigang.baopai))return null;events.push({kaigang:{baopai:item.kaigang.baopai}});continue;}
      const key=['zimo','gangzimo','dapai','fulou','gang'].find(k=>item?.[k]);
      if(!key)return null;
      const x=item[key];
      if(!wind(x.l))return null;
      if(key==='zimo'||key==='gangzimo'){
        if(x.l===me&&!tile.test(x.p))return null;
        events.push({[key]:{l:x.l,p:x.l===me?x.p:''}});
      }else if(key==='dapai'){
        if(!discard.test(x.p))return null;events.push({dapai:{l:x.l,p:x.p}});
      }else{
        if(!meld.test(x.m))return null;events.push({[key]:{l:x.l,m:x.m}});
      }
    }
    if(!events.at(-1)?.hule&&!events.at(-1)?.pingju)return null;
    log.push(events);
  }
  return {version:1,qijia,log};
}
export function splitReview(review){
  // Mask again at the wire boundary, even if a caller passed an extra field.
  const data=playerReview(review);
  if(!data)return [];
  const raw=JSON.stringify(data);
  const total=Math.ceil(raw.length/PART);
  if(total>MAX_PARTS)return [];
  return Array.from({length:total},(_,index)=>({index,total,data:raw.slice(index*PART,(index+1)*PART)}));
}
export function reviewReceiver(){
  let parts=[], total=0, invalid=false;
  return {
    push({index,total:n,data}){
      if(invalid)return;
      if(!Number.isInteger(n)||n<1||n>MAX_PARTS||index!==parts.length||index>=n||
        (total&&n!==total)||typeof data!=='string'||!data.length||data.length>PART){invalid=true;parts=[];return;}
      total=n;parts.push(data);
    },
    finish(){
      try{return !invalid&&total&&parts.length===total?playerReview(JSON.parse(parts.join(''))):null;}
      catch{return null;}
      finally{parts=[];total=0;invalid=false;}
    }
  };
}
