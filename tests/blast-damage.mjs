import test from 'node:test';
import assert from 'node:assert/strict';
import {blastTarget,blastOrigin,blastHarm} from '../blast-damage.js';
import {createCollisionWorld} from '../physics.js';
import {createVehicleDestruction} from '../vehicle-destruction.js';
import {createGame} from '../sim.js';
import {createLoadout} from '../loadout.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
const world=extra=>({kind:'state',heightAt:()=>0,ground:()=>'land',spawn:{x:0,z:10,a:0},bounds:{minX:-500,minZ:-500,maxX:500,maxZ:500},blocks:[],roads:[{x1:0,z1:-340,x2:0,z2:340,w:12}],places:[],...extra});
test('blast falloff accounts for 3D distance, thin solid cover, and room ceilings',()=>{
  const w=world({blocks:[{x:2,z:0,w:.05,d:9,h:4}]}),spatial=createCollisionWorld(w),origin={x:0,y:1,z:0};
  assert.equal(blastHarm(w,spatial,origin,{x:4,y:1,z:0}),0);
  assert(blastHarm(w,spatial,origin,{x:-2,y:1,z:0})>blastHarm(w,spatial,origin,{x:-8,y:1,z:0}));
  assert.equal(blastHarm(w,spatial,origin,{x:0,y:17,z:0}),0);
  assert.equal(blastHarm({...w,roomRayFraction:()=>.4},spatial,origin,{x:0,y:3,z:0}),0);
  assert.deepEqual(blastTarget(w,{x:0,z:0,y:5}),{x:0,z:0,y:5.9});
  const surface=blastOrigin(w,{x:1.7,y:1,z:0,d:{x:1,y:0,z:0}});
  assert(surface.x<1.5);assert(blastHarm(w,spatial,surface,{x:0,y:1,z:0})>0);
});
test('vehicle chains stop behind cover or above their blast radius; repeated reports do not detonate twice',()=>{
  const w=world({blocks:[{x:2,z:0,w:.2,d:40,h:8}]}),spatial=createCollisionWorld(w),fleet=[{x:0,z:0},{x:4,z:0},{x:-3,z:0},{x:0,y:30,z:1}],events=[];
  const destruction=createVehicleDestruction({fleet:()=>fleet,burst:b=>events.push(b),blastWear:(a,b)=>blastHarm(w,spatial,blastTarget(w,a,1.2),blastTarget(w,b),{radius:16,power:160})/100});
  assert(destruction.detonate(fleet[0],'rpg'));assert(fleet[2].destroyed);assert(!fleet[1].destroyed);assert(!fleet[3].destroyed);
  assert.equal(destruction.detonate(fleet[0],'rpg'),false);assert.equal(events.length,2);
});
test('an RPG hitting the road damages a nearby car without a direct hit in the real simulation',()=>{
  const w=world(),g=createGame(w,{freePlay:true});
  try{
    g.start('free');g.act('interact');finishVehicleTransition(g);
    Object.assign(g.player,{x:0,z:8,a:0,speed:0});
    const car=g.cars.find(v=>v.style==='sport');assert(car);
    Object.assign(car,{x:4,z:0,y:0,a:0,speed:0,damaged:0});
    const gear=createLoadout(g,w,()=>{});gear.choose('launcher');assert(gear.fire({heading:0,pitch:-.20}));
    for(let i=0;i<30;i++){g.update(1/60);gear.tick(1/60)}
    assert.equal(g.sky.rockets.length,0);assert(car.damaged>.2,'splash reaches the car beside the impact');
  }finally{g.destroy()}
});
