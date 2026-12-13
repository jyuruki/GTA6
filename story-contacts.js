import {castName} from './company-cast.js';
// The person and their GPS approach live on opposite sides of the curb. Use the
// same surveyed positions for the street actor, map, GPS and interaction prompt.
function closestOnRoad(road, place) {
  const dx = road.x2 - road.x1, dz = road.z2 - road.z1;
  const length = Math.hypot(dx, dz);
  if (!length) return null;
  const ux = dx / length, uz = dz / length;
  const along = Math.max(0, Math.min(length, (place.x - road.x1) * ux + (place.z - road.z1) * uz));
  const x = road.x1 + along * ux, z = road.z1 + along * uz;
  return {road, length, ux, uz, along, gap:Math.hypot(place.x - x, place.z - z)};
}

export function locateStoryContact(world, spatial, place, spec) {
  if (!place || !spec) return null;
  const heightAt = world.heightAt || (() => 0);
  const ground = world.terrain || world.ground;
  const clear = (x, z) => ground(x, z) !== 'water' && !spatial.hit({x,z}, .48);
  // Some large parcels have their map pin deep inside the lot. Include the
  // access road used by the bus stop, but still survey from the original pin.
  const stop=world.transitSites?.find(stop=>stop.id===place.id);
  const reach=stop?Math.max(110,Math.hypot(stop.x-place.x,stop.z-place.z)+1):110;
  const roads = world.roads.map(road => closestOnRoad(road, place))
    .filter(edge => edge && edge.gap < reach)
    .sort((a,b) => a.gap - b.gap);
  let best = null, bestDistance = Infinity;
  for (const {road, length, ux, uz, along, gap} of roads) {
    if (road.deck || road.roadClass === 'ramp' || road.roadClass === 'freeway' || gap > bestDistance + road.w) continue;
    for (const offset of [0, 4, -4, 9, -9, 16, -16, 25, -25, 38, -38]) {
      const t = Math.max(0, Math.min(length, along + offset));
      const rx = road.x1 + ux * t, rz = road.z1 + uz * t;
      for (const side of [1, -1]) {
        const setback = road.w / 2 + 2.1;
        const x = rx - uz * side * setback, z = rz + ux * side * setback;
        const d = Math.hypot(x - place.x, z - place.z);
        if (d >= bestDistance || !clear(x,z)) continue;
        if (roads.some(({road:other}) => closestOnRoad(other,{x,z}).gap < other.w / 2 + .65)) continue;
        // The short walk from the parked car must not cross a wall, rail or drop.
        let accessible = true, height = heightAt(rx,rz);
        const steps = Math.ceil(setback / .6);
        for (let i = 0; i <= steps; i++) {
          const k = i / steps, px = rx + (x-rx)*k, pz = rz + (z-rz)*k;
          const next = heightAt(px,pz);
          if (!clear(px,pz) || Math.abs(next-height) > .34) { accessible = false; break; }
          height = next;
        }
        if (!accessible) continue;
        bestDistance = d;
        best = {...spec, x, z, a:Math.atan2(rx-x,z-rz), placeName:place.name,
          road:{x:rx,z:rz,name:place.name}};
      }
    }
  }
  return best;
}

const cast = new WeakMap();
const missionProps = {lastbroadcast:'recorder', borrowedtime:'key', morningedition:'paper', lastlight:'camera',bentcorner:'print',houselights:'paper',pictureshow:'reel',carboncopy:'paper',floatingpalace:'paper',returnaddress:'letter',
  papertransfer:'ticket',onepot:'tin',workprint:'reel',roomtone:'recorder',housecall:'key',seventeenth:'ticket',thursday:'tape'};
const wardrobe = {
  'Sol': ['performer','phone'], Rafe:['owner','watch'], Alma:['performer','readPass'],
  Inez:['concierge','phone'], Rosa:['owner','readPass'], 'Captain Ward':['deckhand','watch'],Nell:['performer','readPass'],June:['deckhand','watch'],
  Birdie:['resident','readPass'],Adrian:['resident','readPass'],Cleo:['owner','watch']
};
export function storyContactActor(contact, player, time = 0) {
  if (!contact) return null;
  let actor = cast.get(contact);
  const [role, waitingPose] = wardrobe[contact.name] || ['resident','watch'];
  const prop = missionProps[contact.id];
  if (!actor) {
    actor = {id:'story-contact/'+contact.name, company:castName(contact.name), name:contact.name, x:contact.x, z:contact.z,
      a:contact.a, color:contact.color, role, cinemaProp:prop, pose:waitingPose, walk:0, protected:true, contact:true, storyContact:true};
    cast.set(contact,actor);
  }
  const gap = player ? Math.hypot(player.x-actor.x, player.z-actor.z) : Infinity;
  if (gap < 10 && gap > .1) actor.a = Math.atan2(player.x-actor.x, actor.z-player.z);
  else actor.a = contact.a;
  if (gap < 3.8) actor.pose = 'talk';
  else if (prop) actor.pose = 'watch';
  else actor.pose = gap < 10 && time % 8 < 2 ? 'wave' : waitingPose;
  return actor;
}
