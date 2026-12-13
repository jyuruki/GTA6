import {breezeLayout} from './breeze-model.js';
const {axles,track,radius}=breezeLayout;
const [front,rear]=axles;
const base=rear-front;
const width=[-track,track,-track,track],length=[front,front,rear,rear];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

// Independent wheel odometers. A right turn shortens the arc on the
// boarding side. Integrating along the path, instead of adding frame
// deltas, keeps the wheels in phase after a skipped frame or a reload.
export function runningGear(path,height){
  const rows=path.nodes,dist=new Float64Array(4*rows.length);
  let heading=path.pose(0,0,2.3).a;
  for(let i=1;i<rows.length;i++){
    const a=path.pose(rows[i].m,0,2.3).a;
    const yaw=delta(a,heading),run=rows[i].m-rows[i-1].m;
    for(let j=0;j<4;j++){
      const k=i*4+j;
      dist[k]=dist[k-4]+Math.hypot(run-width[j]*yaw,length[j]*yaw);
    }
    heading=a;
  }
  return (v,m,index)=>{
    const left=path.pose(m-1.44,0,2.3),right=path.pose(m+1.44,0,2.3);
    const curve=clamp(delta(right.a,left.a)/2.88,-.26,.26);
    v.steer=Math.atan(-front*curve)/.5;
    v.travel=m;
    const i=rows.length===2?0:index,t=(m-rows[i].m)/(rows[i+1].m-rows[i].m);
    v.roll=width.map((x,j)=>{
      const k=4*i+j;
      return dist[k]+(dist[k+4]-dist[k])*t;
    });
    suspension(v,height);
  };
}

// Fit a plane through all four contacts, then take up the remaining
// diagonal twist with the suspension. Reproject the wheel patches once
// as the horizontal wheelbase shortens on a climb.
export function suspension(v,height){
  const c=Math.cos(v.a),s=Math.sin(v.a);
  let bank=0,pitch=0,h=0,contact;
  for(let k=0;k<2;k++){
    const cp=Math.cos(pitch),sp=Math.sin(pitch),cb=Math.cos(bank),sb=Math.sin(bank);
    contact=width.map((x,i)=>{
      const u=cb*x,w=sp*sb*x+cp*length[i];
      return (height?.(v.x+c*u-s*w,v.z+s*u+c*w)||0)+.039;
    });
    const [a,b,d,e]=contact;
    h=((a+b)*rear-(d+e)*front)/(2*base);
    // The two axles span base*cos(pitch) in plan. A banked wheel
    // also shifts along the slope by sin(pitch)*sin(bank)*track.
    const rise=clamp((a+b-d-e)/(2*base*cp),-.53,.53);
    const cross=((b+e-a-d)/(4*track)+rise*sp*sb)/cb;
    pitch=Math.atan(rise);
    bank=Math.atan(clamp(cross*Math.cos(pitch),-.26,.26));
    if(Math.abs(bank)+Math.abs(pitch)<1e-7)break;
  }
  v.y=h;
  if(Math.abs(bank)+Math.abs(pitch)<1e-7){v.tilt=null;v.hubs=null;return}
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cb=Math.cos(bank),sb=Math.sin(bank);
  v.hubs=width.map((x,i)=>radius+clamp((contact[i]-h-x*cp*sb+length[i]*sp)/(cp*cb),-.072,.072));
  // World-relative yaw * pitch * bank * inverse yaw, in WebGL column order.
  const tilt=new Float32Array(9);
  for(let i=0;i<3;i++){
    const x=i===0?c:i===1?0:s,y=i===1?1:0,z=i===0?-s:i===1?0:c;
    const u=cb*x-sb*y,w=sp*(sb*x+cb*y)+cp*z;
    tilt[i*3]=c*u-s*w;
    tilt[i*3+1]=cp*(sb*x+cb*y)-sp*z;
    tilt[i*3+2]=s*u+c*w;
  }
  v.tilt=tilt;
}
