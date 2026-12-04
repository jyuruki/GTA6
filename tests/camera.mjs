import test from 'node:test';
import assert from 'node:assert/strict';
import {createCameraClip} from '../camera.js';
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
