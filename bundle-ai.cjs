const fs=require('node:fs');
const names=['player','suanpai'];
const sources=names.map(name=>JSON.stringify(name)+':(module,exports,require)=>{\n'+fs.readFileSync('vendor/ai/'+name+'.js','utf8')+'\n}').join(',\n');
const output='/*! @kobalab/majiang-ai 1.3.0: MIT, Satoshi Kobayashi. See licenses/majiang-ai.MIT.txt */\n'+
  'globalThis.DennoPlayer=(()=>{const cache={},modules={'+sources+'};'+
  'function load(n){if(n==="@kobalab/majiang-core")return globalThis.Majiang;n=n.replace(/^\\.\\//,"");'+
  'if(!cache[n]){const m=cache[n]={exports:{}};modules[n](m,m.exports,load)}return cache[n].exports}return load("player")})();\n';
fs.writeFileSync('vendor/ai.js',output);
