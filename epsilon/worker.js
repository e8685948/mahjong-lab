// SPDX-License-Identifier: GPL-3.0-only
// Standalone four-player EpsilonJAX worker, 2026-12-23. See NOTICE-EpsilonJAX.txt.
importScripts('model.js?v=760','tokenizer.js?v=760');
const files={
 'w4p.json':'40a0e9d92d111326646802a8cfc440aa498a2cfe7f75fa1bf44557914f0ecabe',
 'w4p.bin':'cbdeca1ffd3ccf06c94dc45aeb03eeb79410d02e322a3a81b5551a356d6607e4',
 'hand-shape-v4.bin':'a59b5d4a5e87d60da8f8ed113f28eba4bb04430446d5abb0226235b88aa5d84c'
};
async function load(name){
  for(const base of ['https://ryubosteri-art.github.io/mahjong-practice/epsilon/data/',
    'https://raw.githubusercontent.com/ryubosteri-art/mahjong-practice/80bbb74fb8c7cc3666a703fdceefd0df54e0c771/epsilon/data/']){
    try{
      const r=await fetch(base+name,{cache:'force-cache',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!r.ok)continue;
      const buf=await r.arrayBuffer();
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',buf));
      if(Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')===files[name])return buf;
    }catch{}
  }
  throw Error('Epsilon のデータを確認できません。通信状況をご確認ください。');
}
let params;
onmessage=async({data:{id,state}})=>{
  try{
    if(!state){
      const [meta,weights,table]=await Promise.all(Object.keys(files).map(load));
      EpsilonTokenizer.loadTables(new Uint8Array(table));
      params=EpsilonModel.params(JSON.parse(new TextDecoder().decode(meta)),new Float32Array(weights));
      postMessage({id});return;
    }
    const tokens=EpsilonTokenizer.tokenize(state,EpsilonModel.V760);
    const {chosen}=EpsilonModel.forward(params,tokens,EpsilonModel.V760);
    if(!Number.isInteger(chosen)||chosen<0||chosen>=state.legal_count)throw Error('候補が見つかりません');
    postMessage({id,chosen});
  }catch(e){postMessage({id,error:e.message});}
};
