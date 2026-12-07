import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';

const store = new Map();
globalThis.localStorage = {
  getItem: key => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
  removeItem: key => store.delete(key)
};
const world = {
  kind: 'state', spawn: {x: 0, z: 0, a: Math.PI / 2},
  bounds: {minX: -500, maxX: 5200, minZ: -600, maxZ: 600},
  roads: [
    {x1: -400, z1: 0, x2: 2300, z2: 0, w: 14},
    {x1: 2300, z1: 0, x2: 4450, z2: 0, w: 14},
    {x1: 4450, z1: 0, x2: 4450, z2: 550, w: 12}
  ],
  places: [{id: 'city', name: 'City', x: 0, z: 0}, {id: 'park', name: 'Park', x: 4455, z: 240}],
  blocks: [{x: 4450, z: 240, w: 17, d: 20}], solids: [],
  ground: () => 'land'
};
const collision = createCollisionWorld(world);
const sim = createGame(world);
sim.start('story');
assert.equal(sim.status, 'play');
for (const action of ['mission', 'job', 'goneFishing']) sim.act(action);
assert.equal(sim.nextMission, '');
assert.equal(sim.missionActive, false);
assert.equal(sim.sideActive, false);
assert.equal(sim.items.length, 0);
assert.equal(sim.availableEpisodes.length, 0);
assert(sim.cars.every(v => !['boat', 'seaplane'].includes(v.style)));
assert.deepEqual(sim.snapToRoad(world.places[1]), {x: 4450, z: 240});
const route = sim.roadRoute(world.places[0], world.places[1]);
assert(route.some(p => p.x === 2300 && p.z === 0));
assert(route.some(p => p.x === 4450 && p.z === 0));

sim.serviceVehicle('#326b45');
const v = sim.vehicle;
v.damaged = .22;
sim.act('pause');
assert.equal(sim.travelTo(world.places[1]), true);
assert.equal(sim.status, 'pause');
assert.equal(sim.vehicle, v);
assert.equal(v.color, '#326b45');
assert.equal(v.damaged, .22);
assert(Math.hypot(v.x-4450, v.z-240) < 40);
assert(collision.canPlace(v,sim.cars), 'travel must clear the obstructed destination, parked traffic and scenery');
assert(sim.cars.length >= 4 && sim.cars.every(c => Math.hypot(c.x-v.x, c.z-v.z) <= 315));
assert.equal(sim.travelTo('missing'), false);
const persisted = {...sim.player};sim.destroy();

const state = createGame(world);
state.resume();
assert.equal(state.vehicle.color, '#326b45');
assert(Math.hypot(persisted.x-state.player.x,persisted.z-state.player.z)<.02);
assert(collision.canPlace(state.vehicle,state.cars), 'loading a save must keep traffic clear of the restored vehicle');
state.act('interact');finishVehicleTransition(state);
assert.equal(state.vehicle,null);
assert.equal(state.travelTo('city'),true);
assert.equal(state.vehicle,null);
assert(Math.hypot(state.player.x,state.player.z)<40);
state.destroy();

const district = createGame({...world, kind:'district'});
district.start('free');
assert(!district.travelTo('park'));
district.save();
assert(store.has('leonida-drive.campaign.3'));
assert(store.has('leonida-drive.state.1'));
district.reset();
assert(!store.has('leonida-drive.campaign.3'));
assert(store.has('leonida-drive.state.1'));
const savedOnFoot = createGame(world);
savedOnFoot.start();
assert.equal(savedOnFoot.vehicle,null);
assert(savedOnFoot.cars.every(car => !collision.touchesVehicle(savedOnFoot.player,.4,car)));
savedOnFoot.reset();
assert(!store.has('leonida-drive.state.1'));
console.log('Regional travel, routing, traffic streaming and independent saves passed.');
