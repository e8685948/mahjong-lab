import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drillReport} from '../review-drill.js';
import {summarizeReview} from '../review-metrics.js';

const frame=(turn,key='dm5')=>({key,snapshot:{hand:{tiles:['m5','m0'],draw:'m1'},
  seats:['東','南','西','北'].map((wind,i)=>({wind,riichi:i===2,river:Array(turn-1).fill('p1')}))}});
function report(moments,rows=[{key:'rm0_',prob:.8},{key:'dm1',prob:.8},{key:'dm5',prob:.01}],numeric=true){
  const advice=()=>rows,grades=summarizeReview(moments,advice,{probabilistic:numeric}).grades;
  return drillReport({moments,grades,advice,replayLegalDiscards:()=>['m0','m5','m1_']});
}
test('stage boundaries, overlaps, ties, reach and red five',()=>{
  const g=report([frame(6),frame(7),frame(12),frame(13,'dm1_'),frame(14,'pass'),{...frame(3),forced:true}]);
  assert.deepEqual(g.map(x=>x.count),[4,1,2,1,4,4,0]);
  assert.equal(g[0].matches,1);
  assert.equal(g[0].questions.length,3);
  const q=g[0].questions[0];
  assert.deepEqual(q.top,['rm0','dm1']);
  assert.deepEqual([...q.reach],['m0']);
  assert.equal(q.played,'dm5');
});
test('no imaginary drill answers for a win, unavailable tile or deterministic engine',()=>{
  for(const key of ['hora','dp2'])assert.equal(report([frame(3)],[{key,prob:1}])[0].questions.length,0);
  const [g]=report([frame(3)],[{key:'dm1',recommended:true}],false);
  assert.equal(g.count,1);assert.equal(g.scored,0);assert.equal(g.questions.length,0);
});

import {openDrill} from '../review-drill.js';
test('answer stays hidden until confirmed, retry a miss and jump to the source decision',t=>{
  function create(tag,cls,text){
    return {tag,cls,text,children:[],classList:{add(){},remove(){}},
      append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
      setAttribute(){},showModal(){},close(){this.onclose()},remove(){},scrollIntoView(){}};
  }
  const body=create('body');
  const previous=globalThis.document;
  globalThis.document={body};
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document});
  const f=frame(3);
  Object.assign(f.snapshot,{round:'東1局',wall:52,dora:['s3']});
  const moments=[frame(1,'pass'),f],advice=()=>[{key:'rm0',prob:.9}];
  const grades=summarizeReview(moments,advice,{probabilistic:true}).grades;
  let reviewed=null;
  openDrill({moments,grades,advice,model:'Miai A',replayLegalDiscards:()=>['m5','m0','m1_'],
    tileName:p=>p,tile:(p,{click}={})=>Object.assign(create('tile','',p),{onclick:click}),
    create,reviewAt:i=>reviewed=i});
  const nodes=n=>[n,...n.children.flatMap(nodes)];
  const find=text=>nodes(body).find(n=>n.text===text);
  const press=text=>find(text).onclick();
  press('1問');
  assert.equal(find('第1候補と一致'),undefined);
  press('m5');press('打 m5 で回答');press('結果へ');press('不一致の1問をもう一度');
  press('m0');press('立直・m0');
  assert.ok(find('第1候補と一致'));
  press('牌譜で詳しく見る');
  assert.equal(reviewed,1);
});
