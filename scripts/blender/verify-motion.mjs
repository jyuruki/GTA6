// Reference the same actions used to build the editable Blender cast.
// Return joint weights and positions in metres in actor-local coordinates.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {errand} from './basket.mjs';
import {league} from './league.mjs';
import {possession} from './pickup.mjs';
import {performance} from './spare_keys.mjs';
import {breakwater} from './breakwater.mjs';
import {lastLight} from './last_light.mjs';
import {steeringSamples} from './driver.mjs';
import {skinChild} from '../../actor-skin.js';
import {actorGeometry,articulatePoint} from '../../actor-model.js';

const kind=process.argv[2];
const source={cast:'motion',residents:'lineup',company:'company',tailor:'outfit-poses'}[kind];
const close=kind==='flex';
const fitted=['residents','company','team'].includes(kind);
// Two completed prints use the original rigid jawline and the same
// corrective shapes. Keep testing every one of their facial samples.
const retired=kind==='portraits'||kind==='breakwater'?
  JSON.parse(readFileSync(new URL('./rigid-mouth.json',import.meta.url),'utf8')):null;
const samples=close?(await import('./flex.mjs')).glass().cast:kind==='team'?(await import('./shore_team.mjs')).samples():kind==='breakwater'?breakwater().cast.map(({name,lead,look,frames,expressions,positions})=>({
  person:{lead,outfit:look.id},look:{face:name},frames,expressions,positions
})):kind==='portraits'?lastLight().cast.map(({name,lead,frames,expressions})=>({
  person:{lead},look:{face:name},frames,expressions
})):kind==='basket'?(await errand()).cast:kind==='lanes'?(await league()).cast:kind==='hardcourt'?possession().cast:kind==='keys'?performance().cast.map(({name,lead,frames})=>({
  person:{lead},look:{face:name},frames
})):kind==='drivers'?steeringSamples(JSON.parse(readFileSync(0,'utf8'))):JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./'+source+'.mjs',import.meta.url))],
  {maxBuffer:8*1024*1024}));
const actors=kind==='cast'?[
  {person:{lead:'Lucia'},look:{face:'Mara'},frames:samples.Mara},
  {person:{lead:'Jason'},look:{face:'Ellis'},frames:samples.Ellis}
]:kind==='drivers'?samples.map(v=>({...v,look:{face:v.name}})):samples;
const checks={};
for(const {person,look,frames,props,positions,expressions} of actors){
  const mesh=actorGeometry(person,true);
  const points=mesh.vertices.filter(v=>v[4]<-32?(close||fitted||skinChild(v[4])!==32):
    v[3]===37||v[3]===38||v[3]>=47||close&&v[3]===32&&v[1]<1.616&&v[2]<-.05);
  if(retired)for(const [x,y,z] of retired[look.face])points.push([x/10000,y/10000,z/10000,32]);
  const rest=points.map(v=>[...v.slice(0,3),v[4]<-32?skinChild(v[4]):v[3]]);
  const motion=frames.map((matrices,i)=>points.map(v=>articulatePoint(v,{matrices,expression:expressions?.[i]})));
  checks[look.face]={rest,motion};
  if(close||kind==='breakwater')checks[look.face].positions=positions;
  if(props){
    const world={};
    for(const [name,paths] of Object.entries(props)){
      world[name]=paths.map((marks,i)=>{
        const [x,y,z,a]=positions[i],c=Math.cos(a),s=Math.sin(a);
        return marks.map(([u,v,w])=>[x+u*c-w*s,y+v,z+u*s+w*c]);
      });
    }
    checks[look.face].props=world;
  }
}
process.stdout.write(JSON.stringify(checks));
