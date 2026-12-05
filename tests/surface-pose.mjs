import assert from 'node:assert/strict';
import test from 'node:test';
import {createRoadPose} from '../surface-pose.js';
import {createCameraClip} from '../camera.js';
import {createGame} from '../sim.js';

test('wheel plane, camera and mountain obstacles use the same absolute height',()=>{
  const slope=(x,z)=>107+.12*x-.20*z;
  const roadPose=createRoadPose({heightAt:slope}),car={x:0,z:0,a:0,style:'sport'};
  const first=roadPose(car);
  assert.ok(Math.abs(first.height-107)<1e-8);
  assert.ok(Math.abs(Math.tan(first.pitch)-.20)<1e-8);
  assert.ok(Math.abs(Math.tan(first.bank)+.12)<1e-8);
  car.a=Math.PI;
  assert.ok(roadPose(car).pitch<0);
  assert.equal(roadPose({...car,style:'boat'}).height,0);
  const clip=createCameraClip({blocks:[{x:0,z:4,w:7,d:1,baseY:107,h:4}]});
  assert.ok(clip(car,108,{x:0,y:110,z:10}).z<3.5);
});

test('the same throttle climbs a slope more slowly than its downhill return',()=>{
  function run(grade) {
    const g=createGame({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},roads:[{x1:0,z1:-180,x2:0,z2:180,w:16}],
      blocks:[],places:[],spawn:{x:0,z:0,a:0},heightAt:(x,z)=>50-z*grade,ground:()=>'land'});
    try{
      g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);
      for(let i=0;i<90;i++)g.update(1/60,{throttle:1});
      return g.vehicle.speed;
    }finally{g.destroy()}
  }
  assert.ok(run(.15)+2<run(-.15));
});
