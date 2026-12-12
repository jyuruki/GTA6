// Room vertices stay in local metres. Transform each clip plane into that
// frame instead of transforming eight corners for every booth or wall sign.
export function localFrustum(view,room,eye){
  const planes=[];
  const ox=room.x-eye[0],oy=room.y-eye[1],oz=room.z-eye[2];
  for(let i=0;i<3;i++)for(const side of [-1,1]){
    const x=view[3]+side*view[i],y=view[7]+side*view[4+i],z=view[11]+side*view[8+i];
    const d=view[15]+side*view[12+i]+x*ox+y*oy+z*oz;
    // Include a small guard band for the float conversion on the GPU.
    planes.push([room.c*x+room.s*z,y,room.c*z-room.s*x,d+.025*Math.hypot(x,y,z)]);
  }
  return planes;
}

export function boundsOf(points){
  let l=Infinity,b=Infinity,n=Infinity,r=-Infinity,t=-Infinity,s=-Infinity;
  for(const p of points){
    l=Math.min(l,p[0]);b=Math.min(b,p[1]);n=Math.min(n,p[2]);
    r=Math.max(r,p[0]);t=Math.max(t,p[1]);s=Math.max(s,p[2]);
  }
  return [l,b,n,r,t,s];
}

export function inFrustum(bounds,planes){
  for(const [x,y,z,d] of planes){
    if(x*bounds[x<0?0:3]+y*bounds[y<0?1:4]+z*bounds[z<0?2:5]+d<0)return false;
  }
  return true;
}

const indoorPoses=new Set(['wave','sit','watch','idle','walk','talk','counter','luggage','readPass']);
export function hiddenResident(cover,p,y){
  if(!cover||!p.indoorSite||!indoorPoses.has(p.pose)||p.scale>1.12||p.cinemaProp)return false;
  const h=y+(p.y||0);
  return cover(p.x-1.3,p.z-1.3,p.x+1.3,p.z+1.3,h+2.25,h-.17);
}

export function worldBounds(room,[l,b,n,r,t,s]){
  const u=(l+r)/2,v=(n+s)/2,rx=(r-l)/2,rz=(s-n)/2;
  const x=room.x+u*room.c-v*room.s,z=room.z+u*room.s+v*room.c;
  const dx=rx*Math.abs(room.c)+rz*Math.abs(room.s);
  const dz=rz*Math.abs(room.c)+rx*Math.abs(room.s);
  return [x-dx,z-dz,x+dx,z+dz,room.y+t,room.y+b];
}
