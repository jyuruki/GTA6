// Sample the ground under the axles, including roll across the track. Vehicle.y
// remains relative to the waterline for the seaplane flight simulation.
const level = {height:0, pitch:0, bank:0};
export function createRoadPose(world) {
  if (!world.heightAt) return () => level;
  const cache = new WeakMap();
  return car => {
    if (car.style==='boat'||car.style==='seaplane'||car.style==='plane') return level;
    const a=car.a||0;
    let pose=cache.get(car);
    if (pose && pose.x===car.x && pose.z===car.z && pose.a===a) return pose;
    const forwardX=Math.sin(a), forwardZ=-Math.cos(a);
    const halfBase=car.style==='van'?1.51:car.style==='suv'?1.44:1.32, halfTrack=.91;
    function sample(along,across) {
      return world.heightAt(car.x+forwardX*along-forwardZ*across,car.z+forwardZ*along+forwardX*across);
    }
    const fl=sample(halfBase,-halfTrack),fr=sample(halfBase,halfTrack);
    const rl=sample(-halfBase,-halfTrack),rr=sample(-halfBase,halfTrack);
    pose={x:car.x,z:car.z,a,height:(fl+fr+rl+rr)/4,
      pitch:Math.atan2(fl+fr-rl-rr,4*halfBase),bank:Math.atan2(fl+rl-fr-rr,4*halfTrack)};
    cache.set(car,pose);
    return pose;
  };
}
