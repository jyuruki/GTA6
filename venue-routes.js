// Indoor directions use the same rectangular obstacles and body radius as the walking controller.
const maps=new WeakMap(),cell=.8,radius=.24;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function openFloor(scene,x,z){
  const [l,r,n,s]=scene.bounds;
  return x>=l&&x<=r&&z>=n&&z<=s&&!scene.obstacles.some(b=>x+radius>b.l&&x-radius<b.r&&z+radius>b.n&&z-radius<b.s);
}
function clearLeg(scene,a,b){
  const count=Math.max(1,Math.ceil(distance(a,b)/.28));
  for(let i=1;i<=count;i++){const f=i/count;if(!openFloor(scene,a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f))return false}
  return true;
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
  if(distance(from,node)<1.65)return [];
  if(clearLeg(scene,from,node))return [{x:node.x,z:node.z}];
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
    if(distance(p,node)<1.45){goal=i;break}
    const x=i%cols,z=Math.floor(i/cols);
    for(const [dx,dz] of directions){
      const xx=x+dx,zz=z+dz,j=zz*cols+xx;
      if(xx<0||zz<0||xx>=cols||zz>=rows||!mask[j]||parent[j]>=0)continue;
      if(dx&&dz&&(!mask[z*cols+xx]||!mask[zz*cols+x]))continue;
      parent[j]=i;queue[tail++]=j;
    }
  }
  if(goal<0)return null;
  const path=[];for(let i=goal;;i=parent[i]){path.unshift(point(i));if(i===start)break}
  if(clearLeg(scene,path.at(-1),node))path.push({x:node.x,z:node.z});
  path.unshift({x:from.x,z:from.z});const result=[];
  for(let i=0;i<path.length-1;){let j=path.length-1;while(j>i+1&&!clearLeg(scene,path[i],path[j]))j--;result.push(path[j]);i=j}
  return result;
}
const directions=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
