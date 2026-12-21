import {gapFraction} from './opponent-hand-gap.js?v=0.17.10';
// World coordinates: X is left/right, Y along the felt, Z above the cloth.
// Positions are in tile-width units, not CSS pixels.
export const spatialFrames=new WeakMap();
export const TILE_WIDTH=1,TILE_LENGTH=TILE_WIDTH*4/3,TILE_THICKNESS=.72,BACK_FRACTION=.2;
export const RIM_HALF=15.6;
const GAP=.045, RACK_LINE=11.7, ROW_RIGHT=10.7;
const MELD_GAP=.28, RACK_MELD_GAP=.80, RACK_SHIFT=.72;
const pieceWidth=tile=>tile.side?TILE_LENGTH:TILE_WIDTH;
const groupWidth=group=>group.reduce((sum,tile)=>sum+pieceWidth(tile),0)+Math.max(0,group.length-1)*GAP;
const rowRiverEnd=9.92;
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
      const y=4.85+Math.floor(begin/6)*Math.min(1.42,(rowRiverEnd-4.85)/Math.max(1,Math.ceil(seat.river.length/6)-1));
      row.forEach((tile,i)=>{
        place(tile,x+widths[i]/2,y,{turn:tile.side?Math.PI/2:0,type:'river'});
        x+=widths[i]+GAP;
      });
    }
    if(seat.riichi)place({},0,3.69,{type:'stick'});
    // The local player's interactive hand AND open groups share the HTML row;
    // the three other seats use the same single-row arrangement in world space.
    if(n===0)return;
    const y=RACK_LINE, rack=seat.rack;
    const widths=rack.map(tile=>(TILE_WIDTH+GAP)*(tile.gap?gapFraction(tile,now):1));
    const rackWidth=Math.max(0,widths.reduce((sum,w)=>sum+w,0)-GAP)+(seat.drawn?.58:0);
    const groupWidths=seat.melds.map(groupWidth);
    const meldWidth=groupWidths.reduce((sum,w)=>sum+w,0)+Math.max(0,groupWidths.length-1)*MELD_GAP;
    const separation=meldWidth?RACK_MELD_GAP:0;
    // Prefer a small rightward nudge, but reserve the ENTIRE row for kan and
    // a drawn tile before moving the hand, so the two regions never intersect.
    const rackCenter=Math.min(RACK_SHIFT,ROW_RIGHT-rackWidth/2-separation-meldWidth);
    let x=rackCenter-rackWidth/2;
    rack.forEach((tile,i)=>{
      if(seat.drawn&&i===rack.length-1)x+=.58;
      if(!tile.gap)place(tile,x+.5,y,{type:'rack',standing:!tile.art});
      x+=widths[i];
    });
    const [cx,cy]=turn(rackCenter,y,angle);
    racks[n]={x:cx,y:cy,z:.9};
    let edge=rackCenter+rackWidth/2+separation+meldWidth;
    for(const [i,group] of seat.melds.entries()){
      let left=edge-groupWidths[i];
      for(const tile of group){
        const w=pieceWidth(tile);
        place(tile,left+w/2,y,{type:'meld',turn:tile.side?Math.PI/2:0});
        left+=w+GAP;
      }
      edge-=groupWidths[i]+MELD_GAP;
    }
  });
  return {pieces,racks};
}
export const viewPitch=.51;
// Fit the compact standing rows and the longest river once, not to the
// current number of calls. Deliberately let the outer wood frame crop at the
// edges; it no longer dictates the zoom.
const across=ROW_RIGHT+.55, radial=RACK_LINE+.72;
const framingPoints=[-1,1].flatMap(sx=>[-1,1].flatMap(sy=>[
  [sx*across,sy*radial,TILE_LENGTH],
  [sx*radial,sy*across,TILE_LENGTH],
  [sx*across,sy*radial,0],
  [sx*radial,sy*across,0],
]));
export function worldCamera(width,height){
  const sin=viewPitch,cos=Math.sqrt(1-sin*sin);
  const focal=height/(2*Math.tan(42*Math.PI/360));
  let distance=23;
  for(const [x,y,z] of framingPoints){
    distance=Math.max(distance,y*sin+z*cos+focal*Math.max(
      (Math.abs(x)+.45)/(width*.47),
      (Math.abs(y*cos-z*sin)+.45)/(height*.468)));
  }
  return {sin,cos,focal,distance};
}
export function worldProject(x,y,z,camera,width,height){
  const {sin,cos,focal,distance}=camera,scale=focal/(distance-y*sin-z*cos);
  return {x:width/2+x*scale,y:height/2+(y*cos-z*sin)*scale};
}
