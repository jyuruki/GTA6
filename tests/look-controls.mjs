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

test('an overhead camera keeps a finite horizontal basis, a centered overhead sight and the same yaw on the way back down',async()=>{
  const {cameraRight}=await import('../look-controls.js');
  const {projectStreetView}=await import('../combat-view.js');
  for(const a of [0,1.28,-2.5]){
    const cam={x:5100,y:3,z:-1260,tx:5100+4*Math.sin(a),ty:1,tz:-1260-4*Math.cos(a),fov:60};
    const top=aimWithPitch(cam,Math.PI/2);
    assert.equal(top.x,top.tx);assert.equal(top.z,top.tz);assert.ok(top.ty>top.y);
    const right=cameraRight([0,1,0],top.viewHeading);
    assert.ok(Math.abs(right[0]-Math.cos(a))<1e-8&&Math.abs(right[2]-Math.sin(a))<1e-8);
    const project=projectStreetView(top,2,()=>0),aim=project({x:cam.x,y:36,z:cam.z},0);
    assert.equal(aim.x,.5);assert.equal(aim.y,.5);
    assert.ok(project({x:cam.x+right[0],y:36,z:cam.z+right[2]},0).x>.5);
    const down=aimWithPitch(cam,-Math.PI/2);
    assert.equal(down.x,down.tx);assert.equal(down.z,down.tz);assert.ok(down.ty<down.y);
    const back=aimWithPitch(cam,1.52);
    assert.ok(Math.abs(Math.atan2(back.tx-back.x,back.z-back.tz)-a)<1e-8);
  }
});
