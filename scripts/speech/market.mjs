import {marketVoices} from '../../market-lines.js';
import {speechKey} from '../../neighborhood-script.js';
const plan={};
for(const [role,{voice,lines}] of Object.entries(marketVoices)){
  const bank=plan['market-'+role]={voice,lines:[]};
  for(const text of Object.values(lines))bank.lines.push([speechKey(text),text]);
}
console.log(JSON.stringify(plan));
