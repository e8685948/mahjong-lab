import test from 'node:test';
import assert from 'node:assert/strict';
import {installPageSwipe,pageSwipeTarget,SWIPE_EXCLUDED} from '../page-swipe.js';

test('horizontal swipes step through the tabs without wrapping',()=>{
  assert.equal(pageSwipeTarget(0,-90,10),1);
  assert.equal(pageSwipeTarget(1,-90,10),2);
  assert.equal(pageSwipeTarget(2,90,10),1);
  assert.equal(pageSwipeTarget(1,90,10),0);
  assert.equal(pageSwipeTarget(2,-90,0),null);
  assert.equal(pageSwipeTarget(0,90,0),null);
  assert.equal(pageSwipeTarget(1,35,0),null);
  assert.equal(pageSwipeTarget(1,90,80),null);
});
function harness(){
  const listeners=new Map(),seen=[];let page=0,blocked=false,scrollable=false,selection=false,prevented=0;
  const surface={addEventListener:(type,fn)=>listeners.set(type,fn)};
  installPageSwipe(surface,{currentPage:()=>page,navigate:n=>{seen.push(n);page=n;},
    blocked:()=>blocked,width:()=>390,scrollable:()=>scrollable,selection:()=>selection});
  const t=(x,y,id=1)=>({clientX:x,clientY:y,identifier:id});
  const emit=(type,touches,changedTouches=[],{excluded=false,cancelable=true,time=100}={})=>{
    listeners.get(type)({touches,changedTouches,target:{closest:selector=>excluded&&selector===SWIPE_EXCLUDED},cancelable,timeStamp:time,preventDefault(){prevented++;}});
  };
  const gesture=(from,to,options={})=>{
    emit('touchstart',[t(...from)],[],options);
    emit('touchmove',[t(...to)],[],options);
    emit('touchend',[],[t(...to)],{...options,time:200});
  };
  return {gesture,emit,t,seen,get page(){return page;},get prevented(){return prevented;},set blocked(v){blocked=v;},set scrollable(v){scrollable=v;},set selection(v){selection=v;}};
}
test('page changes only once per completed touch swipe, in either direction',()=>{
  const h=harness();
  h.gesture([250,200],[140,205]);h.gesture([250,200],[140,200]);
  h.gesture([250,200],[140,200]);h.gesture([140,200],[250,205]);
  assert.deepEqual(h.seen,[1,2,1]);assert.equal(h.page,1);assert.equal(h.prevented,6);
});
test('gestures beginning on controls, edge gestures, horizontal scrollers, dialogs, selected text or vertical scrolling do not navigate',()=>{
  const h=harness();
  h.gesture([250,200],[140,200],{excluded:true});
  h.gesture([380,200],[140,200]);
  h.gesture([250,200],[220,300]);
  h.scrollable=true;h.gesture([250,200],[140,200]);h.scrollable=false;
  h.blocked=true;h.gesture([250,200],[140,200]);h.blocked=false;
  h.selection=true;h.gesture([250,200],[140,200]);h.selection=false;
  h.gesture([250,200],[140,200],{cancelable:false});
  assert.deepEqual(h.seen,[]);assert.equal(h.prevented,0);
  assert.match(SWIPE_EXCLUDED,/#board/);assert.match(SWIPE_EXCLUDED,/input/);
});
test('vertical intent, multi-touch, touchcancel and long press cannot accidentally switch tabs',()=>{
  const h=harness(),{emit,t}=h;
  emit('touchstart',[t(250,200)]);
  emit('touchmove',[t(248,230)]);
  emit('touchmove',[t(120,230)]);
  emit('touchend',[],[t(120,230)]);
  emit('touchstart',[t(250,200)]);
  emit('touchmove',[t(100,200),t(250,250,2)]);
  emit('touchend',[],[t(100,200)]);
  emit('touchstart',[t(250,200)]);
  emit('touchmove',[t(100,200)]);
  emit('touchcancel',[]);
  emit('touchend',[],[t(100,200)]);
  emit('touchstart',[t(250,200)],[],{time:0});
  emit('touchmove',[t(100,200)],[],{time:1500});
  emit('touchend',[],[t(100,200)],{time:1800});
  assert.deepEqual(h.seen,[]);
});
