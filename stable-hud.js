// Keep the displayed dora and all its ancestors connected during ordinary
// live renders. Moving an already decoded image through a detached parent
// can still invalidate its compositor layer in mobile Safari.
export function syncIndicatorRow(current,next){
  if(current.dataset.indicators===next.dataset.indicators)return;
  const wanted=Array.from(next.children);
  for(let i=0;i<wanted.length;i++){
    const old=current.children[i],fresh=wanted[i];
    if(!old)current.append(fresh);
    else if(old.dataset.indicator!==fresh.dataset.indicator)old.replaceWith(fresh);
  }
  while(current.children.length>wanted.length)current.lastElementChild.remove();
  current.dataset.indicators=next.dataset.indicators;
}

// Update siblings around a persistent child without removing the child or
// replacing the parent. The same structure is used by the round banner,
// central HUD, mobile score strip and the center's four seat labels.
export function syncAround(current,next,selector,update){
  const keep=current.querySelector(selector),incoming=next.querySelector(selector);
  if(!keep||!incoming)return false;
  update?.(keep,incoming);
  // The score strip and indicator labels contain no event handlers. Leave
  // matching labels in place so a wall count change doesn't reflow the row.
  if(update===syncIndicatorRow&&current.children.length===next.children.length&&
    Array.from(current.children).every((child,i)=>{
      const fresh=next.children[i];
      return child===keep?fresh===incoming:fresh!==incoming&&child.tagName&&
        child.tagName===fresh.tagName&&child.className===fresh.className;
    })){
    // replaceWith moves a node out of next, shrinking its live children
    // collection. Keep indices stable when the riichi stick count changes.
    const incomingChildren=Array.from(next.children);
    Array.from(current.children).forEach((child,i)=>{
      const fresh=incomingChildren[i];
      if(child===keep||child.isEqualNode(fresh))return;
      if(!child.children.length&&!fresh.children.length){
        if(child.textContent!==fresh.textContent)child.textContent=fresh.textContent;
        if(fresh.hasAttribute('aria-current'))child.setAttribute('aria-current','true');
        else child.removeAttribute('aria-current');
      }else child.replaceWith(fresh);
    });
    return true;
  }
  const before=[],after=[];
  let seen=false;
  for(const child of Array.from(next.children)){
    if(child===incoming)seen=true;
    else (seen?after:before).push(child);
  }
  for(const child of Array.from(current.children))if(child!==keep)child.remove();
  if(before.length)keep.before(...before);
  if(after.length)keep.after(...after);
  return true;
}
