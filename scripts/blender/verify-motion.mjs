// Reference the same actions used to build the editable Blender cast.
// Return joint weights and positions in metres in actor-local coordinates.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {order} from '../../actor-skin.js';
import {actorGeometry,articulatePoint} from '../../actor-model.js';

const kind=process.argv[2];
const source={cast:'motion',residents:'lineup',company:'company'}[kind];
const samples=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./'+source+'.mjs',import.meta.url))],
  {maxBuffer:8*1024*1024}));
const actors=kind==='cast'?[
  {person:{lead:'Lucia'},look:{face:'Mara'},frames:samples.Mara},
  {person:{lead:'Jason'},look:{face:'Ellis'},frames:samples.Ellis}
]:samples;
const checks={};
for(const {person,look,frames} of actors){
  const mesh=actorGeometry(person,true),points=mesh.vertices.filter(v=>v[4]<-16);
  const rest=points.map(v=>[...v.slice(0,3),order[(-16-v[4])>>11]]);
  const motion=frames.map(matrices=>points.map(v=>articulatePoint(v,{matrices})));
  checks[look.face]={rest,motion};
}
process.stdout.write(JSON.stringify(checks));
