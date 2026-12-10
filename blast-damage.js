// Blast pressure uses world height and solid cover, including streamed rooms.
export function blastTarget(world,p,height=.9){
  const base=p.worldY??p.seatFloor??((world.heightAt?.(p.x,p.z)||0)+(p.y||0));
  return {x:p.x,y:base+height,z:p.z};
}
export function blastOrigin(world,p){
  // A rocket stops against a surface; move the origin onto its exposed side.
  const back=p.d?.30:0,x=p.x-(p.d?.x||0)*back,z=p.z-(p.d?.z||0)*back;
  return {x,z,y:Math.max((world.heightAt?.(x,z)||0)+.24,(p.y||0)-(p.d?.y||0)*back)};
}
export function blastHarm(world,spatial,origin,target,{radius=14,power=150}={}){
  const dx=target.x-origin.x,dy=target.y-origin.y,dz=target.z-origin.z,d=Math.hypot(dx,dy,dz);
  if(!Number.isFinite(d)||d>=radius)return 0;
  if(world.roomRayFraction?.(origin,target)<.999)return 0;
  if(world.roomLineClear?.(origin,target,origin.y,target.y)===false)return 0;
  const steps=Math.max(1,Math.ceil(d/.20));
  for(let i=1;i<steps;i++){
    const f=i/steps,p={x:origin.x+dx*f,z:origin.z+dz*f},y=origin.y+dy*f;
    if(y<(world.heightAt?.(p.x,p.z)||0)+.03||spatial.hitAtHeight?.(p,.10,y))return 0;
  }
  return Math.max(0,Math.round(power*(1-d/radius)));
}
