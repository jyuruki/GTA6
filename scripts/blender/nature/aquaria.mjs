// Sample the same speed-sensitive channels that move each animal at the rail.
import {readFileSync} from 'node:fs';
import {exhibitJoint} from '../../../exhibit-motion.js';

const library=JSON.parse(readFileSync(0,'utf-8'));
for(const info of Object.values(library)){
  info.preview=info.joints.map(({channel})=>{
    const move=exhibitJoint(channel);
    return Array.from({length:49},(_,frame)=>move(frame/12,{stride:1,attention:0}));
  });
}
process.stdout.write(JSON.stringify(library));
