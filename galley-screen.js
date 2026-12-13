import {kitchenFrame} from './galley-stage.js';
import {chefGL} from './galley-gl.js';
import {chefSoftware} from './galley-software.js';
import {cookbook} from './kitchen.js';
import {displayName} from './crew-names.js';
import {cycleLength} from './galley-action.js';

let rig=null,release;
function createCamera(forceCPU=false){
  let canvas=document.createElement('canvas'),engine,gl;
  try{
    gl=!forceCPU&&canvas.getContext('webgl',{alpha:false,antialias:true,depth:true});
    if(gl)engine=chefGL(gl);
  }catch{
    gl?.getExtension?.('WEBGL_lose_context')?.loseContext();
    canvas=document.createElement('canvas');gl=null;
  }
  engine??=chefSoftware(canvas);
  canvas.className='stoveImage';
  canvas.dataset.renderer=gl?'webgl':'software';
  return {canvas,engine,gl};
}

function kitchenFoley(effect){
  let beat=-1,snap=-1;
  return (frame,seconds)=>{
    const {motion,station}=frame;
    if(!effect||frame.ready)return;
    const phase=seconds/cycleLength(frame.step);
    const pulse=Math.floor(phase*8);
    if(pulse!==beat){
      beat=pulse;
      if(station==='pan')effect(motion==='simmer'?'cook-bubble':'cook-sizzle');
      if(motion==='whisk'&&pulse%2===0)effect('cook-whisk');
      if(motion==='pour'&&pulse%8>=2&&pulse%8<=5)effect('cook-pour');
    }
    const stroke=Math.floor(phase*4+.019);
    if(stroke===snap)return;
    snap=stroke;
    if(motion==='dice'||motion==='mash')effect('cook-chop');
    if(motion==='peel'||motion==='zest')effect('cook-zest');
    if(['stir','simmer','saute','whisk','brush'].includes(motion)&&stroke%4===3)effect('cook-stir');
    if(['toss','flip','fold'].includes(motion)&&stroke%4===2)effect('cook-flip');
  };
}
export function cookScene(host,game,id,step,effect){
  clearTimeout(release);
  rig??=createCamera();
  const lead=game.protagonist,outfit=game.outfit(lead);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const sound=kitchenFoley(effect);
  let lastTime=-Infinity,view=-1,frameWidth=0,frameHeight=0,sizeDirty=true;
  function attach(){
    rig.canvas.setAttribute('aria-label',displayName(lead)+(step===3?' serving ':' cooking ')+cookbook[id].name);
    host.append(rig.canvas);sizeDirty=true;view=-1;
  }
  attach();
  const observer=typeof ResizeObserver==='function'&&new ResizeObserver(()=>{sizeDirty=true});
  observer?.observe(host);
  function draw(now,elapsed,angle){
    if(rig.gl?.isContextLost()){
      rig.canvas.remove();
      rig=createCamera(true);attach();
    }
    const {canvas,engine,gl}=rig;
    if(sizeDirty){
      frameWidth=host.clientWidth;frameHeight=host.clientHeight;
      if(!frameWidth||!frameHeight)return;
      sizeDirty=false;view=-1;
    }
    if(view===angle&&(reduced.matches||now-lastTime<(gl&&!engine.slow?1000/48:1000/28)))return;
    lastTime=now;
    const width=Math.round(Math.min(!gl?576:engine.slow?570:1144,frameWidth*Math.min(devicePixelRatio||1,1.75)));
    const height=Math.round(width*frameHeight/frameWidth);
    if(width!==canvas.width||height!==canvas.height){canvas.width=width;canvas.height=height}
    const time=reduced.matches?.813:Math.max(0,elapsed);
    const frame=kitchenFrame(id,step,time,lead,outfit,angle,game.day);
    engine.draw(frame);
    if(!reduced.matches)sound(frame,time);
    view=angle;host.classList.add('live');
  }
  function stop(){
    observer?.disconnect();
    rig.canvas.remove();host.classList.remove('live');
    // Let the next cooking step reuse the context and resident buffers.
    release=setTimeout(()=>{
      rig.engine.dispose();
      rig.gl?.getExtension('WEBGL_lose_context')?.loseContext();
      rig=null;
    },45000);
  }
  return {draw,stop};
}
