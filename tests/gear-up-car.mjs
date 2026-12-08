import {progressSaveKey,progressKeys} from '../save-slots.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
import {createLoadout,salesCounter} from '../loadout.js';
import {hasSeatedDriver} from '../vehicle-cabin.js';

test('the SUV outside Chuck’s exists before purchase, survives completion and remains the same drivable vehicle across saves',()=>{
  const oldStorage=globalThis.localStorage,items=new Map();
  globalThis.localStorage={getItem:k=>items.get(k)||null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
  let g;
  try{
    const world=buildWorld({box(){},quad(){},tri(){},cyl(){},material(){},water(){}});
    const counter=world.places.find(p=>p.id==='tackle'),key=progressSaveKey;
    // Migrate a pre-renovation save in the shop. No mission SUV record exists yet.
    items.set(key,JSON.stringify({v:3,x:counter.x,z:counter.z,a:0,style:null,cash:600,crew:'Jason',health:100}));
    const restore=()=>{g=createGame(world);g.start('free');return createLoadout(g,world,()=>{})};
    let gear=restore();
    const find=()=>{
      const vans=g.cars.filter(v=>v.style==='suv'&&v.color==='#464350');
      assert.equal(vans.length,1);return vans[0];
    };
    const truck=find();
    assert(hasSeatedDriver(truck));assert(Math.hypot(truck.x-counter.x,truck.z-counter.z)<35);
    gear.start();const before=g.cars.slice();assert(!gear.purchase('moreland'));
    const shop=gear.shop;
    g.syncInterior(shop.footprints[0].toWorld(salesCounter),{id:shop.id,section:'entry',...salesCounter});
    assert(gear.purchase('moreland'));g.leaveInterior(shop.exteriorDoor);
    assert.equal(gear.stage,'encounter');assert.deepEqual(g.cars,before);assert.equal(find(),truck);
    g.save();g.destroy();gear=restore();assert.equal(gear.stage,'encounter');assert.equal(gear.people.length,3);
    assert.equal(find().x,truck.x);assert.equal(find().z,truck.z);assert(hasSeatedDriver(find()));
    g.status='failed';gear.tick(.016);assert(gear.complete);g.status='play';
    const stillHere=find();gear.stop();assert.equal(find(),stillHere);
    // Stand beside the driver's door and trigger the same takeover used in ordinary traffic.
    g.player.x=stillHere.x;g.player.z=stillHere.z+1.9;g.update(.12,{});g.act('interact');
    assert(g.boarding);for(let i=0;i<8;i++)g.update(.05,{});
    g.save();g.destroy();gear=restore();assert(g.boarding);assert.equal(find().x,stillHere.x);
    for(let i=0;i<110&&g.boarding;i++)g.update(.05,{});
    assert.equal(g.vehicle,find());g.vehicle.fuel=.41;g.save();
    g.destroy();gear=restore();assert.equal(g.vehicle,find());assert.equal(g.vehicle.fuel,.41);assert(gear.complete);
    g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);g.save();g.destroy();restore();
    assert(!hasSeatedDriver(find()));assert.equal(find().fuel,.41);
  }finally{g?.destroy();globalThis.localStorage=oldStorage}
});

test('the final rival falls on melee contact, completes the job and stays down after reload',()=>{
  const saved=new Map(),previous=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  const place={id:'tackle',name:'Chuck’s',x:-110,z:45};
  const fixture={spawn:{x:0,z:0,a:0},bounds:{minX:-160,maxX:160,minZ:-160,maxZ:160},
    roads:[{x1:0,z1:-120,x2:0,z2:120,w:12}],blocks:[],ground:()=>'land',places:[place]};
  saved.set(progressSaveKey,JSON.stringify({v:3,x:54,z:67,a:0,style:null,crew:'Jason',health:100}));
  saved.set(progressKeys.loadout('Jason'),JSON.stringify({stage:'encounter',rivals:[{x:54,z:65.55,a:Math.PI,hp:1,color:'#706f51'}]}));
  let g;
  try{
    g=createGame(fixture);g.start('free');
    let gear=createLoadout(g,fixture,()=>{}),rival=gear.people[0];
    assert(gear.punch({heading:0,focus:rival}));assert.equal(gear.complete,false);
    for(let i=0;i<80;i++){g.update(1/60);gear.tick(1/60)}
    assert.equal(gear.complete,true);assert.equal(rival.pose,'down');assert.equal(rival.health,0);assert(rival.blood?.count);
    assert(gear.people.includes(rival));g.save();g.destroy();
    g=createGame(fixture);g.start('free');gear=createLoadout(g,fixture,()=>{});
    assert.equal(gear.complete,true);assert.equal(gear.people[0].hp,0);assert.equal(gear.people[0].blood.count,rival.blood.count);
  }finally{g?.destroy();globalThis.localStorage=previous}
});
