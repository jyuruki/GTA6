import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createLoadout} from '../loadout.js';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
import {seatedActors} from '../vehicle-cabin.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';

const mesh={box(){},quad(){},tri(){},cyl(){},water(){},material(){}};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function storage(t){
  const saved=new Map(),old=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>{globalThis.localStorage=old});
  return saved;
}
test('switching between districts preserves each driver, vehicle, destination, wallet, health and wanted case',t=>{
  const saves=storage(t),world=buildStateWorld(mesh),events=[];
  let g=createGame(world,{event:name=>{if(name.startsWith('switch'))events.push([name,g.protagonist,g.cash,g.player.x])}});
  g.start('free');
  const luciaCar=g.vehicle,lucia={...g.player};
  const original=g.switchDestination;
  assert.equal(original.name,'Jason');assert(gap(original,lucia)>500);
  assert.equal(luciaCar.companion,null);
  g.cash=435;g.health=73;g.act('fire');
  assert.equal(g.heat,1);const phase=g.wantedState;
  g.act('switch');
  assert.equal(g.protagonist,'Jason');assert.equal(g.cash,180);assert.equal(g.health,100);assert.equal(g.heat,0);
  assert.equal(gap(g.player,original),0);assert.equal(gap(g.switchDestination,lucia),0);
  assert.notEqual(g.vehicle,luciaCar);assert.equal(g.vehicle.companion,null);
  assert.deepEqual(seatedActors(luciaCar,[0,60,0],{height:0,bank:0,pitch:0}).map(p=>p.lead),['Lucia']);
  assert.deepEqual(events.map(e=>e.slice(0,3)),[['switch-away','Lucia',435],['switch','Jason',180]]);
  assert.equal(events[0][3],lucia.x);assert.equal(events[1][3],g.player.x);
  g.cash=197;g.health=88;const jasonCar=g.vehicle;
  g.act('switch');
  assert.equal(g.vehicle,luciaCar);assert.equal(luciaCar.inactiveLead,undefined);assert.equal(jasonCar.inactiveLead,'Jason');
  assert.equal(g.heat,1);assert.equal(g.wantedState,phase);
  assert.equal(g.health,73);assert.equal(g.cash,435);assert.equal(gap(g.player,lucia),0);
  g.destroy();
  g=createGame(world);g.resume();
  g.act('switch');
  assert.equal(g.protagonist,'Jason');assert.equal(gap(g.player,original),0);
  assert.equal(g.cash,197);assert.equal(g.health,88);assert.equal(g.vehicle.color,jasonCar.color);
  assert.equal(g.cars.filter(v=>v.color===jasonCar.color&&gap(v,g.player)<1).length,1);
  assert.equal(g.heat,0);assert.equal(g.switchDestination.name,'Lucia');
  g.destroy();
  const [key,value]=[...saves][0],old=JSON.parse(value);
  delete old.standby;saves.set(key,JSON.stringify(old));
  g=createGame(world);g.resume();
  assert.equal(g.protagonist,'Jason');assert.equal(g.cash,197);
  assert.equal(g.switchDestination.name,'Lucia');assert(gap(g.switchDestination,g.player)>500);
  g.destroy();
});

