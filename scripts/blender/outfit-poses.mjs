// Keep stepping, cut, colour and accessory choices in sync with the fitting room.
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {outfitFor} from '../../clothes.js';

const outfits=['squall','gala','home','havana','dock','trail','linen','away','breeze','pine'];
const cast=outfits.map((outfit,i)=>{
  const lead=i%2?'Jason':'Lucia',person={lead,outfit,pose:'idle'};
  const body=actorGeometry(person,true);
  const sample=t=>[...actorMovement(person,t,body).matrices];
  const frames=[sample(1.3)];
  person.pose='walk';
  person.speed=1.85;
  for(let j=0;j<=32;j++){
    person.walk=Math.PI*2*j/32+.04;
    frames.push(sample(2.2+j/30));
  }
  const face=(i%2?'Ellis':'Mara')+' – '+outfitFor(outfit).name;
  return {person:{lead,outfit},look:{face,...outfitFor(outfit)},frames};
});
process.stdout.write(JSON.stringify(cast));
