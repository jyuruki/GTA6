import {clubLines} from '../../shore-lines.js';
import {speechKey} from '../../neighborhood-script.js';

const plan={};
for(const [speaker,script] of Object.entries(clubLines)){
  const lines=Object.values(script.lines).map(text=>[speechKey(text),text]);
  plan['shore-'+speaker]={voice:speaker,lines};
}
console.log(JSON.stringify(plan));
