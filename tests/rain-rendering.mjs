import test from 'node:test';
import assert from 'node:assert/strict';
import {captureRainRoofs,cloudCover,createWeatherEffects,skyFlash} from '../weather-effects.js';
import {lampBroken} from '../render.js';
import {vehicleDamageProfile} from '../bodywork.js';
const forward=[0,0,-1],right=[1,0,0],up=[0,1,0];
const cam={x:0,y:2.5,z:6};
function submit(visit,weather,time=0){
  const effects=[];
  visit({cam,weather,simTime:time,cars:[]},forward,right,up,.75,(x,y,z,ux,uy,uz,vx,vy,vz,col,alpha,kind)=>effects.push({x,y,z,col,alpha,kind}));
  return effects;
}
test('exterior drops stop under the same rotated canopy as the drawn mesh',()=>{
  const builder={box(){}},nearby=captureRainRoofs(builder),turn=.47;
  builder.box(0,4.5,0,17,.3,9,'#abb',turn);
  const world={heightAt:()=>0};
  const roofed=createWeatherEffects(world,lampBroken,vehicleDamageProfile,nearby);
  const exposed=createWeatherEffects(world,lampBroken,vehicleDamageProfile,()=>[]);
  const rain={rain:1,wetness:0,wind:.74},drops=submit(roofed,rain),plain=submit(exposed,rain);
  const inside=p=>Math.abs(p.x*Math.cos(turn)+p.z*Math.sin(turn))<8.5&&Math.abs(-p.x*Math.sin(turn)+p.z*Math.cos(turn))<4.5&&p.y<4.65;
  assert.ok(plain.some(inside));assert.ok(drops.length>80);assert.ok(drops.length<plain.length);assert.ok(drops.every(p=>!inside(p)));
  assert.ok(drops.some(p=>p.y>4.65));assert.ok(drops.some(p=>p.y<2));
  assert.deepEqual(submit(roofed,{rain:0,wetness:0,wind:.1}),[]);
});
test('wet signal reflections follow the traffic clock after rain has stopped',()=>{
  const arm={head:{x:0,y:5,z:-12},dx:0,dz:-1,offset:0,group:0};
  const world={heightAt:()=>0,surface:()=> 'paved',trafficSignals:[{x:0,z:-12,arms:[arm]}]};
  const visit=createWeatherEffects(world,lampBroken,vehicleDamageProfile,()=>[]);
  const wet={rain:0,wetness:.85,wind:.1};
  for(const [time,component] of [[2,1],[23,0]]){
    const reflected=submit(visit,wet,time);
    assert.ok(reflected.length>5);
    assert.ok(reflected.every(p=>p.kind===1&&p.z>arm.head.z&&p.z<cam.z&&p.y>0));
    assert.equal(reflected[0].col[component],1);
  }
  assert.equal(cloudCover({weather:{cloud:.07}}),0);
  assert.ok(skyFlash({weather:{lightning:1},reducedMotion:true})<.1);
});
