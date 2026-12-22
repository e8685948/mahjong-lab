// One fetch per face, including the three red fives. Keep the decoded SVG
// and its local URL alive across board replacements and renderer switches.
const paths=new Map(),faces=new Map();
function register(code,file,label){
  const path='assets/tiles/'+file+'.svg';
  paths.set(code,path);
  faces.set(path,{label});
}
for(const [suit,file,unit] of [['m','Man','萬'],['p','Pin','筒'],['s','Sou','索']]){
  for(let n=0;n<=9;n++)register(suit+n,file+(n||'5-Dora'),(n||'赤5')+unit);
}
['Ton','Nan','Shaa','Pei','Haku','Hatsu','Chun'].forEach((name,i)=>register('z'+(i+1),name,'東南西北白發中'[i]));
export const tileArt=p=>typeof p==='string'?paths.get(p.slice(0,2))??null:null;
export const tileSource=path=>faces.get(path)?.image;

function placeholder(face){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><text x="150" y="244" text-anchor="middle" font-size="'+(face.label.length===3?93:134)+'" font-weight="bold" fill="#182634">'+face.label+'</text></svg>';
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
async function decode(url){
  const image=new Image();
  image.decoding='sync';
  const loaded=new Promise((resolve,reject)=>{
    image.onload=resolve;image.onerror=reject;
  });
  image.src=url;
  await loaded;
  image.onload=image.onerror=null;
  if(image.decode)await image.decode().catch(()=>{});
  if(!image.naturalWidth)throw Error('Invalid tile image');
  return image;
}
async function load(path,face){
  try{
    const response=await fetch(path);
    if(!response.ok)throw Error('Tile unavailable');
    const blob=new Blob([await response.blob()],{type:'image/svg+xml'});
    face.image=await decode(URL.createObjectURL(blob));
  }catch{
    // A missing asset must never look like the white dragon.
    face.image=await decode(placeholder(face));
  }
}
export const tilesReady=Promise.all([...faces].map(([path,face])=>{
  face.ready=load(path,face).catch(()=>{});
  return face.ready;
})).then(()=>[...faces.values()].every(face=>face.image));

export function tileImage(path,alt=''){
  const face=faces.get(path),img=new Image();
  img.alt=alt;img.draggable=false;img.decoding='sync';
  if(!face)return img;
  if(face.image)img.src=face.image.src;
  else{
    img.src=placeholder(face);
    face.ready.then(()=>{if(face.image)img.src=face.image.src;});
  }
  return img;
}
