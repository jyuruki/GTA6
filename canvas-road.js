import {terrainSampler} from './terrain-sampler.js';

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
// Flatten the two relief channels into grazing light once on the CPU.
// Keep the same filtered 2 m chart, cast centres and clearances as WebGL.
export function ironSampler(data,size=512){
  const pixels=new Uint8ClampedArray(data.length);
  for(let i=0;i<data.length;i+=4)
    pixels[i]=data[i]+.32*(data[i+1]-128)-.38*(data[i+2]-128);
  return terrainSampler({size,data:pixels}).filtered;
}

function gain(c,r,g=r,b=r){
  const red=Math.min(255,(c&255)*r+.5);
  const green=Math.min(255,(c>>8&255)*g+.5);
  const blue=Math.min(255,(c>>16&255)*b+.5);
  return 0xff000000|blue<<16|green<<8|red;
}
const saturate=v=>Math.min(1,Math.max(0,v));
function walkColor(base,x,y,width,length,d){
  x+=1.17;
  const slab=y-3.4*Math.round(y/3.4);
  const lip=stripe(slab+.023,.009,length)+stripe(x-.203,.013,width);
  const line=Math.max(stripe(x-.236,.012,width),stripe(slab,.009,length));
  const wall=.17*saturate((x-2.03)/.28),curb=.18*saturate((.53-x)/.37);
  const strip=.051*stripe(x-1.541,.848,width);
  const gaps=.129*stripe(slab,.028,length)+.326*line-.075*lip;
  return gain(base,1-wall-curb-strip-gaps*saturate((65-d)/46));
}
function hardware(base,tar,x,y,d,pitch,metal){
  if(!metal||d>=41||pitch>=.31)return base;
  const cell=Math.floor((y+36)/72),alt=cell&1,side=Math.abs(x),t=y-cell*72;
  let v=x-(1-2*alt)*1.944,u=t,cx=.25+.5*alt,cy=.25,edge;
  if(Math.abs(side-3.65)<.605){
    const set=Math.floor((t+7)/36),row=t-11-set*36,trunk=row<4.5;
    u=row-(trunk?0:9);v=x<0?x+3.65:x-3.65;
    const a=Math.max(0,Math.abs(u)-(trunk?.574:.303)),b=Math.max(0,Math.abs(v)-.198);
    if(a>.11||b>.11)return base;
    edge=Math.sqrt(a*a+b*b)-.023;
    cx=trunk?.32:.805;
    cy=.625+.25*((set+(x>=0?1:0)+alt)&1);
  }else{
    if(u*u+v*v>.32)return base;
    edge=Math.sqrt(u*u+v*v)-.474;
  }
  const coverage=saturate(1-(edge+.007)/(.029+Math.min(.06,.5*pitch)));
  if(!coverage)return base;
  const raw=metal((cx+.5*u)*512-.5,(cy+.5*v)*512-.5,0,256*pitch);
  const tint=raw/78;
  let iron=gain(tar,tint*1.026,tint,tint*.93);
  if(raw>125||cy<.5&&edge>-.054&&edge<-.019)iron=gain(iron,1.20,.93,.693);
  else if(cy<.5&&alt&&edge<-.328)iron=gain(iron,.62,1.12,1.21);
  return mix(base,iron,coverage*saturate((41-d)/25)*saturate((.31-pitch)/.242));
}
function townColor(base,x,y,width,length,d,palette,marked){
  const side=Math.abs(x),edge=saturate((side-3.5)/.546),close=saturate((103-d)/74);
  const track=saturate((.564-Math.abs(Math.abs(side-1.6)-.883))/.486);
  const shoulder=saturate((.48-Math.abs(side-3.33))/.41);
  let body=gain(base,1+.135*shoulder-.32*edge*edge-.118*track*close);
  body=mix(body,palette.fill,.43*saturate((side-3.44)/.08)*(1-edge));
  if(side>3)body=gain(body,1-(.15*stripe(side-3.477,.021,width)+.16*edge)*close);
  body=mix(body,palette.white,.68*stripe(side-3.28,.055,width));
  if(marked&&side<width+.061){
    const dash=length>6?.336:stripe(y-7.8*Math.round(y/7.8),1.31,length);
    body=mix(body,palette.yellow,.69*dash*stripe(x,.061,width));
  }
  if(d>104)return mix(body,base,(d-104)/136);
  return hardware(body,base,x,y,d,Math.max(width,length),palette.metal);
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
  const speed=camera.travel?Math.hypot(camera.travel[0],camera.travel[2]):0;
  const turn=camera.sweep?Math.hypot(camera.sweep[0],camera.sweep[2]):0;
  const ramp=r.roadClass==='ramp',freeway=r.roadClass==='freeway',median=Math.max(.15,r.medianWidth/2);
  const edge=r.w/2-(ramp?.52:r.shoulder*.76),dash=freeway?4.2:3,cycle=freeway?13.2:9;
  return (i,j,inv,tar)=>{
    const d=1/inv;
    if(d>=240)return tar;
    const f=(i-w*.5)/lens,g=(h*.5-j)/lens;
    const px=d*(u+du*f+dv*g),py=d*(v+su*f+sv*g);
    const X=side+px,Y=along+py,t=Math.abs(X),k=d/lens;
    const width=Math.min(4,Math.max(.008,k*(Math.abs(du+px*a)+Math.abs(dv+px*b))));
    if(ink.walk||ink.local){
      const length=Math.min(20,Math.max(.003,k*(Math.abs(su+py*a)+Math.abs(sv+py*b))));
      let base=tar;
      const shift=Math.min(.069,(speed+d*turn)*1.05);
      const span=Math.max(width,length)+shift;
      if(d<25&&span<.16&&palette.grain){
        const grain=palette.grain(X*173,Y*173,0,span*222)-128;
        base=gain(tar,1+grain*(ink.walk?.00152:.0034)*Math.min(1,(25-d)/20));
      }
      const finish=ink.walk?walkColor(base,X,Y,width+3.3*shift,length+3.3*shift,d):
        townColor(base,X,Y,width+shift,length+shift,d,palette,r.streetDistrict);
      if(palette.contact&&d<52)
        return palette.contact(finish,cam.x+dx*py-dz*px,cam.z+dz*py+dx*px,cam);
      return finish;
    }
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
