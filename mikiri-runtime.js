import { miaiType } from './miai-types.js?v=0.21.0';
// Browser adapter for the MIT-licensed Mikiri WASI build. No browser globals required.
export async function openMikiri(wasm, weights) {
  let api;
  const i32 = (ptr, value) => new DataView(api.memory.buffer).setUint32(ptr, value, true);
  const ignores = { environ_get: () => 0, fd_close: () => 0, fd_seek: () => 52,
    fd_prestat_get: () => 8, fd_prestat_dir_name: () => 8, poll_oneoff: () => 52 };
  const { instance } = await WebAssembly.instantiate(wasm, { wasi_snapshot_preview1: {
    ...ignores, environ_sizes_get: (n,b) => (i32(n,0),i32(b,0),0),
    fd_write: (_fd,iovs,n,written) => {
      const v=new DataView(api.memory.buffer); let bytes=0;
      for(let i=0;i<n;i++) bytes+=v.getUint32(iovs+i*8+4,true);
      i32(written,bytes); return 0;
    }, proc_exit: n => { throw Error('Mikiri exited: '+n); }
  }});
  api=instance.exports;
  api._initialize();
  const bytes=()=>new Uint8Array(api.memory.buffer);
  const encoder=new TextEncoder(), decoder=new TextDecoder();
  const read=p=>p ? decoder.decode(bytes().subarray(p,bytes().indexOf(0,p))) : '';
  const error=()=>read(api.mikiri_last_error());
  const withBytes=(data,fn)=>{
    const p=api.malloc(data.length);
    if(!p) throw Error('Mikiri: memory allocation failed');
    try { bytes().set(data,p); return fn(p); } finally { api.free(p); }
  };
  const str=(s,fn)=>withBytes(encoder.encode(s+'\x00'),fn);
  const model=withBytes(new Uint8Array(weights),p=>api.mikiri_model_load_bytes(p,weights.byteLength));
  if(!model) throw Error('モデルを読めません: '+error());
  return { session(seat, eastOnly=true, bot='B') {
    const id=str(miaiType(bot),p=>api.mikiri_session_create_v2(model,seat,eastOnly?1:0,p,8));
    if(!id) throw Error('Miai session: '+error());
    return {
      feed(events) { return str(JSON.stringify(events),p=>{
        const out=api.mikiri_session_feed_json(id,p,0);
        if(!out) throw Error('Miai: '+error());
        return JSON.parse(read(out));
      }); },
      close() { api.mikiri_session_destroy(id); }
    };
  }};
}
