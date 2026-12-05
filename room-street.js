// The threshold is an actual plane in both coordinate systems. Project the same
// world camera through the plane to retain the street's scale and parallax.
export function doorCorners(d){
  const c=Math.cos(d.a||0),s=Math.sin(d.a||0),r=d.width*.5,y=d.y||0,h=d.height||2.75;
  return [[d.x-c*r,y,d.z-s*r],[d.x+c*r,y,d.z+s*r],[d.x+c*r,y+h,d.z+s*r],[d.x-c*r,y+h,d.z-s*r]];
}
export function doorDepth(d,p){return (p.x-d.x)*Math.sin(d.a||0)-(p.z-d.z)*Math.cos(d.a||0)}
export function attachRoomView(scene,localDoor,toWorld,worldDoor,bridge){
  if(!bridge?.view||!localDoor||!worldDoor)return;
  const door={...localDoor,a:localDoor.a||0,width:localDoor.width||worldDoor.width||3.2,height:localDoor.height||2.85};
  scene.streetDoor=door;
  scene.streetOpenings=[door,...(scene.streetWindows||[])].map(d=>{
    const pts=doorCorners(d),ctr=[d.x,(d.y||0)+(d.height||2.75)*.5,d.z];
    return {opening:d,pts,ctr,n:[0,0,0],radius:d.width*.5+1,back:false,order:-.44};
  });
  scene.streetView=(p,{eye,fov,opening})=>{
    const loc=toWorld(p),windowPose=opening===door?worldDoor:toWorld(opening);
    const y=(loc.y||0)+eye,heading=loc.a,cam={x:loc.x,y,z:loc.z,tx:loc.x+Math.sin(heading)*10,ty:y+Math.tan(p.pitch||0)*10,tz:loc.z-Math.cos(heading)*10,
      fov,streetClip:{x:windowPose.x,z:windowPose.z,a:windowPose.a}};
    return bridge.view(cam);
  };
}
export function exteriorHalfSpace(points,plane){
  if(!plane)return points;
  const inside=p=>(p[0]-plane.x)*plane.nx+(p[2]-plane.z)*plane.nz;
  let a=points.at(-1),da=inside(a);const out=[];
  for(const b of points){
    const db=inside(b);
    if((da<=0)!==(db<=0)){const t=da/(da-db);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]);}
    if(db<=0)out.push(b);
    a=b;da=db;
  }
  return out;
}

export function frontDoorWall(wall,z,width,height,thickness,doorX,opening,clearance,color){
  const left=-width*.5,right=width*.5,a=doorX-opening*.5,b=doorX+opening*.5;
  wall((left+a)*.5,height*.5,z,a-left,height,thickness,color);
  wall((right+b)*.5,height*.5,z,right-b,height,thickness,color);
  wall(doorX,(height+clearance)*.5,z,opening,height-clearance,thickness,color);
}
