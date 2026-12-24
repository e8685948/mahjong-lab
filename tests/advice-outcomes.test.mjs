import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {singleRon,outcomeScenarios,outcomeLines,pressureNote,currentRank} from '../advice-outcomes.js';

const fixture=()=>({round:'南4局',wall:20,honba:2,sticks:1,dora:['m1'],
 hand:{tiles:['p1','p2','p3','s1','s2','s3','m1','m2','m3','z1','z1','z2','z2'],draw:'p5',melds:[]},
 seats:[{wind:'西',score:32000,river:[],melds:[],starter:true},{wind:'北',score:30000,river:['p5'],melds:[],riichi:true},
 {wind:'東',score:27000,river:['s1'],melds:[],riichi:true},{wind:'南',score:10000,river:[],melds:[]}]});

test('ron adds deposits once to the winner and honba once to the payment, preserving total including the pot',()=>{
 const s=fixture(),a=singleRon(s,0,1,3900),b=singleRon(s,2,0,12000);
 assert.deepEqual(a.scores,[37500,25500,27000,10000]);
 assert.deepEqual(b.scores,[19400,30000,40600,10000]);
 assert.equal(a.delta,5500);assert.equal(b.delta,-12600);
 for(const r of [a,b])assert.equal(r.scores.reduce((a,b)=>a+b),100000);
 assert.deepEqual(s.seats.map(t=>t.score),[32000,30000,27000,10000]);
});
test('point rank uses starting order for ties, preserving an unknown tie instead of guessing',()=>{
 const s=fixture();s.seats[0].starter=false;s.seats[2].starter=true;
 assert.deepEqual(currentRank(s,[25000,20000,30000,25000]),{rank:3,ambiguous:false});
 s.seats[2].starter=false;
 assert.deepEqual(currentRank(s,[25000,20000,30000,25000]),{rank:2,ambiguous:true});
 assert.equal(singleRon(s,1,1,8000),null);
});
test('parent/child examples differ, safe discards cannot be presented as direct threats for that tile',()=>{
 const s=fixture(),rows=outcomeScenarios(s,'p5');
 const opp=rows.find(x=>x.seat===2),safe=rows.find(x=>x.seat===1);
 assert.equal(opp.lines[1].winBase,8000);assert.equal(opp.lines[1].lossBase,12000);
 assert.equal(safe.safe,true);
 assert.match(outcomeLines(s,'p5').find(x=>x.heading.includes('下家')).note,/別の打牌/);
 assert.match(pressureNote(s,'p5'),/対面.*12,600点.*1位から3位/);
 assert.deepEqual(outcomeScenarios({...s,opponents:[{hand:{tiles:['p5']}}]},'p5'),rows);
});
test('when no threat exists choose the nearest points rival, not an invented threat',()=>{
 const s=fixture();s.seats.forEach(x=>x.riichi=false);
 const rows=outcomeScenarios(s,'p5');
 assert.equal(rows.length,1);assert.equal(rows[0].seat,1);assert.equal(rows[0].threat,false);
 assert.equal(pressureNote(s,'p5'),'');
 assert.deepEqual(outcomeScenarios({...s,sticks:undefined},'p5'),[]);
});
