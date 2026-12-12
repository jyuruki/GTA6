// Generate eight examples of the same clothes, face and bone transforms
// that the game submits to the GPU. Neither Blender nor the game needs a
// network connection or a separate texture directory to render the cast.
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {residentStyle} from '../../resident-style.js';

const actors=[
  ['Yvette', 'gateAgent', '#115b60', 'cast-4'],
  ['Gil', 'keeper', '#7c7f56', 'cast-6'],
  ['Lin', 'athlete', '#ca5f48', 'cast-8'],
  ['Andre', 'guest', '#5f5d82', 'cast-386'],
  ['Sora', 'owner', '#d0833c', 'cast-3'],
  ['Emil', 'performer', '#873a57', 'cast-78'],
  ['Paloma', 'guest', '#2f7a77', 'cast-195'],
  ['Victor', 'paramedic', '#2c4c52', 'cast-15']
];
const cast=[];
for(const [portrait,role,color,id] of actors){
  const person={portrait,role,color,id},look=residentStyle(person);
  const mesh=actorGeometry(person,true);
  const sample=t=>[...actorMovement(person,t,mesh).matrices];
  const frames=[sample(1.3)];
  person.pose='walk';person.speed=1.84;
  for(let i=0;i<=32;i++){
    person.walk=Math.PI*2*i/32+.04;
    frames.push(sample(2.2+i/30));
  }
  person.pose='idle';person.walk=person.speed=0;
  cast.push({person,look,frames});
}
process.stdout.write(JSON.stringify(cast));
