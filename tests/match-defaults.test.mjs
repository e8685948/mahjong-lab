import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {miaiOption,engineOf,botOf} from '../miai-types.js';
import {clockLimit} from '../decision-clock.js';
import {cpuSpeed} from '../cpu-pace.js';
import {cpuType} from '../play-options.js';
import {assistantId} from '../assistant-ai.js';

test('new matches reset player choices without changing rules, names or relay settings',()=>{
  const src=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  const code=['resetMatchSetup','setupChoice'].map(name=>{
    const start=src.indexOf('function '+name+'(');
    return src.slice(start,src.indexOf('\n}',start)+2);
  }).join('\n');
  const fields=new Map(),$=id=>{
    if(!fields.has(id))fields.set(id,{value:'off',checked:true});
    return fields.get(id);
  };
  const cpuInputs=[1,2,3].map(i=>$('cpu-'+i));
  const noop=()=>{};
  const ctx={$,cpuInputs,miaiOption,engineOf,botOf,cpuSpeed,cpuType,assistantId,clockLimit,
    playingFriends:false,updatePxrNote:noop,formatLabel:noop,matchFormat:noop,refreshSetupSummary:noop,trainingEngine:x=>x};
  $('match-rule').value='lab';
  $('player-name').value='test';
  $('relay-save').checked=true;
  for(let n=0;n<2;n++){
    cpuInputs[0].value='friend';
    $('live-hints').checked=false;
    $('decision-limit').value='15';
    $('quick-discard').checked=true;
    for(const id of ['setup-reveal','live-reveal','review-reveal'])$(id).checked=true;
    const config=runInNewContext(code+'\nresetMatchSetup();setupChoice()',ctx);
    assert.deepEqual([...config.cpus],['miai','miai','miai']);
    assert.deepEqual([...config.opponentBots],['A','A','A']);
    assert.deepEqual([config.assistant,config.assistantBot,config.speed,config.clockSeconds,config.format],['miai','A','fast',0,'south']);
    assert.equal($('quick-discard').checked,false);
    assert.equal($('setup-reveal').checked,false);
    assert.equal($('live-reveal').checked,false);
    assert.equal($('review-reveal').checked,true);
    assert.equal($('live-hints').checked,true);
    assert.equal(config.rule,'lab');
    assert.equal($('player-name').value,'test');
    assert.equal($('relay-save').checked,true);
  }
});
