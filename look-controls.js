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

export const lookLimit=Math.PI/2;
export function cameraRight(forward,heading=0){
  const flat=Math.hypot(forward[0],forward[2]);
  return flat>1e-8?[-forward[2]/flat,0,forward[0]/flat]:[Math.cos(heading),0,Math.sin(heading)];
}
export function aimWithPitch(camera,pitch){
  if(!pitch)return camera;
  const dx=camera.tx-camera.x,dz=camera.tz-camera.z,flat=Math.hypot(dx,dz),dy=camera.ty-camera.y;
  const neutral=Math.atan2(dy,flat),tilt=Math.max(-lookLimit,Math.min(lookLimit,pitch));
  // Preserve the neutral chase angle at small tilts, then fade its contribution
  // out at the pole so every camera, including a clipped boom, reaches vertical.
  const weight=Math.min(1,Math.max(0,(Math.abs(tilt)-.75)/(lookLimit-.75)));
  const angle=tilt+neutral*(1-weight);
  if(flat>.001&&Math.abs(angle)<1.2)return {...camera,ty:camera.y+flat*Math.tan(angle)};
  const heading=flat>1e-8?Math.atan2(dx,-dz):camera.viewHeading||0,length=Math.max(1,Math.hypot(flat,dy));
  const horizon=Math.abs(tilt)===lookLimit?0:Math.cos(angle)*length;
  return {...camera,viewHeading:heading,tx:camera.x+horizon*Math.sin(heading),
    ty:camera.y+length*Math.sin(angle),tz:camera.z-horizon*Math.cos(heading)};
}
