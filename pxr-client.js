export function openPxr(onProgress=()=>{}) {
  const worker=new Worker('./pxr-worker.js?v=0.8.0');
  const pending=new Map();
  let count=0, closed;
  function close(reason=new Error('pxrを終了しました')) {
    if(closed)return;
    closed=reason;
    worker.terminate();
    for(const p of pending.values()){clearTimeout(p.timer);p.reject(reason);}
    pending.clear();
  }
  worker.onmessage=({data:m})=>{
    if(m.progress){onProgress(m.progress);return;}
    const found=pending.get(m.id);if(!found)return;
    pending.delete(m.id);clearTimeout(found.timer);
    if(m.error)found.reject(Error(m.error));else found.resolve(m.result);
  };
  worker.onerror=()=>close(Error('pxrをこのブラウザで起動できませんでした'));
  const request=(data,ms)=>new Promise((resolve,reject)=>{
    if(closed){reject(closed);return;}
    const id=++count,timer=setTimeout(()=>close(Error('pxrの応答が時間内にありませんでした')),ms);
    pending.set(id,{resolve,reject,timer});
    worker.postMessage({id,...data});
  });
  return {init:()=>request({op:'init'},240000),feed:(seat,events,legal)=>request({op:'feed',seat,events,legal},40000),close};
}
