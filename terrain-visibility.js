// For every line from the camera to a box, the point at fraction t lies
// inside a scaled copy of the same box. Reject the box only if that entire
// cross section is below the minimum of the actual terrain cells it spans.
// The two triangles in a relief cell cannot dip below their lowest corner.
const ranges=[78,154,285,450,710,1190,1950,3150,4920];
export function createRidgeBounds(x0,z0,spacing,cols,rows){
  const stride=cols-1,depth=rows-1;
  const lower=new Float32Array(stride*depth);
  let maxY=0,minZ=Infinity,maxZ=-Infinity,minX=Infinity,maxX=-Infinity;
  function put(i,j,h){
    if(h<=0)return;
    lower[i+j*stride]=h;
    maxY=Math.max(maxY,h);
    minZ=Math.min(minZ,z0+j*spacing);maxZ=Math.max(maxZ,z0+(j+1)*spacing);
    minX=Math.min(minX,x0+i*spacing);maxX=Math.max(maxX,x0+(i+1)*spacing);
  }
  function hiddenFrom(cam,ground){
    const {x,y,z}=cam;
    // Leave a full near plane of clearance above the mesh, and keep the
    // ordinary frustum path over the coast and on the far side of the state.
    if(!(y>=.32)||z>maxZ+5300||z<minZ-5300||x>maxX+5300||x<minX-5300||
        y<ground(x,z)+.32||cam.streetClip)return null;
    return function hidden(l,b,r,t,h){
      const dx=(l+r)*.5-x,dz=(b+t)*.5-z;
      const span=Math.max(Math.abs(dx),Math.abs(dz));
      if(span<115||Math.min(y,h)>maxY||r-l>470||t-b>470||
         x>maxX&&l>maxX||x<minX&&r<minX||z>maxZ&&b>maxZ||z<minZ&&t<minZ)return false;
      // A narrow silhouette only needs a handful of reads. Larger patches
      // spanning cells without relief fail immediately at the first hole.
      range:for(let k=0;k<ranges.length;k++){
        const f=ranges[k]/span;
        if(f>=.89)break;
        const high=y+f*(Math.max(0,h)-y)+1.5;
        if(high>=maxY)continue;
        const ox=(x-x0)*(1-f),oz=(z-z0)*(1-f);
        const a=Math.floor((ox+(l-x0)*f)/spacing);
        const c=Math.floor((ox+(r-x0)*f)/spacing);
        const d=Math.floor((oz+(b-z0)*f)/spacing);
        const e=Math.floor((oz+(t-z0)*f)/spacing);
        if(a<0||c>=stride||d<0||e>=depth)continue;
        for(let j=d;j<=e;j++)for(let i=a;i<=c;i++)if(lower[j*stride+i]<=high)continue range;
        return true;
      }
      return false;
    };
  }
  return {put,hiddenFrom};
}
