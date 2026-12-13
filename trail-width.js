// Trim the inside of a hairpin when its mitres run past one another.
// Leave the route, outside edge and the crossfall of each tread intact.
export function fitTrailEdges(points){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=b.s-a.s;
    const dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
    const back=a.ox*dx+a.oz*dz,front=b.ox*dx+b.oz*dz;
    for(const side of [-1,1]){
      const bite=Math.max(0,side*back)+Math.max(0,-side*front);
      if(bite<=l-.12)continue;
      const limit=(l-.12)/bite,k=side>0?'innerLeft':'innerRight';
      for(const p of [a,b])p[k]=Math.min(p[k]??1,limit);
    }
  }
  // Ease back to full width over the next two strides, including the
  // long return immediately behind a hairpin's tightest point.
  for(const k of ['innerLeft','innerRight']){
    const profile=points.map(p=>p[k]??1);
    for(let i=0;i<points.length;i++){
      const t=Math.min(profile[i-1]??1,profile[i+1]??1)+.02;
      if(t<profile[i])points[i][k]=t;
    }
  }
}
export function trailSide(p,side){
  return side*(side>0?p.innerLeft??1:p.innerRight??1);
}
