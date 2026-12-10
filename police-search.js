// Search a few connected streets around the last report. Each destination is
// a real point on the road network and is independent of the player's hiding place.
export const searchSeconds=[0,32,46,64,85,110];
const separation=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function searchStreets(graph,report,stars){
  const radius=42+stars*20,count=Math.max(8,stars*4),streets=[];
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count,q=graph.nearestEdge({x:report.x+Math.sin(a)*radius,z:report.z-Math.cos(a)*radius}).point;
    if(!q||separation(report,q)<18||separation(report,q)>radius*1.4||streets.some(p=>separation(p,q)<16))continue;
    if(graph.route(report,q,true).length)streets.push({x:q.x,z:q.z});
  }
  return streets;
}
