import {pearl,answers,subject} from '../../keeper-lines.js';
import {speechKey} from '../../neighborhood-script.js';

const plan={};
function add(voice,lines){
  const entries=Object.values(lines).map(text=>[speechKey(text),text]);
  plan['keeper-'+voice]={voice,lines:entries};
}
add('pearl',[...Object.values(pearl),...subject.map(x=>x.note)]);
for(const [speaker,lines] of Object.entries(answers))add(speaker.toLowerCase(),lines);
console.log(JSON.stringify(plan));
