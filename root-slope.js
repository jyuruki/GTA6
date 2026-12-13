// Four probes at the root plate catch both a continuous cross slope and
// a sudden break at the rim of a ledge. The survey height stays unchanged
// for collision and animals. Sink all visual levels by the same amount.
export function rootPlate(height,x,z,y,r){
  if(y<=.5)return 0;
  const a=height(x-r,z),b=height(x+r,z),c=height(x,z-r),d=height(x,z+r);
  return Math.max(Math.hypot(a-b,c-d)*.5,y-a,y-b,y-c,y-d,a-y,b-y,c-y,d-y)/r;
}

export function groundPlant(height,p){
  if(p.y<=.5||p.kind==='reed')return p;
  const r=p.size*.47;
  const slope=rootPlate(height,p.x,p.z,p.y,r);
  // A clump spans a little over one root radius in both directions.
  if(slope>.61)return;
  p.buried=r*Math.max(0,slope-.105);
  return p;
}
