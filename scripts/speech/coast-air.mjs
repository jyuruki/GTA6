import {airLines} from '../../flight-lines.js';
import {speechKey} from '../../neighborhood-script.js';

const roles={cabin:'f0',pilot:'m0',station:'f2',ticket:'f1',luggage:'m1',claim:'m2',gate:'f0',boarding:'f1',agent:'m0'};
const plan={};
for(const [role,lines] of Object.entries(airLines)){
  const voice=roles[role];
  const bank=plan['coast-air-'+role]={voice,lines:[]};
  for(const text of Object.values(lines)){
    const say=text.replaceAll('Abismo','Ah bees mo').replaceAll('B eight','Bee Eight');
    bank.lines.push(say===text?[speechKey(text),text]:[speechKey(text),text,say]);
  }
}
console.log(JSON.stringify(plan));
