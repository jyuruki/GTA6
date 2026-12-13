// Outdoor decks share their vertices with the scenery. Register the broad
// surfaces only, so feet do not bob over painted lines or expansion joints.
// This index has no effect on vehicle suspension, tide level or the nav graph.
export function walkwayIndex(){
  const buckets=new Map(),cell=v=>Math.floor(v/14),key=(x,z)=>x*8192+z;
  function triangle([ax,ay,az],[bx,by,bz],[cx,cy,cz]){
    const b=bx-ax,c=cx-ax,d=bz-az,e=cz-az,det=b*e-c*d;
    if(Math.abs(det)<1e-7)return;
    const item={ax,az,ay,uy:by-ay,vy:cy-ay,ux:e/det,uz:-c/det,vx:-d/det,vz:b/det};
    const left=cell(Math.min(ax,bx,cx)),right=cell(Math.max(ax,bx,cx));
    const low=cell(Math.min(az,bz,cz)),high=cell(Math.max(az,bz,cz));
    for(let x=left;x<=right;x++)for(let z=low;z<=high;z++){
      const k=key(x,z);
      let row=buckets.get(k);
      if(!row)buckets.set(k,row=[]);
      row.push(item);
    }
  }
  function add(a,b,c,d,tread=false){
    if(Math.hypot(b[0]-a[0],b[2]-a[2])<(tread===true?.23:1.1)||Math.hypot(d[0]-a[0],d[2]-a[2])<1.1)return;
    triangle(a,b,c);triangle(a,c,d);
  }
  function height(x,z,base){
    const row=buckets.get(key(cell(x),cell(z)));
    if(!row)return base;
    let top=base;
    for(let i=0;i<row.length;i++){
      const p=row[i],dx=x-p.ax,dz=z-p.az;
      const u=p.ux*dx+p.uz*dz,v=p.vx*dx+p.vz*dz;
      if(u>=-1e-7&&v>=-1e-7&&u+v<1+1e-7)top=Math.max(top,p.ay+p.uy*u+p.vy*v);
    }
    return top;
  }
  return {height,add,triangle};
}

export function actorFloor(p,heightAt,walkHeightAt){
  if(p.seatFloor!=null)return p.seatFloor;
  if(p.swimming)return 0;
  if(p.groundY!=null||p.y||!walkHeightAt)return heightAt(p.x,p.z);
  return walkHeightAt(p.x,p.z);
}
