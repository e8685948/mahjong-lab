import { openMikiri } from './mikiri-runtime.js?v=0.21.0';
const modelFile='riichi-4p-2612.safetensors';
const remote='https://raw.githubusercontent.com/ryubosteri-art/mahjong-practice/7fcb2f2d94f250d86bed83b4c7c9544f732c8877/models/'+modelFile;
const mirror='https://ryubosteri-art.github.io/mahjong-practice/models/'+modelFile;
const modelDigest='00c647edef44bccef45b5df36ee5f2181fc6070bd26253968461dcb3892bae04';
let engine, sessions=[];
async function checkedModel(buffer) {
  if(buffer.byteLength!==51487700) throw Error('Miaiモデルのサイズが一致しません。');
  if(self.crypto?.subtle) {
    const hash=await crypto.subtle.digest('SHA-256',buffer);
    const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    if(hex!==modelDigest) throw Error('Miaiモデルの内容が一致しません。');
  }
  return buffer;
}
async function weights() {
  const local = new URL('models/'+modelFile,self.location.href);
  const cache=await (self.caches?.open('mahjong-lab-miai-2612').catch(()=>null));
  const saved=await cache?.match(remote).catch(()=>null);
  if(saved) {
    try { return await checkedModel(await saved.arrayBuffer()); }
    catch { await cache?.delete(remote).catch(()=>{}); }
  }
  for(const url of [local,remote,mirror]) {
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),url===local?15000:55000);
    try {
      const r=await fetch(url,{signal:ctl.signal});
      if(!r.ok||(r.headers.get('content-type')||'').includes('text/html')) continue;
      const bytes=await checkedModel(await r.arrayBuffer());
      if(url!==local && cache) void cache.put(remote,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}})).catch(()=>{});
      return bytes;
    } catch {} finally { clearTimeout(timer); }
  }
  throw Error('Miaiモデルをダウンロードできませんでした。時間をおいて再試行してください。');
}
self.onmessage=async ({data:m})=>{
  try {
    let data;
    if(m.op==='init') {
      if(!engine) {
        const [wasm,model]=await Promise.all([fetch('assets/mikiri.wasm').then(r=>{if(!r.ok)throw Error('Mikiriが読めません');return r.arrayBuffer();}),weights()]);
        engine=await openMikiri(wasm,model);
      }
      sessions.forEach(s=>s.close());
      sessions=[];
      if(m.replayBots){
        // All replay policies observe the same player's masked events.
        for(const bot of m.replayBots)sessions.push(engine.session(0,m.eastOnly,bot));
      }else{
        for(let seat=0;seat<4;seat++)sessions.push(engine.session(seat,m.eastOnly,m.bots?.[seat]));
      }
    }
    if(m.op==='compare')data=sessions.map(session=>session.feed(m.events));
    if(m.op==='feed') data=sessions[m.seat].feed(m.events);
    self.postMessage({id:m.id,data});
  } catch(e){self.postMessage({id:m.id,error:e.message});}
};
