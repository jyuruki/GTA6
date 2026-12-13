// One set of movements for the episode and the Blender window study.
import {openingLines,recordScene} from './record-dialogue.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export const lines=openingLines('Sugar Glass',[.75,6.25]);
export function glass(pcm){
  const result=recordScene(lines,240,null,pcm);
  for(const actor of result.cast){
    actor.person={lead:actor.lead};
    actor.look={face:actor.name};
  }
  return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  process.stdout.write(JSON.stringify(glass()));
