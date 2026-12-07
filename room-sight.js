// Raycast against the same local faces drawn by the room renderer. A short
// shelf can stop a grounded shot while leaving a standing sightline open.
const indices=new WeakMap(),cell=3;
function cells(scene){
  let grid=indices.get(scene);if(grid)return grid;
  grid=new Map();indices.set(scene,grid);
  for(const face of [...scene.walls,...scene.faces]){
    const {pts,n}=face;
    if(pts.length<3||!n||pts.every(p=>p[1]<.09))continue;
    const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);
    const l=Math.floor(Math.min(...xs)/cell),r=Math.floor(Math.max(...xs)/cell);
    const north=Math.floor(Math.min(...zs)/cell),south=Math.floor(Math.max(...zs)/cell);
    for(let x=l;x<=r;x++)for(let z=north;z<=south;z++){
      const k=x+','+z;let row=grid.get(k);if(!row){row=[];grid.set(k,row)}row.push(face);
    }
  }
  return grid;
}
function crosses(face,a,dx,dy,dz){
  const {pts,n}=face,v=pts[0],denom=n[0]*dx+n[1]*dy+n[2]*dz;
  if(Math.abs(denom)<1e-8)return Infinity;
  const t=(n[0]*(v[0]-a.x)+n[1]*(v[1]-a.y)+n[2]*(v[2]-a.z))/denom;
  if(t<.001||t>.999)return Infinity;
  const x=a.x+t*dx,y=a.y+t*dy,z=a.z+t*dz;
  // All authored strips, quads and triangle fans have convex per-face bounds.
  let sign=0;
  for(let i=0;i<pts.length;i++){
    const p=pts[i],q=pts[(i+1)%pts.length],ex=q[0]-p[0],ey=q[1]-p[1],ez=q[2]-p[2];
    const side=(ey*(z-p[2])-ez*(y-p[1]))*n[0]+(ez*(x-p[0])-ex*(z-p[2]))*n[1]+(ex*(y-p[1])-ey*(x-p[0]))*n[2];
    if(Math.abs(side)<1e-6)continue;
    if(sign&&Math.sign(side)!==sign)return Infinity;sign=Math.sign(side);
  }
  return t;
}
export function roomSightLimit(room,start,end,head,body,closest=false){
  const {place,scene}=room,a=place.toLocal(start),b=place.toLocal(end),[l,r,n,s]=scene.bounds;
  const dx=b.x-a.x,dz=b.z-a.z;
  let near=0,far=1;
  for(const [val,delta,lo,hi] of [[a.x,dx,l-1,r+1],[a.z,dz,n-1,s+1]]){
    if(Math.abs(delta)<1e-8){if(val<lo||val>hi)return 1;continue}
    const t0=(lo-val)/delta,t1=(hi-val)/delta;
    near=Math.max(near,Math.min(t0,t1));far=Math.min(far,Math.max(t0,t1));if(near>far)return 1;
  }
  a.y=head-room.y;const dy=body-head;let hit=1;
  const grid=cells(scene),seen=new Set(),span=far-near;
  const count=Math.max(1,Math.ceil(span*Math.max(Math.abs(dx),Math.abs(dz))/cell*2));
  // A line can briefly cross a neighboring cell at a corner. Visit the whole
  // rectangle between consecutive samples, including both boundary cells.
  let px=Math.floor((a.x+dx*near)/cell),pz=Math.floor((a.z+dz*near)/cell);
  for(let j=1;j<=count;j++){
    const u=near+span*j/count,nx=Math.floor((a.x+dx*u)/cell),nz=Math.floor((a.z+dz*u)/cell);
    for(let gx=Math.min(nx,px);gx<=Math.max(nx,px);gx++)for(let gz=Math.min(nz,pz);gz<=Math.max(nz,pz);gz++){
      const faces=grid.get(gx+','+gz);if(!faces)continue;
      for(const face of faces){if(seen.has(face))continue;seen.add(face);const t=crosses(face,a,dx,dy,dz);if(t<hit){if(!closest)return t;hit=t}}
    }
    if(u>=hit)break;
    px=nx;pz=nz;
  }
  return hit;
}
