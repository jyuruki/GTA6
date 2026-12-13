import test from 'node:test';
import assert from 'node:assert/strict';
import {createCameraClip,walkView} from '../camera.js';
const clip=createCameraClip({blocks:[{x:0,z:4,w:6,d:1,h:5}],solids:[{x:4,z:0,r:.3,h:1.6}]});
test('camera stays on the player side of a wall during a turn',()=>{
 const p={x:0,z:0},eye={x:2,z:9,y:3};
 clip(p,1,eye);
 assert.ok(eye.z>2.8&&eye.z<3.5);
 assert.ok(Math.abs(eye.x/eye.z-2/9)<1e-9);
});
test('camera clears low props when looking from above, and clips against them at eye level',()=>{
 assert.equal(clip({x:0,z:0},3,{x:8,y:3,z:0}).x,8);
 assert.ok(clip({x:0,z:0},1,{x:8,y:1,z:0}).x<3.6);
});

test('a player against an interior wall keeps a clear, steady view when orbiting the corner',()=>{
  const p={x:.65,z:3.04},floor=.183;
  let first=false,switches=0;
  for(let i=0;i<720;i++){
    const yaw=i*Math.PI/360;
    const eye={x:p.x-5.1*Math.sin(yaw),z:p.z+5.1*Math.cos(yaw),y:2.5,fov:66};
    clip(p,1.2+floor,eye);
    const result=walkView(p,floor,eye,yaw,first);
    if(!!result.walkEye!==first)switches++;
    first=!!result.walkEye;
    if(first){
      assert.ok(Math.abs(Math.sin(yaw)-(result.tx-result.x)/3)<1e-8);
      assert.ok(Math.abs(result.y-floor-1.608)<1e-6);
      assert.equal(result.x,p.x);assert.equal(result.z,p.z);
    }else assert.ok(Math.hypot(eye.x-p.x,eye.z-p.z)>1.071);
  }
  assert.equal(switches,3);
});
