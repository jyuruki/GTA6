// Every local room axis is measured in metres. These thresholds are on the
// rendered porch/facade, slightly inward of the quest's curbside GPS marker.
export const storyRoomMarks={
  club:{x:-1.09,z:-6.89}, apartment:{x:2.55,z:-1.61}
};
// Supper can be prepared at the stove or at the prep island beside it.
export const kitchenStation={x:4.88,z:.80};
export const roomReach=2.04;
const localEntrances={
  hotel:{x:-.91,z:5.72,a:0,width:2.85,height:2.75},
  marina:{x:0,z:4.27,a:0,width:1.18,height:2.40},
  club:{x:0,z:10.64,a:0,width:2.80,height:2.88},
  apartment:{x:.09,z:5.20,a:0,width:1.68,height:2.46}
};
export function legacyDoor(world,kind){
  if(kind==='hotel')return world.oceanHotel?.threshold||null;
  if(kind==='marina')return world.keyLento?.threshold||null;
  return world.storyDoors?.[kind]||null;
}
export function legacyPlacement(world,kind){
  const threshold=legacyDoor(world,kind),entryLocal=localEntrances[kind];
  if(!threshold||!entryLocal)return null;
  const a=threshold.a-entryLocal.a,c=Math.cos(a),s=Math.sin(a),base=threshold.y??world.heightAt?.(threshold.x,threshold.z)??0;
  return {threshold,exteriorDoor:{...threshold,a:Math.atan2(-Math.sin(threshold.a),-Math.cos(threshold.a))},entryLocal,portalWidth:entryLocal.width,
    toWorld(q){const u=q.x-entryLocal.x,v=q.z-entryLocal.z;
      return {x:threshold.x+c*u-s*v,z:threshold.z+s*u+c*v,y:base+(q.y||0),a:(q.a||0)+a};},
    toLocal(q){const x=q.x-threshold.x,z=q.z-threshold.z;
      return {x:entryLocal.x+x*c+z*s,z:entryLocal.z-x*s+z*c,y:(q.y??base)-base,a:(q.a||0)-a};}
  };
}
