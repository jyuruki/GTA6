// Export the game's exact walking transforms for review in the .blend file.
// This is an authoring aid only. The game blends locomotion at runtime.
import {actorGeometry,actorMovement} from '../../actor-model.js';

const frames={};
for(const [key,lead] of [['Mara','Lucia'],['Ellis','Jason']]){
  const person={lead,pose:'idle'},body=actorGeometry(person,false);
  const sample=t=>[...actorMovement(person,t,body).matrices];
  frames[key]=[sample(1.3)];
  person.pose='walk';person.speed=1.85;
  for(let j=0;j<=32;j++){
    person.walk=Math.PI*2*j/32+.04;
    frames[key].push(sample(2.2+j/30));
  }
}
process.stdout.write(JSON.stringify(frames));
