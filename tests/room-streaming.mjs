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