test('a solo driver uses one door, leaves a visitable pedestrian and returns to the same room or pavement after reloading',t=>{
  storage(t);
  const world=buildWorld(mesh);let g=createGame(world);
  g.start('free');const v=g.vehicle;
  g.act('interact');assert(g.boarding);assert(!g.canSwitchCharacter);assert(!v.boarding.passenger);
  g.act('switch');assert.equal(g.protagonist,'Lucia');
  finishVehicleTransition(g);
  const position={...g.player};
  g.act('courier-round');const order=g.courier.target.id;
  g.act('switch');assert.equal(g.sideActive,false);assert.equal(g.heat,0);
  const waiting=g.people.find(p=>p.lead==='Lucia');
  assert(waiting);assert.equal(gap(waiting,position),0);
  for(let i=0;i<70;i++)g.update(.016,{throttle:1});
  assert.equal(gap(waiting,position),0);assert.equal(gap(g.switchDestination,position),0);
  g.act('switch');assert.equal(g.vehicle,null);assert.equal(g.courier.target.id,order);
  const interior={id:'test-room',name:'Gallery',floor:1};
  assert(g.syncInterior({...position,x:position.x+3,y:6},interior));
  const inside={...g.player};
  g.act('switch');assert.equal(g.interior,null);
  assert.equal(g.switchDestination.place,'Gallery');assert.equal(gap(g.switchDestination,inside),0);
  g.destroy();g=createGame(world);g.resume();assert.equal(g.protagonist,'Jason');
  g.act('switch');assert.equal(g.interior.id,'test-room');assert.equal(g.player.worldY,6);
  assert.equal(gap(g.player,inside),0);assert.equal(g.courier.target.id,order);
  assert(g.cars.find(c=>c.style===v.style&&c.color===v.color&&gap(c,v)<1));g.destroy();
});

test('shared story scenes reunite the leads and free roam leaves the former passenger at the scene',t=>{
  storage(t);
  const world=buildWorld(mesh),g=createGame(world);g.start('free');
  const remote=g.switchDestination;assert(gap(remote,g.player)>40);
  g.act('mission');g.act('skip');assert.equal(g.vehicle.companion,'Jason');
  g.act('switch');assert.equal(g.protagonist,'Jason');assert.equal(g.vehicle.companion,'Lucia');
  g.act('roam');assert.equal(g.vehicle.companion,null);const scene=g.switchDestination;
  assert(gap(scene,g.player)<10);assert(g.people.find(p=>p.lead==='Lucia'));
  g.act('switch');assert.equal(g.protagonist,'Lucia');assert.equal(g.vehicle,null);
  g.act('job');const target=g.target.id;
  g.act('switch');assert.equal(g.sideActive,false);
  g.act('switch');assert(g.sideActive);assert.equal(g.target.id,target);
  g.destroy();
});

test('a shared legacy weapon inventory migrates once to the saved active lead, then both ammunition counts survive switches and reload',t=>{
  const saved=storage(t),world=buildWorld(mesh),previous='leonida-drive.loadout.1';
  saved.set('leonida-drive.campaign.3',JSON.stringify({v:3,crew:'Jason',...world.spawn,style:null,cash:510,health:90}));
  saved.set(previous,JSON.stringify({owned:['moreland'],equipped:'moreland',rounds:{moreland:3,sidearm:4},reserve:{moreland:15,sidearm:9}}));
  let g,gear;
  const reopen=()=>{
    g=createGame(world,{event(name){
      if(name==='switch-away')gear.save();
      if(name==='switch')gear=createLoadout(g,world,()=>{});
    }});
    g.resume();gear=createLoadout(g,world,()=>{});
  };
  reopen();assert.equal(gear.owner,'Jason');assert.equal(gear.equipped,'moreland');
  assert.equal(gear.ammo,'Moreland 850  3 / 15');assert(gear.fire());assert.equal(gear.ammo,'Moreland 850  2 / 15');
  g.act('switch');assert.equal(gear.owner,'Lucia');assert.deepEqual(gear.owned,['sidearm']);
  assert.equal(gear.ammo,'Sidearm  12 / 36');assert(gear.fire());assert.equal(gear.ammo,'Sidearm  11 / 36');
  assert.equal(saved.get(previous+'.migrated'),'Jason');
  g.destroy();reopen();
  assert.equal(g.protagonist,'Lucia');assert.equal(gear.ammo,'Sidearm  11 / 36');
  g.act('switch');assert.equal(gear.equipped,'moreland');assert.equal(gear.ammo,'Moreland 850  2 / 15');
  gear.choose('sidearm');assert.equal(gear.ammo,'Sidearm  4 / 9');
  g.destroy();
});
