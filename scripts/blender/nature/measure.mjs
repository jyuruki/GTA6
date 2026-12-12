import {terrestrial} from './land.mjs';
import {aquatic} from './water.mjs';
import {wingModels} from './wings.mjs';
import {reference} from './reference.mjs';
import {faunaSpecies} from '../../../wilderness-fauna-catalog.js';
import {wildlifeChannel} from '../../../wildlife-motion.js';

const library={},models={...terrestrial,...aquatic,...wingModels};
for(const {id,name,gait} of faunaSpecies){
  const behavior=gait==='swimmer'?'swim':['wader','flier','flutter','soarer'].includes(gait)?'fly':'walk';
  const animal={species:id,behavior,gaitWeight:1,flight:1};
  for(const antlers of (id==='whiteTailedDeer'?[true,false]:[true])){
    for(const detail of [true,false]){
      const m=reference(detail,antlers);
      models[id](m);
      const {pieces,joints}=m;
      const preview=detail&&antlers?joints.map(({channel})=>{
        const move=wildlifeChannel(channel);
        return Array.from({length:49},(_,i)=>move(i/12,animal));
      }):null;
      library[(antlers?id:'doe')+(detail?'':'Far')]={id,name,gait,pieces,joints,preview};
    }
  }
}
const json=JSON.stringify(library,(k,v)=>{
  if(typeof v!=='number')return v;
  if(!Number.isFinite(v))throw Error('Bad measurement '+k);
  return Number(v.toFixed(7));
});
process.stdout.write(json);
