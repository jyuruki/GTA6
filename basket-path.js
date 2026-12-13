// Swept carrying radius for a lead, including the forward swing on a
// stride. The collision plan's ordinary pedestrian radius is 24 cm.
// Cabinets and the produce cases extend up to 10 cm beyond their bases.
import {openFloor,clearLeg} from './venue-routes.js';

const plans=new WeakMap(),rim=.82,body=.24,margin=rim+.101-body;
export function basketFloor(scene){
  if(plans.has(scene))return plans.get(scene);
  const [l,r,n,s]=scene.bounds;
  const bounds=[l+.61,r-.61,n+.61,s];
  const obstacles=scene.obstacles.map(box=>({
    l:box.l-margin,r:box.r+margin,n:box.n-margin,s:box.s+margin
  }));
  // The recess between the mural, the back wall and the first fruit bin
  // has no exit wide enough to turn a full basket around.
  obstacles.push({l,r:-5.59,n,s:-6.21});
  // Leave the full run to the street open at the double front doors.
  obstacles.push({l,r:-1.01,n:s-.41,s:s+1},{l:1.01,r,n:s-.41,s:s+1});
  const plan={bounds,obstacles};
  // A narrow passage between cases can miss the centre of every cell
  // on the ordinary map. Connect the visible corners in the same graph
  // used by the floor guide, leaving room for one steering substep.
  const corners=[];
  plan.walkPaths=[];
  for(const b of obstacles)for(const x of [b.l-body-.057,b.r+body+.057])
    for(const z of [b.n-body-.057,b.s+body+.057]){
      if(!openFloor(plan,x,z))continue;
      const corner={x,z};
      for(const prev of corners)if(clearLeg(plan,prev,corner))plan.walkPaths.push([prev,corner]);
      corners.push(corner);
    }
  plans.set(scene,plan);
  return plan;
}

// A customer can pick up the first item while leaning against a case.
// Move just far enough to turn. Consider corners as well as flat faces
// so a loaded save in a narrow gap always has a way out.
export function turnClear(plan,p){
  if(openFloor(plan,p.x,p.z))return p;
  const [l,r,n,s]=plan.bounds;
  const xs=[p.x,l,r],zs=[p.z,n,s];
  for(const b of plan.obstacles){
    xs.push(b.l-body-.002,b.r+body+.002);
    zs.push(b.n-body-.002,b.s+body+.002);
  }
  let position=null,best=Infinity;
  for(const x of xs)for(const z of zs){
    const d=(p.x-x)**2+(p.z-z)**2;
    if(d>=best||!openFloor(plan,x,z))continue;
    position={...p,x,z};best=d;
  }
  return position||p;
}
