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

test('streamlined review removes research, favorite, replay, numbered navigation and jump controls',()=>{
  const html=read('index.html'),tools=read('study-tools.js');
  assert.doesNotMatch(html,/id="research-panel"|href="\.\/research\.css/);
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
  const controls=html.slice(html.indexOf('id="history-controls"'),html.indexOf('id="empty-study"'));
  assert.match(controls,/<label for="review-player">対象<\/label><select id="review-player">/);
  assert.match(controls,/<label for="review-engine">解析<\/label>\s*<select id="review-engine">/);
  assert(controls.indexOf('id="review-player"')>controls.indexOf('id="matches"'));
  assert(controls.indexOf('id="review-engine"')>controls.indexOf('id="review-player"'));
  assert.match(read('review-history.css'),/#study-page #history-controls :is\(#player-review,\.review-model-bar,#analysis-links\)\{display:contents;margin:0\}/);
  assert.match(html,/<div class="review-main">\s*<dl class="review-numbers">[\s\S]*?<\/dl>\s*<div id="review-board">/);
  assert.doesNotMatch(focus,/\.review-numbers\{order:-1/);
});

test('review reserves identical chart tracks when advice is absent, without displaying invented recommendations',()=>{
  const app=read('app.js'),css=read('review-navigation.css');
  assert.match(app,/chartLayout=!!graph\|\|\(!display.publicOnly&&\(el===\$\('review-board'\)\|\|\s*\(el===\$\('board'\)&&\(display.reserveCharts\|\|display.assistant&&display.assistant!=='off'\)\)\)\)/);
  assert.match(app,/if\(chartLayout\)root.classList.add\('has-chart-layout'\)/);
  assert.match(app,/if\(graph\)root.classList.add\('has-hand-charts'\)/);
  assert.match(app,/toggleAttribute\('data-chart-layout',reserveCharts\)/);
  const landscape=read('landscape.css'),style=read('style.css');
  assert.match(landscape,/#live\[data-chart-layout\]/);
  assert.match(landscape,/#live \.board:not\(\.has-hand-charts\) \{display:none\}/);
  assert.match(style,/\.board.has-chart-layout \.table/);
  assert.doesNotMatch(style,/\.has-hand-charts/);
  assert.match(app,/hand.append\(chartLayout\?chartTile\(p,face,analysis,cls==='drawn'\):face\)/);
  assert.match(app,/if\(!graph\)\{legend.classList.add\('graph-legend-placeholder'\);legend.setAttribute\('aria-hidden','true'\)/);
  assert.match(css,/:is\(#review-board,#board\) \.graph-legend-placeholder\{visibility:hidden\}/);
});

test('both review shortcuts display the chronological counter and preserve their action',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.match(html,/悪手\(0\/0\)/);
  assert.match(html,/不一致\(0\/0\)/);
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
  assert.match(css,/#study-page #history-controls :is\(#review-day,#matches,#review-player,#review-external\)\{grid-column:2\/-1\}/);
  assert.match(html,/id="quick-goku"/);
  assert.match(html,/id="quick-naga"/);
});

test('replay hides the routine friend sharing message without removing perspective controls',()=>{
  const app=read('app.js'),html=read('index.html');
  assert.doesNotMatch(app,/友人卓の手牌は対局終了後に自動共有されます/);
  assert.match(html,/id="review-player"/);
  assert.match(app,/friendPerspective\(base,player\)/);
});

test('external analysis is a matching dropdown, not an accordion or automatic external submission',()=>{
  const html=read('index.html'),app=read('app.js');
  const controls=html.slice(html.indexOf('id="history-controls"'),html.indexOf('id="empty-study"'));
  assert.match(controls,/<label for="review-external">外部<\/label><select id="review-external">/);
  assert.match(controls,/<option value="goku" id="quick-goku">極雀で解析<\/option>/);
  assert.match(controls,/<option value="naga" id="quick-naga">NAGAで解析<\/option>/);
  assert.doesNotMatch(html,/<summary>外部サービス<\/summary>/);
  assert.match(app,/openArchive\(reviewBase,activeReview,service\)/);
});

test('moment navigation changes the replay without forcing a jump to the board',()=>{
  const app=read('app.js');
  const move=app.slice(app.indexOf('function moveReview('),app.indexOf('function reviewJumps('));
  assert.match(move,/ptr=i;study\(\)/);
  assert.doesNotMatch(move,/focusReviewBoard|scrollIntoView|scrollSurface/);
});

test('delete replay is the last date option and opens the existing confirmation without changing the date',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.doesNotMatch(html,/id="remove-review"/);
  assert.match(app,/const removeOption=new Option\('牌譜削除',REMOVE_REPLAY_OPTION\)/);
  assert.match(app,/dates.replaceChildren\([\s\S]*?\),removeOption\)/);
  assert.match(app,/if\(dates.value===REMOVE_REPLAY_OPTION\)\{\s*dates.value=filterDay;\s*openRemoveReview\(\);return;/);
  assert.match(app,/removeDialog.showModal\(\)/);
  assert.match(app,/\$\('remove-confirm'\).onclick=\(\)=>void removeReview\(id\)/);
});

test('replay quick navigation displays bad, mismatch, previous, next in order',()=>{
  const html=read('index.html'),app=read('app.js');
  const nav=html.slice(html.indexOf('class="pager review-quick-nav"'),html.indexOf('id="review-navigation-details"'));
  const ids=[...nav.matchAll(/<button id="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(ids,['review-next-bad','review-next-different','prev','next']);
  assert.match(app,/key==='bad'\?'悪手':'不一致'/);
});

test('the overall metrics remain visible without the completed summary or rubric',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.doesNotMatch(html,/集計の基準|id="review-type-note"/);
  assert.doesNotMatch(app,/評価できた.*手を集計|記録された.*手を集計/);
  assert.match(app,/解析中…/);
  assert.match(app,/review-report'\).hidden=!\$\('review-progress'\).textContent&&!data.maps/);
  for(const id of ['review-match-rate','review-bad-rate','review-points'])assert.match(html,new RegExp('id="'+id+'"'));
});

test('navigation no longer renders the redundant heading, judgment points or overall decision counter',()=>{
  const html=read('index.html'),app=read('app.js');
  assert.doesNotMatch(html,/class="review-nav-head"|id="review-current-status"|id="counter"/);
  assert.doesNotMatch(app,/\$\('review-current-status'\)|\$\('counter'\)/);
  assert.match(html,/aria-label="局面ナビ"/);
  assert.match(html,/id="review-next-bad"/);
});

test('only the recorded replay tile and its own chart slot are lifted without changing layout',()=>{
  const css=read('review-navigation.css');
  assert.match(css,/#review-board \.own \.hand > :is\(\.tile.review-played,\.hand-chart-slot:has\(>\.tile.review-played\)\)\{translate:0 -5px;z-index:3\}/);
});

test('ordinary live discard instructions are hidden without changing discard gestures',()=>{
  const app=read('app.js'),css=read('style.css');
  assert.doesNotMatch(app,/あなたの手番 · 2回タップか、卓へスライドで打牌|あなたの手番 · 1タップで打牌/);
  assert.match(app,/active.length\?'':'どうする？'/);
  assert.match(app,/if\(selected\(\)\|\|quickDiscardAllowed\(turn.legal\)\)/);
  assert.match(css,/#turn-text:empty\{display:none\}/);
});

test('the live assistant choice is separate from the recorded policy and normal friend play',()=>{
  const app=read('app.js'),html=read('index.html');
  assert.match(html,/id="live-assistant"/);
  assert.match(app,/canSwitchLive=\(\)=>!!\(liveAdvisor&&current&&!current.finished&&game&&!guestMatch/);
  assert.match(app,/!playingFriends\|\|trainingEngine\(current.assistant\)!=='off'/);
  assert.match(app,/choice===baselineChoice\(\)\?pending\?\.advice/);
  assert.match(app,/pending!==p\|\|p.sent\|\|displayChoice\(\)!==choice/);
  assert.match(app,/advice:afterRiichi\(p.snapshot\)\?\[\]:p.advice/);
});
test('Kumoko displays real recommendations only in replay, never live play or public-only frames',()=>{
  const app=read('app.js'),css=read('style.css');
  assert.match(app,/if\(el===\$\('review-board'\)&&!display.publicOnly&&graph\?\.best\)/);
  assert.match(app,/tileName\(graph.best.tile\)\+'を切りたいくもー'/);
  assert.match(app,/cloud.src='\.\/assets\/kumoko\.png\?v=0\.54\.9'/);
  assert.match(css,/#review-board \.kumoko-hint\{position:absolute;right:6px;bottom:7px/);
});

test('removed UI has no stale app event bindings or retry entry points, but offline research remains',()=>{
  const app=read('app.js');
  assert.doesNotMatch(app,/\$\('(?:research-|benchmark-)[^']+'\)|\b(?:practiceHand|finishPractice|researchEntries|benchmarkJob)\b/);
  for(const f of ['ai-benchmark.js','research-check.js','riichilab-import.js','retry.js'])assert(read(f).length>0);
  // Legacy bookmarked recordings, whole-table JSON, and friend review remain usable.
  assert.match(app,/loadBookmarks\(\)/);
  assert.match(app,/older\.map\(row=>row\.entry\)/);
  assert.match(app,/await removeBookmarks\(id\)/);
  assert.match(app,/openArchive\(reviewBase,activeReview,service\)/);
  assert.match(app,/current\.paipu=paipu;current\.walls=walls/);
});
test('literal application DOM references match static or explicitly created DOM IDs',()=>{
  const html=read('index.html'),app=read('app.js');
  const ids=[...html.matchAll(/\bid="([\w-]+)"/g)].map(x=>x[1]);
  assert.equal(new Set(ids).size,ids.length,'duplicate HTML id');
  const available=new Set([...ids,...Array.from(app.matchAll(/\.id='([\w-]+)'/g),x=>x[1])]);
  const referenced=new Set(Array.from(app.matchAll(/\$\('([\w-]+)'\)/g),x=>x[1]));
  assert.deepEqual([...referenced].filter(id=>!available.has(id)),[],'missing DOM node');
  for(const args of html.matchAll(/\baria-controls="([^"]+)"/g)){
    for(const id of args[1].split(/\s+/))assert(available.has(id),'missing aria-controls target '+id);
  }
});

test('Kumoko animation is purely visual, uses the original image and respects reduced motion',()=>{
  const app=read('app.js'),css=read('style.css'),html=read('index.html');
  assert.match(app,/avatar.append\(cloud,create\('span','kumoko-eye kumoko-eye-left'\),create\('span','kumoko-eye kumoko-eye-right'\)\)/);
  assert.match(app,/--kumoko-float-delay/);assert.match(app,/--kumoko-blink-delay/);
  assert.match(css,/#review-board \.kumoko-avatar\{[^}]*width:40px;height:40px;[^}]*animation:kumoko-float/);
  assert.match(css,/@keyframes kumoko-blink/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{#review-board \.kumoko-avatar,#review-board \.kumoko-eye\{animation:none/);
  assert.match(css,/\.kumoko-hint\{[^}]*pointer-events:none/);
  assert.ok(html.includes('style.css?v='+JSON.parse(read('package.json')).version));
});
