import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {createStreetCombat} from '../street-combat.js';
import {loadReaction,saveReaction} from '../street-life.js';

const mesh={box(){},quad(){},tri(){},cyl(){},water(){},material(){}};
const gap=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);

test('hospital ambulances and service vehicles occupy painted stalls, keeping marked access aisles free',()=>{
  const world=buildStateWorld(mesh),g=createGame(world);g.start('free');
  try{
    const bays=world.parkingBays,spatial=createCollisionWorld(world);
    assert(new Set(bays.map(b=>b.id)).size===bays.length);assert(bays.filter(b=>b.kind==='accessible').length>=12);
    for(const hospital of world.venues.filter(v=>v.type==='hospital')){
      const bay=hospital.parkingBays.find(b=>b.kind==='ambulance');
      const v=g.cars.find(v=>v.parkingBayId===bay.id);
      assert.equal(v.livery,'ambulance');assert(v.waitingDriver);assert(gap(v,bay)<.01);
      assert(spatial.canPlace(v,g.cars,'land',v));assert(gap(v,hospital.threshold)>5);
    }
    for(const station of world.venues.filter(v=>v.type==='police')){
      assert(station.bays.length>=1);assert(station.bays.every(b=>b.kind==='police'));
    }
    assert(g.cars.some(c=>c.livery==='parcel'));assert(g.cars.some(c=>c.style==='taxi'&&c.parkingBayId));
    const accessible=new Set(bays.filter(b=>b.kind==='accessible').map(b=>b.id));assert(!g.cars.some(c=>accessible.has(c.parkingBayId)));
  }finally{g.destroy()}
});

test('a reported injury sends a staffed ambulance from its bay, dispatch survives saving, and the same vehicle returns',t=>{
  const old=globalThis.localStorage,storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  t.after(()=>{if(old)globalThis.localStorage=old;else delete globalThis.localStorage});
  const bay={id:'west-hospital',x:-65,z:10,a:0,kind:'ambulance',occupied:true};
  const civilian={id:'west-visitor',x:14,z:10,a:0,pose:'idle',color:'#83a784'};
  const world={spawn:{x:0,z:0,a:0},roads:[{x1:-155,z1:0,x2:155,z2:0,w:12}],places:[],blocks:[],
    bounds:{minX:-160,minZ:-160,maxX:160,maxZ:160},ground:()=>'land',parkingBays:[bay],venuePeopleAt:()=>[civilian]};
  let g=createGame(world);g.start('free');
  try{
    g.act('interact');while(g.boarding)g.update(.1);Object.assign(g.player,{x:14,z:12,a:0});
    let van=g.cars.find(v=>v.parkingBayId===bay.id);
    g.cars.splice(0,g.cars.length,van);
    assert(g.fireWeapon('sidearm',{heading:0}));assert.equal(g.medicalCalls[0].phase,'radio');
    for(let i=0;i<70;i++)g.update(.1);
    assert(gap(van,bay)>5);const from={...van};g.destroy();g=createGame(world);g.start('free');
    van=g.cars.find(v=>v.parkingBayId===bay.id);assert.equal(van.livery,'ambulance');assert(gap(van,from)<.05);
    assert.equal(g.cars.filter(v=>v.parkingBayId===bay.id).length,1);g.cars.splice(0,g.cars.length,van);
    const phases=new Set(),poses=new Set();
    for(let i=0;i<900&&g.medicalCalls.length;i++){
      phases.add(g.medicalCalls[0].phase);const last={...van};g.update(.1);
      assert(gap(van,last)<2.5);
      const medic=g.streetActors().find(p=>p.role==='paramedic');if(medic)poses.add(medic.pose);
    }
    for(const q of ['outbound','unload','approach','attend','walkBack','return'])assert(phases.has(q),q);
    assert(poses.has('attend'));assert(poses.has('carryCase'));
    assert.equal(g.streetActors().find(p=>p.id===civilian.id).health,70,'the conscious patient receives care in place');assert.equal(g.medicalCalls.length,0);
    assert(gap(van,bay)<.1);assert(van.waitingDriver);assert(!van.emergencyLights);
  }finally{g.destroy()}
});

test('bystanders shield themselves, run and pass an alarm to nearby witnesses with a delay',()=>{
  let now=0;const player={x:0,z:0,a:Math.PI},person=(id,x,z)=>({id,x,z,a:0,health:100});
  const cower=person('crouches',2,-6),runner=person('runner',17,-2),nearby=person('heard-others',23,-3),hidden=person('separate-building',14,-3);
  const actors=[cower,runner,nearby,hidden],engaged=new Set();
  const combat=createStreetCombat({player,time:()=>now,clear:(a,b)=>b!==hidden,walkable:()=>true,available:()=>true,
    crime(){},signal(){},damage(){},impact(){},engage:p=>engaged.add(p)});
  assert(combat.strike('sidearm',{heading:Math.PI},actors,actors));assert.equal(engaged.size,3);
  combat.tickActor(cower,.1);assert.equal(cower.pose,'cower');
  assert(nearby.duel.start>0);assert(!hidden.duel);
  const before={...runner};for(let i=0;i<25;i++){now+=.1;for(const p of actors)combat.tickActor(p,.1)}
  assert(gap(runner,before)>2);assert.equal(runner.pose,'panicRun');
  const saved=saveReaction(nearby.duel,now),restored=loadReaction(saved,0);
  assert(restored.alarm);assert.equal(restored.threatX,0);assert.equal(restored.reflex,nearby.duel.reflex);
  now=20;for(const p of actors)combat.tickActor(p,.1);assert(actors.every(p=>!p.duel));
});
