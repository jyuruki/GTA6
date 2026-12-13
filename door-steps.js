// Car-space ankle paths for the leading and following feet. Each key
// holds time, lateral position, forward position, clearance and heading.
// Repeating a key's values pins the sole as the pelvis turns above it.
import {blendBody} from './actor-skin.js';
import {fitStride} from './locomotion.js';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;

function trace(keys,t){
  let i=1;
  while(i<keys.length-1&&t>keys[i][0])i++;
  const a=keys[i-1],b=keys[i],p=keys[i-2]||a,q=keys[i+1]||b;
  const dt=b[0]-a[0],u=clamp((t-a[0])/dt);
  const result=[];
  // Limit each tangent to the slower adjoining span. A stance interval
  // therefore has no creep and a lifted toe cannot overshoot the road.
  for(let j=1;j<a.length;j++){
    const slope=(l,r)=>(r[j]-l[j])/(r[0]-l[0]||1);
    const limit=(x,y)=>x*y<=0?0:2*x*y/(x+y);
    const s=slope(a,b),left=limit(slope(p,a),s),right=limit(s,slope(b,q));
    result.push(mix(a[j],b[j],ease(u))+dt*u*(1-u)*((1-u)*left-u*right));
  }
  return result;
}

export function carSteps(p,mesh,state,index){
  const step=p.doorStep,m=state.matrices,{time:t,side:s,seat,ground}=step;
  const height=seat.seatY,seatX=Math.abs(seat.seatX);
  const tall=height>.2,low=height<0;
  const startZ=tall?-.485:low?-.568:-.66;
  const footwell=tall?.327:low?.316:.304;
  const sill=tall?.415:.364;
  const entering=ease((t-.102)/.178),leaving=ease((t-1.923)/.107),weight=entering*(1-leaving);
  if(!weight)return;
  const yaw=step.a,c=Math.cos(yaw),d=Math.sin(yaw);
  const feet=[];
  for(let i=0;i<2;i++){
    const outer=(i*2-1)===s,foot=mesh.pivots[34+i];
    const home=seatX+Math.abs(foot[0])*(outer?1:-1);
    const keys=outer?[
      [.171,home,startZ,footwell,0],
      [.30,.626,-.466,footwell+.019,.231],
      [.435,.815,-.374,sill+.041,.573],
      [.577,1.084,-.218,sill+.019,.939],
      [.704,1.382,-.062,.205,1.073],
      [.846,1.77,.123,.018,.739],
      [1.217,1.77,.123,.018,.739],
      [1.352,2.069,.236,.119,-.258],
      [1.572,1.785,.243,.018,-1.124],
      [1.932,1.785,.243,.018,-1.124]
    ]:[
      [.298,home,startZ,footwell,0],
      [.516,.479,-.385,footwell+.035,.246],
      [.706,.664,-.246,sill+.053,.458],
      [.804,.814,-.196,sill+.083,.675],
      [.944,1.115,-.048,sill+.024,.486],
      [1.094,1.351,.241,.166,.037],
      [1.213,1.67,.494,.018,-.814],
      [1.932,1.67,.494,.018,-.814]
    ];
    const [l,z,h,a]=trace(keys,t);
    const rx=s*l-step.x,rz=z-step.z;
    const x=c*rx+d*rz,w=-d*rx+c*rz;
    const base=index[34+i]*16;
    const last=j=>m[base+j]*foot[0]+m[base+j+4]*foot[1]+m[base+j+8]*foot[2]+m[base+j+12];
    let sole=Infinity;
    for(const v of mesh.soles)if(v[3]===34+i)sole=Math.min(sole,v[1]);
    const level=last(1)-foot[1]+sole;
    const lift=mix(level,h-(p.y||0),weight);
    const knee=ease((.954-t)/.545);
    feet.push({side:mix(last(0),x,weight),z:mix(last(2),w,weight)-foot[2],
      yaw:(s*a-yaw)*weight,pitch:0,lift:lift-.024,cycle:0,ox:0,oz:0,oa:0,fixedLift:true,
      bend:[(i*2-1)*.041+s*.142*knee,knee*.85,-1]});
  }
  const uphill=Math.max(0,p.doorContact?.slope||0);
  const lower=(tall?.09:.141)+.552*uphill;
  const clear=low?.071*ease((t-.416)/.184)*(1-ease((t-.724)/.163)):0;
  const rise=ease((t-.981)/.201),turn=ease((t-1.36)/.226);
  const drop=tall?.145*ease((t-.62)/.191)*(1-ease((t-.83)/.196)):0;
  const center=clear-drop-mix(.161*rise,lower,turn)*(1-ease((t-1.824)/.189));
  const wrap=ease((t-.102)/.097)*(1-ease((t-1.976)/.054));
  if(wrap<1){
    state.restLegs??=new Float32Array(13*16);
    state.restLegs.set(m.subarray(0,13*16));
  }
  fitStride(p,mesh,state,{feet,center,contact:1,ground,direction:0,strength:1},index);
  if(wrap<1)blendBody(state.restLegs,m,mesh.pivots,wrap);
  state.planted=true;
}
