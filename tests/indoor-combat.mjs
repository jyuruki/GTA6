import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry} from '../interior.js';
import {roomSightLimit} from '../room-sight.js';
import {createGame} from '../sim.js';
import {buildStateWorld} from '../state-world.js';
import {createWalkableWorld} from '../walkable-world.js';
import {createLoadout} from '../loadout.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

test('room shots and camera rays pass open doors and low shelves at the correct height',()=>{
  const g=geometry(false);g.wall(-3,1.5,0,4,3,.20,'#567890');g.wall(3,1.5,0,4,3,.20,'#567890');
  g.box(0,.375,3,2,.75,.5,'#abcdef');
  const room={place:{toLocal:p=>({...p})},scene:{...g,bounds:[-7,7,-8,8]},y:4};
  const a={x:0,z:4},b={x:0,z:-5};
  assert.equal(roomSightLimit(room,a,b,5.35,5.35),1,'standing shot clears a low shelf and the open door');
  assert(roomSightLimit(room,a,b,4.4,4.4,true)<.12,'a low shot strikes the shelf');
  const wall=roomSightLimit(room,{x:2,z:2},{x:2,z:-3},5.4,5.75,true);
  assert(Math.abs(wall-.38)<.001,'camera stops at the near side of the wall');
  assert.equal(roomSightLimit(room,{x:8,z:2},{x:8,z:-3},5.4,5.4),1);
});

test('indoor patrons take melee and firearm damage and visible witnesses flee while the player moves',()=>{
  const roomId='community',person=(id,x,z)=>({id,indoorSite:roomId,x,z,a:0,color:'#67777d',pose:'idle'});
  const world={spawn:{x:0,z:0,a:0},bounds:{minX:-140,maxX:140,minZ:-140,maxZ:140},roads:[{x1:0,z1:-120,x2:0,z2:120,w:12}],
    places:[],blocks:[],ground:()=>'land',indoorPeopleAt:()=>[person('visitor',44,48.5),person('witness',48,47)]};
  const g=createGame(world);g.start('free');const gear=createLoadout(g,world,()=>{});
  try{
    g.act('interact');finishVehicleTransition(g);
    const rec={id:roomId,section:'lobby',walking:true,speed:2.1,facing:Math.PI/2};
    g.syncInterior({x:44,z:50,y:0,a:0},rec);g.update(.15);
    const guest=g.streetActors().find(p=>p.id==='visitor'),witness=g.streetActors().find(p=>p.id==='witness');
    assert(g.canFight&&g.canShoot&&guest&&witness);assert(gear.punch({heading:0}));
    g.update(.16);g.update(.08);assert.equal(guest.health,84);
    assert.equal(g.people.find(p=>p.lead===g.protagonist).pose,'jab');
    for(let i=0;i<6;i++)g.update(.1);
    assert(gear.fire({heading:0,focus:guest}));g.update(.04);
    assert.equal(guest.health,38);assert.equal(witness.duel?.phase,'flee');
    assert.match(gear.ammo,/11 \/ 36/);assert(g.heat);
    const actor=g.people.find(p=>p.lead===g.protagonist);
    assert.equal(actor.pose,'fire');assert(actor.walk>0);
    for(let i=0;i<290;i++){g.update(.1);g.streetActors()}
    assert(!witness.duel&&!witness.returning);
    assert(Math.hypot(witness.x-48,witness.z-47)<.15,'the witness walks back to their original activity');
  }finally{g.destroy()}
});

test('street and interior weapon sightlines share the physical doors at the aquarium, zoo and airport',async()=>{
  const original=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>null})};
  let game;
  try{
    const world=buildStateWorld({box(){},cyl(){},quad(){},tri(){},material(){},water(){}});
    const stream=createWalkableWorld(world);game=createGame(world);
    for(const type of ['aquarium','zoo','airport']){
      const venue=world.venues.find(p=>p.type===type),building=await stream.open(venue,game),room=building.section('entry');
      for(const [offset,clear] of [[0,true],[.5,true],[2.5,false],[4,false]]){
        const {x,z}=venue.entryLocal;
        const outside=room.place.toWorld({x:x+offset,z:z+3.8}),inside=room.place.toWorld({x:x+offset,z:z-3.8});
        assert.equal(game.clearStreetLine(outside,inside,true),clear,type+' from the sidewalk');
        assert.equal(game.clearStreetLine(inside,outside,true),clear,type+' from the lobby');
      }
    }
  }finally{
    game?.destroy();
    if(original===undefined)delete globalThis.document;else globalThis.document=original;
  }
});
