import {loadShoreTeam} from '../../shore-team.js';
import {residentStyle} from '../../resident-style.js';
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {directShore} from '../../shore-direction.js';

if(!await loadShoreTeam())throw Error('Build the shore library first');
const lineup=['tess','omar','noor','beck','lani','dion'];
export function samples(){
  return lineup.map((shoreKit,i)=>{
    const person={id:'ocean-'+shoreKit,role:i<3?'coach':'club',pose:'idle',shoreKit};
    const look=residentStyle(person),mesh=actorGeometry(person,true);
    const frames=[];
    for(let k=0;k<84;k++){
      const t=k/24;
      const signal=['welcome','count','turn','watch','welcome','turn'][i];
      directShore(person,signal,t-.44,(i+1)%2);
      const m=actorMovement(person,t+.4,mesh);
      frames.push([...m.matrices]);
    }
    return {person,look,frames};
  });
}
if(process.argv[1]?.endsWith('/shore_team.mjs'))process.stdout.write(JSON.stringify(samples()));
