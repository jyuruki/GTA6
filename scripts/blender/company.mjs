// Sample the in-game animation on the same joints Blender will use.
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {residentStyle} from '../../resident-style.js';
import {companyCast} from '../../company-cast.js';
const samples=Object.values(companyCast).map(({name,coat})=>{
  const person={id:'cast/'+name,company:name,role:'principal',color:coat,pose:'idle'};
  const look=residentStyle(person),mesh=actorGeometry(person,true);
  const matrix=t=>[...actorMovement(person,t,mesh).matrices];
  const frames=[matrix(1.3)];
  person.pose='walk';person.speed=1.84;
  for(let i=0;i<=32;i++){
    person.walk=Math.PI*2*i/32+.04;
    frames.push(matrix(2.2+i/30));
  }
  person.pose='idle';person.walk=person.speed=0;
  return {person,look,frames};
});
process.stdout.write(JSON.stringify(samples));
