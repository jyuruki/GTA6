// The simulation supplies nearby animals in distance order. Both renderers use
// the same articulated surfaces, frustum culling and screen-distance detail.
export function drawWildlife(wildlife, eye, visible, emit, software=false){
 if(!wildlife)return;
 let count=0,close=0;
 for(const animal of wildlife.animals){
   const r=Math.max(1.25,animal.radius||3*(animal.scale||1));
   const dx=animal.x-eye[0],dy=animal.y-eye[1],dz=animal.z-eye[2],d=Math.hypot(dx,dy,dz);
   if(d>Math.min(200,80+r*26)||!visible(animal.x,animal.y+r*.3,animal.z,r))continue;
   const detail=d<(software?23:36)&&close<(software?3:5);
   if(detail)close++;
   wildlife.triangles(animal,wildlife.time,detail?0:1,emit,detail&&!software);
   if(++count===(software?14:24))break;
 }
}
