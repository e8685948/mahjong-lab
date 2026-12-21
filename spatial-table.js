import {gapFraction} from './opponent-hand-gap.js?v=0.17.8';
// World coordinates: X is left/right, Y along the felt, Z above the cloth.
// Positions are in tile-width units, not CSS pixels.
export const spatialFrames=new WeakMap();
export const TILE_WIDTH=1,TILE_LENGTH=TILE_WIDTH*4/3,TILE_THICKNESS=.72,BACK_FRACTION=.2;
export const RIM_HALF=15.6;
const GAP=.045, RACK_LINE=13.1, MELD_CORNER=RIM_HALF-1.65;
// Local Z becomes the outward axis when a tile stands. Its low-Z backing
// must face the center of the table, and its ivory side must face its owner.
// A horizontal, face-down kan tile instead exposes its backing upwards.
export const backingFacesTop=({art,standing})=>!art&&!standing;
const angles=[0,-Math.PI/2,Math.PI,Math.PI/2];
const turn=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
export function worldTable(frame,now=performance.now()){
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
    const y=RACK_LINE, rack=seat.rack;
    if(n!==0){ // The viewer's clickable hand stays HTML; all four corners are 3D.
      const widths=rack.map(tile=>(TILE_WIDTH+GAP)*(tile.gap?gapFraction(tile,now):1));
      const rackWidth=Math.max(0,widths.reduce((a,b)=>a+b,0)-GAP)+(seat.drawn ? .58 : 0);
      // Two quads can span much of a row. A small left bias preserves
      // clearance from both groups at the camera's oblique angle.
      const rackCenter=seat.melds.length===2?-1.05:0;
      let x=rackCenter-rackWidth/2;
      rack.forEach((tile,i)=>{
        if(seat.drawn&&i===rack.length-1)x+=.58;
        if(!tile.gap)place(tile,x+.5,y,{type:'rack',standing:!tile.art});
        x+=widths[i];
      });
      const [cx,cy]=turn(rackCenter,y,angle);
      racks[n]={x:cx,y:cy,z:.9};
    }
    const corner=MELD_CORNER, groupGap=.30;
    let edge=corner;
    for(const [i,group] of seat.melds.entries()){
      if(i%2===0)edge=corner;
      const widths=group.map(tile=>tile.side?TILE_LENGTH:TILE_WIDTH);
      let left=edge-widths.reduce((a,b)=>a+b,0)-Math.max(0,group.length-1)*GAP;
      const rowY=corner-Math.floor(i/2)*(TILE_LENGTH+.18);
      for(const [j,tile] of group.entries()){
        place(tile,left+widths[j]/2,rowY,{type:'meld',turn:tile.side?Math.PI/2:0});
        left+=widths[j]+GAP;
      }
      edge-=widths.reduce((a,b)=>a+b,0)+Math.max(0,group.length-1)*GAP+groupGap;
    }
  });
  return {pieces,racks};
}
export const viewPitch=.51;
// Fit empty and occupied seats to the same envelope. A meld can arrive at any
// corner, and a full standing rack plus its drawn tile is taller than a river.
const rackHalf=(14*TILE_WIDTH+13*GAP+.58)/2;
const framingPoints=[-1,1].flatMap(sx=>[-1,1].flatMap(sy=>[
  [sx*MELD_CORNER,sy*MELD_CORNER,TILE_THICKNESS],
  [sx*rackHalf,sy*(RACK_LINE+TILE_THICKNESS/2),TILE_LENGTH],
  [sx*(RACK_LINE+TILE_THICKNESS/2),sy*rackHalf,TILE_LENGTH],
]));
export function worldCamera(width,height){
  const sin=viewPitch,cos=Math.sqrt(1-sin*sin);
  const focal=height/(2*Math.tan(42*Math.PI/360));
  let distance=26;
  for(const [x,y,z] of framingPoints){
    distance=Math.max(distance,y*sin+z*cos+focal*Math.max(
      (Math.abs(x)+.45)/(width*.445),
      (Math.abs(y*cos-z*sin)+.45)/(height*.447)));
  }
  return {sin,cos,focal,distance};
}
export function worldProject(x,y,z,camera,width,height){
  const {sin,cos,focal,distance}=camera,scale=focal/(distance-y*sin-z*cos);
  return {x:width/2+x*scale,y:height/2+(y*cos-z*sin)*scale};
}
