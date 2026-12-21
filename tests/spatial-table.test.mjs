import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worldTable,worldCamera,worldProject,BACK_FRACTION,TILE_WIDTH,TILE_LENGTH} from '../spatial-table.js';

const seat=(n)=>({river:Array.from({length:n},(_,i)=>({art:'face.svg',side:i===4})),rack:[{},{},{}],drawn:true,melds:[],riichi:true});
test('the same world layout is projected differently near and far, with independent fixed tile dimensions',()=>{
  const frame={seats:[seat(15),seat(8),seat(7),seat(10)]};
  const world=worldTable(frame),view=worldCamera(650,300,world.pieces);
  const gap=(y)=>worldProject(TILE_WIDTH,y,.5,view,650,300).x-worldProject(0,y,.5,view,650,300).x;
  assert(gap(9)>gap(-9));
  assert.notEqual(worldCamera(330,330,world.pieces).distance,view.distance);
  assert.equal(BACK_FRACTION,.2);
  assert.equal(TILE_WIDTH/TILE_LENGTH,300/400);
});
test('seat groups rotate around the center, hold public-only backs, and keep the player hand out of the mesh',()=>{
  const world=worldTable({seats:[seat(19),seat(19),seat(19),seat(19)]});
  assert.equal(world.pieces.filter(p=>p.type==='rack'&&p.seat===0).length,0);
  assert.equal(world.pieces.filter(p=>p.type==='rack'&&p.standing&&!p.art).length,9);
  assert(world.racks[1].x>0&&world.racks[2].y<0&&world.racks[3].x<0);
  const river=world.pieces.filter(p=>p.seat===0&&p.type==='river');
  assert.equal(new Set(river.map(p=>p.y)).size,4);
  assert.equal(river[4].angle,Math.PI/2);
});

test('an opponent hand-discard gap reserves world width without drawing a concealed face',()=>{
 const frame={seats:[seat(0),{...seat(0),rack:[{},{gap:true},{}],drawn:false},seat(0),seat(0)]};
 const rack=worldTable(frame).pieces.filter(p=>p.seat===1&&p.type==='rack');
 assert.equal(rack.length,2);
 assert(Math.abs(rack[0].y-rack[1].y)>2*TILE_WIDTH);
});

test('each seat places open groups along its own right corner, separate from the centered rack',()=>{
 const meld=[{side:true},{},{}], world=worldTable({seats:[0,1,2,3].map(()=>({
  ...seat(13),melds:[meld,meld,meld,meld],
 }))});
 for(const [n,angle] of [0,-Math.PI/2,Math.PI,Math.PI/2].entries()){
  const tiles=world.pieces.filter(p=>p.type==='meld'&&p.seat===n);
  assert.equal(tiles.length,12);
  const local=tiles.map(p=>[p.x*Math.cos(angle)+p.y*Math.sin(angle),p.y*Math.cos(angle)-p.x*Math.sin(angle)]);
  assert(local.every(([x,y])=>x>6&&y>11&&x<14&&y<14));
  assert(local[0][0]>local[3][0]);
  assert(local[0][1]>local[6][1]);
 }
});
