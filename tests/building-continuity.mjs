import {progressSaveKey} from '../save-slots.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {verticalLook} from '../look-controls.js';
import {measurePassage} from '../campus-passage.js';

test('a lift advances through real heights and its corridor uses metre distances in either direction',()=>{
 const walk=measurePassage([{x:5,y:0,z:3},{x:5,y:-12,z:3},{x:5,y:-12,z:13},{x:5,y:-12,z:13},{x:11,y:-12,z:13}]);
 assert.equal(walk.length,28);assert.equal(walk.at(6).y,-6);assert.equal(walk.at(17).z,8);assert.equal(walk.at(25).x,8);
 for(let s=0;s<walk.length;s+=.25){const a=walk.at(s),b=walk.at(s+.25);assert(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<=.251)}
 assert.equal(verticalLook(-40,.005),.2);assert.equal(verticalLook(40,.005),-.2);
});
test('an indoor player and the parked car share one world save and resume at their own positions',()=>{
 const memory=new Map(),old=globalThis.localStorage;globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 try{
  const world=buildStateWorld({box(){},tri(){},cyl(){},quad(){},water(){},material(){}});
  const g=createGame(world),v=world.venues.find(v=>v.type==='aquarium');g.start('free');assert(g.travelTo(v.id));
  const car=g.vehicle;g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
  const p=v.sectionsById.get('entry').toWorld({x:2,z:4,a:.86}),rec={id:v.id,section:'entry',x:2,z:4,a:.86,pitch:.13};
  assert(g.syncInterior(p,rec));const t=g.time;g.update(.12,{moveY:1});assert(g.time>t);
  assert.equal(g.player.x,p.x);assert.equal(g.player.z,p.z);g.save();
  const before=JSON.parse(memory.get(progressSaveKey));assert.equal(before.parkedCar.x,car.x);assert.deepEqual(before.interior,{...rec,worldY:p.y});
  const next=createGame(world);next.start('free');assert.equal(next.interior.id,v.id);assert.equal(next.player.z,p.z);assert.equal(next.player.worldY,p.y);
  next.leaveInterior(v.exteriorDoor);assert.equal(next.interior,null);assert.equal(next.player.x,v.threshold.x);
  const after=JSON.parse(memory.get(progressSaveKey));assert.equal(after.interior,null);assert.equal(after.parkedCar.z,before.parkedCar.z);
 }finally{globalThis.localStorage=old}
});
