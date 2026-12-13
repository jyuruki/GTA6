// A contact normal points away from the obstacle. Car-local +x is right, -z is forward.
// Speed is the normal change in velocity (m/s). The bumper absorbs a parking
// tap. Above this, depth grows faster than speed; the body mesh takes the
// square root of this value to convert absorbed energy to displacement.
export const bumperAllowance = 2.8;
const crushAtSpeed = speed => Math.min(1, (Math.max(0, speed - bumperAllowance) / 20.5) ** 2.05);
const wearAtSpeed = speed => Math.min(.92, .86 * (Math.max(0, speed - 5.3) / 18) ** 1.65);

// Hitting metal which is already indented at low speed does little more work.
// A faster second impact can reach deeper into the same crumple zone.
function dentPanel(oldDepth, load, increase) {
  return Math.max(oldDepth, Math.min(1, oldDepth + increase, 1.75 * load));
}

export function damageVehicle(vehicle, speed, nx, nz, previousSpeed = 0, point) {
  if (!vehicle || !Number.isFinite(speed)) return;
  if (speed <= Math.max(previousSpeed, bumperAllowance)) return;
  const load = crushAtSpeed(speed), increase = load - crushAtSpeed(previousSpeed);
  const wear = wearAtSpeed(speed) - wearAtSpeed(previousSpeed);
  vehicle.damaged = Math.min(.99, (vehicle.damaged || 0) + wear);
  if (increase <= 0) return;

  const sin = Math.sin(vehicle.a), cos = Math.cos(vehicle.a);
  const forward = nx * sin - nz * cos, right = nx * cos + nz * sin;
  const zones = vehicle.crush || (vehicle.crush = [0, 0, 0, 0]);
  const end = forward < 0 ? 0 : 1, side = right > 0 ? 2 : 3;
  const old=zones.slice();
  zones[end] = dentPanel(old[end], Math.abs(forward) * load, Math.abs(forward) * increase);
  zones[side] = dentPanel(old[side], Math.abs(right) * load, Math.abs(right) * increase);
  if(point || vehicle.panelDepths){
    const samples=vehicle.panelDepths || (vehicle.panelDepths=old.flatMap(n=>[n,n,n]));
    const x=(point?.x??vehicle.x)-vehicle.x,z=(point?.z??vehicle.z)-vehicle.z;
    const span=point?.span||0;
    function dent(zone,force,focus,width){
      for(let j=0;j<3;j++){
        const distance=Math.max(0,Math.abs(j-1-focus)-width);
        const weight=point?Math.max(.05,1-distance*.70):1;
        const i=zone*3+j;
        samples[i]=dentPanel(samples[i],force*weight*load,force*weight*increase);
      }
    }
    // The contact patch can span the full face of a wall or only one post.
    dent(end,Math.abs(forward),Math.max(-1,Math.min(1,x*cos+z*sin)),span*Math.abs(-nz*cos+nx*sin));
    dent(side,Math.abs(right),Math.max(-1,Math.min(1,(-x*sin+z*cos)/1.8)),span*Math.abs(nz*sin+nx*cos)/1.8);
  }
}

export function restoreVehicleDamage(vehicle, snapshot) {
  if(typeof snapshot?.parkingBayId==='string')vehicle.parkingBayId=snapshot.parkingBayId;else delete vehicle.parkingBayId;
  if(['ambulance','parcel','swat','sunrise','glazier'].includes(snapshot?.livery))vehicle.livery=snapshot.livery;else delete vehicle.livery;
  vehicle.destroyed=!!snapshot?.destroyed;
  vehicle.damaged = vehicle.destroyed?1:Math.max(0, Math.min(.99, Number(snapshot?.damage) || 0));
  vehicle.deadDriver=snapshot?.deadDriver?.incapacitated?{...snapshot.deadDriver,health:0,incapacitated:true}:null;
  if(vehicle.destroyed){vehicle.driver=null;vehicle.waitingDriver=false;vehicle.speed=0;vehicle.color='#292a2d';}
  const savedZones = snapshot?.crush;
  const zones = [0, 1, 2, 3].map(i => Math.max(0, Math.min(1, Number(savedZones?.[i]) || 0)));
  // Old saves only know overall wear. Spread it evenly when no struck panel was recorded.
  vehicle.crush = Array.isArray(savedZones) ? zones : zones.fill(vehicle.damaged);
  if(Array.isArray(snapshot?.panelDepths)&&snapshot.panelDepths.length===12){
    vehicle.panelDepths=snapshot.panelDepths.map((n,i)=>Math.max(0,Math.min(vehicle.crush[Math.floor(i/3)],Number(n)||0)));
  }else delete vehicle.panelDepths;
}

export function repairVehicleDamage(vehicle){
  vehicle.destroyed=false;
  vehicle.damaged=0;
  vehicle.crush=[0,0,0,0];
  delete vehicle.panelDepths;
}
