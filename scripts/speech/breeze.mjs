import {buildStateWorld} from '../../state-world.js';
import {transitStops} from '../../transit-routes.js';
import {breezeNetwork} from '../../breeze-network.js';
import {breezeBank,breezeCalls} from '../../breeze-cues.js';
import {speechKey} from '../../neighborhood-script.js';

const world=buildStateWorld({tri(){},quad(){},cyl(){},box(){},water(){},material(){}});
const network=breezeNetwork(world,null,transitStops());
const speech={};
const digit='zero one two three four five six seven eight nine'.split(' ');
const directions={SE:'Southeast',NE:'Northeast',SW:'Southwest',NW:'Northwest'};
for(const p of network.hubs){
  const bank=speech[breezeBank(p)]??={voice:'f0',lines:[]};
  for(const text of Object.values(breezeCalls(p))){
    const key=speechKey(text);
    if(bank.lines.some(line=>line[0]===key))continue;
    const read=text.replace(/B(\d{3})/g,(_,d)=>'B, '+[...d].map(i=>digit[i]).join(' '))
      .replace(/\b(NE|SE|NW|SW)\b/g,d=>directions[d])
      .replace('Rockridge','Rock Ridge').replace('Grassrivers','Grass Rivers')
      .replace('Gellhorn','Gell Horn').replace('Tequesta','Teh questa');
    bank.lines.push([key,text,read]);
  }
}
console.log(JSON.stringify(speech));
