const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
export function trailDistances(path){return path.reduce((d,p,i)=>d+(i?length(path[i-1],p):0),0);}

// A single through-path serves both banks. Visitors can look across to the
// next habitat, or skip a viewing stop by staying on the central promenade.
export function planTrail(index){
  const bend=index%2?1:-1;
  const promenade=[{x:0,z:21.65},{x:1.95*bend,z:14},{x:1.36*bend,z:7},{x:-2.27*bend,z:0},
    {x:-1.42*bend,z:-7},{x:1.14*bend,z:-14},{x:0,z:-21.65}];
  const stations=[];
  for(let row=0;row<3;row++){
    const p=promenade[1+row*2],side=row%2?1:-1;
    for(const [x,z] of [[side*2.25,.95],[0,0],[-side*2.25,-.95]]){
      stations.push({p:{x:p.x+x,z:p.z+z},center:p,side:-Math.sign(x)});
    }
    if(row<2){const p=promenade[2+row*2];stations.push({p,center:p,side:0});}
  }
  const tour=[promenade[0],...stations.map(s=>s.p),promenade.at(-1)];
  return {bounds:[-19,19,-22,22],stations,tour,promenade,paths:[promenade,tour]};
}
export function segmentDistance(x,z,a,b){
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
}
// Reserve public ground, including accessible turns, while keeping the lawn,
// enclosure islands, aquarium service areas and perimeter physically closed.
export function reserveTrails(g,plan,halfWidth,plazas){
  const [l,r,n,s]=plan.bounds,cell=2.25;
  const width=Math.ceil((r-l)/cell),height=Math.ceil((s-n)/cell);
  const mask=new Uint8Array(width*height);
  const stamp=(ax,bx,az,bz,inside)=>{
    const x0=Math.max(0,Math.floor((ax-l)/cell)),x1=Math.min(width-1,Math.floor((bx-l)/cell));
    const z0=Math.max(0,Math.floor((az-n)/cell)),z1=Math.min(height-1,Math.floor((bz-n)/cell));
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const x=l+(i+.5)*cell,z=n+(j+.5)*cell;
      if(inside(x,z))mask[j*width+i]=1;
    }
  };
  for(const route of plan.paths)for(let j=1;j<route.length;j++){
    const a=route[j-1],b=route[j],rad=halfWidth;
    stamp(Math.min(a.x,b.x)-rad,Math.max(a.x,b.x)+rad,Math.min(a.z,b.z)-rad,Math.max(a.z,b.z)+rad,(x,z)=>segmentDistance(x,z,a,b)<rad);
  }
  for(const p of plazas)stamp(p.x-p.r,p.x+p.r,p.z-p.r,p.z+p.r,(x,z)=>Math.hypot(x-p.x,z-p.z)<p.r);
  const active=new Map();
  for(let j=0;j<=height;j++){
    const next=new Set();
    if(j<height)for(let i=0;i<width;){
      if(mask[j*width+i]){i++;continue;}
      const start=i;while(i<width&&!mask[j*width+i])i++;
      const key=start+'_'+i;next.add(key);if(!active.has(key))active.set(key,{i:start,k:i,j});
    }
    for(const [key,r] of active){if(next.has(key))continue;
      const w=(r.k-r.i)*cell,d=(j-r.j)*cell;
      g.block(l+r.i*cell+w/2,n+r.j*cell+d/2,w,d);active.delete(key);}
  }
}
