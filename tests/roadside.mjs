import test from 'node:test';
import assert from 'node:assert/strict';
import {signalState,lensLit,lensMaterial} from '../road-signals.js';
import {createCollisionWorld} from '../physics.js';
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

test('named stops, real piers and trail overlooks have local activity on walkable ground',()=>{
  for(const build of [buildWorld,buildStateWorld]){
    const w=build(mesh),phys=createCollisionWorld(w);
    const stops=w.roadside.destinations;
    assert.equal(stops.length,w.roadside.counts.destination);
    const ids=new Set(stops.map(s=>s.id));
    for(const p of w.places){
      const served=ids.has(p.id)||w.venues?.some(v=>v.id===p.id)||w.trails?.some(t=>t.id===p.id)
        ||w.interchanges?.some(j=>j.id===p.id)||['keyquay','marina','oceanhotel','pelicanpier','keybridge'].includes(p.id);
      assert.ok(served,p.name);
    }
    for(const s of stops){
      const positions=new Set();
      for(let t=0;t<16;t++){
        const person=w.venuePeopleAt(t,s).find(v=>v.id===s.id+'-visitor');
        assert.ok(person,s.id);assert.ok(Math.hypot(person.x-s.x,person.z-s.z)<3);
        assert.equal(phys.hit(person,.30),false,s.id+' visitor obstructed');
        assert.notEqual(w.terrain(person.x,person.z),'water');
        positions.add(person.x+','+person.z);
      }
      assert.ok(positions.size>3,s.id+' visitor should move');
    }
    for(const trail of w.trails||[]){
      for(const t of [0,18,29,45]){
        const walker=w.venuePeopleAt(t,trail.trailhead).find(p=>p.id===trail.id+'-hiker');
        const observer=w.venuePeopleAt(t,trail.lookout).find(p=>p.id===trail.id+'-watcher');
        for(const p of [walker,observer]){
          assert.equal(w.trailAt(p.x,p.z)?.id,trail.id);
          assert.equal(phys.hit(p,.30),false,trail.name);
        }
      }
    }
    for(const d of w.docks||[]){
      if(d.id==='keyquay')continue;
      const cast=w.venuePeopleAt(8,d);
      for(const suffix of ['-pier','-crew']){
        const p=cast.find(a=>a.id===d.id+suffix);
        assert.ok(p,d.id);assert.equal(phys.hit(p,.30),false,d.id);
        assert.ok(w.heightAt(p.x,p.z)>=d.y-.001);
      }
    }
    assert.deepEqual(w.venuePeopleAt(5,{x:-70000,z:70000}),[]);
  }
});
