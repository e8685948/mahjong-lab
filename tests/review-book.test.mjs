import test from 'node:test';
import assert from 'node:assert/strict';
import {applyReview,reviewBook,backgroundReview,reviewPackets,receiveReviewRows} from '../review-book.js';

const view=wall=>({round:'東1局',honba:0,wall,seats:Array.from({length:4},(_,i)=>({river:[],active:i===0}))});
const rows=[{key:'dm2',label:'打 2萬',prob:0.71}];

test('ordinary play can advance while model loads and all masked events stay ordered',async()=>{
  let ready;
  const loaded=new Promise(resolve=>{ready=resolve;});
  const events=[],saved=[];
  const task=backgroundReview(()=>loaded,async(seat,msg)=>{events.push([seat,msg]);return rows;},()=>true);
  task.push(0,'start');
  task.push(1,'start');
  task.push(1,'draw',r=>saved.push(r));
  assert.deepEqual(events,[]);
  ready();
  await task.finish();
  assert.deepEqual(events,[[0,'start'],[1,'start'],[1,'draw']]);
  assert.deepEqual(saved,[rows]);
});

test('failed or timed out analysis cannot affect later games',async()=>{
  let saved=0,resolve;
  const pending=new Promise(r=>{resolve=r;});
  for(const init of [()=>Promise.reject(Error('offline')),()=>pending]){
    const task=backgroundReview(init,async()=>rows,()=>true);
    task.push(1,[],()=>saved++);
    await task.finish(5);
    task.push(1,[],()=>saved++);
  }
  resolve();
  await new Promise(setImmediate);
  assert.equal(saved,0);
});

test('only finished private or shared reviews receive their matching choices',()=>{
  const book=reviewBook(),locked=view(60);
  locked.seats[0].riichi=true;
  book.record(0,view(69),rows);
  book.record(0,locked,rows);
  assert.equal(book.rows(0).length,1);
  assert.deepEqual(book.rows(1),[]);
  const frame={snapshot:view(69),advice:[]};
  const entry={friends:true,finished:false,assistant:'off',moments:[frame,{snapshot:view(68),advice:[]}]};
  const apply=()=>applyReview(entry,book.rows(0),'miai','B');
  apply();
  assert.deepEqual(frame.advice,[]);
  entry.finished=true;entry.publicOnly=true;
  apply();
  assert.deepEqual(frame.advice,[]);
  entry.publicOnly=false;
  apply();
  assert.equal(entry.reviewAI,'miai');
  assert.equal(entry.assistant,'off');
  assert.deepEqual(frame.advice,rows);
  assert.deepEqual(entry.moments[1].advice,[]);
});

test('transport splits large reviews and drops malformed probabilities',()=>{
  const data=Array.from({length:300},(_,n)=>[String(n),rows]);
  const packets=[...reviewPackets(data)],out=[];
  assert.ok(packets.length>1);
  for(const part of packets)receiveReviewRows(out,part);
  receiveReviewRows(out,[['x',[['dm1','test',2]]]]);
  assert.deepEqual(out,data);
});
