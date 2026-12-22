import logconv from './vendor/logconv.js?v=0.33.0';

export function validRecord(record){
  return record?.name?.length===4&&Array.isArray(record.name)&&record.name.every(n=>typeof n==='string')&&
    Array.isArray(record.title)&&[0,1].includes(record.rule?.aka)&&
    Array.isArray(record.log)&&record.log.length>0&&record.log.length<=256&&record.log.every(hand=>
      Array.isArray(hand)&&hand.length===17&&hand[0]?.length===3&&hand[1]?.length===4&&
      [4,7,10,13].every(i=>hand[i]?.length===13&&Array.isArray(hand[i+1])&&Array.isArray(hand[i+2]))&&
      Array.isArray(hand[16])&&typeof hand[16][0]==='string');
}

export function makeRecord(paipu,format,rule){
  try{
    if(!paipu?.log?.length||paipu.log.some(round=>round.some(e=>e.zimo&&!e.zimo.p||e.gangzimo&&!e.gangzimo.p)))return null;
    const aka=['saikouisen','jpml'].includes(rule)?0:1;
    const record=logconv(paipu,null,{disp:(format==='south'?'南':'東')+'喰'+(aka?'赤':''),aka});
    return validRecord(record)?record:null;
  }catch{return null;}
}

export function nagaLinks(record){
  return record.log.map(hand=>'https://tenhou.net/6/#json='+
    encodeURI(JSON.stringify({...record,log:[hand]}))).join('\n');
}

// Keep the archive separate from the masked replay and reject incomplete transmissions.
export function archiveReceiver(){
  let log=[],failed=false;
  return {
    push(index,hand){
      if(failed||index!==log.length||index>=256||!Array.isArray(hand)||hand.length!==17){failed=true;return;}
      log.push(hand);
    },
    finish(meta){
      const record={name:meta?.name,title:meta?.title,rule:meta?.rule,log};
      return !failed&&meta?.count===log.length&&validRecord(record)?record:null;
    }
  };
}
