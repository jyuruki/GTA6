// All gameplay cameras use the same heading: zero is north and positive turns right.
let reversed=false;
try{reversed=globalThis.localStorage?.getItem('ld-look-horizontal')==='reversed'}catch{}
export function lookReversed(){return reversed}
export function setLookReversed(value){
  reversed=!!value;
  try{globalThis.localStorage?.setItem('ld-look-horizontal',reversed?'reversed':'standard')}catch{}
}
export function horizontalLook(delta,sensitivity){return (reversed?-1:1)*delta*sensitivity}

// Screen Y increases downward. A positive camera pitch aims above the horizon.
export function verticalLook(screenDelta,sensitivity){return -screenDelta*sensitivity}

// Apply the player's tilt after the camera boom has cleared nearby walls.
// A shortened boom then gives the same viewing angle as a long, unobstructed one.
export function aimWithPitch(camera,pitch){
  if(!pitch)return camera;
  const distance=Math.hypot(camera.tx-camera.x,camera.tz-camera.z);
  if(distance<.001)return camera;
  const neutral=Math.atan2(camera.ty-camera.y,distance);
  const angle=Math.max(-1.35,Math.min(1.35,neutral+pitch));
  return {...camera,ty:camera.y+distance*Math.tan(angle)};
}
