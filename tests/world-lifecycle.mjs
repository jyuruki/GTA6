import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldLifecycle} from '../world-lifecycle.js';
import {sweptPedestrianContact} from '../pedestrian-contact.js';
import {createStreetCombat} from '../street-combat.js';

test('cleanup requires distance, off-camera grace, and releases protected objects only after a fresh grace',()=>{
 const life=createWorldLifecycle(),p={x:500,z:0},player={x:0,z:0};
 assert.equal(life.retire(p,player,0,()=>true),false);
 assert.equal(life.retire(p,player,20,()=>false),false);
 assert.equal(life.retire(p,player,21,()=>true),false);
 assert.equal(life.retire(p,player,34,()=>true,true),false);
 assert.equal(life.retire(p,player,35,()=>true),false);
 assert.equal(life.retire(p,player,48,()=>true),true);
 p.x=10;assert.equal(life.retire(p,player,50,()=>true),false);
});
test('swept contact catches running past someone but ignores retreat and distant pedestrians',()=>{
 assert(sweptPedestrianContact({x:0,z:0},{x:0,z:-2},{x:.3,z:-1}));
 assert(!sweptPedestrianContact({x:0,z:0},{x:0,z:1},{x:0,z:-.3}));
 assert(!sweptPedestrianContact({x:0,z:0},{x:0,z:-2},{x:2,z:-1}));
});
test('running contact is non-damaging, collision checked, rate limited, and finishes without starting a fight',()=>{
 let time=0;const player={x:0,z:0,a:0},p={x:0,z:-.6,health:100},events=[];
 const combat=createStreetCombat({player,time:()=>time,available:()=>true,clear:()=>true,walkable:q=>q.z>=-.85,
  crime:()=>assert.fail('incidental contact should not create a crime'),damage:()=>{},engage:()=>{},signal:e=>events.push(e)});
 assert(combat.bump(p,0,8));assert.equal(p.health,100);assert(p.z>=-.85);assert.equal(p.pose,'stagger');
 assert(!combat.bump(p,0,8));time=.7;assert.equal(combat.tickActor(p,.7),false);assert.equal(p.duel,undefined);
 assert(!combat.bump(p,0,8));time=2;assert(combat.bump(p,0,8));assert.deepEqual(events,['bump','bump']);
});

test('simulation running into a street NPC triggers the shove without the melee button',async()=>{
 const {createGame}=await import('../sim.js');
 const {finishVehicleTransition}=await import('./helpers/vehicle-transition.js');
 const g=createGame({kind:'state',spawn:{x:0,z:0,a:0},bounds:{minX:-600,maxX:600,minZ:-600,maxZ:600},
 roads:[{x1:0,z1:-500,x2:0,z2:500,w:12}],blocks:[],solids:[],places:[],ground:()=>'land',terrain:()=>'city',
 venuePeopleAt:()=>[{id:'runner-contact',x:50,z:50,a:0,role:'guest'}]});
 try{
  g.start('free');g.act('interact');finishVehicleTransition(g);Object.assign(g.player,{x:50,z:50.8,a:0});
  const p=g.streetActors().find(p=>p.id==='runner-contact');
  g.update(.04,{moveY:1,sprint:true,viewAngle:0});
  assert.equal(p.health,100);assert.equal(p.duel?.phase,'jostle');assert(p.z<50);assert.equal(g.heat,0);
 }finally{g.destroy()}
});

test('incidental shoves cannot reach through a wall or into a different floor',()=>{
 let blocked=true;const player={x:0,z:0},p={x:0,z:-.6,health:100};
 const combat=createStreetCombat({player,time:()=>0,available:()=>true,clear:()=>!blocked,walkable:()=>true,
  crime:()=>{},damage:()=>{},engage:()=>{},signal:()=>{}});
 assert.equal(combat.bump(p,0,8),false);assert.equal(p.duel,undefined);
 blocked=false;p.worldY=3;
 assert.equal(combat.bump(p,0,8),false);assert.equal(p.z,-.6);
});

