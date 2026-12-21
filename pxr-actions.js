// Tile ids for the pxr browser ABI: 34 kinds, four physical copies each.
// In each suited five kind the zeroth copy is the red five.
export function pxrTile(p,copy=0) {
  if(typeof p!=='string'||!/^(?:[mps][0-9]|z[1-7])/.test(p))return -1;
  const suit='mpsz'.indexOf(p[0]), n=+p[1];
  const kind=suit*9+(n||5)-1;
  return kind*4+(n===0?0:(suit<3&&n===5?1:0)+copy);
}
const types=Object.freeze({chi:1,pon:2,daiminkan:3,ankan:8,kakan:9});
export function pxrChoices(legal,{drawn=null,trigger=null}={},reachOnly=false) {
  const choices=[];
  const drawId=pxrTile(drawn,drawn?.[1]==='0'?0:2);
  for(const [i,a] of legal.entries()){
    if(reachOnly?a.kind!=='reach':a.kind==='reach')continue;
    let action;
    if(a.kind==='dahai'||a.kind==='reach'){
      const id=a.p.endsWith('_')?drawId:pxrTile(a.p);
      action=[0,id,[]];
    }else if(a.kind==='hora'){
      action=[a.label==='ツモ'?6:4,a.label==='ツモ'?drawId:pxrTile(trigger),[]];
    }else if(a.kind==='pass')action=[7,-1,[]];
    else if(a.kind==='ryukyoku')action=[10,-1,[]];
    else if(Object.hasOwn(types,a.kind)){
      const seen={}, used=new Set();
      const called=a.kind==='ankan'?null:a.p;
      const reserved=called?pxrTile(called,called[1]==='0'?0:2):-1;
      if(reserved>=0)used.add(reserved);
      const consumed=a.consumed.map(p=>{
        const lowest=pxrTile(p), highest=lowest-lowest%4+3;
        if(p[1]==='0'){used.add(lowest);return lowest;}
        let id=seen[p]??lowest;
        while(used.has(id)&&id<=highest)id++;
        // A fourth nonred copy exists only in variants without a red five.
        if(id>highest)id=highest-lowest%4;
        seen[p]=id+1;used.add(id);
        return id;
      }).sort((a,b)=>a-b);
      action=[types[a.kind],a.kind==='ankan'?consumed[0]:reserved,consumed];
    }
    if(action)choices.push({action,legalIndex:i});
  }
  if(!reachOnly&&legal.some(a=>a.kind==='reach'))choices.push({action:[5,-1,[]],declare:true});
  return {choices,drawId};
}
