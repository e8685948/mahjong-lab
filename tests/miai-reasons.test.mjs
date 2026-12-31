import test from 'node:test';
import assert from 'node:assert/strict';
import '../vendor/core.js';
import {analyzeDiscards,adviceSummary,replayLegalDiscards} from '../tile-analysis.js';

function view(code='m123456p123s23z114'){
  const tiles=[...code.matchAll(/([mpsz])(\d+)/g)].flatMap(([,s,d])=>[...d].map(n=>s+n));
  return {round:'東2局',wall:32,hand:{tiles,draw:tiles.pop(),melds:[]},
    seats:[...'南西北東'].map(wind=>({wind,river:[],score:25000}))};
}
function explain(s,key,second,played='',model='miai'){
  const list=[{key,prob:.62,label:key},{key:second,prob:.38,label:second}];
  const x=adviceSummary(s,list,analyzeDiscards(s,list),{focused:true,includeShapes:false,model,played,legalDiscards:replayLegalDiscards({snapshot:s})});
  assert.equal(x.best.prob,.62);
  return x.intent.join('。');
}
test('ordinary ron separates one-sided sanshoku from riichi and discard furiten',()=>{
  const s=view();
  assert.match(explain(s,'dz4_','rz4_'),/1索の4枚.*三色同順.*立直を保留/);
  assert.match(explain(s,'rz4_','dz4_'),/4枚多い.*立直で/);
  s.seats[0].river=['s4'];
  assert.match(explain(s,'dz4_','rz4_'),/フリテンでロンできない/);
});
test('replay compares played action even outside displayed candidates, never uses hidden tiles',()=>{
  const s=view('m123456p234s34567');
  const detail=()=>explain(s,'dm2','ds7_','dm4','miai-H');
  const a=detail();
  assert.match(a,/実戦の打4萬と比べて.*36枚から35枚.*13枚.*23枚/);
  s.seats[1].hand=['m1','m1'];s.wallOrder=['m6'];s.outcome='ron';
  assert.equal(detail(),a);
  assert.match(explain(s,'dm2','dm4'),/13枚.*23枚/);
  s.wall=0;
  assert.doesNotMatch(detail(),/こうしたツモ/);
});
test('distinguish safe for one riichi from safe for everyone and preserve red five',()=>{
  const s=view('m123456p22s34z55m0z1');
  Object.assign(s.seats[1],{river:['z1*'],riichi:true});
  s.seats[2].riichi=true;
  const text=explain(s,'dz1_','dm0');
  assert.match(text,/西家の現物.*北家への安全は未確認/);
  assert.match(text,/ドラを1枚分多く残せる/);
  assert.doesNotMatch(text,/立直者全員/);
});
test('do not assign a specific motive for interchangeable isolated honors',()=>{
  const s=view('m123456p22s34z5524');
  assert.match(explain(s,'dz4_','dz2'),/決め手は分からない/);
});
test('keeps a live value pair and separates ordinary from red five',()=>{
  const s=view('m123456p22s34z55m0z1');
  assert.match(explain(s,'dz1_','dz5'),/白の対子/);
  assert.match(explain(s,'dm5','dm0'),/ドラを1枚分多く残せる/);
  s.seats[1].river=['z5','z5'];
  assert.doesNotMatch(explain(s,'dz1_','dz5'),/ポンやツモ/);
});
test('compare both waits including exhausted furiten causes',()=>{
  const s=view('m123456p55789s457');
  const detail=()=>explain(s,'ds7_','ds4');
  assert.match(detail(),/打7索は3索（4枚）・6索（4枚）待ちで未見8枚。打4索は6索（4枚）待ちで未見4枚/);
  s.seats[0].river=['s3_'];
  s.seats[1].river=['s3','s3','s3'];
  assert.match(detail(),/3索（0枚）.*未見4枚。打4索は6索.*未見4枚.*3索をすでに切っているため、フリテン.*他の待ち/);
  assert.match(explain(s,'ds4','ds7_'),/打7索では待ちに含まれる3索.*フリテン/);
});
test('same immediate acceptance, different final shapes in both live and replay',()=>{
  const s=view('m789s123456z55p3z1m2');
  s.seats[1].river=['p1','p1'];s.seats[2].river=['p5','p5'];
  for(const played of ['', 'dp3']){
    const text=explain(s,'dm2_','dp3',played);
    assert.match(text,/同じ20枚.*打3筒の10枚.*打2萬で14枚/);
    assert.doesNotMatch(text,/決め手は分からない/);
  }
  s.wall=3;
  assert.doesNotMatch(explain(s,'dm2_','dp3'),/こうしたツモ/);
});
test('weighted second-step acceptance and disjoint 6 vs 5 block examples',()=>{
  const s=view('m123p2478s2378z556');
  s.seats[1].river=['p1','p1'];s.seats[2].river=['p5','p5'];
  const text=explain(s,'dz6_','dp7');
  assert.match(text,/打發で16\.0枚、打7筒で12\.8枚.*6ブロック.*5ブロック/);
  s.seats[3].hand=['s6','s6','s6'];s.wallOrder=['s1','s1'];
  assert.equal(explain(s,'dz6_','dp7'),text);
});
test('Miai A compares the same draw, respecting remaining turns and public copies',()=>{
  const s=view('m123p2478s2378z556');
  const line=()=>explain(s,'dz6_','dp7','','miai-A');
  assert.match(line(),/次に1索を引くと、打發の後は2筒を切って受け入れ16枚、打7筒の後は8筒を切って受け入れ12枚/);
  assert.doesNotMatch(explain(s,'dz6_','dp7','','miai-B'),/例えば次に/);
  s.seats[1].river=Array(4).fill('s1');
  assert.doesNotMatch(line(),/例えば次に1索/);
  s.wall=3;
  assert.doesNotMatch(line(),/例えば次に/);
});
test('Miai A shows seven pairs distance and distinguishes double winds',()=>{
  assert.match(explain(view('m1122p3344s5578z12'),'dz2_','dm1','','miai-A'),/七対子も1向聴。打1萬では七対子は2向聴/);
  const s=view('m123456p22s34z22m0z1');
  const line=()=>explain(s,'dz1_','dz2','','miai-A');
  assert.doesNotMatch(line(),/計2翻/);
  s.round='南1局';s.seats[2].river=['z2'];
  assert.match(line(),/未見1枚、場風・自風で計2翻/);
});
test('open equal waits: compare yaku-bearing redraws using public counts only',()=>{
  const s=view('m123z11p345566');
  s.hand.melds=['z777+'];
  const run=()=>explain(s,'dp6_','dp3','','miai-A');
  assert.match(run(),/待ちは同じ.*次に2筒.*打6筒の後に打5筒で1筒・4筒・7筒.*未見11枚.*打3筒.*最大7枚/);
  assert.doesNotMatch(explain(s,'dp6_','dp3','','miai-B'),/同じツモから/);
  s.seats[1].hand=['p1','p1'];s.wallOrder=['p2'];
  assert.match(run(),/未見11枚/);
  s.seats[2].river=['p1'];
  assert.match(run(),/未見10枚/);
  s.seats[0].river=['p1'];
  assert.doesNotMatch(run(),/打5筒で1筒・4筒・7筒/);
  s.seats[0].river=[];s.seats[1].river=Array(4).fill('p2');
  assert.doesNotMatch(run(),/次に2筒/);
  s.seats[1].river=[];s.wall=3;
  assert.doesNotMatch(run(),/同じツモから/);
  s.wall=20;s.hand.melds=['z333+'];
  assert.doesNotMatch(run(),/同じツモから/);
});

