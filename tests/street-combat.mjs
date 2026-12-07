import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createLoadout} from '../loadout.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const world={spawn:{x:0,z:0,a:0},bounds:{minX:-160,maxX:160,minZ:-160,maxZ:160},
  roads:[{x1:0,z1:-120,x2:0,z2:120,w:12}],blocks:[{x:54,z:61,w:6,d:1,h:4}],ground:()=>'land',places:[]};
const tick=(g,seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)g.update(1/60)};
test('street combat uses camera aim, line of sight and one shared magazine for rival and civilian hits',()=>{
  const g=createGame(world);g.start('free');const gear=createLoadout(g,world,()=>{});
  try{
    assert.equal(g.canFight,false);g.act('interact');assert.equal(gear.fire(),false);finishVehicleTransition(g);
    Object.assign(g.player,{x:54,z:63,a:Math.PI});
    const people=g.people.filter(p=>p.life);assert(people.length>=3);
    const [behindWall,visible,farther]=people;
    Object.assign(behindWall,{x:54,z:58});const view={heading:0,pitch:0};
    assert.equal(gear.aim(view),null,'opaque wall blocks selection');
    Object.assign(visible,{x:57.5,z:63});Object.assign(farther,{x:59,z:63});
    const right={heading:Math.PI/2,pitch:0};assert.equal(gear.aim(right),visible);
    assert.equal(gear.aim({...right,pitch:.9}),null);
    assert(gear.fire(right));assert.equal(visible.duel.phase,'fall');assert.equal(farther.duel.phase,'flee');assert.match(gear.ammo,/11 \/ 36/);
    assert.equal(gear.fire(right),false);assert.equal(g.heat,1);
    assert(gear.reload());assert.equal(gear.fire(right),false);gear.tick(1.1);assert.match(gear.ammo,/12 \/ 35/);
    assert.equal(g.fireWeapon('sidearm',view),false); // still in the same simulation instant
    assert.equal(behindWall.duel,undefined);
  }finally{g.destroy()}
});
test('a nearby civilian counters, guards absorb that contact, and a clean follow-up leads to recovery',()=>{
  const g=createGame(world);g.start('free');
  try{
    g.act('interact');finishVehicleTransition(g);Object.assign(g.player,{x:-45,z:60,a:0});
    const p=g.people.find(p=>p.life);Object.assign(p,{x:-45,z:58.5});
    assert(g.punch({heading:0}));assert.equal(p.health,100,'wind-up precedes contact');tick(g,.18);assert.equal(p.health,84);assert.equal(p.duel.phase,'hit');tick(g,.42);g.guard(true);
    tick(g,1.18);assert.equal(g.health,100);assert.equal(g.people.find(a=>a.lead===g.protagonist).pose,'block');
    g.guard(false);tick(g,1.65);assert(g.health<100,'a second counter should connect when unguarded');
    assert(g.punch({heading:0},[],true));tick(g,.36);assert.equal(p.duel.phase,'fall');tick(g,2.7);assert.equal(p.pose,'rise');
    tick(g,1);assert.equal(p.duel.phase,'flee');
  }finally{g.destroy()}
});
test('authored visitors keep cumulative firearm damage, grounded melee damage and incapacitation across rebuilt crowds and reload',()=>{
  const old=globalThis.localStorage,store=new Map();let g;
  const person=()=>({id:'aquarium-visitor-5',x:61,z:50,a:0,pose:'watch',color:'#764951',role:'guest'});
  const w={...world,venuePeopleAt:()=>[person()]};
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  try{
    g=createGame(w);g.start('free');g.act('interact');finishVehicleTransition(g);Object.assign(g.player,{x:61,z:51.55,a:0});
    const p=g.streetActors().find(o=>o.id==='aquarium-visitor-5');assert.equal(g.aimTarget('sidearm',{heading:0}),p);
    assert(g.fireWeapon('sidearm',{heading:0}));assert.equal(p.health,54);assert(p.blood);assert.equal(p.pose,'collapse');
    tick(g,.66);assert.equal(g.streetActors().find(a=>a.id===p.id),p);assert.equal(p.pose,'down');assert.equal(g.meleeLabel({heading:0}),'Stomp');
    assert(g.punch({heading:0},[]));tick(g,.20);assert.equal(p.health,54,'raised foot has not landed yet');
    assert.equal(g.people.find(a=>a.lead===g.protagonist).pose,'stomp');tick(g,.25);assert.equal(p.health,20);
    assert.equal(g.lastImpact.damage,34);assert.equal(g.lastImpact.grounded,true);
    tick(g,.40);assert(g.fireWeapon('sidearm',{heading:0}));assert.equal(g.lastImpact.actor,p);assert.equal(g.lastImpact.damage,20);
    assert.equal(g.lastImpact.fatal,true);assert.equal(p.health,0);
    tick(g,4);assert.equal(p.pose,'down');assert(p.incapacitated);
    const before=p.blood.count;
    g.destroy();g=createGame(w);g.start('free');
    const same=g.streetActors().find(o=>o.id===p.id);assert.equal(same.health,0);assert.equal(same.blood.count,before);
    assert(same.incapacitated);tick(g,4);assert.equal(same.pose,'down');assert.equal(same.walk,0);
    assert(g.fx.some(f=>f.type==='blood-pool'||f.type==='blood-impact'));
  }finally{g?.destroy();if(old)globalThis.localStorage=old;else delete globalThis.localStorage}
});
test('camera projection and tapping prefer the requested visible pedestrian, never a pedestrian behind a wall',()=>{
  const a={id:'a',x:51,z:60},b={id:'b',x:53,z:62},behind={id:'wall',x:54,z:58};
  const w={...world,venuePeopleAt:()=>[a,b,behind].map(p=>({...p,pose:'idle',color:'#928673'}))};
  const g=createGame(w);g.start('free');
  try{
    g.act('interact');finishVehicleTransition(g);Object.assign(g.player,{x:51,z:64,a:0});
    const [first,second,wall]=['a','b','wall'].map(id=>g.streetActors().find(p=>p.id===id));
    // The wall is placed between the selected wall pedestrian and the player.
    Object.assign(g.player,{x:54,z:64});
    const projection=(p,h)=>({x:p.id==='a'?.51:p.id==='b'?.68:.5,y:.56-h*.055,depth:4});
    assert.equal(g.aimTarget('sidearm',{heading:0,aspect:.5,project:projection,focus:second}),second);
    assert.notEqual(g.aimTarget('sidearm',{heading:0,aspect:.5,project:projection,focus:wall}),wall);
    assert.notEqual(g.aimTarget('sidearm',{heading:0,aspect:.5,focus:first,project:(p,h)=>p===first?null:projection(p,h)}),first);
  }finally{g.destroy()}
});

