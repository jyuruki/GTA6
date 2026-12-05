// Bench paved mountain roads into the hillside. The surface follows the climb
// along the road; its crossfall stays gentle enough for four wheels to sit flat.
const shoulder=4.8;
export function buildRoadbeds(roads,land) {
  const joints=new Map();
  const join=(x,z)=>x+','+z;
  for(const r of roads){
    const n=Math.ceil(r.lengthMetres/20),sx=-(r.z2-r.z1)/r.lengthMetres,sz=(r.x2-r.x1)/r.lengthMetres;
    const radius=r.w/2+1;
    const points=[];
    for(let i=0;i<=n;i++){
      const f=i/n,x=i===n?r.x2:r.x1+(r.x2-r.x1)*f,z=i===n?r.z2:r.z1+(r.z2-r.z1)*f;
      const center=land(x,z),left=land(x-sx*radius,z-sz*radius),right=land(x+sx*radius,z+sz*radius);
      points.push({x,z,h:Math.max(center,left,right)});
    }
    if(!points.some(q=>q.h>.4)||r.deck)continue;
    r.bed={points,sx,sz,radius};
    for(const p of [points[0],points[n]]){
      const key=join(p.x,p.z);
      joints.set(key,Math.max(joints.get(key)||0,p.h));
    }
  }
  for(const r of roads)if(r.bed){
    const ps=r.bed.points;
    for(const p of [ps[0],ps[ps.length-1]])p.h=joints.get(join(p.x,p.z));
  }
}

export function roadbedHeight(r,x,z,base) {
  const {points,sx,sz,radius}=r.bed,dx=x-r.x1,dz=z-r.z1;
  const along=dx*sz-dz*sx;
  const endGap=Math.max(0,-along,along-r.lengthMetres);
  const side=Math.hypot(dx*sx+dz*sz,endGap);
  // Continue the grade into the joint. Holding the last sample constant
  // here makes a step immediately past a downhill segment's endpoint.
  const t=along/r.lengthMetres*(points.length-1);
  const i=Math.max(0,Math.min(points.length-2,Math.floor(t))),f=t-i;
  const plateau=points[i].h*(1-f)+points[i+1].h*f;
  const blend=1-Math.max(0,Math.min(1,(side-radius)/shoulder));
  // Blend back into the natural grade at intersections where different
  // approaches meet. No spur can project its platform onto a downhill road.
  const approach=Math.max(0,Math.min(1,Math.min(along,r.lengthMetres-along)/24));
  return base+Math.max(0,plateau-base)*blend*approach;
}

export function paintRoadShoulders(g,r,land){
  const {points,sx,sz,radius}=r.bed;
  const tri=g.terrainTri||g.tri;
  for(const dir of [-1,1]){
    function edge(p,w,lift){
      const x=p.x+dir*sx*w,z=p.z+dir*sz*w;
      return [x,lift?roadbedHeight(r,x,z,land(x,z)):land(x,z)-.022,z];
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],v=edge(a,radius,true),w=edge(b,radius,true);
      const l=edge(a,radius+shoulder,false),m=edge(b,radius+shoulder,false);
      if(Math.max(v[1]-l[1],w[1]-m[1])<.02)continue;
      if(dir<0){tri(v,w,m,'#8e886c');tri(v,m,l,'#8e886c')}
      else{tri(v,m,w,'#8e886c');tri(v,l,m,'#8e886c')}
    }
  }
}
