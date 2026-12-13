// A regular and a friend on each banquette. When two players take turns
// the waiting player has the inside seat and tracks the actual shot.
import hall from './studio-lanes.js';
import {residentStyle} from './resident-style.js';

const fans=[
  {id:'palm/victor',role:'local',portrait:'Victor',color:'#d77445'},
  {id:'palm/lin',role:'local',portrait:'Lin',color:'#74c8aa'},
  {id:'palm/sora',role:'local',portrait:'Sora',color:'#cd7846'},
  {id:'palm/yvette',role:'local',portrait:'Yvette',color:'#6eaed4'}
];
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const clamp=(x,a,b)=>Math.min(b,Math.max(x,a));
export function leagueSeats(site,actors,waiting,focus,time,review,fall,index){
  if(!site.house)return;
  for(const sofa of site.house.seats){
    for(const k of [-1,1]){
      const away=sofa.row<0;
      const i=(away?2:0)+(k===sofa.row?1:0);
      const [x,h,z]=hall.CoralClub.meta.seats[k+1];
      const person=i===2&&waiting?waiting:fans[i];
      const px=sofa.x+sofa.c*x-sofa.s*z,pz=sofa.z+sofa.s*x+sofa.c*z;
      const floor=sofa.y+h-.377-(person.lead?0:.05*residentStyle(person).build[0]);
      const dx=focus.x-px,dz=focus.z-pz,distance=Math.hypot(dx,dz);
      const yaw=Math.atan2(dx,-dz)-sofa.a;
      const eyeContact={distance,yaw:clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.853,.853),
        pitch:clamp(Math.atan2(focus.y-1.247-floor,distance),-.354,.49)};
      const t=review-.061-(i*3%5)*.043;
      const ready=ease(t/.279)*(1-ease((t-1.136)/.762));
      const pleased=away===!!index;
      const ovation=ready*(fall>=8?(pleased?1:.39):fall>1?(pleased?.51:.15):pleased?-.42:.14);
      actors.push({...person,x:px,z:pz,y:0,a:sofa.a,pose:'ride',seatFloor:floor,sitProgress:1,
        sportClock:time+i*.583,eyeContact,ovation});
    }
  }
}
