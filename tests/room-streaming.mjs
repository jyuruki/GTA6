import test from 'node:test';
import assert from 'node:assert/strict';
import {buildVenueSites} from '../venue-sites.js';
import {createWalkableWorld} from '../walkable-world.js';

test('a failed decorative atlas leaves the street running and can recover on a later visit',async()=>{
  const {venues}=buildVenueSites({box(){},tri(){},quad(){},cyl(){}},[],[]);
  const market=venues.find(v=>v.type==='grocery'),stream=createWalkableWorld({venues:[market]});
  const game={player:market.threshold,day:.55};
  await stream.open(market,game);
  const documentBefore=globalThis.document,warn=console.warn,errors=[];
  try{
    console.warn=(...args)=>errors.push(args);
    globalThis.document={createElement(){throw Error('Canvas allocation failed')}};
    assert.deepEqual(stream.visible(game,0),[]);
    assert.equal(errors.length,1);
    globalThis.document={createElement(){return {getContext:()=>null}}};
    assert.deepEqual(stream.visible(game,1),[]);
    const rooms=stream.visible(game,9);
    assert.equal(rooms.length,1);
    assert.equal(rooms[0].site.id,market.id);
    assert(rooms[0].scene.obstacles.length>0);
  }finally{
    console.warn=warn;
    if(documentBefore===undefined)delete globalThis.document;else globalThis.document=documentBefore;
  }
});


test('large campuses keep distant wings loaded and release them after leaving the site',async()=>{
  const {venues}=buildVenueSites({box(){},tri(){},quad(){},cyl(){}},[],[]);
  const zoo=venues.find(v=>v.type==='zoo'),world={venues:[zoo]},stream=createWalkableWorld(world);
  const wing=zoo.footprints.at(-1),game={player:wing.toWorld({x:0,z:-40}),day:.55};
  assert(Math.hypot(game.player.x-zoo.threshold.x,game.player.z-zoo.threshold.z)>185);
  const before=globalThis.document;
  try{
    globalThis.document={createElement(){return {getContext:()=>null}}};
    await stream.open(zoo,game);
    const rooms=stream.visible(game,0);
    assert(rooms.some(r=>r.place.id===wing.id),'inside the distant wing remains visible');
    const room=world.streamedRoom({id:zoo.id,section:wing.id});
    game.player=wing.toWorld({x:wing.bounds[1]+110,z:0});
    assert(stream.visible(game,1).includes(room),'hysteresis retains an already loaded garden');
    game.player={x:zoo.threshold.x+2000,z:zoo.threshold.z+2000};
    assert.deepEqual(stream.visible(game,2),[]);
    assert.equal(world.streamedRoom({id:zoo.id,section:wing.id}),undefined);
  }finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}
});