test('the player can fire repeatedly while strafing and backpedalling without turning the sight',()=>{
  const g=createGame(world);g.start('free');const gear=createLoadout(g,world,()=>{});
  try{
    g.act('interact');finishVehicleTransition(g);
    Object.assign(g.player,{x:-75,z:82,a:0});
    const actor=g.people.find(p=>p.lead===g.protagonist);
    for(const [moveX,moveY] of [[1,0],[0,-1]]){
      const start={...g.player};let shots=0;
      for(let i=0;i<60;i++){
        if(gear.fire({heading:0}))shots++;
        g.update(1/60,{moveX,moveY,viewAngle:0});
      }
      assert(shots>=2);assert(Math.hypot(g.player.x-start.x,g.player.z-start.z)>5);
      assert(Math.abs(g.player.a)<.01);assert(['fire','aim'].includes(actor.pose));
      assert(Math.abs(Math.abs(actor.strideAngle)-(moveX?Math.PI/2:Math.PI))<.03);
    }
    assert(gear.reload());g.update(.1,{moveY:1});gear.tick(1.1);assert.match(gear.ammo,/12 \/ /);
  }finally{g.destroy()}
});

test('a moving driver fires their sidearm independently of the vehicle heading and has a seated firing pose',async()=>{
  const {seatedActors}=await import('../vehicle-cabin.js');
  const g=createGame(world);g.start('free');const gear=createLoadout(g,world,()=>{});
  try{
    const car=g.vehicle;g.cars.splice(0,g.cars.length,car);
    Object.assign(car,{x:0,z:55,a:0,speed:8});g.update(.1,{throttle:1});
    const start=g.player.z;
    assert(gear.fire({heading:Math.PI/2,pitch:.12}));assert.match(gear.ammo,/11 \/ 36/);
    assert.equal(car.a,g.player.a);assert(Math.abs(car.shotHeading-Math.PI/2)<.02);
    const seat=seatedActors(car,[0,9,0],{height:0,bank:0,pitch:0},0,g.time);
    assert.equal(seat[0].pose,'driveFire');assert.equal(seat[0].lead,g.protagonist);
    for(let i=0;i<48;i++)g.update(1/60,{throttle:1});
    assert(g.player.z<start-4);assert(Math.abs(car.a)<.01);
    assert.equal(seatedActors(car,[0,9,0],{height:0,bank:0,pitch:0},0,g.time)[0].pose,'drive');
    assert.equal(g.fireWeapon('mediator',{heading:0}),false);assert.equal(g.punch({heading:0}),false);
  }finally{g.destroy()}
});
