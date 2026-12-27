// Miai Mahjong by nanomena https://riichi.miai.moe/. The derived table
// of observed choices is distributed under licenses/Miai-Model-License.txt.
import {games,pair} from './a-cohort.mjs';
import {contrast} from '../a-evidence.js';
import {analyzeDiscards,knownTiles} from '../tile-analysis.js';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export function validate(rows){
  const table={};
  for(const [key,{train,validation,test}] of Object.entries(rows)){
    const positive=train.yes>train.n/2;
    const hits=r=>positive?r.yes:r.n-r.yes;
    // Wilson lower bound for distinct games, one observation per group per game.
    const ok=(r,min)=>{
      if(r.n<min)return false;
      const z=1.96,p=hits(r)/r.n,k=z*z/r.n;
      return (p+k/2-z*Math.sqrt((p*(1-p)+k/4)/r.n))/(1+k)>.5;
    };
    if(ok(train,40)&&ok(validation,10)&&ok(test,10))
      table[key]={positive,hits:hits(train),n:train.n};
  }
  return table;
}
function summarize(g){
  const groups={};let pairs=0;
  for(const f of g.frames){
    const list=pair(g,f);if(!list)continue;
    const s=f.snapshot,[a,b]=analyzeDiscards(s,list);
    if(!b)continue;
    pairs++;
    const c=contrast(s,a,b,knownTiles(s));
    if(c&&!Object.hasOwn(groups,c.key))groups[c.key]=c.positive;
  }
  return {groups,pairs,discards:g.frames.length};
}
export function build(out,dirs){
  if(!dirs.length)throw Error('Specify one or more directories containing game-a1-*.json.gz');
  mkdirSync(out,{recursive:true});
  const report={games:0,discards:0,pairs:0,splits:{train:0,validation:0,test:0},rows:{}};
  for(const {g,digest,split} of games(dirs)){
    const file=join(out,g.id+'.json');
    const cached=existsSync(file)?JSON.parse(readFileSync(file)):null;
    const row=cached?.digest===digest&&cached.version===1?cached:{digest,version:1,...summarize(g)};
    if(row!==cached){writeFileSync(file+'.tmp',JSON.stringify(row));renameSync(file+'.tmp',file);}
    report.games++;report.splits[split]++;report.discards+=row.discards;report.pairs+=row.pairs;
    for(const [key,yes] of Object.entries(row.groups)){
      const stats=report.rows[key]??={train:{n:0,yes:0},validation:{n:0,yes:0},test:{n:0,yes:0}};
      stats[split].n++;stats[split].yes+=Number(yes);
    }
  }
  if(!report.games)throw Error('No A-only south games');
  report.trends=validate(report.rows);
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));
  const header=readFileSync(new URL('../a-trends.js',import.meta.url),'utf8').split('export const trends=')[0];
  writeFileSync(join(out,'a-trends.js'),header+'export const trends='+JSON.stringify(report.trends,null,2)+';\n');
  return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {rows,trends,...summary}=build(process.argv[2],process.argv.slice(3));
  console.log({...summary,groups:Object.keys(rows).length,verified:Object.keys(trends).length});
}
