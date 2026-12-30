import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {defensePath} from '../defense-path.js';
import {callPath} from '../call-path.js';
import {analyzeDiscards,knownTiles} from '../tile-analysis.js';

const seats=()=>[...'南西北東'].map(wind=>({wind,river:[]}));
const row=p=>({p,shanten:1,total:8,threats:0,safeAgainst:[],passedAgainst:[]});
test('honor constraints leave tanki and do not override known safety',()=>{
 const s={round:'東1局',seats:seats(),wall:15};
 const a={...row('z4'),threats:1},b=row('p2'),seen=new Map([['z4',3]]);
 s.seats[1].riichi=true;
 assert.deepEqual(defensePath(s,a,b,seen),{type:'honor',n:1});
 b.safeAgainst=['西'];
 assert.equal(defensePath(s,a,b,seen),undefined);
 b.safeAgainst=[];
 seen.set('z4',2);
 assert.equal(defensePath(s,a,b,seen),undefined);
});
test('wall must block every sequence, red five normalized',()=>{
 const s={round:'東1局',seats:seats(),wall:15};
 const a={...row('s0'),threats:1},b=row('p9'),seen=new Map([['s4',4]]);
 s.seats[1].riichi=true;
 assert.equal(defensePath(s,a,b,seen),undefined);
 seen.set('s6',4);
 assert.deepEqual(defensePath(s,a,b,seen),{type:'wall',tiles:['s4','s6']});
});
test('seat wind pon is conditional and requires two unseen copies',()=>{
 const s={round:'東1局',seats:seats(),wall:15};
 const a=row('m9'),b=row('z3'),seen=new Map([['z3',2]]);
 assert.deepEqual(defensePath(s,a,b,seen),{type:'pon',winds:['西'],n:2});
 assert.equal(defensePath(s,row('z5'),b,seen),undefined);
 seen.set('z3',3);
 assert.equal(defensePath(s,a,b,seen).type,'reserve');
 s.seats[3].river=['m9'];
 assert.equal(defensePath(s,a,b,seen),undefined);
});
test('left chi reaches live yaku tenpai, rejects exhausted or furiten waits',()=>{
 const s={round:'東1局',seats:seats(),wall:20,hand:{tiles:['m1','m2','m3','p2','p3','s4','s5','z2','z2','z4'],draw:'p1',melds:['z555+']}};
 s.seats[1].river=['p2','p2','p2'];
 const [a,b]=analyzeDiscards(s,[{key:'dp1_'},{key:'dp2'}]);
 const job={a,b,wall:20,seen:knownTiles(s),river:[],melds:s.hand.melds,call:{values:['z5'],menfeng:1,zhuangfeng:0,rule:Majiang.rule()}};
 assert.equal(a.shanten,1);
 assert.equal(b.shanten,1);
 const result=callPath(job);
 assert.ok(result.left>result.right);
 assert.equal(result.example.cut,'z4');
 assert.ok(result.example.m.includes('-'));
 job.river=['s3','p1'];
 assert.equal(callPath(job),undefined);
 job.river=[];
 job.seen.set('s3',4);job.seen.set('s6',4);
 assert.equal(callPath(job),undefined);
});
