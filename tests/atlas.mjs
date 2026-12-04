import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';

const mesh={box(){},quad(){},tri(){},cyl(){},water(){},material(){}};
const world=buildStateWorld(mesh);

test('every atlas destination has a continuous driving route from Ocean Beach',()=>{
  const game=createGame(world);
  try {
    for(const place of world.places) {
      const route=game.roadRoute(world.spawn,place);
      assert.ok(route.length>=2,place.name);
      for(let i=1;i<route.length;i++) {
        const a=route[i-1],b=route[i];
        const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/25));
        for(let j=0;j<=count;j++) {
          const x=a.x+(b.x-a.x)*j/count,z=a.z+(b.z-a.z)*j/count;
          const lane=game.snapToRoad({x,z});
          assert.ok(Math.hypot(lane.x-x,lane.z-z)<3.1,'GPS left the road to '+place.name);
          assert.notEqual(world.ground(x,z),'water','Missing road surface to '+place.name);
        }
      }
    }
  } finally {game.destroy()}
});
test('all named destinations allow fast travel and acceleration from a standstill',()=>{
  const game=createGame(world);
  try {
    game.start('free');
    const original=game.vehicle;
    for(const place of world.places) {
      assert.ok(game.travelTo(place),place.name);
      assert.equal(game.vehicle,original);
      for(let i=0;i<30;i++)game.update(1/60,{throttle:1});
      assert.ok(game.player.speed>.75,'Blocked arrival at '+place.name);
    }
  } finally {game.destroy()}
});
