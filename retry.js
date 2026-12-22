import {concealed} from './game-adapter.js?v=0.15.0';
import {projectReplay} from './replay-analysis.js?v=0.22.0';

const invalid=()=>Error('この局面を正確に復元できないため、打ち直しを中止したよ。');

export function locateDecision(entry,index){
  if(entry.friends||!entry.finished||!entry.paipu)throw invalid();
  let round=-1,step=-1;
  for(const move of projectReplay(entry).plan){
    if(move.msg.qipai){round++;step=0;}
    else if(!move.msg.kaigang)step++;
    if(move.index===index&&move.legal.length>1){
      return {hand:entry.paipu.log[round],wall:entry.walls?.[round],step,qijia:entry.paipu.qijia};
    }
  }
  throw invalid();
}

// A recorded wall is kept only for finished local games. Older logs reveal
// the dealt tiles, draws and exposed indicators, but not the unseen tail.
export function restoreWall(rules,hand,saved){
  const shan=new Majiang.Shan(rules),pool=shan._pai,wall=Array(pool.length);
  function put(i,p){
    const n=pool.indexOf(p);
    if(n<0||wall[i]||i<0||i>=wall.length)throw invalid();
    wall[i]=pool.splice(n,1)[0];
  }
  if(saved){
    if(saved.length!==wall.length)throw invalid();
    saved.forEach((p,i)=>put(i,p));
  }else{
    let top=wall.length,rinshan=0,dora=4;
    const q=hand[0].qipai;
    for(const h of q.shoupai)for(const p of concealed(h))put(--top,p);
    put(dora++,q.baopai);
    for(const e of hand){
      if(e.zimo)put(--top,e.zimo.p);
      if(e.gangzimo)put(rinshan++,e.gangzimo.p);
      if(e.kaigang)put(dora++,e.kaigang.baopai);
    }
    hand.find(e=>e.hule?.fubaopai)?.hule.fubaopai.forEach((p,i)=>put(9+i,p));
  }
  for(let i=0;i<wall.length;i++)wall[i]??=pool.pop();
  shan._pai=wall;shan._baopai=[wall[4]];
  shan._fubaopai=rules['裏ドラあり']?[wall[9]]:null;
  return shan;
}

// Run the original rules engine up to (but excluding) the requested
// decision. Replay the masked messages without invoking any CPU decisions.
export function seekGame(game,{hand,wall,step,qijia}){
  const events=hand.filter(e=>!e.kaigang),q=events[0].qipai;
  const model=game.model,original=game.call_players,sync=game._sync;
  let i=-1,target;
  game._sync=true;
  game.call_players=function(type,messages,timeout){
    if(type!=='kaiju'){
      const expected=events[++i]?.[type];
      const actual=this._paipu.log[0].findLast(e=>!e.kaigang)?.[type];
      if(!expected||JSON.stringify(expected)!==JSON.stringify(actual))throw invalid();
      if(i===step){target=[type,messages,timeout];return;}
    }
    this._status=type;
    this._reply=[{},{},{},{}];
    messages.forEach((msg,l)=>{
      const player=this._players[model.player_id[l]];
      Majiang.Player.prototype.action.call(player,msg);
    });
    const next=events[i+1];
    for(const key of ['dapai','gang','fulou']){
      const a=next?.[key];
      if(a)this._reply[model.player_id[a.l]]={[key]:a.p??a.m};
    }
  };
  try{
    game.kaiju(qijia);
    for(const k of ['zhuangfeng','jushu','changbang','lizhibang'])model[k]=q[k];
    q.defen.forEach((v,l)=>model.defen[(qijia+q.jushu+l)%4]=v);
    game.qipai(restoreWall(game._rule,hand,wall));
    while(!target){
      const before=i,kind=game._status==='gangzimo'?'zimo':game._status;
      if(!['qipai','zimo','dapai','fulou','gang'].includes(kind)||i>=step)throw invalid();
      game['reply_'+kind]();
      if(i!==before+1)throw invalid();
    }
  }finally{
    game._sync=sync;game.call_players=original;
  }
  return ()=>game.call_players(...target);
}
