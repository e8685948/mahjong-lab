import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {future} from '../shape-lookahead.js';
import {openSides} from '../defense-path.js';
import {enrich} from '../miai-reasons.js';

function afterDraw(draw,river=[],visible=[]){
 const after=['m1','m2','m3','m4','m5','m6','p1','p2','p3','s2','s3','z1','z4'];
 const seen=new Map();
 for(const p of [...after,...river,...visible,'s9','z7'])seen.set(p,(seen.get(p)??0)+1);
 const tiles=[{p:draw,count:4-(seen.get(draw)??0)}];
 const row={after,p:'z7',shanten:1,tiles};
 const job={river,seen,melds:[],options:{safe:['z4']},score:{menfeng:1,zhuangfeng:0,rule:Majiang.rule(),baopai:['s9']}};
 return future(row,job).choices[0];
}
test('distinct best cuts use live copies and keep genbutsu separate',()=>{
 const r=afterDraw('s4');
 assert.deepEqual(r.cuts,['z1','z4']);
 assert.equal(r.best,3);
 assert.equal(r.safe.cut,'z4');
 assert.equal(r.ron,undefined);
 const reduced=afterDraw('s4',[],['z1']);
 assert.deepEqual(reduced.cuts,['z1']);
 assert.equal(reduced.safe.copies,2);
});
test('dama points use actual yaku and dora, never a furiten or dead wait',()=>{
 const r=afterDraw('z1');
 assert.deepEqual(r.ron,{cut:'z4',wait:'s1',n:4,points:5200,yaku:['三色同順','ドラ']});
 assert.equal(afterDraw('z1',['s4']).ron,undefined);
 assert.equal(afterDraw('z1',[],Array(4).fill('s1')).ron,undefined);
});
const row=p=>({p,shanten:1,threats:1,safeAgainst:[],passedAgainst:[]});
test('ryanmen counts use the right seat and honor red fives, suji and walls',()=>{
 const s={seats:[{},{wind:'南',riichi:true,river:[]}]};
 const a=row('p1'),b=row('s0');
 assert.deepEqual(openSides(s,a,b,new Map()).y,[['s3','s4'],['s6','s7']]);
 assert.equal(openSides(s,a,b,new Map([['s4',4]])),undefined);
 s.seats[1].river=['s2'];
 assert.equal(openSides(s,a,b,new Map()),undefined);
 s.seats[1].river=['p4'];
 assert.equal(openSides(s,a,b,new Map()).x.length,0);
 s.seats.push({wind:'西',riichi:true,river:['s2','s8']});
 assert.equal(openSides(s,a,b,new Map()),undefined);
 b.safeAgainst=['南'];
 assert.equal(openSides(s,a,b,new Map()),undefined);
});
test('a next-turn safety explanation requires a live safe route and the same public comparison',()=>{
 const job={a:row('p1'),b:row('s5'),options:{safe:['z4']}};
 const base={job,axes:[],intent:[],unresolved:true};
 const choice=afterDraw('z1');
 const future=[{mean:8,wide:4,choices:[choice]},{mean:8,wide:4,choices:[{...choice,safe:undefined}]}];
 const result=enrich(base,{future});
 assert.ok(result.axes.includes('現物で前進'));
 assert.equal(result.unresolved,false);
 future[1].choices=[choice];
 assert.equal(enrich(base,{future}).unresolved,true);
});
