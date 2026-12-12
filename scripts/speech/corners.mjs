import {corners} from '../../corner-script.js';
import {speechKey} from '../../neighborhood-script.js';

const plan={};
for(const d of corners){
  const lines=[d.intro,d.help,d.done,d.perfect,d.decline];
  plan['corner-'+d.id]={voice:d.voice,lines:lines.map(text=>[speechKey(text),text])};
}
for(const voice of ['mara','ellis']){
  plan['corner-'+voice]={voice,lines:corners.map(d=>[speechKey(d.accept),d.accept])};
}
process.stdout.write(JSON.stringify(plan));
