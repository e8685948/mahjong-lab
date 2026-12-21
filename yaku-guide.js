import {meldParts,tileName} from './game-adapter.js?v=0.20.0';
import {matchFormat,matchRules} from './match-settings.js?v=0.12.1';
import {knownTiles} from './tile-analysis.js?v=0.24.0';

const suits='mps',winds='東南西北';
const normalize=p=>p.slice(0,2).replace('0','5');
const outer=p=>p[0]==='z'||p[1]==='1'||p[1]==='9';
const valueTile=w=>'z'+(winds.indexOf(w)+1);
const yakuName=name=>({'断幺九':'タンヤオ','門前清自摸和':'門前ツモ','混全帯幺九':'チャンタ','純全帯幺九':'純チャン','対々和':'対々和'}[name]??name.replace(/^翻牌 /,'役牌 '));
const roles=score=>(score?.hupai??[]).filter(y=>!y.name.includes('ドラ')).map(y=>yakuName(y.name));

// Compare normal ron and tsumo separately. Do not assume ippatsu, last tile,
// a particular red five, or that every wait has the same yaku.
function tenpai(s,row,rule){
  const h=Majiang.Shoupai.fromString(row.after.join('')+(s.hand.melds??[]).map(m=>','+m).join(''));
  const params=Majiang.Util.hule_param({rule:matchRules(matchFormat('east'),rule),
    zhuangfeng:Math.max(0,winds.indexOf(row.roundWind)),menfeng:Math.max(0,winds.indexOf(row.seatWind)),lizhi:row.reach?1:0});
  const waits=Majiang.Util.tingpai(h).map(p=>{
    const ron=roles(Majiang.Util.hule(h,p+'+',params));
    const tsumo=roles(Majiang.Util.hule(h.clone().zimo(p),null,params));
    return {p,count:row.tiles.find(t=>t.p===p)?.count??0,ron,tsumo};
  });
  const names=new Set();
  for(const w of waits)if(w.count){
    for(const y of [...(row.furiten?[]:w.ron),...w.tsumo])if(y!=='門前ツモ')names.add(y);
  }
  if(!names.size&&waits.some(w=>w.count&&w.tsumo.includes('門前ツモ')))names.add('門前ツモ');
  return {names:[...names],waits,plans:[]};
}

