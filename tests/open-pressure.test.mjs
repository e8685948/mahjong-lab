import test from 'node:test';
import assert from 'node:assert/strict';
import {drawChance,wallPlan,openPressure,reserveSeats,safeContinuation} from '../open-pressure.js';

test('uniform draws use sampling without replacement and consume the first draw once',()=>{
  assert.ok(Math.abs(drawChance(5,2,2)-0.7)<1e-10);
  assert.equal(drawChance(7,0,6),0);
  assert.equal(drawChance(7,7,2),1);
  assert.equal(drawChance(7,8,2),null);
  const job={a:{shanten:2},b:{shanten:2},wall:12,seen:new Map(Array.from({length:29},(_,i)=>[i,4]))};
  const side={choices:[{count:4,best:5}]};
  const plan=wallPlan(job,[side,side]);
  assert.equal(plan.turns,3);
  assert.equal(plan.lines[0].expected,2.4);
  assert.ok(Math.abs(plan.lines[0].chance-4/20*(1-14/19*13/18))<1e-10);
  job.wall=7;
  assert.equal(wallPlan(job,[side,side]),undefined);
});
const table=()=>({wall:20,seats:[{}, {wind:'南',river:['p0'].concat(Array(9).fill('s1')),melds:['m12-3']},{wind:'西'},{wind:'北'}]});
const a={p:'p5',shanten:2,total:10},b={p:'z4',shanten:2,total:12};
test('only public rivers and open calls count, without overriding another active seat',()=>{
  const s=table(),t=s.seats[1];
  assert.ok(openPressure(s,a,b).gain);
  const saved=openPressure(s,a,b);
  t.hand=['z4','z4'];
  assert.deepEqual(openPressure(s,a,b),saved);
  t.melds=['m1111'];
  assert.equal(openPressure(s,a,b),undefined);
  t.melds=['m111-','p222+'];
  assert.equal(openPressure(s,a,b).calls,2);
  s.seats[2]={...t,wind:'西',river:t.river.map(v=>v==='p0'?'z4':v)};
  assert.equal(openPressure(s,a,b),undefined);
  t.river.pop();
  s.seats[2]={};
  assert.equal(openPressure(s,a,b),undefined);
});
test('a retained safe tile must be among maximum cuts after a common live draw',()=>{
  const s=table(),job={b:a,reserve:reserveSeats(s,{...b,total:9},a)};
  const first={draw:'m5',cuts:['p5'],best:8,count:2};
  const other={...first,cuts:['z1']};
  const pair=[{choices:[first]},{choices:[other]}];
  assert.equal(safeContinuation(job,pair).wind,'南');
  other.best=9;
  assert.equal(safeContinuation(job,pair),undefined);
  other.best=8;other.cuts.push('p5');
  assert.equal(safeContinuation(job,pair),undefined);
});
