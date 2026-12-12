// A small group of regulars occupies the same seats in both the playable
// park and the review scene. The bench's seat heights come from Blender.
import park from './studio-hardcourt.js';
import {residentStyle} from './resident-style.js';
import {clamp} from './court-physics.js';

const regulars=[
  ['Yvette','#69acc6',-5.86,15.16],['Victor','#d78958',4.91,15.35],
  ['Andre','#d77445',-1,1,1.772],['Sora','#e4b966',-1,2,.216],
  ['Gil','#437d83',-1,0,-1.415],['Lin','#66b4ac',1,0,.396],
  ['Emil','#be5b47',1,1,1.964],['Paloma','#d88765',1,2,-1.289],
];
const fans=regulars.map(([portrait,color,x,z,along],i)=>{
  const seat=along!=null;
  const person={id:'sideline/'+portrait,role:i%3===0?'athlete':'local',color,portrait};
  let heading,level=.042;
  if(seat){
    const [y,depth]=park.Promenade.meta.rows[z];
    const stand=park.Breakwater.meta.park.find(([key,a])=>key==='Promenade'&&Math.sign(a)===x);
    const height=residentStyle(person).build[0];
    level=y-(.377+.05*height);
    heading=-stand[4];
    z=-stand[3]-x*along;
    x=stand[1]-x*(depth-.016);
  }else heading=Math.atan2(-x,7.34-z);
  return {person,seat,heading,x,z,level};
});
const ease=t=>{const f=clamp(t);return f*f*(3-2*f)};
export function supportSection(actors,{world,angle,y0},focus,clock,sinceScored,side){
  for(const [i,{person,seat,heading,x,z,level}] of fans.entries()){
    const at=world(x,0,z),dx=focus.x-x,dz=focus.z-z;
    const yaw=Math.atan2(dx,dz)-heading,distance=Math.hypot(dx,dz);
    const eyeContact={yaw:clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.82,.82),
      pitch:clamp(Math.atan2((focus.y??1.456)-level-(seat?1.223:1.607),distance),-.381,.561),distance};
    const happy=side===(i&1);
    const cheer=ease((sinceScored-.093-(i*5%7)*.033)/.418);
    const reaction=cheer*(1-.74*ease((sinceScored-.957)/.527));
    const actor={...person,x:at.x,z:at.z,a:angle(heading),sportClock:clock+i*.742,eyeContact,
      ovation:(happy?1:-.24)*reaction,pose:seat?'ride':'watch',y:seat?0:level};
    if(seat){actor.seatFloor=y0+level;actor.sitProgress=1}
    actors.push(actor);
  }
}
