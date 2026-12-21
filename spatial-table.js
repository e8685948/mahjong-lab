// World coordinates: X is left/right, Y along the felt, Z above the cloth.
// Positions are in tile-width units, not CSS pixels.
export const spatialFrames=new WeakMap();
export const TILE_WIDTH=1,TILE_LENGTH=1.36,TILE_THICKNESS=.72,BACK_FRACTION=.2;
export const RIM_HALF=15.6;
const GAP=.045;
const angles=[0,-Math.PI/2,Math.PI,Math.PI/2];
const turn=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
export function worldTable(frame){
  const pieces=[],racks=[];
  frame.seats.forEach((seat,n)=>{
    const angle=angles[n];
    const place=(data,x,y,extra)=>{
      const [wx,wy]=turn(x,y,angle);
      pieces.push({...data,...extra,seat:n,x:wx,y:wy,angle:angle+(extra?.turn??0)});
    };
    for(let begin=0;begin<seat.river.length;begin+=6){
      const row=seat.river.slice(begin,begin+6);
      const widths=row.map(x=>x.side?TILE_LENGTH:TILE_WIDTH);
      // Fixed-size six-place rows. Empty slots remain reserved even early on.
      const total=widths.reduce((a,b)=>a+b,0)+(6-row.length)*TILE_WIDTH+5*GAP;
      let x=-total/2;
      const y=4.85+Math.floor(begin/6)*Math.min(1.42,8/Math.max(1,Math.ceil(seat.river.length/6)-1));
      row.forEach((tile,i)=>{
        place(tile,x+widths[i]/2,y,{turn:tile.side?Math.PI/2:0,type:'river'});
        x+=widths[i]+GAP;
      });
    }
    if(seat.riichi)place({},0,3.69,{type:'stick'});
    if(n===0)return; // Player's near hand and called sets stay interactive HTML.
    const rack=seat.rack, melds=seat.melds, y=13.1;
    const rackWidth=Math.max(0,rack.length*(TILE_WIDTH+GAP)-GAP)+(seat.drawn ? .58 : 0);
    const meldGap=.26;
    const groups=melds.map(group=>group.reduce((a,x)=>a+(x.side?TILE_LENGTH:TILE_WIDTH)+GAP,-GAP));
    const meldWidth=groups.reduce((a,b)=>a+b,0)+Math.max(0,groups.length-1)*meldGap;
    const separation=rack.length&&meldWidth ? .85 : 0;
    let x=-(rackWidth+meldWidth+separation)/2, first=x;
    rack.forEach((tile,i)=>{
      if(seat.drawn&&i===rack.length-1)x+=.58;
      if(!tile.gap)place(tile,x+.5,y,{type:'rack',standing:!tile.art});
      x+=TILE_WIDTH+GAP;
    });
    const [cx,cy]=turn(first+rackWidth/2,y,angle);
    racks[n]={x:cx,y:cy,z:.9};
    x+=separation-GAP;
    melds.forEach(group=>{
      for(const tile of group){
        const w=tile.side?TILE_LENGTH:TILE_WIDTH;
        place(tile,x+w/2,y,{type:'meld',turn:tile.side?Math.PI/2:0});
        x+=w+GAP;
      }
      x+=meldGap-GAP;
    });
  });
  return {pieces,racks};
}
export const viewPitch=.51;
export function worldCamera(width,height,pieces){
  const sin=viewPitch,cos=Math.sqrt(1-sin*sin);
  const focal=height/(2*Math.tan(42*Math.PI/360));
  let distance=26;
  // Fit all card geometry, not the ornamental table edges, which may crop.
  for(const p of pieces){
    const z=p.standing?TILE_LENGTH:TILE_THICKNESS;
    const x=p.x;
    for(const dy of [-.85,.85]){
      const y=p.y+dy;
      distance=Math.max(distance,y*sin+z*cos+focal*Math.max(
        (Math.abs(x)+.95)/(width*.445),
        Math.abs(y*cos-z*sin)/(height*.447)));
    }
  }
  return {sin,cos,focal,distance};
}
export function worldProject(x,y,z,camera,width,height){
  const {sin,cos,focal,distance}=camera,scale=focal/(distance-y*sin-z*cos);
  return {x:width/2+x*scale,y:height/2+(y*cos-z*sin)*scale};
}
