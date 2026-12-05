import test from 'node:test';
import assert from 'node:assert/strict';
import {carryWalkingInput} from '../doorway-input.js';

function input(target,type,fields={}){
  target.dispatchEvent(Object.assign(new Event(type),fields));
}

test('a street gesture survives the threshold and ends on the original pointer or key release',()=>{
  const target=new EventTarget();
  const pad={getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
  const held=carryWalkingInput(target,new Set(['d','shift']),7,pad,0,1);
  assert.deepEqual(held.read(),{x:1,y:1,run:true});
  input(target,'pointerup',{pointerId:8});
  assert.equal(held.read().y,1);
  input(target,'pointermove',{pointerId:7,clientX:50,clientY:87});
  assert.equal(held.read().y,-1);
  input(target,'pointerup',{pointerId:7});input(target,'keyup',{key:'d'});
  assert.deepEqual(held.read(),{x:0,y:0,run:true});
  input(target,'blur');assert.deepEqual(held.read(),{x:0,y:0,run:false});
  held.dispose();
});
