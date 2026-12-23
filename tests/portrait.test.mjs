import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worldTable,worldCamera,worldProject,PORTRAIT_HUB,HUB_TOP,TILE_LENGTH,TILE_THICKNESS} from '../spatial-table.js';

test('portrait camera keeps the panel, river and far rack at the reference proportions',()=>{
  for(const width of [284,346,382,620]){
    const height=width*1.01,view=worldCamera(width,height,true);
    const at=(x,y,z)=>worldProject(x,y,z,view,width,height);
    const panel=at(PORTRAIT_HUB,0,HUB_TOP).x-at(-PORTRAIT_HUB,0,HUB_TOP).x;
    assert.ok(panel/width>.297&&panel/width<.313);
    const seat={river:[{art:'1'}],rack:Array.from({length:13},()=>({})),melds:[]};
    const world=worldTable({seats:[seat,seat,seat,seat]},0,true);
    const top=world.pieces.filter(p=>p.seat===2&&p.type==='rack');
    const span=at(top[0].x+.5,top[0].y,1).x-at(top.at(-1).x-.5,top[0].y,1).x;
    assert.ok(span/width>.48&&span/width<.53);
    const river=world.pieces[0];
    assert.ok(river.y-TILE_LENGTH/2>PORTRAIT_HUB);
    assert.ok(at(river.x,river.y,TILE_THICKNESS).y/height>.65);
  }
});

test('portrait keeps straight, uncropped rack backs with calls and an extra draw',()=>{
  const view=worldCamera(346,350,true);
  for(let calls=0;calls<=4;calls++){
    const seat={river:Array(18).fill({}),rack:Array(14-3*calls).fill({}),drawn:true,
      melds:Array.from({length:calls},()=>[{side:true},{},{}])};
    const {pieces}=worldTable({seats:[seat,seat,seat,seat]},0,true);
    for(const n of [1,3]){
      const row=pieces.filter(p=>p.seat===n&&p.type==='rack');
      assert.ok(row.every(p=>Math.abs(p.x-row[0].x)<1e-6));
      for(const p of row){
        const pos=worldProject(p.x+Math.sign(p.x)*TILE_THICKNESS/2,p.y+.5,TILE_LENGTH,view,346,350);
        assert.ok(pos.x>=0&&pos.x<=346);
      }
    }
  }
});
