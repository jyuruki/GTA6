// Project the common pedestrian rig into the first-person room mesh.
import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';

export function roomActor(g,role,x,z,y,yaw,color,pose,detail=true){
  const person={role,x,z,color,pose,walk:0},mesh=actorGeometry(person,detail);
  const pts=mesh.vertices.map(()=>[0,0,0]),first=g.faces.length;
  const dancing=pose==='dance',phase=x*.89+z*.71;
  let nextUpdate=-Infinity,previous=-Infinity;
  function update(time){
    const beat=time*3.65+phase;
    const facing=yaw+(dancing?.20*Math.sin(beat*.5):0),co=Math.cos(facing),si=Math.sin(facing);
    const sway=dancing?.088*Math.sin(beat):0,squash=dancing?1-.039*(1+Math.cos(beat*2)):1;
    const m=actorMovement(person,time);
    for(let i=0;i<pts.length;i++){
      const [u,h,v]=articulatePoint(mesh.vertices[i],m,mesh.headZ),p=pts[i];
      p[0]=x+co*(u+sway*h)-si*v;p[1]=y+h*squash;p[2]=z+si*(u+sway*h)+co*v;
    }
  }
  update(0);
  for(const f of mesh.faces)g.face(f.ids.map(i=>pts[i]),f.color);
  const faces=g.faces.slice(first);
  return time=>{
    if(time>=previous&&time<nextUpdate)return;
    previous=time;nextUpdate=time+1/15;update(time);
    for(const f of faces)for(let j=0;j<3;j++)f.ctr[j]=f.pts.reduce((sum,p)=>sum+p[j],0)/f.pts.length;
  };
}
