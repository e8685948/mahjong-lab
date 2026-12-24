// An isolated advisory session: never reinitialize the opponent models or
// write results from a changed policy into the original replay's advice.
import {Bridge,adviceFor} from './game-adapter.js?v=0.38.0';
import {assistantId,dennoPlayer,dennoRecommendation,isDenno,pxrRecommendation} from './assistant-ai.js?v=0.38.0';
import {openPrism} from './epsilon-client.js?v=0.38.0';
import {openPxr} from './pxr-client.js';
import {miaiReplay} from './replay-analysis.js?v=0.54.8';

function openEngine(id,bot,eastOnly){
  if(id==='miai'){
    const model=miaiReplay();
    return {init:()=>model.init(eastOnly,[bot]),feed:async f=>f.events.length?(await model.feed(f.events))?.[0]:null,close:()=>model.close()};
  }
  if(id==='epsilon'){
    const model=openPrism();
    return {init:()=>model.init(),feed:f=>f.events.length?model.feed(0,f.events,f.legal):null,close:()=>model.close()};
  }
  if(id==='pxr'){
    const model=openPxr();
    return {init:()=>model.init(),feed:f=>f.events.length?pxrRecommendation(model,f.events,f.legal,0):null,close:()=>model.close()};
  }
  if(isDenno(id)){
    const player=dennoPlayer(id);
    return {init:async()=>{},feed:f=>dennoRecommendation(player,f.msg,f.legal),close:()=>{}};
  }
  throw Error('解析AIが選択されていません。');
}
export class LiveAdvisor{
  constructor(eastOnly,{factory=openEngine,convert=(msg,model)=>this.bridge.events(msg,model)}={}){
    this.eastOnly=eastOnly;this.factory=factory;this.bridge=new Bridge(0);this.convert=convert;
    this.frames=[];this.round=0;this.active=null;
  }
  observe(msg,model,legal=[]){
    // Be defensive even though Seat receives player's own masked messages.
    const raw=JSON.parse(JSON.stringify(msg));
    if(raw.qipai?.shoupai){
      const own=model.player_id.indexOf(0);
      raw.qipai.shoupai=raw.qipai.shoupai.map((value,i)=>i===own?value:'');
      this.round=this.frames.length;
    }
    for(const key of ['zimo','gangzimo']){
      if(raw[key]&&model.player_id[raw[key].l]!==0)raw[key].p='';
    }
    this.frames.push({msg:raw,events:this.convert(raw,model),legal:[...legal]});
  }
  reset(){
    const old=this.active;this.active=null;old?.model?.close();
  }
  analyze(engine,bot,legal){
    const id=assistantId(engine),key=id+'|'+bot,limit=this.frames.length;
    if(id==='off'||!limit)return Promise.resolve([]);
    if(this.active?.key!==key){
      this.reset();
      this.active={key,model:null,cursor:this.round||0,first:true,queue:Promise.resolve(),result:null};
    }
    const state=this.active;
    const check=()=>{if(this.active!==state)throw new DOMException('解析を切り替えました。','AbortError');};
    const run=async()=>{
      check();
      if(!state.model){
        state.model=this.factory(id,bot,this.eastOnly);
        await state.model.init();check();
      }
      if(state.first){
        // A new model receives the match header and the current kyoku only.
        if(state.cursor>0)await state.model.feed(this.frames[0]);
        state.first=false;check();
      }
      while(state.cursor<limit){
        const result=await state.model.feed(this.frames[state.cursor]);
        check();state.result=result;state.cursor++;
      }
      return state.cursor===limit?adviceFor(state.result,legal):[];
    };
    const work=state.queue.then(run);
    state.queue=work.catch(()=>{if(this.active===state)this.reset();});
    return work;
  }
  close(){this.reset();this.frames=[];}
}
