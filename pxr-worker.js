/* The ONNX Runtime distribution is used unchanged (MIT).
 * Our worker and game adapter do not upload game events or hand data. */
importScripts('./vendor/ort/ort.wasm.min.js');
const assets=import('./pxr-assets.js');
const engineCode=import('./pxr-engine.js');
const actionCode=import('./pxr-actions.js');
let engine;
const contexts=new Map();

function progress(value){self.postMessage({progress:value});}
function receive(ctx,seat,events) {
  for(const event of events){
    if(event.type==='start_kyoku'){ctx.drawn=null;ctx.trigger=null;ctx.syntheticReach=false;}
    if(event.type==='tsumo'&&event.actor===seat){
      ctx.drawn=event.pai==='?'?null:convert(event.pai);ctx.trigger=null;
    }else if(event.type==='dahai'||event.type==='kakan'){
      if(event.actor!==seat)ctx.trigger=convert(event.pai);
      else ctx.drawn=null;
    }else if(event.type==='fulou'||event.type==='pon'||event.type==='chi'||event.type==='daiminkan'||event.type==='ankan'){
      if(event.actor===seat)ctx.drawn=null;
    }
    if(event.type==='reach'&&event.actor===seat&&ctx.syntheticReach){ctx.syntheticReach=false;continue;}
    ctx.events.push(event);
  }
}
function convert(p) {
  const honor='ESWNPFC'.indexOf(p);
  if(honor>=0&&p?.length===1)return 'z'+(honor+1);
  return /^[1-9][mps]r?$/.test(p??'')?p[1]+(p.length===3?'0':p[0]):null;
}
async function handle(msg) {
  if(msg.op==='init'){
    const [{pxrAsset},{PxrEngine}]=await Promise.all([assets,engineCode]);
    progress('モデルを取得中');
    const [meta,compiled,initial,runtime]=await Promise.all([
      pxrAsset('pxr/manifest.json'),pxrAsset('pxr/pxrw.wasm'),pxrAsset('pxr/init.bin'),pxrAsset('ort/ort-wasm-simd-threaded.wasm')
    ]);
    const manifest=JSON.parse(new TextDecoder().decode(meta));
    ort.env.wasm.numThreads=1;
    ort.env.wasm.proxy=false;
    ort.env.wasm.wasmBinary=runtime;
    ort.env.wasm.wasmPaths={mjs:new URL('./vendor/ort/ort-wasm-simd-threaded.mjs',location.href).href};
    engine=await PxrEngine.open(ort,manifest,compiled,initial,name=>pxrAsset('pxr/'+name+'.onnx'),
      name=>progress(({start:'起動準備',event:'局面モデル',main:'打牌モデル',calls:'鳴きモデル'})[name]+'を読み込み中'));
    return true;
  }
  if(msg.op!=='feed'||!engine)throw Error('pxrがまだ起動していません');
  const {seat,events,legal}=msg;
  const ctx=contexts.get(seat)??{drawn:null,trigger:null,events:[],syntheticReach:false};
  contexts.set(seat,ctx);
  receive(ctx,seat,events);
  if(!legal.length)return null;
  if(legal.length===1)return {legalIndex:0};
  const {pxrChoices}=await actionCode;
  const {choices,drawId}=pxrChoices(legal,ctx);
  const moves=choices.map(x=>x.action);
  const eventsToApply=ctx.events.splice(0);
  const picked=choices[await engine.choose(seat,eventsToApply,moves,drawId)];
  if(!picked.declare)return {legalIndex:picked.legalIndex};
  const reach=pxrChoices(legal,ctx,true).choices;
  ctx.syntheticReach=true;
  const idx=await engine.choose(seat,[{type:'reach',actor:seat}],reach.map(x=>x.action),drawId);
  return {legalIndex:reach[idx].legalIndex};
}
let work=Promise.resolve();
self.onmessage=({data:msg})=>{
  // The native instance uses a shared scratch buffer; only one decision at a time.
  work=work.then(async()=>{
    try{self.postMessage({id:msg.id,result:await handle(msg)});}
    catch(e){self.postMessage({id:msg.id,error:String(e?.message??e)});}
  });
};
