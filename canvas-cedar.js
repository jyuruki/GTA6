import {terrainSampler} from './terrain-sampler.js';

export function cedarSampler(pixels,size=512){
  const {filtered}=terrainSampler({size,data:pixels});
  return (x,z,d,footprint)=>{
    if(d>=98)return 1;
    const width=Math.max(2.22,footprint*size*.422);
    const tone=filtered(x*size-.5,z*size-.5,0,width)/255;
    return 1+(.086+tone*1.81-1)*Math.min(1,(98-d)/46);
  };
}

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const delta=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];

// Store the inverse of each surveyed triangle in the scenery cache. The
// cross-slope of a mitre can differ on opposite sides of the centreline.
export function timberFrame([p,q,r],uv){
  const a=delta(q,p),b=delta(r,p),xx=dot(a,a),xz=dot(a,b),zz=dot(b,b);
  const inv=1/(xx*zz-xz*xz);
  if(!(inv>0&&Number.isFinite(inv)))return null;
  function axis(i,f){
    const du=(uv[1][i]-uv[0][i])*f,dv=(uv[2][i]-uv[0][i])*f;
    const u=(du*zz-dv*xz)*inv,v=(dv*xx-du*xz)*inv;
    return a.map((x,j)=>x*u+b[j]*v);
  }
  return {p,u:axis(0,1),v:axis(1,2),s:uv[0][0],t:uv[0][1]*2};
}

export function timberAxes({cam,lens,forward,up,right,travel},{p,u,v,s,t},read){
  const origin=delta([cam.x,cam.y,cam.z],p);
  const e=dot(u,right),f=dot(v,right);
  const step=travel?[dot(u,travel),dot(v,travel)]:null;
  const distance=step?Math.hypot(...step):0,offset=Math.min(.024,distance*.964);
  const scale=offset/(distance||1),a0=step?step[0]*scale:0,b0=step?step[1]*scale:0;
  const near=Math.min(.056,distance*2.68);
  const tone=offset>.00066?(a,b,d,span)=>{
    const width=Math.max(near,span);
    const m=read(a,b,d,width);
    if(span>=offset*14)return m;
    const blend=.319*Math.min(1,(14-span/offset)/6);
    return m+blend*(read(a-a0,b-b0,d,width)+read(a+a0,b+b0,d,width)-2*m);
  }:read;
  return {x:dot(u,origin)+s,z:dot(v,origin)+t,a:dot(u,forward),b:dot(v,forward),
    c:dot(u,up),d:dot(v,up),e,f,du:e/lens,dv:f/lens,read:tone};
}
