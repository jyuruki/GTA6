// Reference the same actions used to build the editable Blender cast.
// Return joint weights and positions in metres in actor-local coordinates.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {league} from './league.mjs';
import {possession} from './pickup.mjs';
import {performance} from './spare_keys.mjs';
import {steeringSamples} from './driver.mjs';
import {skinChild} from '../../actor-skin.js';
import {actorGeometry,articulatePoint} from '../../actor-model.js';

const kind=process.argv[2];
const source={cast:'motion',residents:'lineup',company:'company',tailor:'outfit-poses'}[kind];
const samples=kind==='lanes'?(await league()).cast:kind==='hardcourt'?possession().cast:kind==='keys'?performance().cast.map(({name,lead,frames})=>({
  person:{lead},look:{face:name},frames
})):kind==='drivers'?steeringSamples(JSON.parse(readFileSync(0,'utf8'))):JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./'+source+'.mjs',import.meta.url))],
  {maxBuffer:8*1024*1024}));
const actors=kind==='cast'?[
  {person:{lead:'Lucia'},look:{face:'Mara'},frames:samples.Mara},
  {person:{lead:'Jason'},look:{face:'Ellis'},frames:samples.Ellis}
]:kind==='drivers'?samples.map(v=>({...v,look:{face:v.name}})):samples;
const checks={};
for(const {person,look,frames} of actors){
  const mesh=actorGeometry(person,true);
  const points=mesh.vertices.filter(v=>v[4]<-32||v[3]===37||v[3]===38||v[3]>=47);
  const rest=points.map(v=>[...v.slice(0,3),v[4]<-32?skinChild(v[4]):v[3]]);
  const motion=frames.map(matrices=>points.map(v=>articulatePoint(v,{matrices})));
  checks[look.face]={rest,motion};
}
process.stdout.write(JSON.stringify(checks));
