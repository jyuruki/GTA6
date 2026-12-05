// A contact normal points away from the obstacle. Car-local +x is right, -z is forward.
const crushAtSpeed = speed => speed <= 2.5 ? 0 : Math.min(.95, ((speed - 2) / 25) ** 1.06);

export function damageVehicle(vehicle, speed, nx, nz, previousSpeed = 0, point) {
  if (!vehicle || !Number.isFinite(speed)) return;
  const increase = crushAtSpeed(speed) - crushAtSpeed(previousSpeed);
  if (increase <= 0) return;

  const sin = Math.sin(vehicle.a), cos = Math.cos(vehicle.a);
  const forward = nx * sin - nz * cos, right = nx * cos + nz * sin;
  const zones = vehicle.crush || (vehicle.crush = [0, 0, 0, 0]);
  const end = forward < 0 ? 0 : 1, side = right > 0 ? 2 : 3;
  const old=zones.slice();
  zones[end] = Math.min(1, old[end] + Math.abs(forward) * increase);
  zones[side] = Math.min(1, old[side] + Math.abs(right) * increase);
  if(point || vehicle.panelDepths){
    const samples=vehicle.panelDepths || (vehicle.panelDepths=old.flatMap(n=>[n,n,n]));
    const x=(point?.x??vehicle.x)-vehicle.x,z=(point?.z??vehicle.z)-vehicle.z;
    const span=point?.span||0;
    function dent(zone,force,focus,width){
      for(let j=0;j<3;j++){
        const distance=Math.max(0,Math.abs(j-1-focus)-width);
        const weight=point?Math.max(.16,1-distance*.62):1;
        const i=zone*3+j;
        samples[i]=Math.min(1,samples[i]+force*increase*weight);
      }
    }
    // The contact patch can span the full face of a wall or only one post.
    dent(end,Math.abs(forward),Math.max(-1,Math.min(1,x*cos+z*sin)),span*Math.abs(-nz*cos+nx*sin));
    dent(side,Math.abs(right),Math.max(-1,Math.min(1,(-x*sin+z*cos)/1.8)),span*Math.abs(nz*sin+nx*cos)/1.8);
  }
  vehicle.damaged = Math.min(.99, (vehicle.damaged || 0) + increase * .28);
}

export function restoreVehicleDamage(vehicle, snapshot) {
  vehicle.damaged = Math.max(0, Math.min(.99, Number(snapshot?.damage) || 0));
  const savedZones = snapshot?.crush;
  const zones = [0, 1, 2, 3].map(i => Math.max(0, Math.min(1, Number(savedZones?.[i]) || 0)));
  // Old saves only know overall wear. Spread it evenly when no struck panel was recorded.
  vehicle.crush = Array.isArray(savedZones) ? zones : zones.fill(vehicle.damaged);
  if(Array.isArray(snapshot?.panelDepths)&&snapshot.panelDepths.length===12){
    vehicle.panelDepths=snapshot.panelDepths.map((n,i)=>Math.max(0,Math.min(vehicle.crush[Math.floor(i/3)],Number(n)||0)));
  }else delete vehicle.panelDepths;
}

export function repairVehicleDamage(vehicle){
  vehicle.damaged=0;
  vehicle.crush=[0,0,0,0];
  delete vehicle.panelDepths;
}
