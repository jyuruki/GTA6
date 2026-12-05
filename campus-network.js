// Distances are in world metres; one ordinary walking second covers 1.45 metres.
export const walkingPace=1.45, joggingPace=4.6;
export function viaSection(campus,from,to){
  if(from===to)return null;
  const queue=[from],seen=new Map([[from,null]]);
  for(let at=0;at<queue.length;at++){
    const current=queue[at];
    for(const {a,b} of campus.links){
      const next=a===current?b:b===current?a:null;
      if(!next||seen.has(next))continue;
      seen.set(next,current);
      if(next===to){let id=to;while(seen.get(id)!==from)id=seen.get(id);return id}
      queue.push(next);
    }
  }
  return null;
}
export function routeMetres(start,route){
  let total=0,from=start;
  for(const to of route){total+=Math.hypot(to.x-from.x,to.z-from.z);from=to}
  return total;
}
export const displayMetres=d=>d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km';
export function walkTime(d){
  const m=Math.round(d/walkingPace/60);
  return m>=60?Math.floor(m/60)+' h '+m%60+' min':Math.max(1,m)+' min';
}