test('authored pedestrians walk back after a shove instead of snapping to their scripted position',async()=>{
 const {createStreetCast}=await import('../street-cast.js');
 let time=0;const player={x:0,z:0},raw={id:'guest',x:0,z:-.6,a:0};
 const cast=createStreetCast({venuePeopleAt:()=>[raw]},player,{actors:()=>[]},()=>time,()=>false,()=>0,()=>true);
 const p=cast.nearby()[0];
 const combat=createStreetCombat({player,time:()=>time,available:()=>true,clear:()=>true,walkable:()=>true,
  crime:()=>{},damage:()=>{},engage:cast.engage,signal:()=>{}});
 assert(combat.bump(p,0,8));const pushed=p.z;
 time=.7;cast.nearby();cast.tick(.05,combat);
 assert(p.z>pushed&&p.z<raw.z-.2);assert.equal(p.returning,true);
 time=.8;cast.nearby();assert(p.z<raw.z-.2,'provider refresh must not snap a returning visitor');
 for(let i=0;i<20;i++){time+=.05;cast.nearby();cast.tick(.05,combat)}
 assert(Math.abs(p.z-raw.z)<.13);assert.equal(p.returning,false);
});

test('offscreen authored injury records expire after grace and release the actor state',async()=>{
 const {createStreetCast}=await import('../street-cast.js');
 let time=0;const player={x:500,z:0};
 const cast=createStreetCast({venuePeopleAt:()=>player.x>400?[{id:'guest',x:500,z:0}]:[]},player,{actors:()=>[]},()=>time,()=>false,()=>0,()=>true);
 const p=cast.nearby()[0];p.health=45;cast.engage(p);assert.equal(cast.snapshot().length,1);
 player.x=0;time=1;cast.nearby();cast.prune(()=>true);
 time=90;cast.prune(()=>true);assert.equal(cast.snapshot().length,1);
 time=92;cast.prune(()=>true);assert.equal(cast.snapshot().length,0);
 player.x=500;time=93;const returned=cast.nearby()[0];
 assert.notEqual(returned,p);assert.equal(returned.health,100);
});

test('room-controlled running shoves once without moving the player or treating room entry as a collision',async()=>{
 const {createGame}=await import('../sim.js');
 const {finishVehicleTransition}=await import('./helpers/vehicle-transition.js');
 const events=[],g=createGame({kind:'state',spawn:{x:0,z:0,a:0},bounds:{minX:-600,maxX:600,minZ:-600,maxZ:600},
 roads:[{x1:0,z1:-500,x2:0,z2:500,w:12}],blocks:[],solids:[],places:[],ground:()=>'land',terrain:()=>'city',
 venuePeopleAt:()=>[{id:'indoor-contact',x:50,z:50,a:0,role:'guest'}]}, {event:e=>events.push(e)});
 try{
  g.start('free');g.act('interact');finishVehicleTransition(g);
  g.syncInterior({x:50,z:50.5,y:0,a:0},{id:'room',speed:8});g.update(.04);
  const p=g.streetActors().find(p=>p.id==='indoor-contact');assert.equal(p.duel,undefined,'entry is a teleport, not a shove');
  g.syncInterior({x:50,z:50.2,y:0,a:0},{id:'room',speed:8});g.update(.04);
  assert.equal(p.duel?.phase,'jostle');assert.equal(p.health,100);
  assert.equal(g.player.x,50);assert.equal(g.player.z,50.2);assert.equal(g.heat,0);
  g.update(.1);assert.equal(events.filter(e=>e==='bump').length,1);
 }finally{g.destroy()}
});

test('regional traffic refresh retains offscreen wrecks through the cleanup grace',async()=>{
 const {createGame}=await import('../sim.js');
 const g=createGame({kind:'state',spawn:{x:0,z:0,a:0},bounds:{minX:-1000,maxX:1000,minZ:-1000,maxZ:1000},
 roads:[{x1:0,z1:-900,x2:0,z2:900,w:12}],blocks:[],solids:[],places:[],ground:()=>'land',terrain:()=>'city'});
 try{
  g.start('free');const wreck={id:'retired-wreck',x:0,z:500,a:0,style:'sedan',destroyed:true,damaged:1,ambient:true,speed:0};g.cars.push(wreck);
  for(let i=0;i<70;i++)g.update(.1);
  assert(g.cars.includes(wreck),'four-second region refresh must not bypass the 12-second grace');
  for(let i=0;i<70;i++)g.update(.1);
  assert(!g.cars.includes(wreck));
 }finally{g.destroy()}
});
