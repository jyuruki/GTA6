import {otherCues,portsOfCall} from '../../island-cues.js';
import {speechKey} from '../../neighborhood-script.js';

const lines=[...Object.values(portsOfCall),otherCues].flatMap(cues=>Object.values(cues))
  .map(text=>[speechKey(text),text]);
console.log(JSON.stringify({'island-line':{voice:'m1',lines}}));
