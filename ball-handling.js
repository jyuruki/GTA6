// Ball marks are in the athlete's local metres, with +X to the right
// and -Z toward the basket. The physics solver, arms and prop renderer
// sample one path. A charge is an input, not a teleport to a release mark.
import {bounceHeight,clamp,radius} from './court-physics.js';

const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const blend=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
export const shotEnd=.61,passLoad=.174,passEnd=.44;
export const athleteY=.042,receiveTime=.247;
export const catchRadius=.435;

// A non-uniform cubic through the pocket, set point and wrist extension.
// The guide hand peels off before the final push with the shooting fingers.
const jumper=[
  [0,.124,1.054,-.413],[.186,.093,1.015,-.435],[.29,.075,1.116,-.447],
  [.413,.085,1.419,-.403],[.514,.101,1.698,-.346],[.61,.134,1.935,-.321],
  [.76,.14,1.968,-.384],[1,.143,1.24,-.431]
];
const fingerRoll=[
  [0,.129,1.012,-.388],[.217,.159,1.125,-.391],[.318,.231,1.192,-.437],
  [.444,.276,1.473,-.422],[.544,.287,1.78,-.386],[.61,.259,1.945,-.291],
  [.759,.245,1.995,-.306],[1,.131,1.233,-.362]
];
const chest=[
  [0,.041,1.091,-.344],[.22,.013,1.243,-.348],[.32,0,1.32,-.398],
  [.44,0,1.362,-.533],[.614,0,1.407,-.558],[1,.041,1.122,-.357]
];
function path(curve,t,hand){
  let i=1;
  while(i<curve.length-1&&t>curve[i][0])i++;
  const l=curve[Math.max(0,i-2)],a=curve[i-1],b=curve[i],r=curve[Math.min(curve.length-1,i+1)];
  const span=b[0]-a[0],k=clamp((t-a[0])/span),v=k*k*(3-2*k);
  return [1,2,3].map(j=>{
    const m=(b[j]-l[j])/(b[0]-l[0]),n=(r[j]-a[j])/(r[0]-a[0]);
    return (j===1?hand:1)*(a[j]*(1-v)+b[j]*v+k*(1-k)*span*(m*(1-k)-n*k));
  });
}
export function shotLift(t,layup){
  const u=clamp((t-.37)/.54);
  return (layup?.47:.32)*4*u*(1-u);
}
export function shotProgress(p){
  // Load the legs while the input is held. Even a late release gets a
  // complete take-off and landing, with no pause at the top of the jump.
  if(p.charge!==null){
    const u=clamp(p.charge/.86);
    return .367*u*(2-u);
  }
  if(p.shot>.43)return p.gather.start+(shotEnd-p.gather.start)*clamp(1-(p.shot-.43)/p.gather.duration);
  return shotEnd+(1-shotEnd)*(1-p.shot/.43);
}
export function passProgress(p){
  return p.pass>.42?passEnd*clamp(1-(p.pass-.42)/passLoad):passEnd+(1-passEnd)*(1-p.pass/.42);
}
export function dribbleMark(p){
  const hand=p.hand;
  if(p.burst>0&&p.crossFrom){
    const k=clamp(1-p.burst/.33),u=smooth(k);
    const [x,y,z]=p.crossFrom;
    return [x+(hand*.341-x)*u,
      radius+bounceHeight(k)*((k<.5?y:1.014)-radius),
      z+(-.33-z)*u-.182*Math.sin(k*Math.PI)];
  }
  const lift=bounceHeight(p.dribble);
  const mark=[hand*(.341+.051*(1-lift)),radius+lift*(1.014-radius),-.33-.076*(1-lift)];
  return p.receive>0?blend(p.incoming,mark,smooth(1-p.receive/receiveTime)):mark;
}
export function shootingMark(p,t=shotProgress(p)){
  const goal=path(p.layup?fingerRoll:jumper,t,p.hand);
  goal[1]+=p.shoulder||0;
  return p.gather&&t<.226?blend(p.gather.mark,goal,smooth(t/.226)):goal;
}
export function passingMark(p,t=passProgress(p)){
  const goal=path(chest,t,p.hand);
  goal[1]+=p.shoulder||0;
  return p.gather&&t<.302?blend(p.gather.mark,goal,smooth(t/.302)):goal;
}
export function ballAt(p,[x,y,z],lift=0){
  const c=Math.cos(p.a),s=Math.sin(p.a);
  return {x:p.x+c*x-s*z,y:y+athleteY+lift,z:p.z-s*x-c*z};
}
export function localCatch(p,ball){
  const c=Math.cos(p.a),s=Math.sin(p.a);
  const x=ball.x-p.x,z=ball.z-p.z;
  return [c*x-s*z,ball.y-athleteY,-s*x-c*z];
}

// Lead the hands to the incoming chest pass. Only move the target within
// arm span. A cut away from the pass can leave it out of reach.
export function prepareCatch(p,ball){
  if(ball?.receiver!==p.id||ball.loading||ball.age>ball.frame+.284)return null;
  const x=ball.x-p.x,z=ball.z-p.z,dx=ball.vx-p.vx,dz=ball.vz-p.vz;
  const speed=Math.max(.01,Math.hypot(dx,dz)),until=-(x*dx+z*dz)/(speed*speed);
  const miss=Math.abs(x*dz-z*dx)/speed;
  const t=Math.max(0,until-Math.sqrt(Math.max(0,catchRadius*catchRadius-miss*miss))/speed);
  const weight=smooth(1-t/.239)*smooth((until+.19)/.19)*smooth((.864-miss)/(.864-catchRadius));
  if(weight<.001)return null;
  const [a,b,c]=localCatch(p,{x:ball.x+dx*t,y:ball.y+ball.vy*t-4.905*t*t,z:ball.z+dz*t});
  return {kind:'catch',mark:[clamp(a,-.33,.33),clamp(b,1.14,1.66),clamp(c,-.469,-.26)],
    grip:1,weight};
}
