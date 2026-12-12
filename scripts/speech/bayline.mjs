import {transitStops} from '../../transit-routes.js';
import {boundFor,changeFor,finalStop,nextStop,routeNames} from '../../transit-cues.js';
import {speechKey} from '../../neighborhood-script.js';

const lines=[],stops=transitStops();
function add(text){
  const line=[speechKey(text),text];
  if(text.includes('Rockridge'))line.push(text.replace('Rockridge','Rock Ridge'));
  lines.push(line);
}
for(const stop of stops){
  add(nextStop(stop.name));
  add(finalStop(stop.name));
}
const ends={R:['airport','beach'],1:['beach','washington'],2:['midbeach','bayside'],
  3:['vice','northpoint'],4:['downtown','airport']};
for(const line of Object.keys(routeNames)){
  add(changeFor(line));
  for(const id of ends[line])add(boundFor(line,stops.find(p=>p.id===id).name));
}
console.log(JSON.stringify({'bayline-pa':{voice:'f2',lines}}));