test('later genbutsu reserve is opponent-specific, without inferring immediate safety',()=>{
 const s=view('m123456p22s34z5534');
 s.seats[1].river=['z3'];
 assert.match(explain(s,'dz4_','dz3','','miai-A'),/西家の現物は0→1枚.*全合法打牌.*今切る牌の安全は別/);
 assert.doesNotMatch(explain(s,'dz4_','dz3','','miai-B'),/今切る牌の安全は別/);
 s.seats[2].river=['z4'];
 assert.doesNotMatch(explain(s,'dz4_','dz3','','miai-A'),/今切る牌の安全は別/);
});
test('equal acceptance can include a different live dora',()=>{
 const s=view('m789s123456z55p3z1m3');
 s.dora=['p1'];s.seats[1].river=['m1'];
 assert.match(explain(s,'dm3_','dp3','','miai-A'),/同じ23枚.*ドラの2筒（未見4枚）でも聴牌/);
 s.wall=2;
 assert.doesNotMatch(explain(s,'dm3_','dp3','','miai-A'),/ドラの2筒/);
});

import {future,compareShapes} from '../shape-lookahead.js';
test('two draws use one cut before the win, even in discard furiten',()=>{
 const row={after:view('m123456p123s23z143').hand.tiles,shanten:1,p:'z3',tiles:[{p:'z1',count:3}]};
 const job={melds:[],river:['s1','s4'],seen:new Map([['z1',1],['s4',1],['s1',1]]),
   score:{menfeng:1,zhuangfeng:0,baopai:['z6'],rule:Majiang.rule()}};
 const result=future(row,job);
 assert.equal(result.wide,0);
 assert.deepEqual(result.example,{draw:'z1',cut:'z4',p:'s1',pts:4000});
 assert.equal(result.points,3*(3*4000+3*1100));
 job.seen.set('s1',4);
 assert.equal(future(row,job).points,3*3*1100);
});
test('early hand lookahead stays behind A-only flag and counts a draw once',()=>{
 const s=view('m13579p147s148z123');
 const rows=analyzeDiscards(s,[{key:'dz3_'},{key:'dz2'}]);
 const job={a:rows[0],b:rows[1],melds:[],river:[],seen:new Map(),wall:30};
 assert.ok(job.a.shanten>=3);
 assert.equal(compareShapes(job).future,undefined);
 job.deep=true;
 const result=compareShapes(job).future;
 assert.ok(result.every(x=>x.weighted>0));
 job.wall=7;
 assert.equal(compareShapes(job).future,undefined);
 const row={after:view('m123456p123s23z143').hand.tiles,shanten:1,p:'z3',tiles:[{p:'z1',count:3}]};
 const limited={river:[],melds:[],seen:new Map([['s1',4],['s4',4],['z1',1]])};
 assert.equal(future(row,limited).weighted,0);
});

