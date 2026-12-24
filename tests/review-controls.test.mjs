import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the replay navigation and quick decisions are below the table and before explanation',()=>{
  const html=read('index.html'),board=html.indexOf('id="review-board"'),nav=html.indexOf('id="review-jumps"'),actions=html.indexOf('id="compare-panel"');
  assert(board>0&&nav>board&&actions>nav);
  const controls=html.slice(nav,actions);
  for(const id of ['prev','next','review-next-different','review-next-bad','review-round','review-filter','seek'])assert.match(controls,new RegExp('id="'+id+'"'));
});
test('discard origin markers use equally shaped distinct triangles on flat and spatial tables',()=>{
  const css=read('study-tools.css'),gl=read('webgl-table.js');
  assert.match(css,/:is\(\.hand-mark,\.draw-mark\)\{inset:0 auto auto 0;width:36%;height:27%;clip-path:polygon\(0 0,100% 0,0 100%\)\}/);
  assert.match(css,/\.hand-mark\{background:#f55006\}/);
  assert.match(css,/\.draw-mark\{background:#0070b8\}/);
  assert.match(gl,/kind==6&&v\.x\+v\.y\*1\.36<\.36/);
  assert.match(gl,/kind==7&&v\.x\+v\.y\*1\.36<\.36/);
  assert.doesNotMatch(gl,/c=mix\(c,vec3\(\.15,\.66,\.92\),\.17\)/);
});
test('only live game retains layout and 3D toggle controls',()=>{
  const html=read('index.html');
  assert.doesNotMatch(html,/id="review-(?:tilt|layout|display)"/);
  assert.match(html,/id="tilt-toggle"/);assert.match(html,/id="layout-toggle"/);
});

test('streamlined review hides research and removes favorite, replay, numbered navigation and jump controls',()=>{
  const html=read('index.html'),tools=read('study-tools.js');
  assert.match(html,/<details id="research-panel"[^>]* hidden>/);
  for(const id of ['study-star','study-retry','study-actions','study-note','jump-board','jump-reason','review-timeline'])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
  assert.doesNotMatch(tools,/★ 保存局面/);
  assert.match(tools,/悪手ランキング/);assert.match(tools,/判断別一致率/);
});
test('actual discard is marked on the review board rather than in a separate choice panel',()=>{
  const html=read('index.html'),app=read('app.js'),css=read('review-navigation.css');
  assert.doesNotMatch(html,/id="(?:choice-heading|chosen|review-judgment)"/);
  assert.match(app,/playedKey:frame.key,playedLabel:frame.chosen/);
  assert.match(app,/playedIndex>=0&&index===playedIndex/);
  assert.match(css,/#review-board .own .hand .tile.review-played\{outline:2px solid #ed565d/);
});
