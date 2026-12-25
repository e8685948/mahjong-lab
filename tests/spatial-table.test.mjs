import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backingFacesTop,worldTable,worldCamera,worldProject,BACK_FRACTION,TILE_WIDTH,TILE_LENGTH,TILE_THICKNESS,HUB_TOP,RACK_LINE} from '../spatial-table.js';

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
  assert.equal(new Set(river.filter(p=>!p.side).map(p=>p.y)).size,4);
  assert.equal(river[4].angle,Math.PI/2);
});

test('an opponent hand-discard gap reserves world width without drawing a concealed face',()=>{
 const frame={seats:[seat(0),{...seat(0),rack:[{},{gap:true},{}],drawn:false},seat(0),seat(0)]};
 const rack=worldTable(frame).pieces.filter(p=>p.seat===1&&p.type==='rack');
 assert.equal(rack.length,2);
 assert(Math.abs(rack[0].y-rack[1].y)>2*TILE_WIDTH);
});

test('all open groups follow the rack on one row, ordered from right to left',()=>{
 const meld=[{side:true},{},{}], kan=[{}, {}, {side:true}, {}];
 for(let count=1;count<=4;count++){
  const calls=[meld,kan,kan,meld].slice(0,count);
  const world=worldTable({seats:[0,1,2,3].map(()=>({
   ...seat(13),rack:Array(14-3*count).fill({}),melds:calls,
  }))});
  assert.equal(world.pieces.filter(p=>p.type==='meld'&&p.seat===0).length,0); // rendered together in HTML
  for(const [n,angle] of [0,-Math.PI/2,Math.PI,Math.PI/2].entries()){
   if(n===0)continue;
   const inverse=p=>[p.x*Math.cos(angle)+p.y*Math.sin(angle),p.y*Math.cos(angle)-p.x*Math.sin(angle)];
   const tiles=world.pieces.filter(p=>p.type==='meld'&&p.seat===n);
   const rack=world.pieces.filter(p=>p.type==='rack'&&p.seat===n);
   assert.equal(tiles.length,calls.flat().length);
   assert(rack.every(p=>Math.abs(inverse(p)[1]-RACK_LINE)<1e-8));
   assert(tiles.every(p=>Math.abs(inverse(p)[1]-RACK_LINE)<=.121));
   assert(Math.min(...tiles.map(p=>inverse(p)[0]-(p.side?TILE_LENGTH:TILE_WIDTH)/2))>
      Math.max(...rack.map(p=>inverse(p)[0]+TILE_WIDTH/2)));
   let first=0,last=Infinity;
   for(const group of calls){
    const range=tiles.slice(first,first+group.length).map(p=>inverse(p)[0]);
    assert(Math.max(...range)<last);
    last=Math.min(...range);first+=group.length;
   }
  }
 }
});

test('standing concealed racks face their owner, while horizontal face-down kan tiles show the back',()=>{
 assert.equal(backingFacesTop({art:null,standing:true}),false);
 assert.equal(backingFacesTop({art:null,standing:false}),true);
 assert.equal(backingFacesTop({art:'face.svg',standing:false}),false);
});

