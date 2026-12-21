import {test} from 'node:test';
import assert from 'node:assert/strict';
import './helpers-core.mjs';
import {matchFormat,matchRules,rulePreset} from '../match-settings.js';

const rule=id=>matchRules(matchFormat('south'),id);
test('professional presets differ in dora, ippatsu and counting while preserving older presets',()=>{
  for(const id of ['saikouisen','jpml']){
    assert.equal(rulePreset(id),id);
    const r=rule(id);
    assert.equal(r['配給原点'],30000);
    assert.equal(r['最大同時和了数'],1);
    assert.equal(r['途中流局あり'],false);
    assert.equal(r['流し満貫あり'],false);
    assert.equal(r['連荘方式'],2);
    assert.equal(r['オーラス止めあり'],false);
    assert.equal(r['トビ終了あり'],false);
    assert.equal(r['延長戦方式'],0);
    const shan=new Majiang.Shan(r);
    assert(!shan._pai.some(x=>x.endsWith('0')));
    for(const key of ['一発あり','裏ドラあり','カンドラあり','カン裏あり','切り上げ満貫あり']){
      assert.equal(r[key],id==='saikouisen');
    }
    assert.equal(r['数え役満あり'],id==='jpml');
  }
  assert.equal(rule('soul')['配給原点'],25000);
  assert.deepEqual(rule('soul')['赤牌'],{m:1,p:1,s:1});
});
test('scores 30 fu 4 han as 8,000 in Saikouisen but 7,700 in JPML',()=>{
  const h=Majiang.Shoupai.fromString('m123p123s12345z44');
  for(const [id,expected] of [['saikouisen',8000],['jpml',7700]]){
    const result=Majiang.Util.hule(h,'s6+',Majiang.Util.hule_param({rule:rule(id),lizhi:1,menfeng:1}));
    assert.equal(result.fu,30);assert.equal(result.fanshu,4);assert.equal(result.defen,expected);
    assert.equal(Majiang.Game.allow_lizhi(rule(id),Majiang.Shoupai.fromString('m123p123s12345z44m9'),'m9_',0,30000),false);
  }
});
function finish(id,scores,sticks=0){
  const g=new Majiang.Game([],()=>{},rule(id));
  g._paipu={};g.model.qijia=2;g.model.defen=[...scores];g.model.lizhibang=sticks;
  g.call_players=()=>{};g.jieju();return g._paipu;
}
test('settles floating placement points and divides ties without handing out table sticks',()=>{
  assert.deepEqual(finish('jpml',[50000,30000,24000,15000],1),{
    defen:[50000,30000,24000,15000],rank:[1,2,3,4],point:['32.0','-1.0','-9.0','-23.0']
  });
  assert.deepEqual(finish('jpml',[18000,41000,39000,22000]).point,['-20.0','19.0','13.0','-12.0']);
  assert.deepEqual(finish('jpml',[32000,31000,31000,26000]).point,['10.0','3.0','3.0','-16.0']);
  assert.deepEqual(finish('saikouisen',[40000,40000,21000,18000],1),{
    defen:[40000,40000,21000,18000],rank:[1,1,3,4],point:['30.0','30.0','-19.0','-42.0']
  });
});
