// Clip the boom after smoothing so a corner cannot slip between the actor and camera.
export function createCameraClip(world) {
  const cells = new Map(), tile = 30, margin = .24;
  const key = (x,z) => x + ',' + z;
  for (const block of [...world.blocks,...(world.solids || [])]) {
    const {x,z,r,w,d,a=0} = block;
    const c = Math.cos(a), s = Math.sin(a);
    const hx = w/2, hz = d/2;
    const rx = r || Math.abs(hx*c)+Math.abs(hz*s), rz = r || Math.abs(hx*s)+Math.abs(hz*c);
    const shape = {x,z,r,hx,hz,c,s,prop:block.prop,bottom:block.cameraBase,top:(block.baseY||0)+(block.h ?? block.height ?? Infinity)};
    for (let i = Math.floor((x-rx-margin)/tile); i <= Math.floor((x+rx+margin)/tile); i++) {
      for (let j = Math.floor((z-rz-margin)/tile); j <= Math.floor((z+rz+margin)/tile); j++) {
        const id = key(i,j);
        if (!cells.has(id)) cells.set(id,[]);
        cells.get(id).push(shape);
      }
    }
  }
  return function clip(p,height,eye) {
    const dx = eye.x-p.x, dz = eye.z-p.z, dy = eye.y-height, seen = new Set();
    let keep = 1;
    function shorten(b){
      if(b.prop?.loose||seen.has(b)) return;
      seen.add(b);
      const x=p.x-b.x, z=p.z-b.z;
      let near=0,far=keep;
      if(b.r){
        const R=b.r+margin,A=dx*dx+dz*dz,B=x*dx+z*dz,C=x*x+z*z-R*R,D=B*B-A*C;
        if(A<1e-10||D<0)return;
        near=Math.max(0,(-B-Math.sqrt(D))/A);far=Math.min(far,(-B+Math.sqrt(D))/A);
      }else{
        for(const [o,v,range] of [[x*b.c+z*b.s,dx*b.c+dz*b.s,b.hx+margin],[x*b.s-z*b.c,dx*b.s-dz*b.c,b.hz+margin]]){
          if(Math.abs(v)<1e-8){if(Math.abs(o)>range)far=-1;continue}
          const t0=(-range-o)/v,t1=(range-o)/v;
          near=Math.max(near,Math.min(t0,t1));far=Math.min(far,Math.max(t0,t1));
        }
      }
      // A high open stair can block movement at ground level while
      // leaving a clear line of sight below the stringer.
      if(b.bottom!=null){
        if(dy>0)near=Math.max(near,(b.bottom-margin-height)/dy);
        else if(dy<0)far=Math.min(far,(b.bottom-margin-height)/dy);
        else if(height<b.bottom-margin)return;
      }
      if(dy>0)far=Math.min(far,(b.top+margin-height)/dy);
      else if(dy<0)near=Math.max(near,(b.top+margin-height)/dy);
      else if(height>b.top+margin)return;
      if(near<=far&&far>=0&&near>.0001)keep=Math.min(keep,Math.max(0,near-.015));
    }
    for(let i=Math.floor(Math.min(p.x,eye.x)/tile);i<=Math.floor(Math.max(p.x,eye.x)/tile);i++){
      for(let j=Math.floor(Math.min(p.z,eye.z)/tile);j<=Math.floor(Math.max(p.z,eye.z)/tile);j++){
        for(const b of cells.get(key(i,j)) || []){
          shorten(b);
        }
      }
    }
    world.visitScenerySolids?.(Math.min(p.x,eye.x)-margin,Math.min(p.z,eye.z)-margin,
      Math.max(p.x,eye.x)+margin,Math.max(p.z,eye.z)+margin,b=>{
        if(b.r)shorten({x:b.x,z:b.z,r:b.r,top:(b.baseY||0)+b.h});
      });
    eye.x=p.x+dx*keep;eye.z=p.z+dz*keep;eye.y=height+dy*keep;
    return eye;
  }
}

export function walkView(p,alt,cam,a,first){
  const d=Math.hypot(cam.x-p.x,cam.z-p.z);
  if(d>(first?1.718:1.071))return cam;
  // A handrail, doorway or corner can push the camera into the
  // walker's back. Keep the view aligned with the stick. A wider
  // release threshold avoids oscillation when brushing a handrail.
  const y=alt+1.608;
  return {x:p.x,y,z:p.z,tx:p.x+Math.sin(a)*3,ty:y-.449,tz:p.z-Math.cos(a)*3,
    fov:Math.max(cam.fov,73),walkEye:true};
}
