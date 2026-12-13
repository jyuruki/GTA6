import {jointIndex} from './actor-skin.js';
import {residentStyle} from './resident-style.js';

const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x));
const smooth=u=>u<=0?0:u>=1?1:u*u*(3-2*u);
const head=jointIndex[32]*16;

// Staging copies hold angles in body space. The camera can cut between
// speakers without leaving a target or another character in the save.
export function eyeHeight(p){
  return (p.scale||1)*(p.lead?p.lead==='Lucia'?1.636:1.639:1.637+residentStyle(p).build[0]);
}
export function eyeContact(actor,other,floor=()=>0){
  const x=other.x-actor.x,z=other.z-actor.z;
  const distance=Math.hypot(x,z);
  const relative=Math.atan2(x,-z)-actor.a;
  const lift=floor(other)+eyeHeight(other)-floor(actor)-eyeHeight(actor);
  return {yaw:clamp(Math.atan2(Math.sin(relative),Math.cos(relative)),.72),
    pitch:clamp(Math.atan2(lift,Math.max(.35,distance)),.34),distance};
}

function pulse(age){
  // The upper lid closes faster than it opens.
  return smooth(age/.071)*(1-smooth((age-.092)/.109));
}

export function facePerformance(p,time,offset){
  const focus=p.eyeContact;
  const driving=p.pose==='drive'&&p.rim?.road;
  const speaking=p.pose==='talk'||p.speaking;
  const listening=p.pose==='watch',attention=!!focus||speaking||listening;
  const reading=p.pose==='readPass'||p.pose==='read';
  const t=time+offset;
  const phase=(t+offset*.86)%13.67;
  const blink=Math.max((p.swim?.afloat||0)*.232,pulse(phase-.02),pulse(phase-4.64),pulse(phase-7.03),
    pulse(phase-7.354)*.78,pulse(phase-11.91));
  // Short, eased saccades separated by much longer fixations. Keep the
  // speaker looking at their listener, with occasional off-axis glances.
  const beat=t*(driving?1.17:.89)+offset*.12;
  const hold=Math.floor(beat),mix=smooth((beat-hold)*9.4);
  const x=Math.sin(hold*2.63+offset*2.35)*(1-mix)+Math.sin((hold+1)*2.63+offset*2.35)*mix;
  const y=Math.cos(hold*1.76+offset)*(1-mix)+Math.cos((hold+1)*1.76+offset)*mix;
  const aside=attention?smooth((Math.sin(t*1.52)-.91)*11):1;
  const yaw=(driving?.118*clamp(p.steer||0,1):0)+x*(.017+aside*(attention?.077:.085));
  const pitch=reading?-.077:(.007+.022*aside)*y;
  const level=Number.isFinite(p.lips)?p.lips:speaking?
    .40+.43*Math.sin(17*t+.67*Math.sin(t*8.9))+.22*Math.sin(t*23.41):.635*(p.swim?.breath||0);
  const speech=Math.min(1,Math.max(0,level));
  const emphasis=Number.isFinite(p.emphasis)?clamp(p.emphasis,1):
    attention?Math.max(0,Math.sin(t*3.56+.43*Math.sin(1.7*t)))**3:0;
  const brow=.0034*(p.acting?.brow||0)+.00053*Math.sin(t*2.35)+emphasis*(speaking?.0042:.0031)+
    .001*speech+.0007*(p.pose==='wave')-.00093*blink-(driving?.00067:0);
  const tilt=(attention?.025:.009)*Math.sin(2.26*t-.5);
  return {yaw,pitch,brow,tilt,speech,blink};
}

export function animateFace(p,mesh,m,time,offset,joint){
  // A shadow can be posed with the distance mesh first. Keep every joint
  // valid for reuse by the close-up colour pass, even for a stationary actor.
  const scale=p.scale||1,j=mesh.pivots,target=p.eyeContact;
  const f=facePerformance(p,time,offset);
  let yaw=f.yaw,pitch=f.pitch;
  if(target){
    // Cancel the remaining head rotation, including the listener's nod.
    yaw+=target.yaw-Math.atan2(-m[head+8],m[head+10]);
    pitch+=target.pitch-Math.asin(clamp(-m[head+9],1));
  }
  const convergence=target?Math.min(.044,.031/Math.max(.52,target.distance)):.003;
  for(const side of [0,1]){
    const id=47+side;
    joint(m,id,32,j[id],clamp(pitch,.075),clamp(yaw+(side?-1:1)*convergence,.226),0);
  }
  joint(m,49,32,j[49],0,0,f.tilt,0,f.brow*scale,0);
  // The upper lid settles over the cornea. Tuck it into the brow at rest.
  const open=1-f.blink;
  joint(m,37,32,j[37],0,0,0,0,.0155*scale*open,.016*scale*open**3);
  const round=Math.min(1,Math.max(0,p.lipRound??.47*(p.swim?.breath||0)));
  joint(m,38,32,j[38],-.112*f.speech*(1-.13*round),0,0,0,0,
    -scale*(.0056*f.speech+.0028*round));
}
