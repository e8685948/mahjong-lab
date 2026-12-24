import {learnHistory,placementInput,pushAdvice} from './placement.js?v=0.53.0';
import {simulationInput} from './simulation.js?v=0.53.0';
import {tileName} from './game-adapter.js?v=0.41.0';

const label=o=>(o.reach?'立直・':'')+'打'+tileName(o.p);
const percent=x=>(100*x).toFixed(1)+'%';
const points=x=>x==null?'—':Math.round(x).toLocaleString('ja-JP')+'点';
function node(tag,text){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  return el;
}

export function simulationReason(options,results){
  const [a,b]=results;
  if(!b)return '';
  const diff=a.net-b.net,win=a.win-b.win,loss=a.loss-b.loss;
  const facts=[];
  if(Math.abs(win)>=.03)facts.push('和了率が'+(win>0?'高い':'低い'));
  if(Math.abs(loss)>=.03)facts.push('放銃率が'+(loss>0?'高い':'低い'));
  const close=Math.abs(diff)<=2*a.error;
  if(!facts.length&&close)return '今回の試行では、最初の2候補の局収支に明確な差は出ませんでした。';
  if(!close)facts.push('平均局収支が'+points(Math.abs(diff))+(diff>0?'高い':'低い'));
  return label(options[0])+'は'+label(options[1])+'に比べて、'+facts.join('・')+'。'+(close?'局収支の差は不明確です。':'');
}

export function simulationPanel(detail,s,rows,rule,played,context={},history=[],defense){
  const input=simulationInput(s,rows,rule);
  if(!input)return;
  const trials=256,panel=node('details'),body=node('div');
  panel.className='decision-more future-panel simulation';
  panel.append(node('summary',defense?'順位・押し引き試算':'順位・局収支の試算'),body);
  detail.append(panel);
  let worker,observer,complete=false;
  function stop(){
    worker?.terminate();worker=null;
    observer?.disconnect();
  }
  function fail(){
    stop();body.replaceChildren(node('p','試算できませんでした。開き直すと再試行できます。'));
  }
  panel.ontoggle=()=>{
    if(!panel.open||!panel.isConnected){stop();return;}
    if(complete||worker)return;
    const busy=node('p','仮想対局を準備中…');
    body.replaceChildren(busy);
    try{
      const profile=learnHistory(history,{id:context?.id,format:context?.format,rule});
      input.placement=placementInput(s,context?.format,profile);
      worker=new Worker(new URL('./simulation-worker.js?v=0.53.0',import.meta.url),{type:'module'});
      observer=new MutationObserver(()=>{if(!panel.isConnected)stop();});
      observer.observe(document.body,{childList:true,subtree:true});
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        if(data.failed)return fail();
        if(data.n){busy.textContent='仮想対局 '+data.n+' / '+trials+' 回';return;}
        stop();complete=true;
        const {options}=input,results=data.results;
        body.replaceChildren(node('p','各'+trials+'回・以降は鳴きなし、追加立直なし、頭ハネ'));
        const learned=input.placement?.hands.length>0;
        if(learned)body.append(node('p','終局予測に保存牌譜 '+profile.matches+'戦・'+profile.hands.length+'局を使用'));
        const labels=options.map(o=>({label:label(o)}));
        const decision=pushAdvice(labels,results,defense?.targets,profile);
        if(decision){
          const facts=node('ul');facts.className='advice-details';
          for(const fact of decision.split('。').filter(Boolean))facts.append(node('li',fact));
          body.append(facts);
        }
        results.forEach((r,i)=>{
          const o=options[i],actual=played?.replace(/_$/,'')===(o.reach?'r':'d')+o.p;
          const card=node('section');
          card.append(node('strong',label(o)+(i===0?'　推奨':'')+(actual?'　実打':'')));
          if(r.rank!=null)card.append(node('p',(learned?'予測最終順位 ':'局終了時の平均順位 ')+r.rank.toFixed(2)+'位'));
          const grid=node('dl');
          for(const [key,value] of [['和了率',percent(r.win)],['放銃率',percent(r.loss)],['和了時平均打点',points(r.average)],['平均局収支',(Math.round(r.net)>0?'+':'')+points(r.net)]]){
            const cell=node('div');cell.append(node('dt',key),node('dd',value));grid.append(cell);
          }
          card.append(grid);body.append(card);
        });
        const why=simulationReason(options,results);
        if(why&&!decision){
          const list=node('ul');list.className='advice-details';list.append(node('li',why));body.append(list);
        }
      };
      worker.postMessage({input,trials});
    }catch{fail();}
  };
}