export function yakuGuide(s,row,rule='lab'){
  if(row.shanten===0)return tenpai(s,row,rule);
  const held=row.after,all=held.concat(row.publicOwn),removed=normalize(row.p);
  const groups=(s.hand.melds??[]).map(m=>meldParts(m).map(t=>normalize(t.p)).sort());
  const closed=(s.hand.melds??[]).every(m=>!/[+=-]/.test(m));
  const counts=new Map(),seen=knownTiles(s),plans=[];
  for(const p of held)counts.set(p,(counts.get(p)??0)+1);
  const n=p=>counts.get(p)??0,available=p=>4-(seen.get(p)??0);
  const add=(name,why,weight)=>plans.push({name,why,weight});
  const pairs=[...counts.values()].filter(v=>v>=2).length;
  const triples=[...counts.values()].filter(v=>v>=3).length;
  const values=new Set(['z5','z6','z7',valueTile(row.seatWind),valueTile(row.roundWind)]);
  const label=tileName(removed);
  for(const p of values){
    const done=n(p)>=3||groups.some(g=>g[0]===p);
    if(done||n(p)===2&&available(p)>0){
      const t=tileName(p);
      add('役牌 '+t,done?t+'の刻子・槓子で役を確保。':t+'の対子を残し、もう1枚引くかポンで役牌に。',done?11:7);
    }
  }
  if(!groups.length){
    const unique=new Set(held.filter(outer)).size;
    if(unique>=9)add('国士無双','一九字牌が'+unique+'種類。重複よりも新しい種類を優先。',12);
    if(pairs>=4&&triples<2)add('七対子','対子が'+pairs+'組。異なる7種類の対子を目指す。',pairs+3);
  }
  if(!row.openSequence&&pairs+groups.length>=4&&triples+groups.length>=1)
    add('対々和','刻子・槓子が'+(triples+groups.length)+'組。残る対子をポンやツモで刻子に。',7);
  const edges=all.filter(outer).length;
  if(edges<=2&&!row.publicOwn.some(outer))
    add('タンヤオ',outer(removed)?label+'を切って、2〜8の数牌に寄せる。':edges?'残る一九字牌'+edges+'枚を入れ替えて中張牌だけに。':'残した牌はすべて2〜8。鳴いても狙える。',edges===0?9:6);
  for(const suit of suits){
    const other=all.filter(p=>p[0]!==suit&&p[0]!=='z').length;
    const honors=all.filter(p=>p[0]==='z').length;
    if(other<=3&&all.length-other-honors>=7&&row.publicOwn.every(p=>p[0]===suit||p[0]==='z')){
      const color={m:'萬子',p:'筒子',s:'索子'}[suit];
      add(honors?'混一色':'清一色',color+(honors?'と字牌':'')+'に寄せる。ほかの色は残り'+other+'枚。',10-other);
    }
  }
  const run=(suit,start)=>[0,1,2].map(i=>suit+(start+i));
  // A called sequence only contributes as a whole, never as loose tiles.
  function pattern(name,runs){
    const matched=new Set(groups.map(g=>g.join()).filter(key=>runs.some(r=>r.join()===key)));
    if(groups.length-matched.size>1)return;
    const missing=runs.flatMap(r=>matched.has(r.join())?[]:r.filter(p=>!n(p)));
    if(missing.length>1||missing.some(p=>available(p)<=0))return;
    const shape=runs.map(r=>r.map(p=>p[1]).join('')+tileName(r[0]).slice(-1)).join('・');
    add(name,shape+(missing.length?'はあと'+tileName(missing[0])+'で揃う。':'の形を残せる。'),missing.length?8:10);
  }
  for(let i=1;i<=7;i++)pattern('三色同順',[...suits].map(suit=>run(suit,i)));
  for(const suit of suits)pattern('一気通貫',[1,4,7].map(i=>run(suit,i)));
  if(closed){
    for(const suit of suits)for(let i=1;i<=7;i++){
      const r=run(suit,i);
      if(r.every(p=>n(p)>=2))add('一盃口',tileName(r[0])+'からの同じ順子を2組残せる。',9);
    }
    const head=[...counts.keys()].some(p=>n(p)>=2&&!values.has(p));
    const twoSided=[...suits].some(suit=>[2,3,4,5,6,7].some(i=>n(suit+i)&&n(suit+(i+1))&&available(suit+(i-1))>0&&available(suit+(i+2))>0));
    if(!groups.length&&head&&twoSided&&!triples&&pairs<=3&&!held.some(p=>p[0]==='z'&&(values.has(p)||n(p)!==2)))
      add('平和','役牌以外の雀頭候補と両面形がある。門前で順子を揃え、両面待ちを残す。',6);
  }
  if(edges>=5&&edges<=10&&all.filter(p=>p[0]!=='z'&&/[456]/.test(p[1])).length<=1&&groups.every(g=>g.some(outer))&&all.some(p=>p[0]!=='z'&&/[2378]/.test(p[1]))){
    const honors=all.some(p=>p[0]==='z');
    add(honors?'チャンタ':'純チャン','123・789の順子を使い、全ての面子と雀頭に'+(honors?'一九字牌':'一九牌')+'を含める。',5);
  }
  if(!plans.length&&closed&&s.wall>=4&&s.seats[0].score>=1000)
    add('立直','まだ手役を絞らず、鳴かずに受け入れの広い聴牌を目指す。',1);
  const selected=plans.sort((a,b)=>b.weight-a.weight).filter((x,i,a)=>a.findIndex(y=>y.name===x.name)===i).slice(0,3);
  const broken=values.has(removed)&&n(removed)===1&&available(removed)>0?
    label+'の対子を崩すため、役牌のポンはできなくなります。':'';
  return {plans:selected,names:selected.map(x=>x.name),waits:[],broken};
}
