// Inner spans of the always-present, opaque elevation in each Blender
// shell. A curved corner, a shop window or an open door must never count as
// a wall. Every profile is checked against the actual level-two geometry.
const cut={Mariner:1.8,Meridian:.86,Breakwater:.68,Crescent:.68,Alameda:0,Houseboat:0};
const profiles=new WeakMap();
export function wallSpan(site){
  if(profiles.has(site))return profiles.get(site);
  const shop=site.fitting==='portal',upper=shop?site.upper:site;
  const bevel=cut[upper?.design];
  if(!shop&&(site.open||bevel==null))return null;
  const [x,y,z,,c,s,u,v]=site.root;
  const h=bevel!=null?upper.eaves:site.eaves;
  const shape={x,z,c,s,w:7*u,d:6*v,low:y-(shop?1.17:.28),high:h-.084,
    front:shop?y+3.38:y-.28,bevel:bevel||0};
  profiles.set(site,shape);
  return shape;
}

// Candidate directions on the horizontal diamond. A bin is only a
// shortlist. All five plane tests below must pass for a rejection.
const mask=127;
function direction(x,z){
  const k=x/(Math.abs(x)+Math.abs(z));
  return Math.floor(32*(z>=0?1+k:3-k))&mask;
}
export function wallVisibility(permanent){
  const buckets=Array.from({length:128},()=>[]);
  const walls=[],sets=new WeakMap();
  let count=0,ex,ey,ez,near;
  function rect(x,z,tx,tz,r,low,high){
    // Normal points away from the camera, along the depth of this wall.
    if(r<1||high<low+.6)return;
    let nx=-tz,nz=tx,d=nx*x+nz*z;
    if(Math.abs(d)<near)return;
    if(d<0){nx=-nx;nz=-nz;d=-d}
    const u=tx*x+tz*z;
    if(Math.abs(u)>r+d*7)return;
    const a=(u-r)/d,b=(u+r)/d;
    const wall=walls[count]??(walls[count]={});
    count++;
    wall.d=d+.18;
    wall.nx=nx;wall.nz=nz;
    wall.lx=tx-a*nx;wall.lz=tz-a*nz;
    wall.rx=b*nx-tx;wall.rz=b*nz-tz;
    wall.lo=(low-ey)/d;wall.hi=(high-ey)/d;
    let i=direction(x-r*tx,z-r*tz),j=direction(x+r*tx,z+r*tz);
    if(((j-i)&mask)>64){const t=i;i=j;j=t}
    for(;;){
      buckets[i].push(wall);
      if(i===j)break;
      i=(i+1)&mask;
    }
  }
  function visit(sites){
    if(!sites?.length)return;
    let sources=sets.get(sites);
    if(!sources){
      sources=[];
      for(const s of sites)if(s.fitting==='portal'||s.n&&!s.open){
        const shape=wallSpan(s);
        if(shape)sources.push(shape);
      }
      sets.set(sites,sources);
    }
    for(const q of sources){
      const dx=q.x-ex,dz=q.z-ez;
      if(dx*dx+dz*dz>150**2)continue;
      const {c,s,w,d,bevel}=q;
      const halfW=w*(1-bevel/7)-.132,halfD=d*(1-bevel/6)-.132;
      rect(dx+d*s,dz-d*c,c,s,halfW,q.low,q.high);
      rect(dx-d*s,dz+d*c,c,s,halfW,q.front,q.high);
      rect(dx+w*c,dz+w*s,-s,c,halfD,q.low,q.high);
      rect(dx-w*c,dz-w*s,-s,c,halfD,q.low,q.high);
    }
  }
  function hidden(l,b,r,t,high,low){
    if(!Number.isFinite(low))return false;
    const x=(l+r)*.5-ex,z=(b+t)*.5-ez;
    if(x*x+z*z<16)return false;
    const rx=(r-l)*.5+.07,rz=(t-b)*.5+.07;
    const lower=low-ey-.09,upper=high-ey+.09;
    for(const w of buckets[direction(x,z)]){
      const d=x*w.nx+z*w.nz;
      const pad=rx*Math.abs(w.nx)+rz*Math.abs(w.nz);
      if(d-pad<w.d)continue;
      // Positive half-spaces for each jamb. The support radius of the
      // target box gives the minimum over all eight corners at once.
      if(x*w.lx+z*w.lz<rx*Math.abs(w.lx)+rz*Math.abs(w.lz)||
         x*w.rx+z*w.rz<rx*Math.abs(w.rx)+rz*Math.abs(w.rz))continue;
      if(lower<d*w.lo+pad*Math.abs(w.lo)||upper>d*w.hi-pad*Math.abs(w.hi))continue;
      return true;
    }
    return false;
  }
  return function prepare(cam,terrain,aspect,rooms){
    // A clipping plane can remove part of a valid occluder in a cutaway.
    if(cam.streetClip||!Number.isFinite(cam.y)||cam.y>96)return null;
    for(const b of buckets)b.length=0;
    count=0;ex=cam.x;ey=cam.y;ez=cam.z;
    const slope=Math.tan(Math.min(100,cam.fov||61)*Math.PI/360);
    near=.45+.24*Math.sqrt(1+slope*slope*(1+aspect*aspect));
    visit(permanent);
    terrain?.forEach(tile=>visit(tile.buildings));
    if(rooms)for(const room of rooms){
      if(!room.scene.batchStatic)continue;
      const {c,s}=room;
      for(const p of room.scene.panels||[]){
        const x=room.x-ex+c*p.x-s*p.z,z=room.z-ez+s*p.x+c*p.z;
        const along=p.w>p.d;
        rect(x,z,along?c:-s,along?s:c,Math.max(p.w,p.d)/2-.08,
          room.y+p.low+.025,room.y+p.high-.025);
      }
    }
    return count?hidden:null;
  };
}
