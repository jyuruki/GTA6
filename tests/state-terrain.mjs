import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
const sink={box(){},tri(){},quad(){},cyl(){},water(){}};
const world=buildStateWorld(sink),get=id=>world.places.find(p=>p.id===id);

test('Kalaga has drivable elevation and collidable trees from the same streamed tile',()=>{
  const park=get('park'),ix=Math.floor(park.x/world.sceneryTileSize),iz=Math.floor(park.z/world.sceneryTileSize);
  assert.ok(world.landHeightAt(park.x,park.z)>70);
  assert.equal(world.landHeightAt(world.spawn.x,world.spawn.z),0);
  const trunks=[],tile=world.sceneryTileSize;
  world.visitScenerySolids(ix*tile,iz*tile,(ix+1)*tile,(iz+1)*tile,t=>{trunks.push(t)});
  assert.ok(trunks.length>12);
  const tree=trunks.find(t=>t.kind==='pine'),physics=createCollisionWorld(world);
  assert.ok(tree&&physics.hit({x:tree.x,z:tree.z},.2));
  assert.equal(tree.baseY,world.landHeightAt(tree.x,tree.z));
  let triangles=0;
  world.drawSceneryTile({...sink,tri(){triangles++;},quad(){triangles+=2;}},ix,iz,0);
  assert.ok(triangles>trunks.length*5,'visible trunks and crowns accompany the collision forest');
});
test('Keys bridges carry the player above genuine mapped water, and marine docks have walkable tops',()=>{
  const causeway=get('keybridge');
  assert.equal(world.terrain(causeway.x,causeway.z),'water');
  assert.equal(world.ground(causeway.x,causeway.z),'land');
  assert.ok(world.heightAt(causeway.x,causeway.z)>4);
  assert.equal(world.landHeightAt(causeway.x,causeway.z),0);
  for(const id of ['keyquay','gellhornquay']){
    const d=world.docks.find(d=>d.id===id);assert.ok(d,id);
    const x=d.x+d.fx*(d.len-2),z=d.z+d.fz*(d.len-2);
    assert.equal(world.ground(x,z),'land');
    assert.ok(world.heightAt(x,z)>=d.y-.001);
  }
});
