import {buildStateWorld} from '../../state-world.js';
import {breezeNetwork} from '../../breeze-network.js';

const world=buildStateWorld({box(){},tri(){},quad(){},cyl(){},water(){},material(){}});
const network=breezeNetwork(world,null,[]);
const sheets=network.local.filter(p=>p.trail).map(p=>{
  const {faces}=network.chart(p);
  return {code:p.code,title:p.trail.name,faces};
});
process.stdout.write(JSON.stringify(sheets));
