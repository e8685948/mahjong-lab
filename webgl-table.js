/* One live scene. Board and tile meshes use a pitched perspective camera;
   existing HTML tiles retain hit targets, labels, and the no-WebGL fallback. */
const vertex=`
attribute vec3 position;attribute vec2 uv;
uniform vec2 viewport;uniform float focal;uniform vec2 pitch;
varying vec2 v;
void main(){
  v=uv;
  float depth=focal-position.y*pitch.y-position.z*pitch.x;
  float eyeY=position.y*pitch.x-position.z*pitch.y;
  float nearPlane=focal*.28,farPlane=focal*2.4;
  float clipZ=((farPlane+nearPlane)*depth-2.0*farPlane*nearPlane)/(farPlane-nearPlane);
  gl_Position=vec4(2.0*position.x*focal/viewport.x,-2.0*eyeY*focal/viewport.y,clipZ,depth);
}`;
const fragment=`
precision mediump float;varying vec2 v;uniform vec3 tint;uniform int kind;uniform sampler2D art;
void main(){
  vec3 c=tint;
  if(kind==1){vec4 t=texture2D(art,v);c=mix(c,t.rgb,t.a);}
  else if(kind==2){c=mix(c,vec3(.99,.96,.86),smoothstep(.485,.515,v.y));c*=1.04-.07*length(v-.5);}
  else if(kind==3){
    c*=1.12-.44*length(v-.5);
    float rail=min(min(v.x,1.-v.x),min(v.y,1.-v.y));
    c+=.08*step(.017,rail)*(1.-step(.023,rail));
  }
  gl_FragColor=vec4(c,1.);
}`;
const CORNERS=[[0,0],[1,0],[1,1],[0,1]];
let scene,scheduled=false,denied=false;
const resizeWatch=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;

