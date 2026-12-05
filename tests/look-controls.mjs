import test from 'node:test';
import assert from 'node:assert/strict';
import {horizontalLook,lookReversed,setLookReversed} from '../look-controls.js';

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
