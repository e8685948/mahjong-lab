function kindOf(p){
  if(typeof p!=='string'||!/^(?:[mps][0-9]|z[1-7])/.test(p))return null;
  return p[0]+(+p[1]||5);
}
export function doraIndicators(indicators){
  const map=new Map();
  for(const indicator of indicators??[]){
    const base=kindOf(indicator);
    if(!base)continue;
    const [s,d]=base,n=+d;
    const next=s!=='z'?n%9+1:n<=4?n%4+1:5+(n-4)%3;
    const key=s+next;
    map.set(key,(map.get(key)??0)+1);
  }
  return map;
}

// One pair per visible indicator preserves duplicates and the displayed red tile.
export function doraDisplayPairs(indicators){
  return (indicators??[]).flatMap(indicator=>[...doraIndicators([indicator]).keys()].map(dora=>({indicator,dora})));
}

export function doraForTile(p,displayed){
  const base=kindOf(p);
  if(!base)return null;
  const red=p[1]==='0',count=(displayed.get(base)??0)+Number(red);
  return count?{red,count}:null;
}
