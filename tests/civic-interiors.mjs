import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCivicVenue} from '../civic-venues.js';
import {geometry,move,nearest,stateFor} from '../interior.js';
import {openFloor,routeToNode} from '../venue-routes.js';

const atlas=(width,height)=>({width,height,getContext:()=>null});
const services={
  hospital:['treatment'],police:['report'],grocery:['groceries','snack','drink','meal'],
  convenience:['snack','coffee','drink','meal'],gas:['fuel','coffee','drink','till'],
  mall:['book','apparel','arcade','shopping','meal','coffee']
};

for(const [type,expected] of Object.entries(services)){
  test(type+' has usable public floors, counters and a walking route to every named stop',()=>{
    const scene=buildCivicVenue(type,geometry(false),atlas,{name:'Test venue'});
    assert.ok(openFloor(scene,scene.spawn.x,scene.spawn.z));
    assert.equal(new Set(scene.nodes.map(n=>n.zone)).size,scene.nodes.length);
    assert.deepEqual(new Set(scene.nodes.map(n=>n.action).filter(Boolean)),new Set(expected));
    if(type==='mall'){
      assert.equal(scene.nodes.length,9);
      assert.ok((scene.bounds[1]-scene.bounds[0])*(scene.bounds[3]-scene.bounds[2])<1400);
    }
    for(const n of scene.nodes){
      const p=stateFor(scene),route=routeToNode(scene,p,n);
      assert.ok(n.zone&&n.focus&&route,n.label);
      for(const step of route){
        let d=Math.hypot(p.x-step.x,p.z-step.z);
        for(let i=0;i<2200&&d>.15;i++){
          const size=Math.min(.085,d),dx=step.x-p.x,dz=step.z-p.z;
          move(scene,p,size*dx/d,size*dz/d);d=Math.hypot(p.x-step.x,p.z-step.z);
        }
        assert.ok(d<.2,'Room walking controller must clear the route to '+n.zone);
      }
      assert.equal(nearest(scene,p),n,n.zone+' must be actionable at the end of the plan');
    }
  });
}
