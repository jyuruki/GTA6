// CPU counterpart of the painted asphalt shader. Distance along each road
// is affine in world XZ, including after near clipping. The change in road
// coordinates per pixel comes from the ray / plane intersection derivative.
function stripe(d,r,pixel){
  const f=.7/pixel;
  const a=Math.min(1,Math.max(0,.5+(d+r)*f)),b=Math.min(1,Math.max(0,.5+(d-r)*f));
  return a*a*(3-2*a)-b*b*(3-2*b);
}
function mix(a,b,k){
  if(k<=0)return a;
  if(k>=1)return b;
  const r=(a&255)*(1-k)+(b&255)*k,g=(a>>8&255)*(1-k)+(b>>8&255)*k;
  const blue=(a>>16&255)*(1-k)+(b>>16&255)*k;
  return 0xff000000|blue<<16|g<<8|r;
}
export function canvasRoad(ink,camera,p,n,palette){
  const {cam,w,h,lens,right,up,forward}=camera;
  const {dx,dz,r,origin}=ink;
  const x=cam.x-r.x1,z=cam.z-r.z1;
  const side=dx*z-dz*x,along=dx*x+dz*z-origin;
  const plane=(cam.x-p[0])*n[0]+(cam.y-p[1])*n[1]+(cam.z-p[2])*n[2];
  const lateral=a=>dx*a[2]-dz*a[0],line=a=>dx*a[0]+dz*a[2];
  const slope=a=>(a[0]*n[0]+a[1]*n[1]+a[2]*n[2])/(plane||1e-7);
  const du=lateral(right),dv=lateral(up),u=lateral(forward);
  const su=line(right),sv=line(up),v=line(forward),a=slope(right),b=slope(up);
  const {white,yellow,fill,hatch}=palette;
  const ramp=r.roadClass==='ramp',freeway=r.roadClass==='freeway',median=Math.max(.15,r.medianWidth/2);
  const edge=r.w/2-(ramp?.52:r.shoulder*.76),dash=freeway?4.2:3,cycle=freeway?13.2:9;
  return (i,j,inv,tar)=>{
    const d=1/inv;
    if(d>=240)return tar;
    const f=(i-w*.5)/lens,g=(h*.5-j)/lens;
    const px=d*(u+du*f+dv*g),py=d*(v+su*f+sv*g);
    const X=side+px,Y=along+py,t=Math.abs(X),k=d/lens;
    const width=Math.min(4,Math.max(.008,k*(Math.abs(du+px*a)+Math.abs(dv+px*b))));
    let color=tar;
    const cross=stripe(t-edge,.08,width);
    if(!ramp)color=mix(color,yellow,stripe(X-median,.065,width)+stripe(X+median,.065,width));
    if(r.lanes>1){
      const length=Math.min(20,Math.max(.02,k*(Math.abs(su+py*a)+Math.abs(sv+py*b))));
      if(freeway&&t<1.6+width*.5){
        let inside=mix(tar,fill,stripe(X,1.6,width));
        const axis=Y+(X-1.38)*3.2/2.76-6.11;
        if(axis>-2)inside=mix(inside,hatch,stripe(axis-18*Math.round(axis/18),.11,length+width*3.2/2.76)*stripe(X,1.38,width));
        color=mix(inside,yellow,stripe(t-1.6,.065,width));
      }
      let lines=stripe(t-median-r.laneWidth,.08,width);
      if(r.lanes>2)lines+=stripe(t-median-2*r.laneWidth,.08,width);
      if(lines){
        const m=Y-1.5-dash*.5;
        const part=length>cycle?dash/cycle:stripe(m-cycle*Math.round(m/cycle),dash*.5,length);
        color=mix(color,white,lines*part);
      }
    }
    color=mix(color,white,cross);
    return d<=90?color:mix(color,tar,(d-90)/150);
  };
}
