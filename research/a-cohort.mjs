import '../vendor/core.js';
import {adviceFor} from '../game-adapter.js';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
export function* games(dirs){
  const seen=new Set(),slots=new Set();
  for(const dir of dirs)for(const name of readdirSync(dir).filter(n=>/^game-a1-\d{6}\.json\.gz$/.test(n)).sort()){
    const g=JSON.parse(gunzipSync(readFileSync(join(dir,name))));
    const serial=+g.id.slice(3);
    if(name!=='game-'+g.id+'.json.gz'||serial<1||serial>10000||g.epoch!=='a1'||g.complete!==true||g.format!=='south'||
      g.modelSha!=='00c647edef44bccef45b5df36ee5f2181fc6070bd26253968461dcb3892bae04'||g.models.length!==4||
      g.models.some(m=>m!=='miai-A')||g.scores.length!==4||g.scores.reduce((a,b)=>a+b,0)!==100000||
      g.ranks.slice().sort().join()!=='1,2,3,4'||g.paipu.log.length!==g.hands||!g.hands||!g.frames.length||
      g.policies.length!==4||g.policies.some((p,i)=>!p.length||p.length!==g.counts[i].model||p.some(x=>!x.legal.includes(x.key)))||
      g.frames.some(f=>f.model!=='miai-A'||!f.discards.includes(f.key.slice(1))))throw Error('Invalid game: '+name);
    const digest=createHash('sha256').update(JSON.stringify(g.paipu.log)).digest('hex');
    if(slots.has(serial)||seen.has(digest))throw Error('Duplicate: '+name);
    slots.add(serial);seen.add(digest);
    // Keep entire matches together. First two exploratory games always remain training.
    const bucket=serial%10;
    const fingerprint=createHash('sha256').update(JSON.stringify([g.frames,g.policies])).digest('hex');
    yield {g,digest:fingerprint,split:bucket===0?'test':bucket===9?'validation':'train'};
  }
}
export function pair(g,f){
  if(f.forced||f.snapshot.seats[0].riichi)return null;
  const p=g.policies[f.playerId][f.policyIndex];
  if(!p||p.key!==f.key||p.wall!==f.snapshot.wall||p.honba!==f.snapshot.honba)return null;
  const legal=p.legal.filter(k=>/^[dr]/.test(k)&&f.discards.includes(k.slice(1))).map(key=>({key,kind:key[0]==='r'?'reach':'dahai',p:key.slice(1),label:key}));
  const ranked=adviceFor(p,legal).filter(c=>c.prob>0);
  const first=ranked[0],second=ranked.find(c=>c.key.slice(0,3)!==first.key.slice(0,3));
  return first?.key===f.key&&second?[first,second]:null;
}
