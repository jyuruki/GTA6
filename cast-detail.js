import {castKey} from './studio-actor.js';

// The two cameras in the sun pass use the simplest meshes. Only the
// visible camera updates the history, keyed by identity for transient
// riders and indoor actors that are reconstructed each simulation tick.
export function createCastDetail(software=false){
  const remembered=new Map();
  return function detail(p,distanceSquared,cam){
    const seated=p.seatFloor!=null;
    const limit=seated?(software?12:16):(software?20:32);
    const near=seated?(software?3:4.4):(software?4.2:6.1);
    const zoom=cam?.optics?Math.max(1,.59/Math.tan((cam.fov||62)*Math.PI/360)):1;
    const range=distanceSquared/(zoom*zoom);
    if(castKey(p.lead))return range<limit*limit;
    const id=p.id??p.name??p,previous=remembered.get(id);
    // Wait for a clear crossing before switching back at either boundary.
    const outer=limit*(previous===false?.94:previous?1.06:1);
    const inner=near*(previous===true?1.10:previous==='mid'?.9:1);
    const next=range<inner*inner?true:range<outer*outer?'mid':false;
    if(previous!==undefined)remembered.delete(id);
    if(remembered.size>=256)remembered.delete(remembered.keys().next().value);
    remembered.set(id,next);
    return next;
  };
}
