import { spatialFrames, backingFacesTop, worldTable, worldCamera, worldProject, TILE_WIDTH, TILE_LENGTH, TILE_THICKNESS, BACK_FRACTION, RIM_HALF } from './spatial-table.js?v=0.17.10';

// Optional live scene. This renderer receives only the already-public visual
// state; HTML remains responsible for the local player's input and labels.
const vertex=`
attribute vec3 position; attribute vec2 uv;
uniform vec2 viewport; uniform float focal, distance; uniform vec2 pitch;
varying vec2 v;
void main(){
  v=uv;
  float depth=distance-position.y*pitch.y-position.z*pitch.x;
  float y=position.y*pitch.x-position.z*pitch.y;
  float n=2.0,f=100.0;
  float clipZ=((f+n)*depth-2.0*f*n)/(f-n);
  gl_Position=vec4(2.0*position.x*focal/viewport.x,-2.0*y*focal/viewport.y,clipZ,depth);
}`;
const fragment=`
precision mediump float; varying vec2 v;
uniform vec3 tint; uniform int kind; uniform sampler2D art; uniform float opacity;
void main(){
  vec3 c=tint;
  if(kind==1){vec4 t=texture2D(art,v);c=mix(c,t.rgb,t.a);}
  else if(kind==2){c=mix(c,vec3(.93,.69,.23),1.0-smoothstep(.19,.205,v.y));}
  else if(kind==3){
    c*=1.15-.52*length(v-.5);
    float guide=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
    c+=.075*step(.11,guide)*(1.-step(.115,guide));
  }
  gl_FragColor=vec4(c,opacity);
}`;

const UV=[[0,0],[1,0],[1,1],[0,1]],idx=[0,1,2,0,2,3];
const yellow=[.95,.69,.22],ivory=[.98,.95,.865];
const cueRotation=[0,-Math.PI/2,Math.PI,Math.PI/2];
const rotate=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
let scene,scheduled=false,denied=false;
const resizeWatch=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;

function positionLabels(board,stage,view,world,w,h){
  const table=stage.querySelector('.table'),hub=table?.querySelector('.center-hub');
  const anchor=worldProject(0,0,.36,view,w,h);
  if(hub){
    const a=worldProject(-2.78,0,.36,view,w,h),b=worldProject(2.78,0,.36,view,w,h);
    const c=worldProject(0,-2.78,.36,view,w,h),d=worldProject(0,2.78,.36,view,w,h);
    table.style.setProperty('--hub-x',(anchor.x-table.offsetLeft)+'px');
    table.style.setProperty('--hub-y',(anchor.y-table.offsetTop)+'px');
    table.style.setProperty('--hub-width',Math.max(72,b.x-a.x)+'px');
    table.style.setProperty('--hub-height',Math.max(69,d.y-c.y)+'px');
  }
  const rotated=document.documentElement.dataset.rotated==='true',rect=stage.getBoundingClientRect();
  for(let seat=1;seat<4;seat++){
    const label=table?.querySelector('.table-seat-'+seat+' .seat-declaration'),rack=world.racks[seat];
    if(!label||!rack)continue;
    const at=worldProject(rack.x,rack.y,rack.z,view,w,h);
    const sx=rotated?rect.right-at.y:rect.left+at.x,sy=rotated?rect.top+at.x:rect.top+at.y;
    label.style.translate='';
    const box=label.getBoundingClientRect();
    const fit=(center,span,lo,hi)=>Math.min(hi-span/2,Math.max(lo+span/2,center));
    const dx=fit(sx,box.width,rect.left+3,rect.right-3)-(box.left+box.width/2);
    const dy=fit(sy,box.height,rect.top+3,rect.bottom-3)-(box.top+box.height/2);
    const [lx,ly]=rotate(rotated?dy:dx,rotated?-dx:dy,-cueRotation[seat]);
    label.style.translate=lx+'px '+ly+'px';
  }
}

