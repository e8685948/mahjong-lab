import { doraIndicators, doraForTile, doraDisplayPairs } from './dora-tile.js?v=0.58.3';
import { BAD_RELATIVE_CUTOFF } from './review-metrics.js?v=0.14.0';

const discard=/^[dr](?:[mps]\d|z[1-7])_?$/;
const norm=k=>k.replace(/_$/,'');
const rate=(x,n)=>n?Math.round(100*x/n)+'%':'—';

export function drillReport({moments,grades,advice,replayLegalDiscards}){
  const groups=['全打牌','序盤（1〜6巡）','中盤（7〜12巡）','終盤（13巡〜）','対立直','自分が親','自分が子']
    .map(label=>({label,count:0,matches:0,scored:0,bad:0,questions:[]}));
  for(const [i,g] of grades){
    const frame=moments[i],s=frame?.snapshot;
    if(!discard.test(frame?.key)||!s?.hand?.tiles||s.seats?.length!==4)continue;
    const me=s.seats[0],turn=me.river.length+1;
    const indices=[0,turn<=6?1:turn<=12?2:3,me.wind==='東'?5:6];
    if(s.seats.slice(1).some(p=>p.riichi))indices.push(4);
    let question;
    if(g.bad){
      const rows=advice(i).filter(a=>Number.isFinite(a.prob)&&a.prob>=0&&a.prob<=1);
      const best=Math.max(...rows.map(a=>a.prob));
      const legal=new Set(replayLegalDiscards(frame).map(norm));
      const available=k=>discard.test(k)&&legal.has(norm(k).slice(1));
      const top=[...new Set(rows.filter(a=>a.prob===best&&available(a.key)).map(a=>norm(a.key)))];
      // Only expose declaration tiles recorded as legal actions, never guess from the hand.
      const reach=new Set([...rows.map(a=>a.key),frame.key].filter(k=>available(k)&&k[0]==='r').map(k=>norm(k).slice(1)));
      if(top.length&&available(frame.key)&&best>0)
        question={i,s,legal,reach,top,best,played:norm(frame.key),turn};
    }
    for(const n of indices){
      const group=groups[n];
      group.count++;
      if(g.match)group.matches++;
      if(g.points!=null)group.scored++;
      if(g.bad)group.bad++;
      if(question)group.questions.push(question);
    }
  }
  return groups;
}

