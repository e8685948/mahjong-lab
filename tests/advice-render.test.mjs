import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../vendor/core.js';
import * as analysis from '../tile-analysis.js';
import * as comparison from '../advice-comparison.js';
import {yakuGuide} from '../yaku-guide.js';
import {futureInput} from '../future-lines.js';
import {opponentRisk} from '../opponent-risk.js';
import {tileName} from '../game-adapter.js';
import {simulationPanel} from '../simulation-panel.js';

// Run the real renderer without starting the game, network or browser workers.
const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const renderer=['paintOpponentRisk','paintGuide','futurePanel','advice'].map(name=>{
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
for(const deep of [false,true])test((deep?'review':'live')+' renders counts and reasons; extra trial panels are live-only',t=>{
  const s={round:'東2局',wall:32,dora:['s9'],hand:{tiles:'m1 m2 m3 m4 m5 m6 p2 p2 s3 s4 z5 z5 m0'.split(' '),draw:'z1',melds:[]},
    seats:[...'東南西北'].map(wind=>({wind,score:25000,river:[],melds:[],riichi:false}))};
  const list=[{key:'dz1_',label:'打 東',prob:.8},{key:'dm0',label:'打 赤5萬',prob:.2}];
  const current={id:'live',rule:'lab'},entry={id:'review',rule:'lab'};
  const document={createElement:create,createTextNode:text=>create('text','',text)};
  globalThis.document=document;t.after(()=>{delete globalThis.document;});
  let received;
  const render=runInNewContext(renderer+'\nadvice',{...analysis,...comparison,document,create,
    current,library:[],tileName,tile:p=>create('img','',p),futureInput,yakuGuide,opponentRisk,
    engineLabel:()=>'Miai',reportsProbabilities:()=>true,displayProbability:p=>p*100+'%',
    simulationPanel(...args){received=args[5];simulationPanel(...args);}});
  const el=create('div');
  if(deep)render(el,list,s,'miai',null,'lab',null,true,'dm0',entry);
  else render(el,list,s,'miai');
  assert.equal(received,deep?undefined:current);
  if(!deep)assert.match(content(el),/受け入れ \d+種\d+枚/);
  assert.match(content(el),/打牌理由（推測）/);
  const extra=/手役と待ちの変化を見る|順位・局収支の試算|順位・押し引き試算|放銃リスク（CPU参考値）/;
  if(deep){
    assert.doesNotMatch(content(el),extra);
    assert.doesNotMatch(content(el),/次点：|局面：|短期ツモ期待値|狙える役|待ち牌ごとの役/);
    assert.equal(el.children[1].children[0].className,'review-candidate-face');
    assert.equal(el.children[1].children[0].children[0].textContent,'z1');
    assert.equal(el.children[2].children[0].children[0].textContent,'m0');
    const rows=el.children.slice(1);
    assert.equal(rows.length,2);
    for(const row of rows){
      assert.equal(row.children[0].className,'review-candidate-face');
      assert.equal(row.children[1].className,'candidate-count');
      assert.match(content(row.children[1]),/\d+種\d+枚/);
      assert.equal(row.children[2].className,'prob');
      assert.equal(row.children[3].className,'candidate-value');
    }
    assert.doesNotMatch(content(el),/打牌ごとの受け入れ/);
  }
  else{
    assert.match(content(el),/手役と待ちの変化を見る/);
    assert.match(content(el),/順位・局収支の試算/);
    assert.match(content(el),/放銃リスク（CPU参考値）/);
  }
  if(!deep)assert.match(content(el),/打牌ごとの受け入れ/);
  assert.doesNotMatch(content(el),/受け入れ・打点・安全度を比較/);
});
