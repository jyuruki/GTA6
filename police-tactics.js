// Tactical decisions consume sightings, never the hidden player's live pose.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=p=>({x:p.x,z:p.z});

// A few visual probes per second per cruiser keep raycasts bounded on phones.
// Cached contact includes the sampled position, not a reference to the player.
export function createPolicePerception(lineOfSight,interval=.18){
  const contacts=new WeakMap();
  return function observe(observer,target,time,enabled=true,range=60){
    let contact=contacts.get(observer);
    if(!enabled){contacts.delete(observer);return null}
    if(!contact||time>=contact.next){
      const visible=lineOfSight(observer,target,range);
      contact={next:time+interval,time,position:visible?point(target):null};
      contacts.set(observer,contact);
    }
    return contact.position?contact:null;
  };
}

// The closest unit follows; backup heads towards the road ahead of the latest
// observed travel. Reject projections across a canal or far off the road.
export function interceptStreet(graph,report,velocity,rank=0){
  const speed=Math.hypot(velocity.x,velocity.z);
  if(rank<1||speed<6)return report;
  const seconds=Math.min(2.2,.7+rank*.45),limit=48;
  const scale=Math.min(seconds,limit/speed);
  const projected={x:report.x+velocity.x*scale,z:report.z+velocity.z*scale};
  const near=graph.nearestEdge(projected);
  if(!near?.point||!near.edge||gap(projected,near.point)>Math.max(8,near.edge.w/2)||gap(report,near.point)>limit+8)return report;
  return point(near.point);
}

// Hold fire when a standing partner crosses the muzzle-to-target corridor.
export function allyBlocksShot(from,to,actors,shooter){
  const dx=to.x-from.x,dz=to.z-from.z,length2=dx*dx+dz*dz;
  if(length2<.01)return false;
  return actors.some(actor=>{
    if(actor===shooter||actor.incapacitated||actor.fallen)return false;
    const t=((actor.x-from.x)*dx+(actor.z-from.z)*dz)/length2;
    if(t<=.02||t>=.98)return false;
    return Math.hypot(actor.x-from.x-t*dx,actor.z-from.z-t*dz)<.65;
  });
}
