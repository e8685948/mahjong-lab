// Each seat has its own masked stream. Never include hand contents in a lookup key.
export function decisionId(s){
  return [s.round,s.honba,s.wall,s.seats.findIndex(x=>x.active),
    ...s.seats.map(x=>x.river.length),...s.seats.map(x=>x.melds?.length||0)].join('/');
}

export function reviewBook(){
  const seats=Array.from({length:4},()=>new Map());
  const record=(seat,view,rows)=>{
    if(!rows?.length||view.seats[0].riichi)return;
    seats[seat].set(decisionId(view),rows);
  };
  return {record,rows:seat=>[...seats[seat]]};
}

// The normal table never waits for model inference to show a turn. Queue even
// non-decision events so that each session sees the entire game in order.
export function backgroundReview(init,feed,active){
  let closed=false,failed=false;
  const fail=()=>{failed=true;};
  let tail=Promise.resolve().then(init).catch(fail);
  return {
    push(seat,events,save){
      if(closed||failed)return;
      tail=tail.then(async()=>{
        if(closed||failed||!active())return;
        const result=await feed(seat,events);
        if(!closed&&active())save?.(result);
      }).catch(fail);
    },
    async finish(limit=1200){
      let timer;
      await Promise.race([tail,new Promise(resolve=>{timer=setTimeout(resolve,limit);})]);
      clearTimeout(timer);closed=true;
    }
  };
}

// Only attach results after settlement. Retain an existing live evaluation,
// including cases where a later packet contained fewer legal options.
export function applyReview(entry,rows,engine,bot){
  if(!entry.finished||!entry.friends||entry.publicOnly||!rows?.length)return;
  const byTurn=new Map(rows);
  let matched=false;
  for(const frame of entry.moments){
    if(frame.snapshot.seats[0].riichi||frame.advice?.length)continue;
    const advice=byTurn.get(decisionId(frame.snapshot));
    if(advice?.length){frame.advice=advice;matched=true;}
  }
  if(matched){entry.reviewAI=engine;entry.assistantBot=bot;}
}

// Bound each PeerJS message and keep only display data from the model.
export function* reviewPackets(rows){
  let packet=[],length=0;
  for(const [key,advice] of rows||[]){
    const item=[key,advice.map(a=>[a.key,a.label,a.recommended===true?true:a.prob])];
    const size=JSON.stringify(item).length;
    if(packet.length>=100||(length+size+1>3900&&packet.length)){yield packet;packet=[];length=0;}
    packet.push(item);length+=size+1;
  }
  if(packet.length)yield packet;
}
export function receiveReviewRows(target,items){
  if(!Array.isArray(items)||items.length>100)return;
  for(const item of items){
    if(target.length>=4096||!Array.isArray(item))return;
    const [id,rows]=item;
    if(typeof id!=='string'||id.length>80||!Array.isArray(rows))continue;
    const advice=[];
    for(const row of rows.slice(0,64)){
      if(!Array.isArray(row))continue;
      const [key,label,value]=row;
      if(typeof key!=='string'||key.length>40||typeof label!=='string'||label.length>64)continue;
      if(value===true)advice.push({key,label,recommended:true});
      else if(Number.isFinite(value)&&value>=0&&value<=1)advice.push({key,label,prob:value});
    }
    if(advice.length)target.push([id,advice]);
  }
}
