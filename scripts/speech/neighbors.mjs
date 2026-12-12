import {neighborStories,neighborVoice,smallTalk,crewTalk,speechKey} from '../../neighborhood-script.js';

const plan={};
function record(name,voice,lines){
  const keys=new Set();
  plan[name]={voice,lines:lines.map(text=>{
    const key=speechKey(text);
    if(keys.has(key))throw Error('Duplicate cue '+text);
    keys.add(key);
    return [key,text];
  })};
}
for(const name of ['mara','ellis']){
  record('reply-'+name,name,[...Object.values(crewTalk),...new Set(neighborStories.flatMap(d=>d.choices))]);
}
for(const slim of [true,false])for(let j=0;j<3;j++){
  const voice=neighborVoice(j,slim);
  record('street-'+voice,voice,Object.values(smallTalk));
}
for(const [i,d] of neighborStories.entries()){
  for(const slim of [true,false]){
    const voice=neighborVoice(i,slim);
    record('neighbor-'+i+voice[0],voice,[d.shift,d.break,d.question,...d.replies,...d.later,d.request,d.thanks]);
  }
}
process.stdout.write(JSON.stringify(plan));
