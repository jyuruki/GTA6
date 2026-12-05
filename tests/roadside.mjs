import test from 'node:test';
import assert from 'node:assert/strict';
import {signalState,lensLit,lensMaterial} from '../road-signals.js';
import {buildStateWorld} from '../state-world.js';
import {buildWorld} from '../world.js';
const mesh={tri(){},quad(){},box(){},cyl(){},water(){},material(){}};

test('traffic-light heads show exactly the phase used by the approaching driver',()=>{
  for(const offset of [0,21,42])for(const group of [0,1]){
    const arm={offset,group};
    for(let t=-1;t<=48;t+=.5){
      const lit=[0,1,2].filter(i=>lensLit(lensMaterial(arm,i),t));
      assert.deepEqual(lit,[['red','yellow','green'].indexOf(signalState(t,offset,group))]);
      if(lit[0]===2)assert.equal(signalState(t,offset,1-group),'red');
    }
  }
  assert.equal(signalState(16.9,0,0),'green');
  assert.equal(signalState(17,0,0),'yellow');
  assert.equal(signalState(20,0,0),'red');
  assert.equal(signalState(20,0,1),'red');
});

test('both maps furnish real signal arms and the state has signed exits and local pools of light',()=>{
  for(const build of [buildStateWorld,buildWorld]){
    const w=build(mesh);
    assert.ok(w.trafficSignals.length>2);
    for(const j of w.trafficSignals)for(const arm of j.arms){
      const r=arm.road;
      assert.ok([r.signalAtStart,r.signalAtEnd].includes(arm));
      const distance=(j.x-arm.x)*arm.dx+(j.z-arm.z)*arm.dz;
      assert.ok(Math.abs(distance-arm.back)<.001);
      assert.ok(Math.abs(-arm.dz*(j.x-arm.x)+arm.dx*(j.z-arm.z)+arm.laneOffset)<.001);
    }
    const l=w.roadside.lights[0],near=w.roadside.lightsNear(l.x,l.z);
    assert.ok(near.includes(l));assert.ok(near.length<=4);
    if(w.kind==='state'){
      assert.equal(w.roadside.counts.guide,w.interchanges.length);
      assert.ok(w.roadside.counts.tree>100&&w.roadside.counts.shelter>10);
    }
  }
});