function setup(){
  const canvas=document.createElement('canvas');canvas.className='table-webgl';canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true});
  if(!g)throw Error('WebGL unavailable');
  function shader(type,source){
    const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));
    return s;
  }
  const program=g.createProgram(),vs=shader(g.VERTEX_SHADER,vertex),fs=shader(g.FRAGMENT_SHADER,fragment);
  g.attachShader(program,vs);g.attachShader(program,fs);g.linkProgram(program);
  if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
  g.deleteShader(vs);g.deleteShader(fs);g.useProgram(program);
  const buffer=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buffer);
  for(const [name,n,offset] of [['position',3,0],['uv',2,12]]){
    const at=g.getAttribLocation(program,name);g.enableVertexAttribArray(at);
    g.vertexAttribPointer(at,n,g.FLOAT,false,20,offset);
  }
  const u=Object.fromEntries(['viewport','focal','distance','pitch','tint','kind','opacity','art'].map(n=>[n,g.getUniformLocation(program,n)]));
  g.uniform1i(u.art,0);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
  g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
  const values=new Float32Array(30);
  const raster=document.createElement('canvas');raster.width=150;raster.height=Math.round(raster.width*TILE_LENGTH/TILE_WIDTH);
  const ctx=raster.getContext('2d'), textures=new Map();
  const blank=texture();
  function texture(source){
    const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);
    if(source)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,source);
    else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
    for(const [name,value] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],
      [g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,name,value);
    return t;
  }
  function glyph(path){
    if(!path||!ctx)return null;
    if(textures.has(path))return textures.get(path);
    textures.set(path,null);
    const img=new Image();
    img.onload=()=>{
      if(g.isContextLost())return;
      try{
        const iw=img.naturalWidth,ih=img.naturalHeight;
        if(!iw||!ih)return;
        const aw=raster.width,ah=raster.height;
        const scale=Math.min(aw*.89/iw,ah*.90/ih),w=iw*scale,h=ih*scale;
        ctx.clearRect(0,0,aw,ah);ctx.drawImage(img,(aw-w)/2,(ah-h)/2,w,h);
        textures.set(path,texture(raster));queue();
      }catch{}
    };
    img.onerror=()=>textures.delete(path);
    img.src=path;
    return null;
  }
  function quad(points,color,kind=0,tex=blank,opacity=1){
    let n=0;
    for(const i of idx){values.set(points[i],n);values.set(UV[i],n+3);n+=5;}
    g.bufferData(g.ARRAY_BUFFER,values,g.DYNAMIC_DRAW);g.bindTexture(g.TEXTURE_2D,tex);
    g.uniform3fv(u.tint,color);g.uniform1i(u.kind,kind);g.uniform1f(u.opacity,opacity);g.drawArrays(g.TRIANGLES,0,6);
  }
  function deck(x,y,z,w,h){
    return [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([a,b])=>[a+x,b+y,z]);
  }
  function cuboid(map,w,h,z0,z1,color,{art,pattern=0,opacity=1,sideLight=1,shade=[.78,.91,.69,.88]}={}){
    const points=deck(0,0,0,w,h);
    const top=points.map(([x,y])=>map(x,y,z1)),base=points.map(([x,y])=>map(x,y,z0));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad([top[i],top[j],base[j],base[i]],color.map(x=>x*shade[i]*sideLight),0,blank,opacity);
    }
    quad(base,color.map(x=>x*.72),0,blank,opacity);
    quad(top,color,art?1:pattern,art??blank,opacity);
  }
  function piece(p){
    // Standing racks turn around their own horizontal axis before seat rotation.
    const transform=(x,y,z)=>{
      const across=p.standing?z-TILE_THICKNESS*.5:y;
      const height=p.standing?TILE_LENGTH*.5-y:z;
      const [dx,dy]=rotate(x,across,p.angle);
      return [p.x+dx,p.y+dy,height];
    };
    if(p.type==='stick'){
      cuboid(transform,2.5,.18,.01,.12,[.95,.90,.78]);return;
    }
    const a=TILE_THICKNESS*BACK_FRACTION;
    const fade=p.called ? .47 : 1, art=glyph(p.art);
    const normal=p.angle;
    const shade=[0,1,2,3].map(i=>.79+.16*Math.cos(normal+i*Math.PI/2-.85));
    const options={opacity:fade,shade};
    // Yellow backing is always one fifth of the thickness, like a real tile.
    if(backingFacesTop(p)){
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,0,TILE_THICKNESS-a,ivory,options);
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,TILE_THICKNESS-a,TILE_THICKNESS,yellow,options);
    }else{
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,0,a,yellow,options);
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,a,TILE_THICKNESS,ivory,{...options,art});
      if(p.latest&&!p.called){
        const edge=.085,x=(TILE_WIDTH-edge)/2,y=(TILE_LENGTH-edge)/2;
        for(const [cx,cy,w,h] of [[0,-y,TILE_WIDTH,edge],[0,y,TILE_WIDTH,edge],
          [-x,0,edge,TILE_LENGTH-edge*2],[x,0,edge,TILE_LENGTH-edge*2]]){
          quad(deck(cx,cy,TILE_THICKNESS+.002,w,h).map(coords=>transform(...coords)),[1,.77,.016]);
        }
      }
    }
  }
  function frame(board,stage,data){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const now=performance.now(),world=worldTable(data,now),view=worldCamera(w,h);
    if(data.seats.some(s=>s.rack.some(t=>t.gap&&Number.isFinite(t.slidesAt)&&now>=t.slidesAt&&now<t.expiresAt)))queue();
    const dpr=Math.min(devicePixelRatio||1,1.65),wp=Math.round(w*dpr),hp=Math.round(h*dpr);
    if(canvas.width!==wp||canvas.height!==hp){canvas.width=wp;canvas.height=hp;}
    g.viewport(0,0,wp,hp);g.uniform2f(u.viewport,w,h);
    g.uniform1f(u.focal,view.focal);g.uniform1f(u.distance,view.distance);g.uniform2f(u.pitch,view.cos,view.sin);
    g.clearColor(.034,.092,.061,1);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    quad(deck(0,0,-.045,RIM_HALF*2,RIM_HALF*2),[.18,.47,.31],3);
    for(let n=0;n<4;n++){
      const yaw=n*Math.PI/2;
      const rail=(x,y,z)=>[...rotate(x,y-RIM_HALF,yaw),z];
      cuboid(rail,RIM_HALF*2+1.2,1.25,-.42,.55,[.31,.205,.133],{shade:[.60,.82,.64,.92]});
    }
    cuboid((x,y,z)=>[x,y,z],5.55,5.55,.01,.25,[.086,.195,.162],{shade:[.81,1,.67,.92]});
    g.depthMask(false);
    for(const p of world.pieces){
      if(p.type!=='stick')quad(deck(p.x+.16,p.y+.15,.006,1.12,p.standing ? .85 : 1.37),[.038,.10,.059],0,blank,.28);
      if(p.glow&&!p.called)quad(deck(p.x,p.y,.017,p.side?1.53:1.16,p.side?1.16:1.53),[.95,.72,.24],0,blank,.88);
    }
    g.depthMask(true);
    for(const p of world.pieces.filter(p=>!p.called))piece(p);
    g.depthMask(false);
    for(const p of world.pieces.filter(p=>p.called))piece(p);
    g.depthMask(true);
    positionLabels(board,stage,view,world,w,h);
  }
  canvas.addEventListener('webglcontextlost',fail);
  return {canvas,frame,board:null,stage:null};
}
function detach(){
  if(!scene?.board)return;
  const {board,stage,canvas}=scene;
  resizeWatch?.unobserve(stage);delete board.dataset.webgl;
  const table=stage.querySelector('.table');
  for(const k of ['--hub-x','--hub-y','--hub-width','--hub-height'])table?.style.removeProperty(k);
  stage.querySelectorAll('.seat-declaration').forEach(el=>{el.style.translate='';});
  canvas.remove();scene.board=null;scene.stage=null;
}
function fail(){denied=true;detach();scene=null;}
function draw(){
  scheduled=false;
  if(denied)return;
  const active=document.documentElement.dataset.tilt==='on';
  const host=active?[...document.querySelectorAll('.board')].find(el=>spatialFrames.has(el)&&el.getBoundingClientRect().width>0):null;
  const stage=host?.querySelector(':scope > .stage');
  if(!stage){detach();return;}
  try{
    scene??=setup();
    if(scene.stage!==stage){
      detach();scene.board=host;scene.stage=stage;stage.prepend(scene.canvas);
      host.dataset.webgl='on';resizeWatch?.observe(stage);
    }
    scene.frame(host,stage,spatialFrames.get(host));
  }catch{fail();}
}
function queue(){if(!scheduled&&!denied){scheduled=true;requestAnimationFrame(draw);}}
new MutationObserver(queue).observe(document.documentElement,{subtree:true,childList:true,attributes:true,
  attributeFilter:['hidden','class','data-tilt','data-layout','data-screen','data-rotated']});
addEventListener('resize',queue);
queue();
