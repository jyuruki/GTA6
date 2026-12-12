// Regenerate from the same script the player sees, including alternate
// takes for earlier choices and the two possible drivers on each side job.
import {campaignForWorld} from '../../campaign-stories.js';
import {speechKey} from '../../neighborhood-script.js';
import {crewBank,displayName} from '../../crew-names.js';

const plan={},voices={
  Mara:'mara',Ellis:'ellis',Rafe:'rafe',Sol:'sol',Cleo:'cleo',
  Alma:'alma',Dockhand:'m1',Cal:'cal',Denny:'denny',Benji:'benji','Captain Ward':'ward',
  Rosa:'rosa',June:'june',Nell:'nell',Inez:'inez',Birdie:'birdie',Adrian:'adrian',Nora:'nora','Keys FM':'m0'
};
const pronunciation=new Map();
function add(lines=[]){
  for(const [speaker,text] of lines){
    const name=displayName(speaker),key=speechKey(text),voice=voices[name];
    if(!voice)throw new Error('Missing cast member '+name);
    const record=plan[crewBank(name)]??={voice,lines:[]};
    const prior=record.lines.find(line=>line[0]===key);
    if(prior){
      if(prior[1]!==text)throw new Error('Cue hash collision');
      continue;
    }
    const fix=pronunciation.get(text);
    record.lines.push(fix?[key,text,fix]:[key,text]);
  }
}
for(const ep of campaignForWorld(false,new Map())){
  add(ep.intro);
  for(const st of ep.steps){add(st.talk);add(st.when?.step.talk);add(st.farmFirst?.talk)}
  add(ep.outro);add(ep.alternateEnding?.dialogue);add(ep.farmOutro);
}
for(const lead of ['Mara','Ellis'])for(const text of [
  'I have the wheel. Bring the orange float in on your side.','Hold her here. I can reach the sample line.',
  'I sealed the bottle. Lunch is on Nora today.','I’ll bring us in. You take the bow line.',
  'Bow line’s on. I’ve got the sample.','Let’s get it to Nora before the next boat comes in.',
  'I’ll tag the bags. You take the ticket.','Pearl coupe, north lot. I’ll bring it around.',
  'Both cases are in. Our guest is buckled up.','Pelican Pier. We’ll have you there before boarding.'
])add([[lead,text]]);
add([
  ['Cal','Look up. Denny is lining up the first drop.'],
  ['Ellis','I’ll bring us alongside. You take the rope.'],
  ['Cal','That’s all three. The plane is down by the camp. I don’t see Denny.'],
  ['Cal','The last package is here. Take us to the camp.'],
  ['Cal','I’ll stay with the boat. That’s his jacket by the camp.'],
  ['Denny','My ankle went out on those steps. The plane is still in the inlet.'],
  ['Ellis','I’ll fly. Stay close.'],
  ['Benji','That landing was loud enough to wake the whole marina. Good to see you both.'],
  ['Ellis','Save me a key, Benji. I think I’m staying in Key Lento tonight.'],
  ['Keys FM','Keys FM. Nora needs two hands on the water. Ask at Key Lento marina.'],
  ['Inez','The ferry guest is ready. Meet me at the front desk.'],
  ['Inez','Our ferry guest is checking out. Pick up the claim tags by the luggage cart. One of you can bring the coupe around while the other stays with the bags.'],
  ['Nora','Good, there are two of you. I need a sample from the channel buoy. One of you keep the launch steady. The other can take the line.'],
  ['Nora','That will do it. I can get this over to the lab before they close. Your pay is on the counter.']
]);
process.stdout.write(JSON.stringify(plan));
