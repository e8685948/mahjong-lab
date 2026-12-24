// Touch-only navigation between the three existing pages. Never capture game
// gestures, form interactions, text selection or a horizontally scrolling area.
export const SWIPE_EXCLUDED='button,a,input,select,textarea,label,summary,dialog,[contenteditable="true"],[role="slider"],#board,#live .controls,#hand-actions,.discard-gesture';

export function pageSwipeTarget(page,dx,dy){
  if(!Number.isInteger(page)||page<0||page>2||Math.abs(dx)<60||Math.abs(dx)<1.6*Math.abs(dy))return null;
  const next=page+(dx<0?1:-1);
  return next>=0&&next<=2?next:null;
}

export function installPageSwipe(surface,{currentPage,navigate,blocked=()=>false,width=()=>innerWidth,
  scrollable=target=>{
    for(let el=target;el&&el!==surface;el=el.parentElement){
      if(el.scrollWidth>el.clientWidth+1&&/auto|scroll/.test(getComputedStyle(el).overflowX))return true;
    }
    return false;
  },selection=()=>Boolean(globalThis.getSelection?.()?.toString())}){
  let start=null;
  const clear=()=>{start=null;};
  const touch=(list,id)=>Array.from(list??[]).find(t=>t.identifier===id);
  surface.addEventListener('touchstart',e=>{
    clear();
    const p=e.touches[0],target=e.target;
    if(e.touches.length!==1||!p||blocked()||selection()||
       target?.closest?.(SWIPE_EXCLUDED)||scrollable(target)||
       p.clientX<20||p.clientX>width()-20)return;
    start={id:p.identifier,x:p.clientX,y:p.clientY,page:currentPage(),time:e.timeStamp,claimed:false};
  },{passive:true});
  surface.addEventListener('touchmove',e=>{
    if(!start)return;
    const p=touch(e.touches,start.id);
    if(e.touches.length!==1||!p||blocked()){clear();return;}
    const dx=p.clientX-start.x,dy=p.clientY-start.y;
    // Once vertical scrolling wins, it stays a scroll until the finger lifts.
    if(!start.claimed&&Math.abs(dy)>12&&Math.abs(dy)>=Math.abs(dx)){clear();return;}
    if(!start.claimed&&Math.abs(dx)>=15&&Math.abs(dx)>=1.6*Math.abs(dy)){
      if(pageSwipeTarget(start.page,Math.sign(dx)*60,0)==null||!e.cancelable){clear();return;}
      start.claimed=true;
    }
    if(start.claimed&&e.cancelable)e.preventDefault();
  },{passive:false});
  surface.addEventListener('touchend',e=>{
    if(!start)return;
    const initial=start,p=touch(e.changedTouches,initial.id);clear();
    if(!p||e.touches.length||blocked()||selection()||currentPage()!==initial.page||
       e.timeStamp-initial.time>1200)return;
    const next=pageSwipeTarget(initial.page,p.clientX-initial.x,p.clientY-initial.y);
    if(next==null||!initial.claimed)return;
    if(e.cancelable)e.preventDefault();
    navigate(next);
  },{passive:false});
  surface.addEventListener('touchcancel',clear,{passive:true});
}
