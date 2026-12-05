// Compound, planar car footprints. A separate tyre at each axle remains solid
// even if a door skin folds behind it. Boat and aircraft shapes stay rigid.
import {deformVehiclePoint,vehicleDamageProfile} from './bodywork.js';

const shapes=new WeakMap(), eps=1e-7;
const dot=(p,x,z)=>p[0]*x+p[1]*z;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

function convex(points){
  // A strongly sheared bumper can put the four sampled corners out of order.
  const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  function boundary(seq){
    const out=[];
    for(const p of seq){
      while(out.length>1 && cross(out.at(-2),out.at(-1),p)<=eps)out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  }
  return [...boundary(sorted),...boundary(sorted.reverse())];
}
function part(points){
  const normals=points.map((p,i)=>{
    const next=points[(i+1)%points.length],dx=next[0]-p[0],dz=next[1]-p[1],len=Math.hypot(dx,dz);
    return [dz/len,-dx/len];
  });
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return {points,normals,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
}
function sheet(profile,w,d,style){
  const stations=[-1,-.63,-.24,.13,.59,1], parts=[], perimeter=[];
  const rows=stations.map((f,i)=>[-w,0,w].map((x,j)=>{
    const p=deformVehiclePoint([x,.69,d*f],profile),xz=[p[0],p[2]];
    if(i===0 || i===stations.length-1 || j!==1)perimeter.push(xz);
    return xz;
  }));
  for(let i=1;i<rows.length;i++){
    for(let j=0;j<2;j++)parts.push(convex([rows[i-1][j],rows[i-1][j+1],rows[i][j],rows[i][j+1]]));
  }
  const tall=style==='suv'||style==='van',radius=tall?.43:.375;
  const meshHalf=tall?2.47:style==='sport'||style==='coupe'?2.31:2.365;
  for(const side of [-1,1])for(const axle of [-meshHalf*.59,meshHalf*.58]){
    const outer=w*side,inner=(w-.27)*side;
    const tyre=convex([[inner,axle-radius],[outer,axle-radius],[outer,axle+radius],[inner,axle+radius]]);
    parts.push(tyre);
    perimeter.push([outer,axle-radius],[outer,axle+radius]);
  }
  return {parts,perimeter};
}
export function vehicleShape(v,w,d,heading){
  if(!v.crush || !v.crush.some(n=>n>0) || v.style==='boat'||v.style==='seaplane'||v.style==='plane')return null;
  const profile=vehicleDamageProfile(v);
  let cached=shapes.get(v);
  if(!cached || cached.style!==v.style || cached.profile.length!==profile.length || profile.some((n,i)=>n!==cached.profile[i])){
    cached={...sheet(profile,w,d,v.style),profile:profile.slice(),style:v.style};
    shapes.set(v,cached);
  }
  if(cached.heading!==heading){
    const c=Math.cos(heading),s=Math.sin(heading);
    const rotate=([x,z])=>[c*x-s*z,s*x+c*z];
    cached.shape={parts:cached.parts.map(ps=>part(ps.map(rotate))),probes:cached.perimeter.map(rotate)};
    cached.heading=heading;
  }
  return cached.shape;
}
function polygons(box){
  if(box.shape)return box.shape.parts;
  if(!box.rectangle){
    const point=(x,z)=>[box.c*x-box.s*z,box.s*x+box.c*z];
    box.rectangle=[part([point(-box.w,-box.d),point(box.w,-box.d),point(box.w,box.d),point(-box.w,box.d)])];
  }
  return box.rectangle;
}
function range(points,x,z){
  let lo=Infinity,hi=-Infinity;
  for(const p of points){const q=dot(p,x,z);lo=Math.min(lo,q);hi=Math.max(hi,q);}
  return [lo,hi];
}
// Swept SAT on face normals of both convex pieces. sx,sz are the offset
// from obstacle centre to moving centre. All vertices are heading-rotated.
function sweep(a,b,sx,sz,dx,dz){
  if(sx+a.minX+Math.min(0,dx)>b.maxX || sx+a.maxX+Math.max(0,dx)<b.minX ||
     sz+a.minZ+Math.min(0,dz)>b.maxZ || sz+a.maxZ+Math.max(0,dz)<b.minZ)return null;
  let enter=-Infinity,leave=Infinity,depth=Infinity,nx=0,nz=0,px=0,pz=0;
  for(const group of [a.normals,b.normals])for(const [x,z] of group){
    const [a0,a1]=range(a.points,x,z),[b0,b1]=range(b.points,x,z);
    const offset=sx*x+sz*z, vel=dx*x+dz*z, lo=b0-a1-offset,hi=b1-a0-offset;
    const overlap=Math.min(-lo,hi);
    if(overlap<depth){depth=overlap;const sign=hi < -lo?1:-1;px=x*sign;pz=z*sign;}
    if(Math.abs(vel)<eps){if(overlap<0)return null;continue;}
    const t0=lo/vel,t1=hi/vel,start=Math.min(t0,t1);
    if(start>enter){enter=start;const sign=vel>0?-1:1;nx=x*sign;nz=z*sign;}
    leave=Math.min(leave,Math.max(t0,t1));
    if(leave<enter-eps)return null;
  }
  if(depth>eps)return {t:0,nx:px,nz:pz,depth};
  if(enter < -eps||enter>1+eps||leave < -eps||dx*nx+dz*nz >= -eps)return null;
  return {t:Math.max(0,enter),nx,nz,depth:0};
}
// Sweep the centre of a round post against the moving polygon expanded by
// its radius. Each polygon edge contributes a straight face and a round cap.
function circleSweep(part,x,z,r,dx,dz){
  if(Math.min(x,x-dx)>part.maxX+r||Math.max(x,x-dx)<part.minX-r||
     Math.min(z,z-dz)>part.maxZ+r||Math.max(z,z-dz)<part.minZ-r)return null;
  const u=-dx,v=-dz,speed2=u*u+v*v;
  let t=Infinity,nx=0,nz=0,inside=-Infinity,edgeN,near=Infinity,nearest;
  for(let i=0;i<part.points.length;i++){
    const [ax,az]=part.points[i], [bx,bz]=part.points[(i+1)%part.points.length];
    const [ex,ez]=part.normals[i],rx=x-ax,rz=z-az,dist=rx*ex+rz*ez;
    if(dist>inside){inside=dist;edgeN=part.normals[i];}
    const edgeX=bx-ax,edgeZ=bz-az,len2=edgeX*edgeX+edgeZ*edgeZ;
    const along=clamp((rx*edgeX+rz*edgeZ)/len2,0,1);
    const cx=rx-along*edgeX,cz=rz-along*edgeZ,dd=cx*cx+cz*cz;
    if(dd<near){near=dd;nearest=[cx,cz];}
    const vel=u*ex+v*ez;
    if(vel < -eps){
      const at=(r-dist)/vel,k=((rx+u*at)*edgeX+(rz+v*at)*edgeZ)/len2;
      if(at>=-eps&&at<=1&&at<t&&k>=0&&k<=1){t=Math.max(0,at);nx=-ex;nz=-ez;}
    }
    const approach=rx*u+rz*v,disc=approach*approach-speed2*(rx*rx+rz*rz-r*r);
    if(speed2>eps&&approach<0&&disc>=0){
      const at=(-approach-Math.sqrt(disc))/speed2;
      if(at>=-eps&&at<=1&&at<t){t=Math.max(0,at);nx=-(rx+u*t)/r;nz=-(rz+v*t)/r;}
    }
  }
  if(inside<=0)return {t:0,nx:-edgeN[0],nz:-edgeN[1],depth:r-inside};
  const ds=Math.sqrt(near);
  if(ds<r-eps)return {t:0,nx:-nearest[0]/ds,nz:-nearest[1]/ds,depth:r-ds};
  return t===Infinity?null:{t,nx,nz,depth:0};
}
function intersectFeatures(a,b,mx,mz,bx,bz,nx,nz){
  const tx=-nz,tz=nx;
  function support(ps,minimize,ox,oz){
    let best=-Infinity,lo=0,hi=0;
    for(const p of ps){
      const d=dot(p,nx,nz)*(minimize?-1:1),q=dot(p,tx,tz);
      if(d>best+1e-5){best=d;lo=hi=q;}
      else if(d>best-1e-5){lo=Math.min(lo,q);hi=Math.max(hi,q);}
    }
    return {lo:lo+ox*tx+oz*tz,hi:hi+ox*tx+oz*tz,dist:best*(minimize?-1:1)+ox*nx+oz*nz};
  }
  const A=support(a,true,mx,mz), B=support(b,false,bx,bz);
  const s=(Math.max(A.lo,B.lo)+Math.min(A.hi,B.hi))*.5;
  return {x:nx*B.dist+tx*s,z:nz*B.dist+tz*s,
    span:Math.max(0,Math.min(A.hi,B.hi)-Math.max(A.lo,B.lo))*.5};
}
export function contactPoint(m,b,dx,dz,h){
  if(b.r)return {x:b.x+h.nx*b.r,z:b.z+h.nz*b.r,span:b.r*.55};
  return intersectFeatures((h.faceA||polygons(m)[0]).points,(h.faceB||polygons(b)[0]).points,
    m.x+dx*h.t,m.z+dz*h.t,b.x,b.z,h.nx,h.nz);
}
export function shapedContact(m,b,dx,dz){
  let first=null;
  const sx=m.x-b.x,sz=m.z-b.z;
  function accept(h,A,B){
    if(h&&(!first||h.t<first.t-eps||Math.abs(h.t-first.t)<eps&&h.depth>first.depth)){
      h.faceA=A;h.faceB=B;h.obstacle=b;first=h;
    }
  }
  for(const A of polygons(m)){
    if(b.r)accept(circleSweep(A,-sx,-sz,b.r,dx,dz),A,null);
    else for(const B of polygons(b))accept(sweep(A,B,sx,sz,dx,dz),A,B);
  }
  return first;
}
export function shapedTouches(body,x,z,r){
  return body.shape.parts.some(p=>circleSweep(p,x-body.x,z-body.z,r,0,0)?.depth>0);
}