import {enrich} from '../miai-reasons.js';
test('a wider conditional average alone cannot settle a three-shanten tradeoff',()=>{
 const job={deep:true,a:{shanten:3,p:'m1'},b:{shanten:3,p:'z1'},seen:new Map()};
 const base={job,unresolved:true,axes:[],intent:[]};
 const analysis={future:[{mean:21.2,weighted:1102},{mean:21.1,weighted:1118}]};
 const result=enrich(base,analysis);
 assert.ok(result.unresolved);
 assert.ok(result.axes.includes('二巡の受け入れ'));
 analysis.future[0].weighted=1124;
 assert.equal(enrich(base,analysis).unresolved,false);
});

test('A south compares all non-winning redraws, with no credit for a dead draw or a reversed edge',()=>{
  const s=view('m123z11p345566');
  s.hand.melds=['z777+'];
  const compare=(keys=['dp6_','dp3'],format='south',model='miai-A')=>{
    const list=keys.map((key,i)=>({key,label:key,prob:i ? .2 : .8}));
    return adviceSummary(s,list,analyzeDiscards(s,list),{model,focused:true,rule:'lab',format});
  };
  const x=compare();
  assert.equal(x.best.prob,.8);
  assert.equal(x.unresolved,false);
  assert.match(x.intent.join(''),/打6筒で未見4枚、打3筒で0枚.*2筒.*1筒・4筒・7筒の計11枚.*最大7枚/);
  assert.equal(compare(['dp3','dp6_']).unresolved,true);
  for(const r of [compare(undefined,'east'),compare(undefined,'south','miai-B')])
    assert.ok(!r.axes.includes('待ちの改善'));
  s.seats[2].hand=['p2'];s.wallOrder=['p2'];
  assert.deepEqual(compare().intent,x.intent);
  s.seats[1].river=['p2','p2','p2','p2'];
  assert.ok(!compare().axes.includes('待ちの改善'));
  s.seats[1].river=[];s.seats[0].river=['p1'];
  assert.doesNotMatch(compare().intent.join(''),/計11枚/);
});

test('A counts draws into a legal ron without riichi once and rejects a tie',async()=>{
  const {enrich}=await import('../miai-reasons.js');
  const job={a:{p:'p3',shanten:1},b:{p:'p6',shanten:1},checkRon:true};
  const base={job,axes:[],intent:[],unresolved:true};
  const ron={cut:'m2',wait:'s4',n:2,points:1000,yaku:['断幺九','ドラ']};
  const row=choices=>({mean:4,wide:4,choices});
  const x={draw:'s3',count:3,ron},y={draw:'p2',count:2,ron};
  const run=()=>enrich(base,{future:[row([x,y]),row([y])]});
  assert.match(run().intent.join(''),/打3筒で未見5枚、打6筒で2枚.*4索（未見2枚）でタンヤオがつく/);
  delete x.ron;
  assert.equal(run().unresolved,true);
});
