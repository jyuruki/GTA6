// A display window counts as an opening, even in the coarsest version.
// Reject the street only if the full viewing cone points inward or a
// frustum plane separates the front elevation, with the room mesh resident.
export function enclosedShop(world,cam,planes,terrain,aspect){
  if(cam.streetClip||!terrain)return null;
  const b=world.frontageInteriorAt?.(cam.x,cam.z);
  if(!b)return null;
  const {c,s,x,z,w,d,baseY}=b;
  const dx=cam.x-x,dz=cam.z-z;
  const depth=dz*c-dx*s;
  const near=.24*Math.tan(Math.min(100,cam.fov||61)*Math.PI/360);
  const buffer=.031+Math.hypot(.24,near,near*aspect);
  if(cam.y-baseY<.106+buffer||cam.y-baseY>3.29-buffer||
     Math.abs(dx*c+dz*s)>w*.5-.24-buffer||depth< -d*.5+.24+buffer||depth>d*.5-.30)return null;
  const cx=x-s*d*.5,cz=z+c*d*.5;
  const fx=cam.tx-cam.x,fy=cam.ty-cam.y,fz=cam.tz-cam.z;
  const along=(fz*c-fx*s)/Math.max(.0001,Math.hypot(fx,fy,fz));
  // Bound every corner of the lens, including camera roll. A camera just
  // inside the entrance can face into the room at an oblique angle even
  // when the far corner of the storefront extends past its near plane.
  const cone=near/.24*Math.hypot(1,aspect);
  const inward=along+Math.sqrt(Math.max(0,1-along*along))*cone<-.013;
  const separated=inward||planes.some(([nx,ny,nz,t])=>{
    const side=Math.abs(nx*c+nz*s)*(w*.5+.02);
    return nx*cx+nz*cz+ny*(baseY+(ny>0?3.31:0))+side+t<-.042;
  });
  if(!separated)return null;
  let resident=false;
  terrain.forEach(tile=>{
    if(!resident)resident=tile.buildings?.some(site=>site.shop===b&&site.fitting==='portal');
  });
  return resident?b:null;
}
