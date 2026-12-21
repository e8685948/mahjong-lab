// Mahjong Lab's browser adapter for the public pxrw.wasm ABI and split ONNX graphs.
const elementTypes={f4:Float32Array,i1:Int8Array,u1:Uint8Array,i2:Int16Array,i4:Int32Array};
const tensorTypes={float:['float32',Float32Array],int8:['int8',Int8Array],uint8:['uint8',Uint8Array],int16:['int16',Int16Array],int32:['int32',Int32Array],int64:['int64',BigInt64Array]};
const size=shape=>shape.reduce((n,d)=>n*d,1);
const encode=new TextEncoder(), decode=new TextDecoder();
function flat(rows) {
  const out=new Float32Array(rows.reduce((n,row)=>n+row.length,0));
  let cursor=0;
  for(const row of rows){out.set(row,cursor);cursor+=row.length;}
  return out;
}

export class PxrEngine {
  static async open(ort,manifest,compiled,initial,graphs,progress=()=>{}) {
    const {instance}=await WebAssembly.instantiate(compiled,{});
    const w=instance.exports;
    if(w.pxr_init(8,8,256,256,8)!==0)throw Error('pxr 初期化');
    const client=new PxrEngine(ort,w,manifest,initial);
    const options={executionProviders:['wasm'],graphOptimizationLevel:'all'};
    for(const name of ['start','event','main','calls']){
      progress(name);
      client.sessions[name]=await ort.InferenceSession.create(new Uint8Array(await graphs(name)),options);
    }
    return client;
  }

  constructor(ort,w,manifest,initial) {
    this.ort=ort;
    this.w=w;
    this.manifest=manifest;
    this.sessions={};
    this.live=new Map();
    this.initial=Object.fromEntries(Object.entries(manifest.init).map(([key,[offset,shape]])=>
      [key,new Float32Array(initial,offset,size(shape)).slice()]));
    this.fields=this.read(w.pxr_table()).arrays;
  }
  read(length) {
    if(length<0)throw Error(this.read(this.w.pxr_out_len()));
    return JSON.parse(decode.decode(new Uint8Array(this.w.memory.buffer,this.w.pxr_out(),length)));
  }
  error(message) {
    return Error('pxr '+message+': '+decode.decode(new Uint8Array(this.w.memory.buffer,this.w.pxr_out(),this.w.pxr_out_len())));
  }
  withBuffers(buffers,fn) {
    const w=this.w, pointers=[];
    try {
      for(const bytes of buffers){
        const p=w.pxr_alloc(bytes.length);
        pointers.push(p);
        new Uint8Array(w.memory.buffer,p,bytes.length).set(bytes);
      }
      return fn(...pointers);
    }finally{pointers.forEach((p,i)=>w.pxr_free(p,buffers[i].length));}
  }
  async choose(seat,lines,legal,drawn) {
    const w=this.w;
    const a=encode.encode(lines.map(x=>JSON.stringify(x)).join('\n'));
    const b=encode.encode(JSON.stringify(legal));
    let best=this.withBuffers([a,b],(ap,bp)=>Number(w.pxr_add(1,seat,ap,a.length,bp,b.length,drawn)));
    if(best===-2)throw this.error('イベント処理');
    for(;;){
      const state=w.pxr_collect();
      if(state===-2)throw this.error('バッチ処理');
      if(state===0)break;
      const result=Int32Array.from(await this.evaluate());
      const written=this.withBuffers([new Uint8Array(result.buffer)],p=>w.pxr_apply(p,result.length));
      if(written<0)throw this.error('打牌処理');
      for(const [,index] of this.read(written))best=index;
    }
    if(!Number.isInteger(best)||best<0||best>=legal.length)throw Error('pxr 合法手を選択できませんでした');
    return best;
  }
  view() {
    const buffer=this.w.memory.buffer, origin=this.w.pxr_buf();
    const [D,G,E,T,fresh]=new Int32Array(buffer,this.w.pxr_counts(),6), counts=[D,G,E,T];
    const fields=Object.fromEntries(this.fields.map(([name,type,offset,shape,axis])=>{
      const inner=size(shape.slice(1));
      return [name,{
        values:new elementTypes[type](buffer,origin+offset,(name==='c_fresh'?fresh:counts[axis])*inner),
        inner,axis
      }];
    }));
    const row=(key,index)=>{
      const f=fields[key];return f.values.slice(index*f.inner,(index+1)*f.inner);
    };
    const indexed=(name,indices)=>row(name,indices[fields[name].axis]);
    return {fields,row,indexed,counts,fresh};
  }
  feeds(model,provide,dimensions={}) {
    return Object.fromEntries(this.manifest[model].in.map(([name,t,dims])=>{
      const [type,ArrayType]=tensorTypes[t], value=provide(name);
      const data=value instanceof ArrayType?value:ArrayType.from(value,t==='int64'?BigInt:undefined);
      return [name,new this.ort.Tensor(type,data,dims.map(d=>typeof d==='string'?dimensions[d]:d))];
    }));
  }
  async evaluate() {
    const {fields,row,indexed,counts:[D,,E,T],fresh}=this.view();
    const byGame=g=>fields.c_slots.values[g];
    for(let i=0;i<fresh;i++){
      const g=fields.c_fresh.values[i];
      const o=await this.sessions.start.run(this.feeds('start',()=>row('ctx',g)));
      this.live.set(byGame(g),{...this.initial,P:o.p0.data.slice()});
    }
    for(let e=0;e<E;e++){
      const g=fields.e_row.values[e], slot=byGame(g);
      const s=this.live.get(slot)??this.initial;
      const o=await this.sessions.event.run(this.feeds('event',name=>s[name]??indexed(name,[0,g,e,0])));
      this.live.set(slot,Object.fromEntries(['P','R','K','V'].map(name=>[name,o[name+'2'].data.slice()])));
    }
    const outputs=[];
    for(let d=0;d<D;d++){
      const g=fields.rb.values[d], s=this.live.get(byGame(g))??this.initial;
      outputs.push(await this.sessions.main.run(this.feeds('main',name=>s[name]??indexed(name,[d,g,0,0]))));
    }
    let extra;
    if(T){
      const o=await this.sessions.calls.run(this.feeds('calls',name=>
        ['tile','g','ew'].includes(name)?flat(outputs.map(o=>o[name].data)):fields[name].values,{M:D,T}));
      extra=o.c.data;
    }
    return outputs.map((o,d)=>{
      const allowed=row('legal',d);
      let best=-1, highest=-Infinity;
      for(const [a,ok] of allowed.entries()){
        if(!ok)continue;
        const score=a<113?o.o0.data[a]:extra?.[d*8+a-113]??0;
        if(score>highest){best=a;highest=score;}
      }
      if(best<0)throw Error('pxr 合法手マスクに打牌がありません');
      return best;
    });
  }
}
