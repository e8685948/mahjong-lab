const normalized=p=>p?.replace('0','5').slice(0,2);
function quality(player,h, strong) {
  const sh=Majiang.Util.xiangting(h);
  if(!strong)return -sh*100;
  const live={};
  const seen=p=>{p=normalized(p);if(p)live[p]=(live[p]||0)+1;};
  for(const river of player.model.he)for(const p of river._pai)if(!/[-+=]/.test(p))seen(p);
  for(const hand of player.model.shoupai)for(const m of hand._fulou)for(const n of m.match(/\d/g)||[])seen(m[0]+n);
  for(const p of player.model.shan.baopai)seen(p);
  for(const m of h.toString().split(',')[0].matchAll(/([mpsz])(\d+)/g))for(const n of m[2])seen(m[1]+n);
  const waits=Majiang.Util.tingpai(h)||[];
  return -sh*100+waits.reduce((a,p)=>a+Math.max(4-(live[p]||0),0),0);
}
export function cpuAction(player,legal,style=false) {
  const strong=Boolean(style), defensive=style==='defensive';
  const win=legal.find(a=>a.kind==='hora');if(win)return win;
  const hand=player.shoupai, pass=legal.find(a=>a.kind==='pass');
  if(pass) {
    if(!strong || player.model.shoupai.some(h=>h.lizhi))return pass;
    const base=Majiang.Util.xiangting(hand);
    let best=pass,bestScore=-Infinity;
    for(const a of legal.filter(a=>['chi','pon'].includes(a.kind))) {
      const h=hand.clone().fulou(a.reply.fulou);
      // Prefer a clear open yaku route rather than blindly opening a hand.
      const winds=[player._menfeng+1,player.model.zhuangfeng+1,5,6,7];
      const valueHonor=h._fulou.some(m=>m[0]==='z'&&winds.includes(+m[1]));
      const simple=player._rule['クイタンあり'] && !h.toString().match(/z\d|[mps]\d*[19]/);
      if(!valueHonor&&!simple)continue;
      for(const p of player.get_dapai(h)) {
        const next=h.clone().dapai(p);
        if(Majiang.Util.xiangting(next)>=base)continue;
        const score=quality(player,next,true);
        if(score>bestScore){best=a;bestScore=score;}
      }
    }
    return best;
  }
  const choices=legal.filter(a=>a.kind==='dahai'||(strong&&a.kind==='reach'));
  const threats=strong?player.model.shoupai.flatMap((h,l)=>l!==player._menfeng&&h.lizhi?[player.model.he[l]]:[]):[];
  let best=null,bestScore=-Infinity;
  for(const a of choices) {
    const next=hand.clone().dapai(a.p),sh=Majiang.Util.xiangting(next);
    const safe=threats.filter(r=>r.find(normalized(a.p))).length;
    const fold=threats.length&&(defensive||sh>=1);
    const bonus=a.kind==='reach'&&(!threats.length||(!defensive&&safe===threats.length))?6:a.kind==='reach'?-1:0;
    const score=quality(player,next,strong)+(strong?(fold?(defensive?600:140):3)*safe+bonus-(a.p.includes('0')?5:0):0);
    if(score>bestScore){best=a;bestScore=score;}
  }
  return best??legal[0];
}
