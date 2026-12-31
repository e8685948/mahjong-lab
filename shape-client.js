// Single background worker. Keep only one waiting job per panel and discard
// obsolete responses when the user taps through a replay quickly.
const cache=new Map(),queue=new Map();
let worker,active,timer;
function pump(){
  if(active||!queue.size)return;
  const [slot,job]=queue.entries().next().value;
  queue.delete(slot);
  active=job;
  const done=result=>{
    if(active!==job)return;
    clearTimeout(timer);
    if(result){
      cache.set(job.key,result);
      if(cache.size>48)cache.delete(cache.keys().next().value);
    }else{worker?.terminate();worker=null;}
    active=null;
    try{job.show(result);}finally{pump();}
  };
  try{
    worker??=new Worker(new URL('./shape-worker.js?v=0.58.16',import.meta.url),{type:'module'});
    worker.onmessage=e=>done(e.data);
    worker.onerror=()=>done(null);
    timer=setTimeout(()=>done(null),8000);
    worker.postMessage(job.data);
  }catch{done(null);}
}
export function requestShapes(slot,data,show){
  const key=JSON.stringify({...data,seen:[...data.seen]});
  queue.delete(slot);
  if(cache.has(key)){show(cache.get(key));return;}
  if(active?.key===key&&active.slot===slot){active.show=show;return;}
  queue.set(slot,{key,data,show,slot});
  pump();
}
