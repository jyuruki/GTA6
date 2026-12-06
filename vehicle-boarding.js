import {cabinDimensions,driverIdentity,localToStreet,streetToLocal} from './vehicle-cabin.js';

const clamp=n=>Math.max(0,Math.min(1,n));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
const mix=(a,b,t)=>a+(b-a)*t;
const range=(t,a,b)=>clamp((t-a)/(b-a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function place(actor,v,x,z,y,a,pose,t){
  Object.assign(actor,localToStreet(v,x,z),{a:v.a+a,y,pose,actionT:clamp(t),walk:0});
}
function clearRoute(v,route,clear){
  for(let i=1;i<route.length;i++){
    const from=route[i-1],to=route[i],n=Math.ceil(dist(from,to)/.25);
    for(let k=1;k<=n;k++){
      const x=mix(from.x,to.x,k/n),z=mix(from.z,to.z,k/n);
      if(!clear(localToStreet(v,x,z)))return false;
    }
  }
  return true;
}
export function beginBoarding(v,person,clear){
  const {seatZ}=cabinDimensions(v.style),from=streetToLocal(v,person),door={x:-1.55,z:seatZ+.04};
  const routes=[[from,door]];
  for(const z of [-2.95,2.95]){
    routes.push([from,{x:from.x,z},{x:door.x,z},door]);
    routes.push([from,{x:from.x>0?1.65:-1.55,z:from.z},{x:from.x>0?1.65:-1.55,z},{x:door.x,z},door]);
  }
  const length=line=>line.slice(1).reduce((sum,p,i)=>sum+dist(p,line[i]),0);
  const route=routes.filter(line=>clearRoute(v,line,clear)).sort((a,b)=>length(a)-length(b))[0];
  // The driver needs a body-length of clear ground on the same side as the door.
  const landing=[{x:-2.82,z:seatZ+.60},{x:-2.48,z:seatZ+1.25},{x:-2.48,z:seatZ-.92}]
    .find(end=>clearRoute(v,[door,end],clear)&&[[-.42,0],[.42,0],[0,.45],[0,-.45]].every(([x,z])=>clear(localToStreet(v,end.x+x,end.z+z))));
  if(!route||!landing)return null;
  const identity=driverIdentity(v);
  return {route,length:length(route),door,landing,identity,driver:{...identity},start:{x:person.x,z:person.z,a:person.a},
    elapsed:0,approach:Math.max(.12,length(route)/4.3),inSeat:true,doorAngle:0,landed:false};
}
export function animateBoarding(v,state,person,dt){
  const {seatX,seatY,seatZ}=cabinDimensions(v.style),door=state.door,end=state.landing;
  state.elapsed+=dt;
  if(state.elapsed<state.approach){
    let left=state.elapsed/state.approach*state.length;
    for(let i=1;i<state.route.length;i++){
      const a=state.route[i-1],b=state.route[i],d=dist(a,b);
      if(left<=d||i===state.route.length-1){
        const ratio=clamp(left/(d||1));place(person,v,mix(a.x,b.x,ratio),mix(a.z,b.z,ratio),0,Math.atan2(b.x-a.x,a.z-b.z),'idle',0);
        person.walk=state.elapsed*8;break;
      }
      left-=d;
    }
    return false;
  }
  const t=state.elapsed-state.approach;
  state.doorAngle=1.10*ease(range(t,.05,.50))*(1-ease(range(t,1.87,2.43)));
  state.inSeat=t<.48;
  if(!state.inSeat){
    const e=range(t,.48,1.43),outside=ease(range(e,0,.65)),fall=ease(range(e,.32,1));
    place(state.driver,v,mix(mix(seatX,door.x,outside),end.x,fall),mix(seatZ,end.z,ease(e)),
      seatY*(1-outside)+Math.sin(Math.PI*e)*.12,-.45*ease(e),'eject',e);
    if(e>=1){state.driver.pose='down';state.landed=true}
  }
  if(t<1.42){
    const pull=ease(range(t,.45,1.40));
    place(person,v,door.x-.48*pull,door.z+.47*pull,0,Math.PI*.52-.35*pull,'pull',range(t,.08,1.4));
  }else{
    const entry=range(t,1.42,2.24),step=ease(entry);
    place(person,v,mix(door.x-.48,seatX,step),mix(door.z+.47,seatZ,step),seatY*step,Math.PI*.41*(1-step),'board',entry);
  }
  return t>=2.46;
}
