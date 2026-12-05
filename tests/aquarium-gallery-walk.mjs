import assert from 'node:assert/strict';
import test from 'node:test';
import {geometry,nearest} from '../interior.js';
import {openFloor,clearLeg,restoreWalkPosition} from '../venue-routes.js';
import {wildlifeCampus} from '../wildlife-campus.js';

test('aquarium entrance, curved viewing bays and school column share the walkable hall',()=>{
  const campus=wildlifeCampus({type:'aquarium'});
  const scene=campus.sections[0].build(geometry(false),(width,height)=>({width,height}));
  assert.ok(clearLeg(scene,scene.spawn,{x:0,z:6.1}));
  assert.ok(openFloor(scene,0,4.1));assert.equal(openFloor(scene,-2.75,4.1),false);
  for(const side of [-1,1]){
    assert.ok(openFloor(scene,side*3.0,-2));assert.equal(openFloor(scene,side*4.5,-2),false);
  }
  for(const zone of ['Migration Atrium','Silver Current','Predator Tunnel']){
    const stop=scene.nodes.find(s=>s.zone===zone);
    assert.ok(stop,zone);assert.equal(nearest(scene,stop),stop);
    assert.ok(scene.tour.includes(stop),zone+' is on the walking tour');
    assert.equal(scene.present(stop,0),stop.message);assert.ok(Number.isFinite(stop.focus.y));
  }
  for(const line of scene.walkPaths)for(let i=1;i<line.length;i++)
    assert.ok(clearLeg(scene,line[i-1],line[i]),'public passage to '+JSON.stringify(line[i]));
});

test('a save in the schooling tank resumes on the adjoining promenade',()=>{
  const scene=wildlifeCampus({type:'aquarium'}).sections[0].build(geometry(false),(width,height)=>({width,height}));
  const oldPosition={x:-2.75,z:4.1};
  assert.equal(openFloor(scene,oldPosition.x,oldPosition.z),false);
  const restored=restoreWalkPosition(scene,oldPosition);
  assert(openFloor(scene,restored.x,restored.z));
  assert(Math.hypot(restored.x-oldPosition.x,restored.z-oldPosition.z)<4);
  assert.equal(restoreWalkPosition(scene,restored),restored);
});
