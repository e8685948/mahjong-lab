import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import '../vendor/ai.js';
import '../vendor/classic.js';
const {benchmarkChoice,runBenchmark}=await import('../ai-benchmark.js');

const cpus=['standard','strong','efficiency','denno'];
test('real core runs AI-only matches and rotates starting positions; results are per seat and never saved',async()=>{
  const report=await runBenchmark({models:cpus,games:2});
  assert.equal(report.status,'complete');
  assert.equal(report.completed,2);
  assert.deepEqual(report.matches.map(m=>m.models),[cpus,[...cpus.slice(1),cpus[0]]]);
  for(const m of report.matches){
    assert.equal(m.scores.reduce((a,b)=>a+b,0),100000);
    assert.deepEqual(m.ranks.slice().sort(),[1,2,3,4]);
    assert.ok(Math.abs(m.points.reduce((a,b)=>a+b,0))<1e-8);
  }
  for(const s of report.summary){
    assert.equal(s.games,2);
    assert.ok(s.hands>=4);
    const seats=report.matches.map(m=>m.models.indexOf(s.model));
    assert.equal(s.rankSum,report.matches.reduce((a,m,n)=>a+m.ranks[seats[n]],0));
    assert.equal(s.scoreSum,report.matches.reduce((a,m,n)=>a+m.scores[seats[n]],0));
    assert.equal(s.top,report.matches.filter((m,n)=>m.ranks[seats[n]]===1).length);
    assert.ok(s.wins<=s.hands&&s.deals<=s.hands&&s.tsumo<=s.wins);
  }
});
test('strict choice uses model output, distinguishes red and tsumogiri, supports reach and rejects missing output',()=>{
  const normal={kind:'dahai',key:'dm5',p:'m5'};
  const red={kind:'dahai',key:'dm0_',p:'m0_'};
  const reach={kind:'reach',key:'rm0_',p:'m0_'};
  const legal=[normal,red,reach];
  assert.equal(benchmarkChoice({reply:{type:'dahai',pai:'5mr',tsumogiri:true}},legal),red);
  assert.equal(benchmarkChoice({reply:{type:'reach'},top_k:[{mjai:{type:'dahai',pai:'5m'},prob:.8},{label:'reach+dahai 5mr',mjai:{type:'reach',pai:'5mr'},prob:.2}]},legal),reach);
  assert.equal(benchmarkChoice({legalIndex:1},legal),red);
  assert.equal(benchmarkChoice({legalIndex:10},legal),null);
  assert.equal(benchmarkChoice(null,legal),null);
  assert.equal(benchmarkChoice(null,[normal]),normal);
});
test('mock neural seats receive only their own tiles and legal actions, initialize and close once per game',async()=>{
  let initialized=0,closed=0,decisions=0,starts=0;
  const mock=(order)=>({
    init:async()=>{initialized++;},close:()=>{closed++;},
    async feed(id,events,legal){
      assert.equal(order[id],'miai-A');
      for(const e of events){
        if(e.type==='start_kyoku'){
          starts++;
          for(let i=0;i<4;i++)assert.ok(e.tehais[i].every(p=>i===id?p!=='?':p==='?'));
        }
        if(e.type==='tsumo'&&e.actor!==id)assert.equal(e.pai,'?');
      }
      if(!legal.length)return null;
      decisions++;
      return {legalIndex:Math.max(0,legal.findIndex(a=>a.kind==='hora'||a.kind==='dahai'||a.kind==='pass'))};
    }
  });
  const result=await runBenchmark({models:['miai-A','standard','standard','strong'],createClients:mock});
  assert.equal(result.status,'complete');
  assert.equal(initialized,1);assert.equal(closed,1);assert.ok(decisions>0&&starts>0);
  assert.equal(result.summary.find(s=>s.model==='standard').games,2);
});
test('missing model decision aborts the game instead of counting a replacement CPU; model closes',async()=>{
  let closed=0;
  await assert.rejects(runBenchmark({models:['miai','standard','standard','standard'],
    createClients:()=>({async init(){},async feed(){return null;},close(){closed++;}})}),
    e=>e.benchmark.completed===0&&e.benchmark.status==='failed'&&e.message.includes('合法手'));
  assert.equal(closed,1);
});
test('abort returns only completed games and closes active clients',async()=>{
  const controller=new AbortController();
  const report=await runBenchmark({models:cpus,games:3,signal:controller.signal,onProgress:e=>{
    if(e.phase==='finished')controller.abort();
  }});
  assert.equal(report.status,'cancelled');
  assert.equal(report.completed,1);
  assert.equal(report.summary.reduce((n,s)=>n+s.games,0),4);
  await assert.rejects(runBenchmark({models:['friend','miai','miai','miai']}),/4席/);
  await assert.rejects(runBenchmark({models:cpus,games:13}),/1〜12/);
});
