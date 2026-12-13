import {pavementLight} from './paving-light.js';

// A road vertex needs two coordinates in metres instead of a solid colour.
// Keep the same 20-byte packed format and retain the full normal and XYZ.
// The three colour bytes hold the low bits. An unused positive material
// range supplies six more side bits and three more longitudinal bits.
const base=8192;
export function coverStation(r){
  const phase=Math.abs(Math.floor(r.x1*.16+r.z1*.35))%8;
  return r.lengthMetres*.49+phase-4;
}

export function walkInk(o){
  const {x,z,length,dx,dz}=o;
  // Preserve a common station across adjacent panels. At bends the
  // joints rotate with the curb. Coordinates stay inside the byte range.
  const start=x*dx+z*dz-length/2;
  const along=start-Math.floor(start/27.2)*27.2;
  return roadInk({x1:x-dx*length/2,z1:z-dz*length/2,x2:x+dx*length/2,
    z2:z+dz*length/2,roadClass:'walk',lengthMetres:length},-along);
}

export function roadInk(r,origin=0){
  const n=r.lengthMetres,dx=(r.x2-r.x1)/n,dz=(r.z2-r.z1)/n;
  const walk=r.roadClass==='walk',local=r.roadClass==='local';
  const profile=walk?7:local?(r.streetDistrict?6:5):r.roadClass==='ramp'?0:r.roadClass==='freeway'?r.lanes+1:r.lanes;
  if(local){
    const cover=coverStation(r);
    origin=cover-72*Math.floor(cover/72);
  }
  const tag=base+profile*512;
  function encode(p){
    const x=p[0]-r.x1,z=p[2]-r.z1;
    const lateral=Math.round((dx*z-dz*x)*512)+8192;
    const station=Math.round((dx*x+dz*z-origin)*128)+16384;
    return [(lateral&255)/255,(station&255)/255,((station>>8)&255)/255,
      tag+(lateral>>8)+((station>>16)<<6)];
  }
  return {encode,dx,dz,r,origin,local,walk};
}

export const inkVertex=`
 if(uStatic&&aMat>8191.5){
   vec3 bytes=floor(aColor*255.+.5);
   float bits=aMat-8192.;
   float side=(bytes.x+256.*mod(bits,64.)-8192.)/512.;
   float along=(bytes.y+256.*bytes.z+65536.*mod(floor(bits/64.),8.)-16384.)/128.;
   vCoat=vec3(side,along,2.+floor(bits/512.));
   vMat=vCoat.z>8.5?17.:8.;
 }
`;

// Integrate an interval over the pixel footprint. A stripe thinner than
// one pixel still conserves its energy as the eye moves along the road.
export const inkFragment=`
float inkBand(float offset,float halfWidth,float pixel){
 float lo=max(-halfWidth,offset-.5*pixel);
 float hi=min(halfWidth,offset+.5*pixel);
 return clamp((hi-lo)/pixel,0.,1.);
}
${pavementLight}
vec3 pavement(vec3 uv,float dist){
 vec3 tar=vec3(76.,78.,84.)/255.;
 if(dist>405.)return tar;
 if(uv.z>6.5)return townLane(uv,dist,tar);
 #ifdef INK_DERIVATIVES
 vec2 pixel=clamp(fwidth(uv.xy),vec2(.008,.02),vec2(4.,20.));
 #else
 vec2 pixel=max(vec2(.012,.05),vec2(.0019,.008)*dist);
 #endif
 float x=abs(uv.x),y=uv.y,kind=uv.z-2.;
 bool ramp=kind<.5,freeway=kind>2.5;
 float median=freeway?1.60:kind>1.5?.40:.15;
 float edge=ramp?2.255:freeway?(kind>3.5?13.03:9.38):kind>1.5?7.652:3.764;
 vec3 white=vec3(232.,231.,217.)/255.;
 vec3 yellow=vec3(228.,182.,91.)/255.;
 float wheel=ramp?x:mod(x-(freeway?1.6:kind>1.5?.40:0.),freeway||ramp?3.65:3.5);
 float track=ramp?abs(wheel-.81):abs(abs(wheel-(freeway?1.825:1.75))-.81);
 float polished=(1.-smoothstep(.12,.57,track))*(1.-smoothstep(18.,62.,dist));
 vec3 color=tar*(1.-.069*polished);
 if(freeway){
   float fill=inkBand(uv.x,1.60,pixel.x);
   color=mix(tar,vec3(116.,111.,104.)/255.,fill);
   float axis=y+(uv.x-1.38)*(3.2/2.76)-6.11;
   float hatch=inkBand(mod(axis+9.,18.)-9.,.11,pixel.y+pixel.x*(3.2/2.76));
   hatch*=inkBand(uv.x,1.38,pixel.x)*smoothstep(-3.,1.,axis);
   color=mix(color,vec3(197.,170.,105.)/255.,hatch);
 }
 if(!ramp){
   // Filter each side independently so the double yellow stays a pair.
   float stripe=inkBand(uv.x-median,.065,pixel.x)+inkBand(uv.x+median,.065,pixel.x);
   color=mix(color,yellow,min(1.,stripe));
 }
 float outer=inkBand(x-edge,.080,pixel.x);
 if(kind>1.5){
   float cycle=freeway?13.2:9.,halfDash=freeway?2.1:1.50;
   float across=inkBand(x-median-(freeway?3.65:3.5),.08,pixel.x);
   if(kind>3.5)across+=inkBand(x-median-7.30,.08,pixel.x);
   float dash=inkBand(mod(y-1.5-halfDash+cycle*.5,cycle)-.5*cycle,halfDash,pixel.y);
   dash=mix(dash,2.*halfDash/cycle,smoothstep(.48,1.,pixel.y/cycle));
   outer+=across*dash;
 }
 color=mix(color,white,min(1.,outer));
 return mix(color,tar,smoothstep(145.,400.,dist));
}
`;
