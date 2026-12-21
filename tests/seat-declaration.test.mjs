import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seatDeclaration,publicDeclaration,declarationLabel} from '../seat-declaration.js';
test('one public cue follows the declaring seat, including red-five pon and either kan phase',()=>{
  const examples=[
    [{fulou:{l:3,m:'m1-23'}},1,2,'chi'],
    [{fulou:{l:0,m:'p05=5'}},0,0,'pon'],
    [{fulou:{l:1,m:'s7777+'}},2,3,'kan'],
    [{gang:{l:3,m:'z6666'}},3,0,'kan'],
    [{gang:{l:1,m:'m777+7'}},2,3,'kan'],
    [{dapai:{l:2,p:'m3_*'}},1,1,'riichi']
  ];
  for(const [event,viewer,seat,kind] of examples)assert.deepEqual(seatDeclaration(event,viewer),{seat,kind});
  assert.equal(seatDeclaration({dapai:{l:1,p:'m3_'}},0),null);
  assert.equal(publicDeclaration({kind:'constructor',seat:0}),null);
  assert.equal(publicDeclaration({kind:'pon',seat:4}),null);
  assert.deepEqual(publicDeclaration({kind:'pon',seat:1,hand:['z7']}),{kind:'pon',seat:1});
  assert.equal(declarationLabel('riichi'),'立直');
});
