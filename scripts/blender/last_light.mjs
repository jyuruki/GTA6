// The player borrows the captain's camera after this exchange.
import {openingLines,recordScene} from './record-dialogue.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export const lines=openingLines('Last Light',[1.25,6.5]);
export const lastLight=pcm=>recordScene(lines,264,null,pcm);

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(lastLight()));
}
