import test from 'node:test';
import assert from 'node:assert/strict';
import {aimWithPitch,verticalLook,horizontalLook,lookReversed,setLookReversed} from '../look-controls.js';

test('a right swipe turns toward a landmark on the right for every starting heading',()=>{
  try{
    for(const reversed of [false,true]){
      setLookReversed(reversed);assert.equal(lookReversed(),reversed);
      for(const initial of [0,1.32,-2.9,Math.PI]){
        const turn=horizontalLook(64,.006),newAngle=initial+turn;
        // The original straight-ahead landmark moves left across the camera after a rightward turn.
        const landmark=[Math.sin(initial),-Math.cos(initial)];
        const screenX=landmark[0]*Math.cos(newAngle)+landmark[1]*Math.sin(newAngle);
        assert.equal(Math.sign(screenX),reversed?1:-1);
        assert.equal(horizontalLook(-64,.006),-turn);
      }
    }
  }finally{setLookReversed(false)}
});

test('a landmark at eye level moves down the view after an upward drag',()=>{
  for(const screenY of [-48,48]){
    const pitch=verticalLook(screenY,.0046);
    const forward=10,viewY=-forward*Math.sin(pitch),depth=forward*Math.cos(pitch);
    const landmarkScreenY=-viewY/depth;
    assert.equal(Math.sign(landmarkScreenY),-Math.sign(screenY));
  }
});

test('walking, hood and wall-clipped cameras tilt by the same angle around their eye',()=>{
  const elevation=c=>Math.atan2(c.ty-c.y,Math.hypot(c.tx-c.x,c.tz-c.z));
  for(const neutral of [
    {x:8,y:4.8,z:8,tx:1,ty:.9,tz:1},
    {x:1,y:1.42,z:1,tx:1,ty:1.15,tz:-11},
    {x:.2,y:1.95,z:1,tx:0,ty:1.2,tz:0}
  ]){
    for(const deltaY of [-60,60]){
      const pitch=verticalLook(deltaY,.005),turned=aimWithPitch(neutral,pitch);
      assert.ok(Math.abs(elevation(turned)-elevation(neutral)-pitch)<1e-9);
      for(const k of ['x','y','z','tx','tz'])assert.equal(turned[k],neutral[k]);
    }
    assert.equal(aimWithPitch(neutral,0),neutral);
  }
});
