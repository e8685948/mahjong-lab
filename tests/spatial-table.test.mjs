import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backingFacesTop,worldTable,worldCamera,worldProject,BACK_FRACTION,TILE_WIDTH,TILE_LENGTH,TILE_THICKNESS} from '../spatial-table.js';

const seat=(n)=>({river:Array.from({length:n},(_,i)=>({art:'face.svg',side:i===4})),rack:[{},{},{}],drawn:true,melds:[],riichi:true});
test('the same world layout is projected differently near and far, with independent fixed tile dimensions',()=>{
  const view=worldCamera(650,300);
  const gap=(y)=>worldProject(TILE_WIDTH,y,.5,view,650,300).x-worldProject(0,y,.5,view,650,300).x;
  assert(gap(9)>gap(-9));
  assert.notEqual(worldCamera(330,330).distance,view.distance);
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

test('standing concealed racks face their owner, while horizontal face-down kan tiles show the back',()=>{
 assert.equal(backingFacesTop({art:null,standing:true}),false);
 assert.equal(backingFacesTop({art:null,standing:false}),true);
 assert.equal(backingFacesTop({art:'face.svg',standing:false}),false);
});

test('two quads along the corner do not obscure the rack at an oblique camera angle',()=>{
 const kan=[{}, {}, {side:true}, {}];
 const seats=[0,1,2,3].map(i=>({...seat(0),rack:Array(i===1?8:14).fill({}),melds:i===1?[kan,kan]:[]}));
 const {pieces}=worldTable({seats}),w=800,h=260,camera=worldCamera(w,h);
 const bounds=p=>{
  const pts=[];
  for(const x of [-TILE_WIDTH/2,TILE_WIDTH/2])for(const y of [-TILE_LENGTH/2,TILE_LENGTH/2])for(const z of [0,TILE_THICKNESS]){
   const v=p.standing?z-TILE_THICKNESS/2:y;
   pts.push(worldProject(p.x+x*Math.cos(p.angle)-v*Math.sin(p.angle),p.y+x*Math.sin(p.angle)+v*Math.cos(p.angle),
    p.standing?TILE_LENGTH/2-y:z,camera,w,h));
  }
  return [Math.min(...pts.map(p=>p.x)),Math.min(...pts.map(p=>p.y)),Math.max(...pts.map(p=>p.x)),Math.max(...pts.map(p=>p.y))];
 };
 for(const m of pieces.filter(x=>x.type==='meld'))for(const r of pieces.filter(x=>x.type==='rack')){
  const [a,b,c,d]=bounds(m),[e,f,g,h]=bounds(r);
  assert(Math.min(c,g)-Math.max(a,e)<=1||Math.min(d,h)-Math.max(b,f)<=1);
 }
});


test('a fixed camera reserves room for any seat to add four quads without a change in framing',()=>{
 const kan=[{}, {}, {side:true}, {}];
 const frame={seats:[0,1,2,3].map(()=>({
  ...seat(24),rack:Array(14).fill({}),drawn:true,melds:[kan,kan,kan,kan],
 }))};
 for(const [w,h] of [[325,325],[380,650],[550,210],[800,260],[1100,480]]){
  const camera=worldCamera(w,h);
  const {pieces}=worldTable(frame);
  for(const p of pieces.filter(p=>p.type==='meld'||p.type==='rack')){
   for(const x of [-TILE_WIDTH/2,TILE_WIDTH/2])for(const y of [-TILE_LENGTH/2,TILE_LENGTH/2])for(const z of [0,TILE_THICKNESS]){
    const v=p.standing?z-TILE_THICKNESS/2:y;
    const xy=worldProject(p.x+x*Math.cos(p.angle)-v*Math.sin(p.angle),p.y+x*Math.sin(p.angle)+v*Math.cos(p.angle),
     p.standing?TILE_LENGTH/2-y:z,camera,w,h);
    assert(xy.x>0&&xy.x<w&&xy.y>0&&xy.y<h,JSON.stringify({xy,w,h,seat:p.seat,type:p.type}));
   }
  }
  assert.deepEqual(worldCamera(w,h),camera);
 }
});

test('the 3D gap closes gradually while preserving tile width',()=>{
 const rack=[{},{gap:true,slidesAt:500,expiresAt:1040},{},{}];
 const frame={seats:[seat(0),seat(0),{...seat(0),rack,drawn:false},seat(0)]};
 const points=t=>worldTable(frame,t).pieces.filter(p=>p.seat===2&&p.type==='rack').map(p=>p.x);
 const early=points(0),middle=points(770),late=points(1040);
 assert(early[0]>middle[0]&&middle[0]>late[0]);
 assert(early[1]<middle[1]&&middle[1]<late[1]);
 assert(Math.abs((early[2]-early[1])-(late[2]-late[1]))<1e-8);
});
