/* Build a bounded collection of public-information questions from completed
 * private Miai A self-play records. No hidden hands, paipu, or raw policy rows.
 * Miai Mahjong by nanomena https://riichi.miai.moe/
 */
import {games,pair} from './a-cohort.mjs';
import {analyzeDiscards,adviceSummary} from '../tile-analysis.js';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
const output=resolve(process.env.QUIZ_OUTPUT??'research-input/mahjong-lab-reason-questions.json');
if(output.startsWith(resolve('.')+'/')&&!output.startsWith(resolve('research-input')+'/'))throw Error('Use a private output outside tracked paths.');
mkdirSync(dirname(output),{recursive:true});
const previous=(()=>{try{return JSON.parse(readFileSync(output,'utf8')).cases}catch{return []}})();
const ids=new Set(previous.map(c=>c.id)),cases=[...previous],max=Number(process.env.QUIZ_NEW_LIMIT??24);
const norm=p=>p?.slice(0,2);
const examples=new Map();
const featured=[],additions=[];
for(const {g,split} of games(process.argv.slice(2))){
 if(split!=='train')continue; // Do not use held-out validation/test matches to formulate hypotheses.
 let found=0;
 for(const [i,f] of g.frames.entries()){
 const id=g.id+':'+i,forcedAlt=examples.get(id);
 if(ids.has(id)||(!forcedAlt&&(found>=2||additions.length>=max)))continue;
 if(f.forced||!f.key.startsWith('d')||!f.snapshot.hand.draw||f.snapshot.hand.melds.length||f.snapshot.seats[0].riichi)continue;
 const choices=pair(g,f); if(!choices)continue;
 const s=f.snapshot,rows=analyzeDiscards(s,f.discards.map(p=>({key:'d'+p})));
 const actual=rows.find(r=>r.key===f.key);if(!actual)continue;
 const alternative=forcedAlt?rows.find(r=>r.key===forcedAlt):rows.find(r=>r.key===choices[1].key);
 if(!alternative||actual.p===alternative.p)continue;
 const summary=adviceSummary(s,choices,analyzeDiscards(s,choices),{focused:true,model:'miai-A',legalDiscards:f.discards,rule:'lab',format:'south'});
 if(!forcedAlt&&(!summary?.unresolved||actual.shanten>3||choices[0].prob<.4))continue;
 const publicSnapshot={round:s.round,honba:s.honba,sticks:s.sticks,wall:s.wall,dora:s.dora,hand:{tiles:s.hand.tiles,draw:s.hand.draw,melds:s.hand.melds},seats:s.seats.map(x=>({wind:x.wind,score:x.score,river:x.river,melds:x.melds,riichi:x.riichi}))};
 const brief=r=>({key:r.key,shanten:r.shanten,total:r.total,tiles:r.tiles,safeAgainst:r.safeAgainst});
 const selected=brief(actual);selected.prob=choices[0].prob;
 const other=brief(alternative);if(choices[1].key===other.key)other.prob=choices[1].prob;
 const c={id,model:'miai-A',format:'south',snapshot:publicSnapshot,selected,alternative:other,legal:f.discards.map(p=>'d'+p),unresolved:!!summary?.unresolved};
 (forcedAlt?featured:additions).push(c);ids.add(id);found++;
 }
 if(additions.length>=max&&examples.size<=featured.length)break;
}
featured.sort((a,b)=>(a.id.endsWith(':226')?-1:1)-(b.id.endsWith(':226')?-1:1));
cases.push(...featured,...additions.slice(0,max));
writeFileSync(output,JSON.stringify({version:1,source:'Miai Mahjong by nanomena',cases})+'\n');
console.log('cases',cases.length,'new',featured.length+additions.slice(0,max).length);
