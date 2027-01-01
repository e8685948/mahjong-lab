import test from 'node:test';
import assert from 'node:assert/strict';
import {syncAround,syncIndicatorRow} from '../stable-hud.js';
import {readFileSync} from 'node:fs';

// A small DOM double records removals/reparenting, including ancestors.
class Node {
  constructor(name,children=[]){this.name=name;this.children=[];this.dataset={};this.detaches=0;this.append(...children);}
  get lastElementChild(){return this.children.at(-1);}
  querySelector(selector){return this.children.find(x=>x.name===selector);}
  remove(){if(this.parent){const p=this.parent;p.children.splice(p.children.indexOf(this),1);this.parent=null;this.detaches++;}}
  append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parent=this;}}
  before(...nodes){const p=this.parent;for(const n of nodes){n.remove();p.children.splice(p.children.indexOf(this),0,n);n.parent=p;}}
  after(...nodes){const p=this.parent;for(const n of nodes.slice().reverse()){n.remove();p.children.splice(p.children.indexOf(this)+1,0,n);n.parent=p;}}
  replaceWith(n){this.before(n);this.remove();}
}
const node=(n,...c)=>new Node(n,c);
function indicators(...tiles){const r=node('dora',...tiles.map(p=>{const t=node('tile');t.dataset.indicator=p;return t;}));r.dataset.indicators=JSON.stringify(tiles);return r;}
test('ordinary redraws retain the dora row, actual image nodes, and all HUD ancestors',()=>{
  const dora=indicators('m4'),face=dora.children[0],hud=node('hud',node('round'),dora,node('wall'));
  const center=node('center',node('bearing'),hud,node('zoom')),table=node('table',node('seat'),center),stage=node('stage',node('canvas'),table);
  for(let i=0;i<20;i++){
    const next=node('table',node('seat'),node('center',node('bearing'),node('hud',node('round'),indicators('m4'),node('wall')),node('zoom')));
    syncAround(center,next.querySelector('center'),'hud',(a,b)=>syncAround(a,b,'dora',syncIndicatorRow));
    syncAround(table,next,'center');
    assert.equal(dora.children[0],face);
    assert.equal(hud.children[1],dora);
    assert.equal(stage.children[1],table);
    assert.equal(table.children[1],center);
    assert.equal(center.children[1],hud);
  }
  for(const n of [face,dora,hud,center,table,stage])assert.equal(n.detaches,0,n.name);
});
test('riichi stick and score changes in one render preserve later labels and dora',()=>{
  function label(name,value){
    const el=node(name,node(value));
    el.tagName='SPAN';el.className=name;
    el.isEqualNode=other=>el.children[0].name===other.children[0].name;
    return el;
  }
  const row=(sticks,score,wall)=>node('hud',label('sticks',sticks),indicators('m4'),label('score',score),label('wall',wall));
  const hud=row(0,25000,69),face=hud.children[1].children[0];
  for(const values of [[1,24000,68],[2,23000,67],[0,25000,70]]){
    syncAround(hud,row(...values),'dora',syncIndicatorRow);
    assert.deepEqual([0,2,3].map(i=>hud.children[i].children[0].name),values);
    assert.equal(hud.children[1].children[0],face);
    assert.equal(face.detaches,0);
  }
});
test('kan adds only the new indicator; a new hand updates faces and removes old extras',()=>{
  const d=indicators('m4'), first=d.children[0];
  syncIndicatorRow(d,indicators('m4','z2'));assert.equal(d.children[0],first);assert.equal(first.detaches,0);
  assert.deepEqual(d.children.map(n=>n.dataset.indicator),['m4','z2']);
  syncIndicatorRow(d,indicators('p7'));assert.deepEqual(d.children.map(n=>n.dataset.indicator),['p7']);
  assert.equal(d.children.length,1);
});
test('live board and WebGL buffer use the stable path, not a disconnected indicator subtree',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8'),gl=readFileSync(new URL('../webgl-table.js',import.meta.url),'utf8');
  assert.match(app,/syncAround\(oldInfo,newInfo,':scope > \.dora',syncIndicatorRow\)/);
  assert.match(app,/syncAround\(oldTable,newTable,':scope > \.center-hub'\)/);
  assert.match(app,/child!==canvas&&child!==oldTable/);
  assert.match(app,/syncAround\(scores,nextScores,':scope > \.wide-indicators',syncIndicatorRow\)/);
  assert.match(gl,/preserveDrawingBuffer:true/);
  assert(gl.indexOf('if(p.art)glyph(p.art)')<gl.indexOf('g.clearColor'));
});
test('replay shares the persistent board and hand dora markings stay steady',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  const css=readFileSync(new URL('../dora-glow.css',import.meta.url),'utf8');
  assert.match(app,/root&&old&&\(el===\$\('board'\)\|\|el===\$\('review-board'\)\)/);
  assert.doesNotMatch(css,/animation\s*:|@keyframes/);
  assert.match(css,/\.dora-shine\s*\{[^}]*box-shadow/);
});
