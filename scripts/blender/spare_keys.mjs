// Generate the opening performance from the in-game voices and the same
// poses as the real-time camera. Only the lenses, set and edit are offline.
import {openingLines,recordScene} from './record-dialogue.mjs';
import {roadSpec} from '../../motor-catalog.js';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const car={x:0,z:0,a:0,occupied:true,style:'sport'};
export const lines=openingLines('Spare Keys',[1.5,6.25]);
export function performance(pcm){
  return {...recordScene(lines,312,car,pcm),vehicle:{...roadSpec(car),color:'#b52a42'}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(performance()));
}
