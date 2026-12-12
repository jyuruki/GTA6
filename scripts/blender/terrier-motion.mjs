import {terrierMotion} from '../../terrier-motion.js';
const meta=JSON.parse(process.argv[2]);
const frames=[];
for(let i=0;i<=48;i++){
  frames.push(terrierMotion(meta,{phase:i/16,gait:1,attention:.7},i/24));
}
process.stdout.write(JSON.stringify(frames));
