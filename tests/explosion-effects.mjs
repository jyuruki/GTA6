import test from 'node:test';
import assert from 'node:assert/strict';
import {addBlast,MAX_BLASTS,blastLifetime,visitExplosionParticles,visitExplosionDebris,explosionCamera,explosionLights} from '../explosion-effects.js';
import {createSkyTraffic} from '../sky-rockets.js';
const eye=[0,3,12],right=[1,0,0],up=[0,1,0];
function particles(bursts){
  const result=[];visitExplosionParticles({bursts},eye,right,up,(...p)=>result.push(p));return result;
}
test('a car blast has a broad fire front, lingering rising smoke and a finite shared particle budget',()=>{
  const burst={x:0,y:1,z:0,kind:'vehicle',scale:6.2,age:.2};
  const flash=particles([burst]);assert(flash.length>30);
  assert(flash.some(p=>p[11]===3),'hot fire and embers');
  assert(Math.max(...flash.map(p=>Math.abs(p[0])))>3);
  burst.age=3;const smoke=particles([burst]);assert(smoke.length>8);assert(smoke.every(p=>p[11]===2));
  assert(smoke.every(p=>p[1]>burst.y+3));
  burst.age=blastLifetime(burst);assert.equal(particles([burst]).length,0);
  const chain=Array.from({length:MAX_BLASTS},(_,i)=>({...burst,x:i*4,age:.2}));
  assert(particles(chain).length<=560);
  for(const p of particles(chain))assert(p.slice(0,9).every(Number.isFinite));
});
test('coincident impact reports coalesce; overflow does not evict visible fire or prevent cleanup',()=>{
  const bursts=[];addBlast(bursts,{x:0,y:1,z:0,kind:'vehicle',scale:6.2});
  addBlast(bursts,{x:0,y:1,z:1,kind:'ground'});assert.equal(bursts.length,1);assert.equal(bursts[0].scale,6.2);
  for(let i=1;i<60;i++)addBlast(bursts,{x:i*10,y:1,z:0,kind:'ground'});
  assert.equal(bursts.length,MAX_BLASTS);assert.equal(bursts[0].x,0);
  const sky=createSkyTraffic({heightAt:()=>0},{},{cars:()=>[],air:()=>[]});
  sky.burst({x:0,y:1,z:0,kind:'vehicle'});sky.tick(8,false,{x:0,z:0});assert.equal(sky.scene.bursts.length,0);
});
test('blast debris is finite and camera kick honors distance and reduced motion without mutating the camera',()=>{
  const p={x:0,y:1,z:0,kind:'vehicle',age:.2},scene={bursts:[p]},cam={x:0,y:3,z:12,tx:0,ty:1,tz:0};
  const before={...cam},kick=explosionCamera(cam,scene);
  assert.notDeepEqual(kick,cam);assert.deepEqual(cam,before);
  assert.equal(explosionCamera(cam,scene,true),cam);
  assert.equal(explosionCamera({...cam,z:120},scene).tx,cam.tx);
  assert(explosionLights(scene,eye)[3]>0);
  let count=0;visitExplosionDebris(p,(a,b,c)=>{assert([...a,...b,...c].every(Number.isFinite));count++});assert(count>0&&count<=20);
  p.age=3;assert.deepEqual(Array.from(explosionLights(scene,eye)),Array(8).fill(0));
  count=0;visitExplosionDebris(p,()=>count++);assert.equal(count,0);
});
