import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('the replay navigation and quick decisions are below the table and before explanation',()=>{
  const html=read('index.html'),board=html.indexOf('id="review-board"'),nav=html.indexOf('id="review-jumps"'),actions=html.indexOf('id="review-advice"');
  assert(board>0&&nav>board&&actions>nav);
  assert(html.indexOf('id="compare-panel"')<board);
  assert.doesNotMatch(html,/id="coach"/);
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
  assert.doesNotMatch(tools,/悪手ランキング|判断別一致率/);
});
test('actual discard is marked on the review board rather than in a separate choice panel',()=>{
  const html=read('index.html'),app=read('app.js'),css=read('review-navigation.css');
  assert.doesNotMatch(html,/id="(?:choice-heading|chosen|review-judgment)"/);
  assert.match(app,/playedKey:frame.key,playedLabel:frame.chosen/);
  assert.match(app,/playedIndex>=0&&index===playedIndex/);
  assert.match(css,/#review-board .own .hand .tile.review-played\{outline:2px solid #ed565d/);
});

test('review removes ranking and decision breakdown controls without removing overall grades or next mistake navigation',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.doesNotMatch(html,/id="(?:study-tools|study-tabs|study-list)"/);
  assert.doesNotMatch(app,/renderTools|\$\('study-tools'\)/);
  for(const id of ['review-match-rate','review-bad-rate','review-points','review-next-bad'])assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(app,/reviewJumps\(entry,m,summary.grades\)/);
});

test('AI services follow the player selector and the three overall metrics directly precede the board',()=>{
  const html=read('index.html'),focus=read('focus.css');
  const controls=html.slice(html.indexOf('id="history-controls"'),html.indexOf('id="research-panel"'));
  assert.match(controls,/<label for="review-player">対象<\/label><select id="review-player">/);
  assert.match(controls,/<label for="review-engine">解析<\/label>\s*<select id="review-engine">/);
  assert(controls.indexOf('id="review-player"')>controls.indexOf('id="matches"'));
  assert(controls.indexOf('id="review-engine"')>controls.indexOf('id="review-player"'));
  assert.match(read('review-history.css'),/#study-page #history-controls :is\(#player-review,\.review-model-bar\)\{display:contents\}/);
  assert.match(html,/<div class="review-main">\s*<dl class="review-numbers">[\s\S]*?<\/dl>\s*<div id="review-board">/);
  assert.doesNotMatch(focus,/\.review-numbers\{order:-1/);
});

test('review reserves identical chart tracks when advice is absent, without displaying invented recommendations',()=>{
  const app=read('app.js'),css=read('review-navigation.css');
  assert.match(app,/chartLayout=!!graph\|\|\(el===\$\('review-board'\)&&!display.publicOnly\)/);
  assert.match(app,/hand.append\(chartLayout\?chartTile\(p,face,analysis,cls==='drawn'\):face\)/);
  assert.match(app,/if\(!graph\)\{legend.classList.add\('graph-legend-placeholder'\);legend.setAttribute\('aria-hidden','true'\)/);
  assert.match(css,/#review-board \.graph-legend-placeholder\{visibility:hidden\}/);
});

test('both review shortcuts display the chronological counter and preserve their action',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.match(html,/悪手\(0\/0\)/);
  assert.match(html,/次違\(0\/0\)/);
  assert.doesNotMatch(app,/↩️/);
  assert.match(app,/count=nav.progress\[key\]/);
  assert.match(app,/btn.textContent=label\+'\('\+count.current/);
  assert.match(app,/btn.onclick=\(\)=>jump\(target\)/);
});

test('match history has no save button and all four selector labels share typography',()=>{
  const html=read('index.html'),app=read('app.js'),css=read('review-history.css');
  assert.doesNotMatch(html,/id="export"/);
  assert.doesNotMatch(app,/\$\('export'\)/);
  assert.match(css,/#study-page #history-controls label\{font-size:\.75rem;color:var\(--muted\);font-weight:400/);
  assert.match(css,/#study-page #history-controls :is\(#matches,#review-player\)\{grid-column:2\/-1\}/);
  assert.match(html,/id="quick-goku"/);
  assert.match(html,/id="quick-naga"/);
});

test('replay hides the routine friend sharing message without removing perspective controls',()=>{
  const app=read('app.js'),html=read('index.html');
  assert.doesNotMatch(app,/友人卓の手牌は対局終了後に自動共有されます/);
  assert.match(html,/id="review-player"/);
  assert.match(app,/friendPerspective\(base,player\)/);
});
