import {gapFraction} from './opponent-hand-gap.js?v=0.17.10';
// World coordinates: X is left/right, Y along the felt, Z above the cloth.
// Positions are in tile-width units, not CSS pixels.
export const spatialFrames=new WeakMap();
export const TILE_WIDTH=1,TILE_LENGTH=TILE_WIDTH*4/3,TILE_THICKNESS=.72,BACK_FRACTION=.2;
export const RIM_HALF=17.6, HUB_HALF=3.65, HUB_TOP=.48;
export const RACK_LINE=10.7;
const GAP=.045, ROW_HALF=10.15;
const MELD_GAP=.32, RACK_MELD_GAP=1.42, RACK_SHIFT=.26, DRAW_GAP=.45;
const pieceWidth=tile=>tile.side?TILE_LENGTH:TILE_WIDTH;
const groupWidth=group=>group.reduce((sum,tile)=>sum+pieceWidth(tile),0)+Math.max(0,group.length-1)*GAP;
const rowRiverStart=HUB_HALF+1.03, rowRiverEnd=9.35;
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
    // Keep normal rivers full size. Fit all rows inside the same footprint on long turns.
    const rows=Math.ceil(seat.river.length/6);
    const pitch=Math.min(1.40,(rowRiverEnd-rowRiverStart)/Math.max(1,rows-1));
    const scale=pitch/1.40;
    for(let begin=0;begin<seat.river.length;begin+=6){
      const row=seat.river.slice(begin,begin+6);
      const widths=row.map(x=>x.side?TILE_LENGTH:TILE_WIDTH);
      // Four aligned banks wrap around the raised panel. Six tiles per
      // row with a stable leading edge; a riichi tile keeps its full width.
      let x=(-HUB_HALF+.31)*scale;
      const y=rowRiverStart+Math.floor(begin/6)*pitch;
      row.forEach((tile,i)=>{
        place(tile,x+widths[i]*scale/2,y+(tile.side?.12:0)*scale,{scale,turn:tile.side?Math.PI/2:0,type:'river'});
        x+=(widths[i]+GAP)*scale;
      });
    }
    if(seat.riichi)place({},0,HUB_HALF-.35,{type:'stick',base:HUB_TOP});
    // The local player's interactive hand AND open groups share the HTML row;
    // the three other seats use the same single-row arrangement in world space.
    if(n===0)return;
    const y=RACK_LINE, rack=seat.rack;
    const widths=rack.map(tile=>(TILE_WIDTH+GAP)*(tile.gap?gapFraction(tile,now):1));
    const rackWidth=Math.max(0,widths.reduce((sum,w)=>sum+w,0)-GAP)+(seat.drawn?DRAW_GAP:0);
    const groupWidths=seat.melds.map(groupWidth);
    const meldWidth=groupWidths.reduce((sum,w)=>sum+w,0)+Math.max(0,groupWidths.length-1)*MELD_GAP;
    const separation=meldWidth?RACK_MELD_GAP:0;
    // Center the full line (hand plus calls), not each half separately.
    const rowWidth=rackWidth+separation+meldWidth;
    const start=Math.max(-rowWidth/2,Math.min(RACK_SHIFT-rowWidth/2,ROW_HALF-rowWidth));
    const rackCenter=start+rackWidth/2;
    let x=start;
    rack.forEach((tile,i)=>{
      if(seat.drawn&&i===rack.length-1)x+=DRAW_GAP;
      if(!tile.gap)place(tile,x+.5,y,{type:'rack',standing:!tile.art});
      x+=widths[i];
    });
    const [cx,cy]=turn(rackCenter,y,angle);
    const tagFromRight=angle<0,side=n!==2;
    const [tagX,tagY]=turn(side?(tagFromRight?start:start+rowWidth):0,
      side?y:y+1.48,angle);
    racks[n]={x:cx,y:cy,z:.9,tag:{x:tagX,y:tagY,z:side?.32:.66}};
    let edge=rackCenter+rackWidth/2+separation+meldWidth;
    for(const [i,group] of seat.melds.entries()){
      let left=edge-groupWidths[i];
      for(const tile of group){
        const w=pieceWidth(tile);
        place(tile,left+w/2,y-.12+(tile.side?.12:0),{type:'meld',turn:tile.side?Math.PI/2:0});
        left+=w+GAP;
      }
      edge-=groupWidths[i]+MELD_GAP;
    }
  });
  // Indicators lie on the panel and must not get the bonus-tile glow.
  const indicators=(frame.indicators??[]).slice(0,5);
  if(indicators.length){
    for(let i=0;i<5;i++){
      const art=indicators[i];
      pieces.push({type:art?'indicator':'covered',art,angle:0,x:(i-2)*.96,
        y:.85,scale:.91,base:HUB_TOP});
    }
  }
  return {pieces,racks};

}
export const viewPitch=.518;
// Fit the compact standing rows and the longest river once, not to the
// current number of calls. Deliberately let the outer wood frame crop at the
// edges; it no longer dictates the zoom.
const across=ROW_HALF+.55, radial=RACK_LINE+1.13;
const framingPoints=[-1,1].flatMap(sx=>[-1,1].flatMap(sy=>[
  [sx*across,sy*radial,TILE_LENGTH],
  [sx*radial,sy*across,TILE_LENGTH],
  [sx*across,sy*radial,0],
  [sx*radial,sy*across,0],
]));
export function worldCamera(width,height){
  const wide=Math.min(1,Math.max(0,(width/height-1)/.7));
  const sin=viewPitch+.11*wide,cos=Math.sqrt(1-sin*sin);
  const focal=height/(2*Math.tan(44*Math.PI/360));
  const rise=-.22-1.98*wide;
  let distance=20;
  for(const [x,y,z] of framingPoints){
    distance=Math.max(distance,y*sin+z*cos+focal*Math.max(
      Math.abs(x)/(width*.489),
      (Math.abs(y*cos-z*sin+rise)+.08)/(height*.485)));
  }
  return {sin,cos,focal,distance,rise};
}
export function worldProject(x,y,z,camera,width,height){
  const {sin,cos,focal,distance,rise=0}=camera,scale=focal/(distance-y*sin-z*cos);
  return {x:width/2+x*scale,y:height/2+(y*cos-z*sin+rise)*scale};
}
