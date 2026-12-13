// Indoor directions use the same rectangular obstacles and body radius as the walking controller.
const maps=new WeakMap(),cell=.8,radius=.24;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function openFloor(scene,x,z){
  const [l,r,n,s]=scene.bounds;
  return x>=l&&x<=r&&z>=n&&z<=s&&!scene.obstacles.some(b=>x+radius>b.l&&x-radius<b.r&&z+radius>b.n&&z-radius<b.s);
}
// A renovation can put a new tank or fixture where a visitor previously stood.
// For an old save, recover onto the closest marked walkway in the same section.
export function restoreWalkPosition(scene,saved,entry=null){
  if(!Number.isFinite(saved?.x)||!Number.isFinite(saved.z))return null;
  if(openFloor(scene,saved.x,saved.z))return saved;
  let best=null,near=Infinity;
  for(const line of scene.walkPaths||[])for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((saved.x-a.x)*dx+(saved.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const x=a.x+t*dx,z=a.z+t*dz,d=Math.hypot(x-saved.x,z-saved.z);
    if(d<near&&openFloor(scene,x,z)){near=d;best={x,z}}
  }
  if(best||!entry)return best;
  // Furnished rooms have no authored walk paths. Prefer a point beside
  // the old location that also has a way back out through the front door.
  const [l,r,n,s]=scene.bounds;
  const x=Math.max(l,Math.min(r,saved.x)),z=Math.max(n,Math.min(s,saved.z));
  const consider=p=>{
    const d=distance(p,saved);
    if(d<near&&openFloor(scene,p.x,p.z)&&routeToNode(scene,p,entry)){best=p;near=d}
  };
  const space=radius+.106;
  consider({x,z});
  for(const b of scene.obstacles){
    if(x<b.l-space||x>b.r+space||z<b.n-space||z>b.s+space)continue;
    consider({x:b.l-space,z});consider({x:b.r+space,z});
    consider({x,z:b.n-space});consider({x,z:b.s+space});
  }
  if(best||(r-l)*(s-n)>140000)return best;
  const {point,mask}=gridFor(scene);
  for(let i=0;i<mask.length;i++)if(mask[i])consider(point(i));
  return best;
}
// Clip the segment against each furniture footprint expanded by the pedestrian radius.
export function clearLeg(scene,a,b){
  if(!openFloor(scene,b.x,b.z))return false;
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const box of scene.obstacles){
    const l=box.l-radius,r=box.r+radius,n=box.n-radius,s=box.s+radius;
    if(Math.max(a.x,b.x)<=l||Math.min(a.x,b.x)>=r||Math.max(a.z,b.z)<=n||Math.min(a.z,b.z)>=s)continue;
    const tx0=dx?(l-a.x)/dx:-Infinity,tx1=dx?(r-a.x)/dx:Infinity;
    const tz0=dz?(n-a.z)/dz:-Infinity,tz1=dz?(s-a.z)/dz:Infinity;
    if(Math.max(0,Math.min(tx0,tx1),Math.min(tz0,tz1))<Math.min(1,Math.max(tx0,tx1),Math.max(tz0,tz1)))return false;
  }
  return true;
}
const networks=new WeakMap();
function pathNetwork(scene){
  if(networks.has(scene))return networks.get(scene);
  const vertices=[],edges=[],ids=new Map();
  function index(p){
    const key=Math.round(p.x*100)+','+Math.round(p.z*100);
    if(!ids.has(key)){ids.set(key,vertices.length);vertices.push(p);edges.push([])}
    return ids.get(key);
  }
  for(const path of scene.walkPaths){
    let prev=null;
    for(const point of path){
      const id=index(point);
      if(prev!==null&&prev!==id&&clearLeg(scene,vertices[prev],point)){
        const weight=distance(vertices[prev],point);
        edges[id].push([prev,weight]);edges[prev].push([id,weight]);
      }
      prev=id;
    }
  }
  const result={vertices,edges};networks.set(scene,result);return result;
}
function networkRoute(scene,from,to){
  const {vertices,edges}=pathNetwork(scene),count=vertices.length;
  const best=new Float64Array(count).fill(Infinity),end=new Float64Array(count).fill(Infinity);
  const parent=new Int32Array(count).fill(-1),used=new Uint8Array(count);
  for(let i=0;i<count;i++){
    if(clearLeg(scene,from,vertices[i]))best[i]=distance(from,vertices[i]);
    if(clearLeg(scene,vertices[i],to))end[i]=distance(to,vertices[i]);
  }
  let finish=-1,bound=Infinity;
  for(;;){
    let i=-1,low=bound;
    for(let j=0;j<count;j++)if(!used[j]&&best[j]<low){i=j;low=best[j]}
    if(i<0)break;used[i]=1;
    if(low+end[i]<bound){bound=low+end[i];finish=i}
    for(const [j,cost] of edges[i])if(low+cost<best[j]){best[j]=low+cost;parent[j]=i}
  }
  if(finish<0)return null;
  const path=[to];
  for(let i=finish;i>=0;i=parent[i])path.unshift(vertices[i]);
  return path.filter((p,i)=>distance(i?path[i-1]:from,p)>.02);
}
function gridFor(scene){
  if(maps.has(scene))return maps.get(scene);
  const [left,right,north,south]=scene.bounds,cols=Math.ceil((right-left)/cell),rows=Math.ceil((south-north)/cell);
  const point=i=>({x:left+(i%cols+.5)*cell,z:north+(Math.floor(i/cols)+.5)*cell});
  const mask=new Uint8Array(cols*rows);
  for(let i=0;i<mask.length;i++){const p=point(i);mask[i]=openFloor(scene,p.x,p.z)?1:0}
  const grid={point,mask,cols,rows,left,north};maps.set(scene,grid);return grid;
}
export function routeToNode(scene,from,node){
  if(distance(from,node)<.08)return [];
  if(clearLeg(scene,from,node))return [{x:node.x,z:node.z}];
  if(scene.walkPaths?.length){
    const route=networkRoute(scene,from,node);
    if(route)return route;
  }
  const [l,r,n,s]=scene.bounds;
  if((r-l)*(s-n)>140000)return null;
  const {point,mask,cols,rows,left,north}=gridFor(scene);
  const ix=Math.floor((from.x-left)/cell),iz=Math.floor((from.z-north)/cell);
  let start=-1,best=Infinity;
  for(let z=Math.max(0,iz-3);z<=Math.min(rows-1,iz+3);z++)for(let x=Math.max(0,ix-3);x<=Math.min(cols-1,ix+3);x++){
    const i=z*cols+x,p=point(i),d=distance(from,p);
    if(mask[i]&&d<best&&clearLeg(scene,from,p)){start=i;best=d}
  }
  if(start<0)return null;
  const parent=new Int32Array(mask.length).fill(-1),queue=new Int32Array(mask.length);
  let head=0,tail=1,goal=-1;queue[0]=start;parent[start]=start;
  while(head<tail){
    const i=queue[head++],p=point(i);
    if(distance(p,node)<1.45&&clearLeg(scene,p,node)){goal=i;break}
    const x=i%cols,z=Math.floor(i/cols);
    for(const [dx,dz] of directions){
      const xx=x+dx,zz=z+dz,j=zz*cols+xx;
      if(xx<0||zz<0||xx>=cols||zz>=rows||!mask[j]||parent[j]>=0)continue;
      if(dx&&dz&&(!mask[z*cols+xx]||!mask[zz*cols+x]))continue;
      if(!clearLeg(scene,p,point(j)))continue;
      parent[j]=i;queue[tail++]=j;
    }
  }
  if(goal<0)return null;
  const path=[];for(let i=goal;;i=parent[i]){path.unshift(point(i));if(i===start)break}
  path.push({x:node.x,z:node.z});
  path.unshift({x:from.x,z:from.z});const result=[];
  for(let i=0;i<path.length-1;){let j=path.length-1;while(j>i+1&&!clearLeg(scene,path[i],path[j]))j--;result.push(path[j]);i=j}
  return result;
}
const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
