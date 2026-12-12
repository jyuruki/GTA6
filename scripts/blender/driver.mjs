// Feed the steering wheel's baked angle back into each actor's IK.
// The driver and the wheel then agree even between the five wheel keys.
import {readFileSync} from 'node:fs';
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {seatedActors} from '../../vehicle-cabin.js';
import {motorCatalog} from '../../motor-catalog.js';
export function steeringSamples(turns){
  return [['Mara','Lucia','Fiore'],['Ellis','Jason','Duval']].map(([name,lead,shell])=>{
    const {style,name:model}=motorCatalog.find(v=>v.shell===shell);
    const v={model,style,occupied:true,crewLead:lead,x:0,z:0,a:0};
    const [person]=seatedActors(v,[0,4,0],{height:0,pitch:0,bank:0},0,0,true);
    const mesh=actorGeometry(person,true);
    const frames=turns.map((angle,i)=>{
      person.steer=-angle/.75;
      return [...actorMovement(person,i/24,mesh).matrices];
    });
    return {person,name,frames,shell,seat:[person.x,person.y,person.z]};
  });
}
if(process.argv[1]&&process.argv[1].endsWith('/driver.mjs')){
  process.stdout.write(JSON.stringify(steeringSamples(JSON.parse(readFileSync(0,'utf8')))));
}