test('two quads in the open row do not obscure the rack at an oblique camera angle',()=>{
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
 const frame={seats:[0,1,2,3].map(n=>({
  ...seat(24),rack:Array(14-3*n).fill({}),drawn:true,melds:Array(n).fill(kan),
 }))};
 frame.seats[1]={...seat(24),rack:Array(2).fill({}),drawn:true,melds:Array(4).fill(kan)};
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

test('the zoom increases without letting a long river run into the hand row',()=>{
 const seats=[0,1,2,3].map(()=>({...seat(28),rack:Array(13).fill({}),drawn:false}));
 const {pieces}=worldTable({seats});
 assert(Math.max(...pieces.filter(p=>p.seat===0&&p.type==='river').map(p=>p.y))<10);
 assert(Math.abs(pieces.find(p=>p.seat===2&&p.type==='rack').y)<12);
 for(const [w,h] of [[325,325],[550,210],[800,260],[1100,480]]){
   const current=worldCamera(w,h);
   const oldNear=13.95*current.sin+TILE_THICKNESS*current.cos+
     current.focal*Math.max((13.95+.45)/(w*.445),(13.95*current.cos-TILE_THICKNESS*current.sin+.45)/(h*.447));
   assert(current.distance<oldNear);
 }
});

test('bonus indicators are centered atop the panel, not rendered as glowing dora',()=>{
 const frame={seats:[seat(0),seat(0),seat(0),seat(0)],indicators:['man','pin','sou','honor','red']};
 const result=worldTable(frame);
 const shown=result.pieces.filter(p=>p.type==='indicator');
 assert.deepEqual(shown.map(p=>p.art),frame.indicators);
 assert(shown.every(p=>p.base===HUB_TOP&&!p.glow&&p.scale<1));
 assert.equal(shown[2].x,0);
 assert.equal(shown[0].x,-shown[4].x);
 const sticks=result.pieces.filter(p=>p.type==='stick');
 assert(sticks.every(p=>p.base===HUB_TOP));
});

test('long rivers keep clearance between rows including sideways declarations',()=>{
  for(const count of [24,25,30,31,36]){
    const {pieces}=worldTable({seats:[seat(count)]});
    const river=pieces.filter(p=>p.type==='river');
    assert.equal(river.length,count);
    const half=p=>(p.side?TILE_WIDTH:TILE_LENGTH)*p.scale/2;
    for(const [i,p] of river.entries()){
      if(count===24)assert.equal(p.scale,1);
      if(i>=6){
        const prev=river.slice(6*(Math.floor(i/6)-1),6*Math.floor(i/6));
        assert(prev.every(q=>q.y+half(q)<p.y-half(p)));
      }
    }
  }
});

test('the dora row reveals fixed slots without leaking covered faces',()=>{
  for(let count=1;count<=5;count++){
    const indicators=Array.from({length:count},(_,i)=>'face'+i);
    const {pieces}=worldTable({seats:[],indicators});
    assert.equal(pieces.length,5);
    assert.deepEqual(pieces.slice(0,count).map(t=>t.art),indicators);
    assert.deepEqual(pieces.map(t=>t.x),[-1.92,-.96,0,.96,1.92]);
    assert(pieces.slice(count).every(t=>t.type==='covered'&&!t.art&&backingFacesTop(t)));
  }
});

test('the larger score panel leaves space for four rows and the open hand',async()=>{
  const {HUB_HALF}=await import('../spatial-table.js');
  const {pieces}=worldTable({seats:[seat(24)]});
  for(const tile of pieces.filter(p=>p.type==='river')){
    const radius=(tile.side?TILE_WIDTH:TILE_LENGTH)/2;
    assert(tile.y-radius>HUB_HALF);
    assert(tile.y+radius<RACK_LINE-.12-TILE_LENGTH/2);
  }
});

test('landscape enlarges far, center and near river faces while keeping every seat inside the fixed viewport',()=>{
  const kan=[{}, {}, {side:true}, {}];
  for(const [w,h] of [[550,210],[800,260],[844,285],[1100,480]]){
    const view=worldCamera(w,h);
    // Previous wide camera, before the tighter fitting of visible pieces.
    const previous={sin:.628,cos:Math.sqrt(1-.628**2),focal:h/(2*Math.tan(44*Math.PI/360)),distance:27.235858609588234,rise:-2.2};
    for(const y of [-9,0,9]){
      const span=c=>worldProject(1,y,TILE_THICKNESS,c,w,h).x-worldProject(0,y,TILE_THICKNESS,c,w,h).x;
      assert(span(view)>span(previous)*1.09);
    }
    for(let n=1;n<4;n++){
      const seats=[0,1,2,3].map(i=>({...seat(36),rack:Array(i===n?2:14).fill({}),melds:i===n?Array(4).fill(kan):[]}));
      for(const p of worldTable({seats}).pieces.filter(p=>['meld','rack','river'].includes(p.type))){
        for(const x of [-TILE_WIDTH/2,TILE_WIDTH/2])for(const y of [-TILE_LENGTH/2,TILE_LENGTH/2])for(const z of [0,TILE_THICKNESS]){
          const v=p.standing?z-TILE_THICKNESS/2:y,scale=p.scale??1;
          const pt=worldProject(p.x+(x*Math.cos(p.angle)-v*Math.sin(p.angle))*scale,
            p.y+(x*Math.sin(p.angle)+v*Math.cos(p.angle))*scale,
            (p.standing?TILE_LENGTH/2-y:z)*scale,view,w,h);
          assert(pt.x>0&&pt.x<w&&pt.y>0&&pt.y<h,JSON.stringify({pt,n,w,h,p}));
        }
      }
    }
  }
  assert.deepEqual(worldCamera(390,390,true),{sin:.48,cos:Math.sqrt(1-.48**2),distance:37,focal:390*.042*37,rise:.47});
});
