import {advanceRack} from './discard-motion.js?v=0.31.2';
import {tileSource,tilesReady} from './tile-art.js?v=0.29.0';
import { spatialFrames, backingFacesTop, worldTable, worldCamera, worldProject, TILE_WIDTH, TILE_LENGTH, TILE_THICKNESS, BACK_FRACTION, RIM_HALF, HUB_HALF, PORTRAIT_HUB, HUB_TOP } from './spatial-table.js?v=0.35.0';

// Optional live scene. This renderer receives only the already-public visual
// state; HTML remains responsible for the local player's input and labels.
const vertex=`
attribute vec3 position; attribute vec2 uv;
uniform vec2 viewport; uniform float focal, distance, rise; uniform vec2 pitch;
varying vec2 v;
void main(){
  v=uv;
  float depth=distance-position.y*pitch.y-position.z*pitch.x;
  float y=position.y*pitch.x-position.z*pitch.y+rise;
  float n=2.0,f=100.0;
  float clipZ=((f+n)*depth-2.0*f*n)/(f-n);
  gl_Position=vec4(2.0*position.x*focal/viewport.x,-2.0*y*focal/viewport.y,clipZ,depth);
}`;
const fragment=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform vec3 tint; uniform int kind; uniform sampler2D art; uniform float opacity;
void main(){
  vec3 c=tint;
  if(kind==1||kind==6||kind==7){
    vec4 t=texture2D(art,v,-0.35);c=mix(c,t.rgb,t.a);
    if(kind==6&&v.x+v.y*1.36<.36)c=vec3(.96,.31,.025);
    if(kind==7){
      c=mix(c,vec3(.15,.66,.92),.17);
      if(v.y<.115&&abs(v.x-.5)<.29)c=vec3(.0,.44,.72);
    }
  }
  else if(kind==2){c=mix(c,vec3(.93,.69,.23),1.0-smoothstep(.19,.205,v.y));}
  else if(kind==3){
    vec2 d=v-.5;
    c*=1.38-1.03*length(d);
    // Repeating scalloped arcs woven into the felt.
    vec2 wave=v*13.;
    vec2 cell=vec2(fract(wave.x+.5*mod(floor(wave.y),2.))-.5,fract(wave.y)-.87);
    float arc=abs(fract(length(cell)*6.)-.5);
    c+=vec3(.014,.024,.028)*(1.-smoothstep(.03,.21,arc))*smoothstep(.22,.45,length(d));
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    c+=.019*(grain-.5);
    float guide=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
    c+=.032*(1.-smoothstep(.0006,.0018,abs(guide-.14)));
  }
  float alpha=opacity;
  if(kind==4) alpha*=1.0-smoothstep(.20,.51,length(v-.5));
  if(kind==5) c*=1.08-.25*v.y;
  gl_FragColor=vec4(c,alpha);
}`;

const UV=[[0,0],[1,0],[1,1],[0,1]];
const yellow=[.85,.58,.26],ivory=[.99,.97,.919];
const cueRotation=[0,-Math.PI/2,Math.PI,Math.PI/2];
const rotate=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
let scene,scheduled=false,denied=false;
const resizeWatch=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;

function positionLabels(board,stage,view,world,w,h,hubHalf){
  const table=stage.querySelector('.table'),hub=table?.querySelector('.center-hub');
  const rotated=document.documentElement.dataset.rotated==='true',rect=stage.getBoundingClientRect();
  if(hub){
    // Position against the table's padding box, retaining fractional CSS pixels.
    const canvas=stage.querySelector('.table-webgl').getBoundingClientRect();
    const box=table.getBoundingClientRect();
    const sx=(rotated?canvas.height:canvas.width)/w,sy=(rotated?canvas.width:canvas.height)/h;
    const x=(rotated?canvas.top-box.top:canvas.left-box.left)-table.clientLeft;
    const y=(rotated?box.right-canvas.right:canvas.top-box.top)-table.clientTop;
    // Fit both vertical nameplates inside the narrower, far end of their span.
    const edge=document.documentElement.dataset.layout==='wide'?-hubHalf*.6:0;
    const a=worldProject(-hubHalf,edge,HUB_TOP,view,w,h),b=worldProject(hubHalf,edge,HUB_TOP,view,w,h);
    const c=worldProject(0,-hubHalf,HUB_TOP,view,w,h),d=worldProject(0,hubHalf,HUB_TOP,view,w,h);
    table.style.setProperty('--hub-x',(x+w*sx/2)+'px');
    table.style.setProperty('--hub-y',(y+(c.y+d.y)*sy/2)+'px');
    table.style.setProperty('--hub-width',((b.x-a.x)*sx)+'px');
    table.style.setProperty('--hub-height',((d.y-c.y)*sy)+'px');
  }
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
  const u=Object.fromEntries(['viewport','focal','distance','rise','pitch','tint','kind','opacity','art'].map(n=>[n,g.getUniformLocation(program,n)]));
  g.uniform1i(u.art,0);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
  g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
  const values=new Float32Array(30);
  // WebGL 1 requires power-of-two sides for a complete mip pyramid.
  // The physical tile's aspect ratio is restored by the projected face.
  const raster=document.createElement('canvas');raster.width=raster.height=256;
  const af=g.getExtension('EXT_texture_filter_anisotropic')||g.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const samples=af?Math.min(4,g.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  const maxSide=Math.min(4096,g.getParameter(g.MAX_RENDERBUFFER_SIZE),...g.getParameter(g.MAX_VIEWPORT_DIMS));
  const ctx=raster.getContext('2d'), textures=new Map();
  const blank=texture();
  function texture(source){
    const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);
    if(source)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,source);
    else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
    for(const [name,value] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],
      [g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,name,value);
    if(source){
      g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
      if(af)g.texParameterf(g.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,samples);
    }
    return t;
  }
  function glyph(path){
    if(!path)return null;
    if(textures.has(path))return textures.get(path);
    // The first frame containing a face must also contain its artwork.
    const img=tileSource(path);
    const iw=img.naturalWidth,ih=img.naturalHeight;
    const aw=raster.width,ah=aw*TILE_LENGTH/TILE_WIDTH;
    const scale=Math.min(aw*.97/iw,ah*.97/ih),w=iw*scale,h=ih*scale;
    // Composite before filtering so transparent pixels never bleed black.
    ctx.setTransform(1,0,0,raster.height/ah,0,0);
    ctx.fillStyle='#fcf7ea';ctx.fillRect(0,0,aw,ah);
    ctx.drawImage(img,(aw-w)/2,(ah-h)/2,w,h);
    const tex=texture(raster);
    textures.set(path,tex);
    return tex;
  }
  function polygon(points,uv,color,kind=0,tex=blank,opacity=1){
    const count=(points.length-2)*3, out=count===6?values:new Float32Array(count*5);
    let n=0;
    for(let i=1;i<points.length-1;i++)for(const j of [0,i,i+1]){
      out.set(points[j],n);out.set(uv[j],n+3);n+=5;
    }
    g.bufferData(g.ARRAY_BUFFER,out,g.DYNAMIC_DRAW);g.bindTexture(g.TEXTURE_2D,tex);
    g.uniform3fv(u.tint,color);g.uniform1i(u.kind,kind);g.uniform1f(u.opacity,opacity);g.drawArrays(g.TRIANGLES,0,count);
  }
  const quad=(points,color,kind,tex,opacity)=>polygon(points,UV,color,kind,tex,opacity);
  function deck(x,y,z,w,h){
    return [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([a,b])=>[a+x,b+y,z]);
  }
  function cuboid(map,w,h,z0,z1,color,{art,pattern=0,opacity=1,shade=[.78,.91,.69,.88],bevel=0,drawBase=false}={}){
    const x=w/2,y=h/2,r=bevel;
    const points=r?[
      [-x+r,-y],[x-r,-y],[x,-y+r],[x,y-r],[x-r,y],[-x+r,y],[-x,y-r],[-x,-y+r],
    ]:deck(0,0,0,w,h);
    const uv=r?points.map(([a,b])=>[a/w+.5,b/h+.5]):UV;
    const top=points.map(([a,b])=>map(a,b,z1)),base=points.map(([a,b])=>map(a,b,z0));
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length;
      const s=r?(shade[i>>1]+shade[((i+(i%2))>>1)%4])/2:shade[i];
      quad([top[i],top[j],base[j],base[i]],color.map(v=>v*s),0,blank,opacity);
    }
    if(drawBase)polygon(base,uv,color.map(v=>v*.88),0,blank,opacity);
    polygon(top,uv,color,art?(pattern||1):pattern,art??blank,opacity);
  }
  function piece(p){
    // Standing racks turn around their own horizontal axis before seat rotation.
    const tilt=p.tilt??(p.standing?Math.PI/2:0);
    const sin=Math.sin(tilt),cos=Math.cos(tilt);
    const transform=(x,y,z)=>{
      const across=y*cos+(z-TILE_THICKNESS*.5)*sin;
      const height=(TILE_LENGTH*.5-y)*sin+z*cos;
      const [dx,dy]=rotate(x,across,p.angle);
      const scale=p.scale??1;
      return [p.x+dx*scale,p.y+dy*scale,(p.base??0)+height*scale];
    };
    if(p.type==='stick'){
      cuboid(transform,2.85,.20,.012,.11,[.99,.965,.89],{bevel:.05});
      quad(deck(0,0,.114,.13,.105).map(pt=>transform(...pt)),[.76,.18,.16]);return;
    }
    const a=TILE_THICKNESS*BACK_FRACTION;
    const fade=p.called ? .47 : 1, art=glyph(p.art);
    const normal=p.angle;
    const shade=[0,1,2,3].map(i=>.79+.16*Math.cos(normal+i*Math.PI/2-.85));
    const options={opacity:fade,shade,bevel:.085};
    // Yellow backing is always one fifth of the thickness, like a real tile.
    if(backingFacesTop(p)){
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,0,TILE_THICKNESS-a,ivory,options);
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,TILE_THICKNESS-a,TILE_THICKNESS,yellow,options);
    }else{
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,0,a,yellow,{...options,drawBase:p.standing||p.tilt>0});
      cuboid(transform,TILE_WIDTH,TILE_LENGTH,a,TILE_THICKNESS,ivory,{...options,art,pattern:p.type==='river'?(p.fromHand?6:7):0});
      if((p.latest||p.match)&&!p.called){
        const edge=.11,x=(TILE_WIDTH-edge)/2,y=(TILE_LENGTH-edge)/2;
        for(const [cx,cy,w,h] of [[0,-y,TILE_WIDTH,edge],[0,y,TILE_WIDTH,edge],
          [-x,0,edge,TILE_LENGTH-edge*2],[x,0,edge,TILE_LENGTH-edge*2]]){
          quad(deck(cx,cy,TILE_THICKNESS+.002,w,h).map(coords=>transform(...coords)),p.match?[.12,1,.87]:[1,.77,.016]);
        }
      }
    }
  }
  function frame(board,stage,data){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const portrait=document.documentElement.dataset.layout==='stacked';
    const hubHalf=portrait?PORTRAIT_HUB:HUB_HALF,rim=portrait?15:RIM_HALF;
    const now=performance.now(),world=worldTable(data,now,portrait),view=worldCamera(w,h,portrait);
    for(const p of world.pieces){
      if(advanceRack(p,now))queue();
      if(p.fallAt!=null&&now<p.fallAt+420){
        const t=Math.max(0,(now-p.fallAt)/420);
        p.tilt=Math.PI/2*(1-t*t);
        queue();
      }
    }
    if(data.seats.some(s=>s.rack.some(t=>t.gap&&Number.isFinite(t.slidesAt)&&now>=t.slidesAt&&now<t.expiresAt)))queue();
    // Native phone resolution, with a cap on color/depth/MSAA memory.
    const dpr=Math.min(devicePixelRatio||1,3,Math.sqrt(2700000/(w*h)),maxSide/w,maxSide/h);
    const wp=Math.max(1,Math.round(w*dpr)),hp=Math.max(1,Math.round(h*dpr));
    if(canvas.width!==wp||canvas.height!==hp){canvas.width=wp;canvas.height=hp;}
    g.viewport(0,0,wp,hp);g.uniform2f(u.viewport,w,h);
    g.uniform1f(u.focal,view.focal);g.uniform1f(u.distance,view.distance);g.uniform1f(u.rise,view.rise);g.uniform2f(u.pitch,view.cos,view.sin);
    g.clearColor(.033,.073,.123,1);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    quad(deck(0,0,-.045,rim*2,rim*2),[.064,.318,.385],3);
    for(let n=0;n<4;n++){
      const yaw=n*Math.PI/2;
      const rail=(x,y,z)=>[...rotate(x,y-rim,yaw),z];
      cuboid(rail,rim*2+1.2,1.34,-.42,.84,[.085,.16,.165],{shade:[.60,.82,.64,.92]});
    }
    cuboid((x,y,z)=>[x,y,z],hubHalf*2,hubHalf*2,.01,HUB_TOP,[.055,.128,.153],
      {bevel:.27,pattern:5,shade:[.81,.92,.61,.77]});
    quad(deck(0,portrait?.64:1.05,HUB_TOP+.001,portrait?4.24:5.06,portrait?1.19:1.51),[.076,.10,.087]);
    g.depthMask(false);
    for(const p of world.pieces){
      if(p.type==='river'&&p.family&&p.family===board.dataset.selectedFamily){
        p.match=true;
        quad(deck(p.x,p.y,.016,2.4,2.4),[.04,.95,.86],4,blank,.96);
      }
      if(p.type!=='stick'){
        const s=p.scale??1;
        // p.angle already includes the seat rotation and any sideways call.
        const footprint=(w,h,z,dx=0,dy=0)=>deck(0,0,z,w*s,h*s)
          .map(([x,y,z])=>{const [a,b]=rotate(x,y,p.angle);return [p.x+a+dx,p.y+b+dy,z];});
        quad(footprint(1.5,p.standing?1.02:1.83,(p.base??0)+.005,.13*s,.15*s),[.029,.074,.044],4,blank,.44);
        if(p.latest&&!p.called)quad(footprint(1.8,2.15,.015),[1,.69,.11],4,blank,.96);
        if(p.glow&&!p.called)quad(footprint(1.16,p.standing?TILE_THICKNESS+.16:1.53,.017),[.95,.72,.24],0,blank,.88);
      }
    }
    g.depthMask(true);
    for(const p of world.pieces.filter(p=>!p.called))piece(p);
    g.depthMask(false);
    for(const p of world.pieces.filter(p=>p.called))piece(p);
    g.depthMask(true);
    positionLabels(board,stage,view,world,w,h,hubHalf);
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
// Keep the HTML table visible until the entire face set is available.
tilesReady.then(ready=>{
  if(!ready)return;
  new MutationObserver(queue).observe(document.documentElement,{subtree:true,childList:true,attributes:true,
  attributeFilter:['data-advance','data-selected-family','hidden','class','data-tilt','data-layout','data-screen','data-rotated']});
  addEventListener('resize',queue);
  queue();
});
