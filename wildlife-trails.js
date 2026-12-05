// Surveyed trail centerlines in metres. The public shortcuts connect the
// same vertices as the main walk, including where routes meet a junction.
const outlines={
  oxbow:{
    line:[[-98,130],[-122,97],[-104,52],[-53,52],[-24,78],[33,91],[95,72],[111,26],[88,4],[32,13],[-24,-6],[-92,7],[-129,-32],[-108,-82],[-64,-111],[-5,-99],[43,-63],[87,-57],[118,-96],[100,-131]],
    cuts:[[2,11],[4,10],[6,17],[13,15]]},
  island:{
    line:[[17,137],[-49,123],[-87,96],[-105,52],[-130,13],[-120,-45],[-82,-99],[-24,-119],[39,-112],[97,-88],[121,-32],[113,22],[87,57],[43,74],[1,64],[-23,31],[-56,4],[-40,-46],[3,-59],[45,-35],[55,3],[21,16]],
    cuts:[[2,15],[5,16],[8,18],[11,20]]},
  terraces:{
    line:[[-122,120],[-53,117],[-28,88],[38,94],[96,113],[125,73],[92,39],[37,45],[-12,28],[-69,48],[-113,27],[-128,-15],[-81,-40],[-22,-28],[19,-42],[79,-24],[121,-54],[100,-95],[42,-98],[-7,-113],[-66,-101],[-111,-121]],
    cuts:[[1,9],[4,6],[8,13],[12,20],[15,18]]},
  basins:{
    line:[[-123,92],[-91,127],[-35,119],[-6,82],[-25,39],[-80,36],[-115,4],[-103,-40],[-62,-66],[-68,-105],[-25,-128],[25,-96],[14,-46],[51,-16],[100,-38],[124,-11],[107,43],[67,47],[36,85],[68,116],[118,106]],
    cuts:[[3,18],[4,13],[7,12],[13,17]]},
  ridge:{
    line:[[-123,117],[-72,101],[-47,66],[-75,38],[-113,16],[-96,-27],[-51,-50],[-63,-89],[-32,-122],[8,-98],[19,-49],[-5,-6],[21,30],[13,70],[54,106],[103,83],[118,41],[85,8],[70,-37],[96,-75],[120,-114]],
    cuts:[[2,13],[3,11],[6,10],[10,18],[12,17]]},
  courts:{
    line:[[-126,115],[-58,115],[-58,67],[-104,67],[-104,13],[-45,13],[-45,-46],[-104,-46],[-104,-114],[-24,-114],[-24,-78],[38,-78],[38,-122],[114,-122],[114,-43],[74,-43],[74,15],[20,15],[20,74],[81,74],[81,115],[124,115]],
    cuts:[[2,18],[5,17],[6,10],[9,12],[11,15],[16,19]]},
  sound:{
    line:[[-125,101],[-83,123],[-37,92],[-6,109],[41,125],[83,95],[118,90],[133,46],[96,18],[47,36],[9,15],[-32,37],[-70,13],[-110,29],[-133,-12],[-97,-48],[-55,-64],[-10,-41],[35,-63],[82,-50],[113,-81],[96,-122],[40,-120],[-8,-94],[-66,-123],[-115,-105]],
    cuts:[[2,11],[5,9],[10,17],[15,24],[18,22]]}
};
const variants=['oxbow','island','basins','ridge','terraces','courts','sound'];
const length=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const point=(x,z)=>({x,z});
export function trailDistances(path){return path.reduce((d,p,i)=>d+(i?length(path[i-1],p):0),0);}
function leg(a,b,curved,i,radius){
  const d=length(a,b),n=Math.max(1,Math.ceil(d/22)),out=[a];
  for(let k=1;k<n;k++){
    const t=k/n,bulge=curved?radius*Math.sin(Math.PI*t)*(i%2?1:-1):0;
    out.push(point(a.x+(b.x-a.x)*t-bulge*(b.z-a.z)/d,a.z+(b.z-a.z)*t+bulge*(b.x-a.x)/d));
  }out.push(b);return out;
}
// Ease the public promenade around each turning basin. Shared corner points
// still carry the cross-aisles and every legacy gate remains a surveyed anchor.
function oceanLeg(corners,i){
  const a=corners[i],b=corners[i+1],len=length(a,b);
  function tangent(j){
    const p=corners[j],before=corners[Math.max(0,j-1)],after=corners[Math.min(corners.length-1,j+1)];
    const d1=length(before,p)||1,d2=length(p,after)||1;
    const x=(p.x-before.x)/d1+(after.x-p.x)/d2,z=(p.z-before.z)/d1+(after.z-p.z)/d2,d=Math.hypot(x,z)||1;
    return point(x/d,z/d);
  }
  const l=tangent(i),r=tangent(i+1),reach=Math.min(22,len*.39);
  const ca=point(a.x+l.x*reach,a.z+l.z*reach),cb=point(b.x-r.x*reach,b.z-r.z*reach);
  const n=Math.max(4,Math.ceil(len/12)),path=[a];
  for(let j=1;j<n;j++){
    const t=j/n,u=1-t;
    path.push(point(u**3*a.x+3*u*u*t*ca.x+3*u*t*t*cb.x+t**3*b.x,u**3*a.z+3*u*u*t*ca.z+3*u*t*t*cb.z+t**3*b.z));
  }
  path.push(b);return path;
}
function preserveGate(legs,gate){
  let nearest=[0,0,Infinity];
  for(const [i,leg] of legs.entries())for(let j=1;j<leg.length;j++){
    if(length(leg[j-1],gate)<.00001||length(leg[j],gate)<.00001)return;
    const d=segmentDistance(gate.x,gate.z,leg[j-1],leg[j]);
    if(d<nearest[2])nearest=[i,j,d];
  }
  legs[nearest[0]].splice(nearest[1],0,gate);
}
function joinCrossings(paths){
  const segments=[];
  for(let route=0;route<paths.length;route++)for(let i=1;i<paths[route].length;i++){
    segments.push({route,i,a:paths[route][i-1],b:paths[route][i],extra:[]});
  }
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
    const A=segments[i],B=segments[j];
    if(A.route===B.route)continue;
    const ax=A.b.x-A.a.x,az=A.b.z-A.a.z,bx=B.b.x-B.a.x,bz=B.b.z-B.a.z;
    const denom=ax*bz-az*bx;if(Math.abs(denom)<.00001)continue;
    const x=B.a.x-A.a.x,z=B.a.z-A.a.z;
    const t=(x*bz-z*bx)/denom,u=(x*az-z*ax)/denom;
    if(t<-.00001||t>1.00001||u<-.00001||u>1.00001)continue;
    const ends=t<.00001?A.a:t>.99999?A.b:u<.00001?B.a:u>.99999?B.b:null;
    const p=ends||point(A.a.x+t*ax,A.a.z+t*az);
    if(t>.00001&&t<.99999)A.extra.push([t,p]);
    if(u>.00001&&u<.99999)B.extra.push([u,p]);
  }
  const joined=paths.map(path=>[path[0]]);
  for(const s of segments){const line=joined[s.route];s.extra.sort((a,b)=>a[0]-b[0]);
    for(const [,p] of s.extra)if(length(line.at(-1),p)>.00001)line.push(p);
    line.push(s.b);}
  return joined;
}
export function planTrail(shape,index,settings={}){
  const layout=outlines[shape],sea=!!settings.sea;
  const mirror=index%2?-1:1,turn=index%4,stretch=settings.stretch||1;
  const corners=layout.line.map(([xx,zz])=>{
    const x=xx*mirror*stretch,z=zz*stretch;
    return [point(x,z),point(-z,x),point(-x,-z),point(z,-x)][turn];});
  const curved=!sea||['oxbow','island','sound'].includes(shape);
  const baseline=corners.slice(1).map((p,i)=>leg(corners[i],p,curved,i,sea?1.85:4.6));
  const flatten=legs=>legs.flatMap((l,i)=>i?l.slice(1):l);
  const cuts=layout.cuts.map(([a,b],i)=>leg(corners[a],corners[b],false,i,0));
  const survey=joinCrossings([flatten(baseline),...cuts]);
  const legs=sea?corners.slice(1).map((_,i)=>oceanLeg(corners,i)):baseline;
  const extraGates=[];
  if(sea){
    for(let n=0;n<(settings.extraCount||0);n++){
      const line=survey[0],k=Math.round((.26+.29*n)*(line.length-1));
      const p=line[k],aim=line[k+1]||line[k-1];
      extraGates.push({...p,a:Math.atan2(aim.x-p.x,p.z-aim.z)});preserveGate(legs,p);
    }
  }
  const paths=sea?joinCrossings([flatten(legs),...cuts]):survey;
  return {corners,legs,extraGates,cuts:paths.slice(1),tour:paths[0],paths,bounds:[
    Math.min(...corners.map(p=>p.x))-26,Math.max(...corners.map(p=>p.x))+26,
    Math.min(...corners.map(p=>p.z))-26,Math.max(...corners.map(p=>p.z))+26]};
}
export const trailShapes=variants;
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
