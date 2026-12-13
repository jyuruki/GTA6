import {castKey} from './crew-names.js';
import {portraitDetail} from './portrait-library.js';

// The two cameras in the sun pass use the simplest meshes. Only the
// visible camera updates the history, keyed by identity for transient
// riders and indoor actors that are reconstructed each simulation tick.
export function createCastDetail(software=false){
  const remembered=new Map();
  // Begin warming close models in the middle band. History tracks the
  // requested range, so a slow response never shrinks the inner band.
  return (p,distance,cam)=>portraitDetail(p,choose(p,distance,cam));
  function choose(p,distanceSquared,cam){
    // The seat pitch, rather than the view's angle to the ground, sets
    // how large a face is in a fixed cabin shot. A bank cannot trigger
    // a switch from a portrait mesh to a passenger seen down the aisle.
    if(p.flight&&cam?.rowZ!=null){
      const dz=Math.abs(cam.rowZ-p.rowZ);
      if(p.lead)return cam.traveller||dz<(software?2.1:3.25);
      if(dz<(cam.traveller?.83:1.25)&&(!software||!cam.aisle))return true;
      return dz<(software?3.2:7.6)?'mid':false;
    }
    const seated=p.seatFloor!=null;
    const limit=seated?(software?12:16):(software?20:32);
    const near=seated?(software?3:4.4):(software?4.2:6.1);
    const zoom=cam?.optics?Math.max(1,.59/Math.tan((cam.fov||62)*Math.PI/360)):1;
    const range=distanceSquared/(zoom*zoom);
    const hero=castKey(p.lead);
    const id=hero??p.id??p.name??p,previous=remembered.get(id);
    // Wait for a clear crossing before switching back at either boundary.
    const outer=limit*(previous===false?.94:previous?1.06:1);
    const inner=(hero?(software?2.5:3.8):near)*(previous===true?1.10:previous==='mid'?.9:1);
    const next=range<inner*inner?true:range<outer*outer?'mid':false;
    if(previous!==undefined)remembered.delete(id);
    if(remembered.size>=256)remembered.delete(remembered.keys().next().value);
    remembered.set(id,next);
    return next;
  }
}
