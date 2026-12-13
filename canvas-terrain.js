// The hill mesh must survive the shorter street prop range. Group it in
// tight bounds so a long winding pass behind a ridge can be rejected
// before clipping and lighting its individual painted triangles.
export function reliefBatches(grid){
  const result=[];
  for(const tile of grid.values()){
    const cells=new Map();
    for(const p of tile.faces){
      const key=p.rad>86?null:Math.floor(p.cx/80)+1024*Math.floor(p.cz/80);
      let batch=cells.get(key);
      if(!batch){batch={x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,faces:[]};cells.set(key,batch)}
      batch.faces.push(p);
      for(const v of p.points){
        batch.x0=Math.min(batch.x0,v[0]);batch.x1=Math.max(batch.x1,v[0]);
        batch.y0=Math.min(batch.y0,v[1]);batch.y1=Math.max(batch.y1,v[1]);
        batch.z0=Math.min(batch.z0,v[2]);batch.z1=Math.max(batch.z1,v[2]);
      }
    }
    for(const b of cells.values()){
      b.x=(b.x0+b.x1)/2;b.y=(b.y0+b.y1)/2;b.z=(b.z0+b.z1)/2;
      b.sx=(b.x1-b.x0)/2;b.sy=(b.y1-b.y0)/2;b.sz=(b.z1-b.z0)/2;
      result.push(b);
    }
  }
  grid.clear();
  return result;
}
function outside(b,x,y,z,axis,max){
  return Math.abs(x*axis[0]+y*axis[1]+z*axis[2])>max+
    Math.abs(axis[0])*b.sx+Math.abs(axis[1])*b.sy+Math.abs(axis[2])*b.sz;
}

export function visibleRelief(batches,cam,forward,right,up,xlim,ylim,near,range,hidden,visit){
  for(const b of batches){
    const x=b.x-cam.x,y=b.y-cam.y,z=b.z-cam.z;
    const depth=x*forward[0]+y*forward[1]+z*forward[2];
    const reach=Math.abs(forward[0])*b.sx+Math.abs(forward[1])*b.sy+Math.abs(forward[2])*b.sz;
    const far=depth+reach;
    if(far<near||depth-reach>range||outside(b,x,y,z,right,far*xlim)||outside(b,x,y,z,up,far*ylim))continue;
    if(hidden?.(b.x0,b.z0,b.x1,b.z1,b.y1))continue;
    for(const p of b.faces){
      const u=p.cx-cam.x,v=p.cy-cam.y,w=p.cz-cam.z;
      const d=u*forward[0]+v*forward[1]+w*forward[2],r=p.rad;
      const max=d+r;
      if(max<near||d-r>range||Math.abs(u*right[0]+v*right[1]+w*right[2])>max*xlim+r||
         Math.abs(u*up[0]+v*up[1]+w*up[2])>max*ylim+r)continue;
      if(p.ink&&p.cy<=.0351&&d-r>245)continue;
      visit(p,d);
    }
  }
}
