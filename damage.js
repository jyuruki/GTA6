// A contact normal points away from the obstacle. Car-local +x is right, -z is forward.
const crushAtSpeed = speed => speed <= 2.5 ? 0 : Math.min(.95, ((speed - 2) / 25) ** 1.06);

export function damageVehicle(vehicle, speed, nx, nz, previousSpeed = 0) {
  if (!vehicle || !Number.isFinite(speed)) return;
  const increase = crushAtSpeed(speed) - crushAtSpeed(previousSpeed);
  if (increase <= 0) return;

  const sin = Math.sin(vehicle.a), cos = Math.cos(vehicle.a);
  const forward = nx * sin - nz * cos, right = nx * cos + nz * sin;
  const zones = vehicle.crush || (vehicle.crush = [0, 0, 0, 0]);
  const end = forward < 0 ? 0 : 1, side = right > 0 ? 2 : 3;
  zones[end] = Math.min(1, zones[end] + Math.abs(forward) * increase);
  zones[side] = Math.min(1, zones[side] + Math.abs(right) * increase);
  vehicle.damaged = Math.min(.99, (vehicle.damaged || 0) + increase * .28);
}

export function restoreVehicleDamage(vehicle, snapshot) {
  vehicle.damaged = Math.max(0, Math.min(.99, Number(snapshot?.damage) || 0));
  const savedZones = snapshot?.crush;
  const zones = [0, 1, 2, 3].map(i => Math.max(0, Math.min(1, Number(savedZones?.[i]) || 0)));
  // Old saves only know overall wear. Spread it evenly when no struck panel was recorded.
  vehicle.crush = Array.isArray(savedZones) ? zones : zones.fill(vehicle.damaged);
}