export function openDrill(options){
  const {model,tile,tileName,meldParts,create,reviewAt}=options;
  const groups=drillReport(options);
  const dialog=create('dialog','drill');
  dialog.setAttribute('aria-label','悪手ドリル・場面別レポート');
  const btn=(label,run,cls='')=>{
    const b=create('button',cls,label);b.type='button';b.onclick=run;return b;
  };
  const line=(...items)=>{const el=create('div','dr-line');el.append(...items);return el;};
  const title=create('strong'),body=create('div');
  dialog.append(line(title,btn('閉じる',()=>dialog.close())),body);
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  function page(name){
    title.textContent=name;
    body.replaceChildren();
    dialog.scrollTop=0;
  }
  function report(){
    page('場面別レポート');
    body.append(create('p','',model+' ｜ 選択中の対局・視点'));
    if(!groups[0].count){
      body.append(create('p','','採点済みの打牌がありません。Miaiで解析してから開いてください。'));return;
    }
    const table=create('table');
    const header=create('tr');
    for(const label of ['場面','打牌','一致度','悪手率','ドリル'])header.append(create('th','',label));
    table.append(header);
    for(const g of groups){
      const tr=create('tr');
      for(const value of [g.label,g.count,rate(g.matches,g.count),rate(g.bad,g.scored)])tr.append(create('td','',value));
      const cell=create('td');
      if(g.questions.length)cell.append(btn(g.questions.length+'問',()=>start(g.questions),'primary'));
      else cell.textContent='—';
      tr.append(cell);table.append(tr);
    }
    body.append(table,create('p','dr-note','問題数を押して解き直し。巡目は自分の河の枚数＋1。対立直・親子は巡目別と重複します。'),
      create('p','dr-note','悪手は選択率が第1候補の'+Math.round(BAD_RELATIVE_CUTOFF*100)+'%未満の打牌（候補外を含む）。選択率を返すAIのみ採点し、第1候補を打牌で再現できる手だけ出題します。'));
  }
  function start(queue){
    let pos=0;
    const missed=[];
    function show(){
      if(pos===queue.length){
        page('今回の結果');
        body.append(create('h3','',queue.length+'問中 '+(queue.length-missed.length)+'問が第1候補と一致'));
        if(missed.length)body.append(btn('不一致の'+missed.length+'問をもう一度',()=>start(missed),'primary'));
        body.append(btn('レポートへ',report));return;
      }
      const {s,i,turn,top,legal,reach,best,played}=queue[pos];
      page('悪手ドリル　'+(pos+1)+' / '+queue.length);
      const dora=doraIndicators(s.dora);
      const face=p=>tile(p,{dora:doraForTile(p,dora)});
      const info=line(create('b','',s.round+' '+(s.honba??0)+'本場・'+turn+'巡目'),btn('一覧へ',report));
      const indicators=line(create('span','','残り'+s.wall+'枚　供託'+(s.sticks??0)+'本'),...doraDisplayPairs(s.dora).map(({indicator,dora:actual})=>{const pair=create('span','dr-dora-pair');pair.append(create('span','','ドラ表示牌'),tile(indicator),create('span','','→ ドラ'),tile(actual));return pair}));indicators.classList.add('dr-dora-line');
      const grid=create('div','dr-grid');
      for(const [j,seat] of s.seats.entries()){
        const box=create('section'),river=create('div','dr-river');
        box.append(create('b','',(j===0?'自分・':'')+seat.wind+' '+seat.score+(seat.riichi?' 立直':'')));
        for(const p of seat.river){
          const t=face(p);
          if(p.includes('*'))t.classList.add('dr-reach');
          if(/[-+=]/.test(p))t.classList.add('dr-called');
          river.append(t);
        }
        box.append(river);
        for(const m of seat.melds??[])box.append(create('small','',meldParts(m).map(x=>tileName(x.p)).join('')+' '));
        grid.append(box);
      }
      const hand=create('div','dr-hand'),result=create('div','dr-result');
      result.setAttribute('aria-live','polite');
      const action=k=>(k[0]==='r'?'立直・':'打 ')+tileName(k.slice(1));
      let selected=null,answered=false;
      function answer(key){
        if(answered)return;
        answered=true;
        const hit=top.includes(key);
        if(!hit)missed.push(queue[pos]);
        for(const b of hand.children)b.disabled=true;
        result.replaceChildren(create('strong','',hit?'第1候補と一致':'第1候補と異なります'),
          create('p','','回答 '+action(key)+' ／ 実戦 '+action(played)),
          create('p','',model+' 第1候補 '+top.map(action).join('・')+'（選択率 '+(best*100).toFixed(1)+'%）'),
          line(btn('牌譜で詳しく見る',()=>{dialog.close();reviewAt(i);}),btn(pos+1===queue.length?'結果へ':'次の問題',()=>{pos++;show();},'primary')));
        result.scrollIntoView({block:'nearest'});
      }
      const tiles=[...s.hand.tiles];
      if(s.hand.draw)tiles.push(s.hand.draw);
      for(const [n,p] of tiles.entries()){
        const t=tile(p,{dora:doraForTile(p,dora),click:()=>{
          if(answered)return;
          selected?.classList.remove('dr-selected');
          selected=t;t.classList.add('dr-selected');
          result.replaceChildren(btn('打 '+tileName(p)+' で回答',()=>answer('d'+p),'primary'));
          if(reach.has(p))result.append(btn('立直・'+tileName(p),()=>answer('r'+p)));
          result.scrollIntoView({block:'nearest'});
        }});
        if(n===s.hand.tiles.length)t.classList.add('dr-draw');
        t.disabled=!legal.has(p);hand.append(t);
      }
      result.textContent='何を切る？　牌を選んで回答してください。';
      body.append(info,indicators,grid,hand,result,create('small','dr-note','赤線は立直宣言牌、薄い牌は鳴かれた牌。立直は記録で確認できる候補のみ選べます。'));
    }
    show();
  }
  report();dialog.showModal();
}
