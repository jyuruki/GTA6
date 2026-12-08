import test from 'node:test';
import assert from 'node:assert/strict';
import {bindMapGestures} from '../map-gestures.js';

function map(){
  const listeners=new Map(),events=[];
  const el={clientHeight:84,addEventListener(type,f){listeners.set(type,f)},getBoundingClientRect:()=>({left:10,top:20}),setPointerCapture(){}};
  bindMapGestures(el,{scale:(...args)=>events.push(['zoom',...args]),tap:(...args)=>events.push(['tap',...args]),
    pan:(...args)=>events.push(['pan',...args]),finish:()=>events.push(['done'])});
  function send(type,id,x,y,detail=1){
    let swallowed=false;
    listeners.get(type)({type,pointerId:id,button:0,clientX:x,clientY:y,detail,preventDefault(){},stopImmediatePropagation(){swallowed=true}});
    return swallowed;
  }
  return {events,send};
}
test('pinching tracks the midpoint, consumes the compatibility click, and preserves the next tap and keyboard click',()=>{
  const {send,events}=map();
  send('pointerdown',1,30,60);send('pointerdown',2,50,60);
  send('pointermove',1,20,60);send('pointermove',2,60,60);
  assert.equal(events[0][1]*events[1][1],2);
  assert.equal(events[0][2].x,30);assert.equal(events[1][3].x,30);
  send('pointerup',2,60,60);send('lostpointercapture',2,60,60);send('pointerup',1,20,60);
  assert(send('click',1,20,60));assert(!send('click',1,20,60,0));assert(!events.some(e=>e[0]==='tap'));
  send('pointerdown',1,40,34);send('pointerup',1,40,34);
  assert(!send('click',1,40,34));assert.deepEqual(events.at(-1),['tap',30,14]);
});
test('one finger pans a zoomed map, canceled touches never become taps, and outside contacts are ignored',()=>{
  const {send,events}=map();send('pointermove',2,20,40);
  send('pointerdown',1,30,60);send('pointermove',1,31,62);send('pointermove',1,44,69);
  assert.deepEqual(events,[['pan',14,9]]);
  send('pointercancel',1,44,69);send('pointerup',1,44,69);
  assert.deepEqual(events.at(-1),['done']);assert(!events.some(e=>e[0]==='tap'));
});
