import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../vendor/core.js';
import * as analysis from '../tile-analysis.js';
import * as comparison from '../advice-comparison.js';
import {tileName} from '../game-adapter.js';
import {miaiOption} from '../miai-types.js';

// Run the real renderer without starting the game, network or browser workers.
const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const renderer=['renderReasons','advice'].map(name=>{
  const start=source.indexOf('function '+name+'(');
  assert.ok(start>=0);
  return source.slice(start,source.indexOf('\n}',start)+2).replaceAll('import.meta.url',JSON.stringify(import.meta.url));
}).join('\n');
function create(tag,cls='',text=''){
  return {tag,className:cls,textContent:text,children:[],style:{},setAttribute(){},
    append(...items){this.children.push(...items);},
    prepend(...items){this.children.unshift(...items);},
    replaceChildren(...items){this.children=items;},
    get childElementCount(){return this.children.length;},
    querySelector(sel){return this.children.find(c=>sel.split(', ').some(x=>c.className?.split(' ').includes(x.slice(1))))??null;},
    insertBefore(child,ref){if(ref)this.children.splice(this.children.indexOf(ref),0,child);else this.append(child);}};
}
const content=n=>[n.textContent,...n.children.map(content)].join(' ');
test('long reasons keep uncertainty, the full comparison and the expanded state',()=>{
  const render=runInNewContext(renderer+'\nrenderReasons',{create,tileName});
  const detail=create('section'),brief=create('p','discard-reasons');
  detail.append(brief,create('b','reason-axis'));
  const item={phase:'打牌',unresolved:true,axes:['牌効率','全候補比較','二手先'],
    intent:['打2萬と打3索を比較','追加の根拠。'.repeat(15),'この比較だけでは推奨の決め手は分からない'],
    row:{p:'m2',shanten:1,total:5},job:{b:{p:'s3',shanten:1,tiles:[{count:4},{count:3}]}}};
  render(detail,item,true);
  assert.match(brief.textContent,/計算中/);
  const more=detail.querySelector('.reason-more');
  more.open=true;
  render(detail,item);
  assert.match(brief.textContent,/7枚から5枚.*決め手は不明/);
  assert.ok(brief.textContent.length<60);
  assert.equal(detail.querySelector('.reason-more').open,true);
  assert.ok(content(more).includes(item.intent[1]));
  item.row.shanten=0;item.row.tiles=[{p:'p1'}];item.row.furiten=true;
  render(detail,item);
  assert.match(brief.textContent,/フリテン/);
});
for(const review of [false,true])test((review?'review':'live')+' renders the same compact candidate rows with acceptance',()=>{
  const s={round:'東2局',wall:32,dora:['s9'],hand:{tiles:'m1 m2 m3 m4 m5 m6 p2 p2 s3 s4 z5 z5 m0'.split(' '),draw:'z1',melds:[]},
    seats:[...'東南西北'].map(wind=>({wind,score:25000,river:[],melds:[],riichi:false}))};
  const list=[{key:'dz1_',label:'打 東',prob:.8},{key:'dm0',label:'打 赤5萬',prob:.2}];
  const render=runInNewContext(renderer+'\nadvice',{...analysis,...comparison,create,
    miaiOption,tileName,tile:p=>create('img','',p),
    engineLabel:()=>'Miai',reportsProbabilities:()=>true,displayProbability:p=>p*100+'%'});
  const el=create('div');
  render(el,list,s,'miai',null,review?'dm0':'');
  assert.match(content(el),/打牌理由（推測）/);
  assert.match(content(el),/おすすめ：打東/);
  const reason=el.children[0].children.find(n=>n.className.includes('discard-reasons'));
  assert.equal(reason.tag,'p');assert.equal(reason.children.length,0);
  assert.match(reason.textContent,/。$/);
  assert.match(content(el),/判断の軸：/);
  assert.doesNotMatch(content(el),/手役と待ちの変化を見る|順位・局収支の試算|順位・押し引き試算|放銃リスク（CPU参考値）|次点：|局面：|短期ツモ期待値|狙える役|待ち牌ごとの役|打牌ごとの受け入れ|受け入れ・打点・安全度を比較/);
  const rows=el.children.slice(1);
  assert.equal(rows.length,2);
  assert.equal(rows[0].children[0].children[0].textContent,'z1');
  assert.equal(rows[1].children[0].children[0].textContent,'m0');
  for(const row of rows){
    assert.equal(row.children[0].className,'review-candidate-face');
    assert.equal(row.children[1].className,'candidate-count');
    assert.match(content(row.children[1]),/\d+種\d+枚/);
    assert.equal(row.children[2].className,'prob');
    assert.equal(row.children[3].className,'candidate-value');
  }
  if(review)assert.match(content(el),/と比べて/);
  else assert.doesNotMatch(content(el),/打赤5萬と比べて/);
});

test('replay compares the recorded discard, with ordinary ron limits and specific effective tiles',()=>{
  const render=runInNewContext(renderer+'\nrenderReasons',{create,tileName});
  function compare(tail,draw,key,played,river=[]){
    const s={round:'東1局',wall:45,dora:['s1'],hand:{tiles:('m1 m2 m3 p2 p3 p4 s5 s6 s7 '+tail).split(' '),draw,melds:[]},
      seats:[...'東南西北'].map((wind,i)=>({wind,score:25000,river:i?[]:river,melds:[]}))};
    const list=[{key,label:key,prob:.8},{key:'dm1',label:'打1萬',prob:.2}];
    const rows=analysis.analyzeDiscards(s,list);
    const options={focused:true,deferShapes:true,model:'miai-A'};
    const item=analysis.adviceSummary(s,list,rows,{...options,played});
    assert.equal(item.best.key,key);
    for(const choice of ['',key])
      assert.equal(analysis.adviceSummary(s,list,rows,{...options,played:choice}).replayBrief,undefined);
    const detail=create('section'),brief=create('p','discard-reasons');
    detail.append(brief,create('b','reason-axis'));
    render(detail,item);
    return brief.textContent;
  }
  assert.match(compare('z1 z1 m7 m8','z5','rz5_','dz5_'),/6萬・9萬待ち.*未見8枚.*ダマ.*役なし.*立直で役/);
  assert.match(compare('s1 s1 z5 z5','z6','dz6_','dz5',['z6']),/未見3枚・ロン役あり2枚.*実戦の打白は1向聴/);
  assert.match(compare('m7 m8 m9 z5','z6','dz6_','dz5',['z6']),/白待ち.*役なし.*実戦の打白は發待ち.*フリテン.*決め手は不明/);
  assert.match(compare('m7 m8 z5 z6','z7','dz7_','dz5'),/実戦の打白.*中に代わり白3枚.*同じ14枚/);
});
