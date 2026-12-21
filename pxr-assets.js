// Unmodified browser model assets published by Mahjong Practice.
const revision='e3d131bb7e1aebe2c1b00932c0a4bcfcc85a5ba5';
const primary='https://raw.githubusercontent.com/ryubosteri-art/mahjong-practice/'+revision+'/';
const mirror='https://ryubosteri-art.github.io/mahjong-practice/';
const assets={
  "pxr/manifest.json": {
    "size": 2144,
    "sha256": "c4b864b71b79b3e2e62b4e30611a6c0ddda55a24b5bbbe51abf3e734c72e530b"
  },
  "pxr/pxrw.wasm": {
    "size": 1196763,
    "sha256": "3cb58bf5e3de6acb87c9e69dfe2365afcf8156002146568db09c2176704e79c4"
  },
  "pxr/init.bin": {
    "size": 453120,
    "sha256": "587fa5070c038c9231fb8f3bdf1ec4d456983ff73c13245fbebda46c27b3ba78"
  },
  "pxr/start.onnx": {
    "size": 95052,
    "sha256": "3cc4d4c8a5b24c9c5ce5af80c18271509a96db087b05ddf03936a0b357c8531b"
  },
  "pxr/event.onnx": {
    "size": 1611179,
    "sha256": "a510fc40355cb03ed1498dddf6f95ca7ca1f8f233c79fb3f2fb55d52133d3a7f"
  },
  "pxr/main.onnx": {
    "size": 39668587,
    "sha256": "8a4a63ac312365d98ca12596ad9fc80ff4318cc07f5a92f389b1f4d8bc6e541e"
  },
  "pxr/calls.onnx": {
    "size": 1687013,
    "sha256": "442b8d1366f6e2c27ac31bfe27be0d26faa5f0b92908368e9b9f42e95d217af0"
  },
  "ort/ort-wasm-simd-threaded.wasm": {
    "size": 13961845,
    "sha256": "ec8580a9d7b9476ceee52e10a7f94124e4dc71a019d666ed6d4726697c109a4d"
  }
};
const cacheName='mahjong-lab-pxr-7m-v11';

async function verified(buffer,info){
  if(buffer.byteLength!==info.size)throw Error('ファイルサイズ不一致');
  const digest=await crypto.subtle.digest('SHA-256',buffer);
  const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(hex!==info.sha256)throw Error('ファイル内容不一致');
  return buffer;
}
export async function pxrAsset(path){
  const info=assets[path];
  if(!info)throw Error('未登録のモデルファイル');
  const local=location.hostname==='localhost'||location.hostname==='127.0.0.1';
  const urls=[...(local?[new URL('pxr-local/'+path,location.href).href]:[]),primary+path,mirror+path];
  const cache=await globalThis.caches?.open(cacheName).catch(()=>null);
  const key=primary+path;
  try{
    const saved=await cache?.match(key);
    if(saved)return await verified(await saved.arrayBuffer(),info);
  }catch{await cache?.delete(key).catch(()=>{});}
  for(const url of urls){
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),url===urls[0]&&local?6000:65000);
    try{
      const response=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)continue;
      const bytes=await verified(await response.arrayBuffer(),info);
      if(!local&&cache)void cache.put(key,new Response(bytes)).catch(()=>{});
      return bytes;
    }catch{}finally{clearTimeout(timer);}
  }
  throw Error('pxrのデータを読み込めません: '+path.split('/').at(-1));
}
