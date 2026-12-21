const fs=require('node:fs');
const files=fs.readdirSync('vendor/core').filter(x=>x.endsWith('.js')).sort();
fs.writeFileSync('vendor/core.js','/*! majiang-core: MIT, Satoshi Kobayashi. See licenses/majiang-core.MIT.txt */\n'+
'globalThis.Majiang=(()=>{const cache={}, modules={'+
files.map(x=>JSON.stringify(x.slice(0,-3))+':(module,exports,require)=>{\n'+fs.readFileSync('vendor/core/'+x,'utf8')+'\n}').join(',\n')+
'};function load(n){n=n.replace(/^\\.\\//,"");if(!cache[n]){const m=cache[n]={exports:{}};modules[n](m,m.exports,load)}return cache[n].exports}return load("index")})();\n');
