// Device coordinates are rotated clockwise when the wide table is simulated.
export function discardSwipe(dx,dy,{rotated=false,threshold=22}={}){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return false;
  const toward=rotated?dx:-dy, cross=rotated?dy:dx;
  return toward>=threshold&&toward>=Math.abs(cross)*1.15;
}

// Invert the screen transform so the tile tracks the finger in both layouts.
export const discardOffset=(dx,dy,rotated=false)=>rotated?{x:dy,y:-dx}:{x:dx,y:dy};
