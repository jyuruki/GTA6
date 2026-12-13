// Bake the same stride, hand contacts, effort and surface crossings as
// the street simulation. One Blender unit represents one metre.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {actorGeometry,actorMovement,actorElevation,articulatePoint} from '../../actor-model.js';
import {advanceSwim,swimGlide,swimPace,walkingBottom} from '../../swimming.js';
import {createSwimWake} from '../../swim-wake.js';
import {waterRhythm} from '../../swim-sound.js';
import {trackStride} from '../../locomotion.js';
import {outfitFor} from '../../clothes.js';

const pool={strand:{top:-180,bottom:180,waterline:()=>0},ground:x=>x>=0?'water':'land',
  heightAt:x=>-.62-Math.min(x,0)*.056};
const surface=walkingBottom(pool);

function session(name,lead,outfit,lane,fps,total){
  const person={x:1.16,z:lane,a:Math.PI/2,lead,outfit,walk:0};
  const mesh=actorGeometry(person,true),frames=[],positions=[],expressions=[],eyes=[],events=[];
  const drops=new Map(),wake=createSwimWake();
  // Ellis reaches the shelf nine simulation ticks earlier. Roll his
  // physical gait and breathing forward, including the contact sounds.
  let t=lane>0?-.15:0;
  const audio=waterRhythm((...cue)=>{if(t>=0)events.push([t,...cue])});
  const dt=1/60;
  advanceSwim(person,pool,0,0);
  function moment(){
    const power=t>8.2+(lane>0?.235:0);
    const moving=t<5.46+(lane>0?.19:0)||t>7.428+(lane>0?.118:0);
    const desired=moving?swimPace(person,power,false):0;
    const speed=swimGlide(person,person.swim,dt,person.a,desired).speed;
    const distance=speed*dt;
    person.x+=distance;
    const w=advanceSwim(person,pool,dt,distance,power);
    trackStride(person,dt,distance,person.a,surface(person));
    w.step=person.walk;
    audio(w);
    t+=dt;
  }
  // Reconstruct each droplet's initial velocity from its tangent at
  // the first visible sample. Its arc in Blender can be retimed later.
  function splash(x,y,z,r,ry,rz,u,v,w,c,opacity,mode){
    if(mode!==1)return;
    const vx=u/.0061,vy=(v-r)/.0061,vz=w/.0061;
    const lift=Math.sqrt(vy*vy+19.62*(y+.62)),age=(lift-vy)/9.81;
    const start=t-age;
    const key=[start,vx,lift,vz].map(a=>Math.round(a*1e4)).join(',');
    if(drops.has(key))return;
    drops.set(key,[start,x-vx*age,z-vz*age,vx,lift,vz,r*opacity]);
  }
  for(let j=0;j<total;j++){
    while(t<(j+1)/fps-.00001)moment();
    const pose=actorMovement(person,t,mesh),y=actorElevation(person,t);
    frames.push(Array.from(pose.matrices));
    positions.push([person.x,y+.62,lane,person.a]);
    expressions.push(pose.expression?[...pose.expression]:null);
    const eye=articulatePoint([...mesh.pivots[47],47],pose);
    eyes.push([person.x-eye[2],y+.62+eye[1],lane+eye[0]]);
    wake.begin();
    wake.watch(person,mesh,pose,y,{time:t},3.5);
    wake.draw(splash,[1,0,0],[0,1,0],1);
  }
  return {name,lead,look:outfitFor(outfit),frames,positions,eyes,expressions,drops:[...drops.values()],events};
}

export function breakwater(){
  const fps=30,total=fps*12;
  return {fps,total,cast:[session('Mara','Lucia','tide',-1.16,fps,total),
    session('Ellis','Jason','breaker',1.16,fps,total)]};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(breakwater()));
}
