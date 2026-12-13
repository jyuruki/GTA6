// The same skinned mesh supplies street, vehicle and room actors.
import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';

export function roomActor(g,role,x,z,y,yaw,color,pose,detail=true,route=null,scale=1,company){
  const person={id:'room-'+role+'-'+x+'-'+z,company,role,x,z,color,pose,walk:0,officer:role==='officer'};
  if(g.liveActors){
    g.liveActors.push({...person,a:yaw,y,scale,route});
    return ()=>{};
  }
  const mesh=actorGeometry(person,detail),pts=mesh.vertices.map(()=>[0,0,0]);
  const first=g.faces.length;
  let previous=-Infinity,next=-Infinity;
  function place(t){
    const at=route?.(t),facing=at?.a??yaw,co=Math.cos(facing)*scale,si=Math.sin(facing)*scale;
    const ox=at?.x??x,oz=at?.z??z;
    person.walk=at?.walk||0;person.speed=at?.speed;
    const motion=actorMovement(person,t,mesh);
    for(let i=0;i<pts.length;i++){
      const [u,h,v]=articulatePoint(mesh.vertices[i],motion),p=pts[i];
      p[0]=ox+co*u-si*v;p[1]=y+h*scale;p[2]=oz+si*u+co*v;
    }
  }
  place(0);
  for(const f of mesh.faces)g.face(f.ids.map(i=>pts[i]),f.color,{back:true});
  const faces=g.faces.slice(first);
  return (t,viewer)=>{
    const d=viewer?Math.hypot(viewer.x-x,viewer.z-z):0;
    if(d>51||(t>=previous&&t<next))return;
    previous=t;next=t+(d>20?.19:1/18);place(t);
    for(const f of faces){
      const [a,b,c]=f.pts,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
      // Backface rejection uses only the normal's sign, including after a turn.
      f.n[0]=uy*vz-uz*vy;f.n[1]=uz*vx-ux*vz;f.n[2]=ux*vy-uy*vx;
      f.ctr.fill(0);
      for(const p of f.pts){f.ctr[0]+=p[0];f.ctr[1]+=p[1];f.ctr[2]+=p[2]}
      for(let j=0;j<3;j++)f.ctr[j]/=f.pts.length;
    }
  };
}
