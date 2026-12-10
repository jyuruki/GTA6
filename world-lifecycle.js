// Retire transient objects only after sustained absence from the camera. A
// WeakMap avoids turning the cleanup bookkeeping into another persistent world.
export function createWorldLifecycle({distance=340,grace=12}={}){
  let unseen=new WeakMap();
  return {
    retire(object,player,time,offscreen,protectedObject=false){
      if(protectedObject||Math.hypot(object.x-player.x,object.z-player.z)<distance||!offscreen(object)){
        unseen.delete(object);return false;
      }
      if(!unseen.has(object))unseen.set(object,time);
      return time-unseen.get(object)>=grace;
    },
    reset(){unseen=new WeakMap()}
  };
}
