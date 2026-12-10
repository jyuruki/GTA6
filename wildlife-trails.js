const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
export function trailDistances(path){return path.reduce((d,p,i)=>d+(i?length(path[i-1],p):0),0);}

// Two generous viewing walks form a complete visitor loop. Cross paths at every
// habitat pair offer a short route to the next gallery without entering service land.
// Coordinates are metres; animals keep their real size as their habitats grow.
export function planTrail(index,sea=false){
  const end=sea?60:96,row=sea?40:64,lane=sea?8:10,half=sea?38:64;
  const entry={x:0,z:end-.35},exit={x:0,z:-end+.35};
  const rows=[row,0,-row],stations=[];
  for(const [i,z] of rows.entries()){
    stations.push({p:{x:-lane-2.25,z:z+.95},center:{x:-lane,z},side:1});
    stations.push({p:{x:0,z},center:{x:0,z},side:0});
    stations.push({p:{x:lane+2.25,z:z-.95},center:{x:lane,z},side:-1});
    if(i<2){const p={x:0,z:z-row/2};stations.push({p,center:p,side:0});}
  }
  const left=[entry,{x:-lane,z:end-10},...rows.map(z=>({x:-lane,z})),{x:-lane,z:-end+10},exit];
  const right=[entry,{x:lane,z:end-10},...rows.map(z=>({x:lane,z})),{x:lane,z:-end+10},exit];
  const promenade=[entry,...[row,row/2,0,-row/2,-row].map(z=>({x:0,z})),exit];
  const cross=rows.map(z=>[{x:-lane-2.25,z:z+.95},{x:-lane,z},{x:0,z},{x:lane,z},{x:lane+2.25,z:z-.95}]);
  const tour=[entry,...stations.map(s=>s.p),exit];
  return {bounds:[-half,half,-end,end],stations,tour,promenade,paths:[left,right,promenade,...cross],
    publicLoop:[...left,...right.slice(0,-1).reverse()],
    habitatSize:{wide:sea?15:26,depth:sea?16:40},serviceX:half-5};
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
