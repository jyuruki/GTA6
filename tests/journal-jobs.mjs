import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../sim.js';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';

const meshes={box(){},tri(){},cyl(){},quad(){},water(){},material(){}};
const position=s=>[s.player.x,s.player.z,s.player.a,s.vehicle?.style];
function storage(){
  const values=new Map();
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
}
test('the two waterfront job leads preserve the parked car until the player visits the desk',()=>{
  storage();const w=buildStateWorld(meshes),g=createGame(w);g.start('free');
  const origin=position(g);
  for(const [action,phase,visit] of [['lateCheckout','valetPhase','valetDeskVisit'],['keyLento','marinaPhase','marinaOfficeVisit']]){
    g.act(action);
    assert.equal(g[phase],0);assert.deepEqual(position(g),origin);assert.ok(g.target);
    assert.equal(g[visit](),false);assert.equal(g[phase],0);
    g.act('roam');
  }
  g.destroy();
});
test('resuming a shelved campaign stage keeps the current player and car at the meeting',()=>{
  storage();const w=buildWorld(meshes),g=createGame(w);g.start('story');g.act('skip');const stage=g.stageIndex;
  g.act('roam');const marker=g.storyMeeting;
  assert.ok(marker&&g.vehicle);Object.assign(g.vehicle,{x:marker.x,z:marker.z,speed:0});Object.assign(g.player,{x:marker.x,z:marker.z});
  const arrived=position(g);g.act('mission');
  assert.equal(g.stageIndex,stage);assert.deepEqual(position(g),arrived);g.destroy();
});
