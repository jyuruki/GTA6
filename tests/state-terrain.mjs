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

test('bridge railings open into the three-way Keys junction and remain solid beside open water',()=>{
  // Where the Big Pine approach meets the north-south causeway, three bridges
  // meet over water. All six travel lanes must enter the shared junction.
  const approach=world.roads.find(r=>r.deck&&Math.hypot(r.x2-1497,r.z2-4562)<1);
  assert.ok(approach,'Big Pine bridge approach');
  const node={x:approach.x2,z:approach.z2};
  const arms=world.roads.filter(r=>(r.x1===node.x&&r.z1===node.z)||(r.x2===node.x&&r.z2===node.z));
  assert.equal(arms.length,3);
  assert.equal(world.terrain(node.x,node.z),'water');
  const city=createCollisionWorld(world);
  for(const r of arms){
    const fromStart=r.x1===node.x&&r.z1===node.z;
    const dx=((fromStart?r.x2:r.x1)-node.x)/r.lengthMetres,dz=((fromStart?r.z2:r.z1)-node.z)/r.lengthMetres;
    const at=(distance,offset)=>({x:node.x+dx*distance-dz*offset,z:node.z+dz*distance+dx*offset});
    for(const side of [-1,1]){
      const lane=at(42,side*2),car={...lane,a:Math.atan2(-dx,dz),style:'sport'};
      const contacts=city.move(car,car.a,-dx*42,-dz*42);
      assert.equal(contacts.length,0,'a bridge-to-bridge turn must be reachable by a full-size car');
      assert.ok(city.hit(at(70,side*(r.w/2+.58)),.1),'the outer guardrail stays solid along open water');
    }
  }
});
