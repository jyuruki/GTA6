import instruments from './studio-handset.js';
import {studioMesh} from './studio-mesh.js';

const {grip,angle}=instruments.Handset.meta;
export const phoneCos=Math.cos(angle),phoneSin=Math.sin(angle);

export function phoneFit(mesh,scale=1){
  const span=Math.hypot(...mesh.pivots[44].map((v,i)=>v-mesh.pivots[40][i]))/scale;
  const stretch=(span-.1098)/.00463;
  return [grip[0]-.0009*stretch,grip[1]-.0033*stretch,grip[2]];
}

// Project the earpiece on the complete portrait once, including hair
// and accessories. The hand should not shift at a change of detail.
const widths=new WeakMap();
export function earWidth(model,wide=1,tall=1){
  // The street kit carries a short table of changes in padded width
  // measured against the finished locks, in thousandths of head scale.
  const contour=model.meta?.receiver;
  if(contour){
    const h=Math.round(tall*1000);
    let i=0;
    while(i+2<contour.length&&h>=contour[i+2])i+=2;
    return contour[i+1]/10000*wide;
  }
  let cache=widths.get(model);
  if(!cache){cache=new Map();widths.set(model,cache)}
  const key=wide+'/'+tall;
  if(cache.has(key))return cache.get(key);
  let outer=0;
  for(const layer of studioMesh(model)){
    if(layer.bone!==32)continue;
    for(const [x,y,z] of layer.vertices){
      const h=(y-1.518)*tall-.039,d=z+.067;
      if(Math.abs(-.849*h+.529*d)<.039&&Math.abs(.529*h+.849*d)<.078)
        outer=Math.max(outer,x*wide);
    }
  }
  cache.set(key,outer);
  return outer;
}

// +Z is the display, +Y points to the earpiece. Seat the device on
// the inside of the palm and keep it rigid through the two finger rows.
export function phonePoint(mesh,point,scale=1){
  const {x,y,z}=mesh.handFrames[1];
  const [a,v,b]=point,phoneGrip=mesh.phoneGrip||phoneFit(mesh,scale);
  const u=phoneCos*a-phoneSin*b,w=phoneSin*a+phoneCos*b;
  return mesh.pivots[40].map((n,i)=>n+scale*((phoneGrip[0]-w)*x[i]+
    (phoneGrip[1]+u)*y[i]+(phoneGrip[2]-v)*z[i]));
}

export function attachPhone(mesh,detail,scale){
  const device=detail===true?instruments.Handset:instruments.HandsetLo;
  for(const layer of studioMesh(device)){
    const first=mesh.vertices.length;
    for(const [i,p] of layer.vertices.entries()){
      mesh.vertices.push([...phonePoint(mesh,p,scale),40]);
      mesh.occlusion[first+i]=layer.occlusion?.[i]||0;
    }
    for(const {ids,slot} of layer.faces){
      mesh.faces.push({ids:ids.map(i=>first+i),color:device.palette[slot],bone:40,
        finish:slot==='frame'||slot==='lens'?4:0});
    }
  }
}