function setup(){
  const canvas=document.createElement('canvas');
  canvas.className='table-webgl';canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false});
  if(!g)throw Error('WebGL not available');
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
  for(const [name,count,offset] of [['position',3,0],['uv',2,12]]){
    const at=g.getAttribLocation(program,name);g.enableVertexAttribArray(at);
    g.vertexAttribPointer(at,count,g.FLOAT,false,20,offset);
  }
  const u=Object.fromEntries(['viewport','focal','pitch','tint','kind','art'].map(n=>[n,g.getUniformLocation(program,n)]));
  const sin=.43,cos=Math.sqrt(1-sin*sin);
  g.uniform2f(u.pitch,cos,sin);
  g.uniform1i(u.art,0);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
  const values=new Float32Array(30);
  const raster=document.createElement('canvas');raster.width=128;raster.height=128;
  const ctx=raster.getContext('2d'),textures=new Map();
  const blank=texture(null);
  function texture(source){
    const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);
    if(source)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,source);
    else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    return t;
  }
  function glyph(image){
    if(!image?.complete||!image.naturalWidth||!image.naturalHeight||!ctx)return null;
    const id=image.currentSrc||image.src;
    if(textures.has(id))return textures.get(id);
    try{
      ctx.clearRect(0,0,128,128);ctx.drawImage(image,4,4,120,120);
      const tex=texture(raster);textures.set(id,tex);return tex;
    }catch{return null;}
  }
  function quad(pts,color,kind=0,tex=blank){
    let n=0;
    for(const i of [0,1,2,0,2,3]){
      values.set(pts[i],n);values.set(CORNERS[i],n+3);n+=5;
    }
    g.bufferData(g.ARRAY_BUFFER,values,g.DYNAMIC_DRAW);g.bindTexture(g.TEXTURE_2D,tex);
    g.uniform3fv(u.tint,color);g.uniform1i(u.kind,kind);g.drawArrays(g.TRIANGLES,0,6);
  }
  function mesh(face,bottom,topColor,edgeBright,edgeDark,kind=0,tex=blank,whiteBase=false){
    for(let i=0;i<4;i++){
      const j=(i+1)%4, lit=i===0||i===3;
      if(whiteBase){
        const mid=index=>face[index].map((v,k)=>(v+bottom[index][k])/2);
        const a=mid(i),b=mid(j);
        quad([face[i],face[j],b,a],lit?edgeBright:edgeDark);
        quad([a,b,bottom[j],bottom[i]],lit?[.99,.96,.87]:[.79,.75,.63]);
      }else quad([face[i],face[j],bottom[j],bottom[i]],lit?edgeBright:edgeDark);
    }
    quad(face,topColor,kind,tex);
  }
  function frame(board){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,1.65);
    const wpx=Math.round(w*dpr),hpx=Math.round(h*dpr);
    if(canvas.width!==wpx||canvas.height!==hpx){canvas.width=wpx;canvas.height=hpx;}
    const focal=Math.max(220,h*1.55);
    g.viewport(0,0,wpx,hpx);g.uniform2f(u.viewport,w,h);g.uniform1f(u.focal,focal);
    g.clearColor(.018,.045,.035,1);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    // Inverse projection of a screen point to a plane of known height. Keeping
    // hitboxes and geometry concentric also lets touch and keyboard use the HTML.
    function onPlane(screenX,screenY,z){
      const sx=screenX-w/2,sy=screenY-h/2;
      const y=(sy*(focal-z*cos)+z*sin*focal)/(cos*focal+sy*sin);
      const depth=focal-y*sin-z*cos;
      return [sx*depth/focal,y,z];
    }
    const floor=[[5,4],[w-5,4],[w-3,h-9],[3,h-9]].map(([x,y])=>onPlane(x,y,-5));
    mesh(floor,floor.map(([x,y])=>[x,y,-23]),[.075,.194,.13],[.24,.39,.29],[.035,.10,.077],3);
    const felt=[[-.41*w,-.49*h,0],[.41*w,-.49*h,0],[.41*w,.43*h,0],[-.41*w,.43*h,0]];
    mesh(felt,felt.map(([x,y])=>[x,y,-5]),[.115,.38,.25],[.26,.52,.38],[.062,.23,.15],3);
    const origin=canvas.getBoundingClientRect(),rotated=document.documentElement.dataset.rotated==='true';
    for(const tile of board.querySelectorAll('.table-seat .tile,.own .tile,.hand-reflow .tile')){
      const box=tile.getBoundingClientRect(),tw=tile.offsetWidth,th=tile.offsetHeight;
      if(!box.width||!box.height||!tw||!th)continue;
      const x=rotated?(box.top+box.height/2-origin.top):(box.left+box.width/2-origin.left);
      const y=rotated?(origin.right-box.left-box.width/2):(box.top+box.height/2-origin.top);
      const seat=tile.closest('.table-seat');
      const degrees=parseFloat(seat?.style.getPropertyValue('--seat-rotation'))||0;
      const tileStyle=getComputedStyle(tile);
      if(tileStyle.visibility==='hidden')continue;
      const tx=tileStyle.transform;
      const own=tx==='none'?null:new DOMMatrixReadOnly(tx);
      const scale=own?Math.hypot(own.a,own.b):1;
      const angle=degrees*Math.PI/180+(own?Math.atan2(own.b,own.a):0);
      const c=Math.cos(angle),s=Math.sin(angle);
      const back=tile.classList.contains('tile-back'),called=tile.classList.contains('called');
      const tex=back?null:glyph(tile.querySelector('img'));
      // A standing hand has more projected depth than a tile on the felt.
      const inHand=Boolean(tile.closest('.own .hand,.opponent-rack,.hand-reflow'));
      const thick=Math.max(3,Math.min(19,(inHand ? .60 : .40)*tw))*scale;
      const faceZ=3+thick;
      const halfW=Math.max(1,(tw*scale-1)/2),halfH=Math.max(1,(th*scale-thick*.31-1)/2);
      const face=[[-halfW,-halfH],[halfW,-halfH],[halfW,halfH],[-halfW,halfH]]
        .map(([a,b])=>onPlane(x+c*a-s*b,y+s*a+c*b-thick*.15,faceZ));
      const base=face.map(([a,b])=>[a,b,3]);
      const k=called ? .65 : 1,color=(r,g,b)=>[r*k,g*k,b*k];
      mesh(face,base,back?color(1,.78,.28):color(.99,.96,.87),
        back?color(1,.87,.45):color(.86,.73,.51),
        back?color(.80,.54,.15):color(.55,.40,.24),back?2:tex?1:0,tex??blank,back);
    }
  }
  canvas.addEventListener('webglcontextlost',fail);
  return {canvas,frame,board:null};
}
function detach(){
  if(!scene?.board)return;
  resizeWatch?.unobserve(scene.board);delete scene.board.dataset.webgl;
  scene.canvas.remove();scene.board=null;
}
function fail(){
  denied=true;detach();scene=null;
}
function draw(){
  scheduled=false;
  if(denied)return;
  const active=document.documentElement.dataset.tilt==='on';
  const board=active?[...document.querySelectorAll('.board')].find(el=>el.querySelector('.tile')&&el.getBoundingClientRect().width>0):null;
  if(!board){detach();return;}
  try{
    scene??=setup();
    if(scene.board!==board){
      detach();scene.board=board;board.append(scene.canvas);
      board.dataset.webgl='on';resizeWatch?.observe(board);
    }
    scene.frame(board);
    // Continue drawing during CSS lift/release animations as well as pointer tracking.
    if(board.querySelector('.discard-drag,.hand-reflow')||board.getAnimations?.({subtree:true}).some(a=>
      a.playState==='running'&&(a.effect?.target?.classList?.contains('discard-gesture'))))queue();
  }catch{fail();}
}
function queue(){
  if(!scheduled&&!denied){scheduled=true;requestAnimationFrame(draw);}
}
new MutationObserver(queue).observe(document.documentElement,{subtree:true,childList:true,attributes:true,
  attributeFilter:['hidden','class','data-tilt','data-layout','data-screen','data-rotated']});
addEventListener('resize',queue);
for(const type of ['load','pointermove','pointerup','pointercancel'])document.addEventListener(type,event=>{
  if(event.target.closest?.('.board .tile'))queue();
},true);
queue();
