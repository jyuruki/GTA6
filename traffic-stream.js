// Keep the current camera and a short history when the player pans away.
// Distances include a car length plus a margin outside the screen edges.
export function trafficView(camera,aspect,time){
  const dx=camera.tx-camera.x,dz=camera.tz-camera.z,flat=Math.hypot(dx,dz);
  const vertical=(camera.fov||65)*Math.PI/360;
  return {x:camera.x,z:camera.z,dx:dx/(flat||1),dz:dz/(flat||1),time,
    cone:flat<.01?-1:Math.cos(Math.atan(Math.tan(vertical)*aspect)+.27),
    reach:Math.max(740,520/Math.tan(vertical))};
}
export function trafficVisible(view,p){
  const x=p.x-view.x,z=p.z-view.z,d=Math.hypot(x,z);
  return d<75||d<view.reach&&x*view.dx+z*view.dz>=d*view.cone-4;
}

// Weight road portions by their length inside the requested disc. A long highway
// can cross a streaming boundary without either endpoint being inside it.
export function trafficRoads(graph,center,radius){
  const spans=[];
  let length=0;
  for(const {edge} of graph.nearby(center,radius)){
    const dx=(edge.b.x-edge.a.x)/edge.length,dz=(edge.b.z-edge.a.z)/edge.length;
    const x=center.x-edge.a.x,z=center.z-edge.a.z;
    const along=x*dx+z*dz,perpendicular=x*dz-z*dx;
    const reach=Math.sqrt(Math.max(0,radius*radius-perpendicular*perpendicular));
    const lo=Math.max(0,along-reach),hi=Math.min(edge.length,along+reach);
    if(hi<=lo)continue;
    length+=hi-lo;spans.push({edge,hi,end:length});
  }
  return {length,sample(random){
    const n=random()*length;
    const {edge,hi,end}=spans.find(span=>span.end>=n);
    return {edge,t:(hi-(end-n))/edge.length};
  }};
}
