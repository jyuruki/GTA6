// Lighting stays in carriage space. Both strip luminaires are measured
// from the deck, so the bus suspension and the elevated rail line share it.
const rigs=new WeakMap(),parts=new WeakMap();
export const fixture={side:.743,height:2.161,inset:.767,halfWidth:.0935};
export function coachRig(unit){
  const rail=unit.kind==='rail',height=unit.y+(rail?.606:.326);
  let r=rigs.get(unit);
  if(!r){
    r={};rigs.set(unit,r);
  }
  if(r.x!==unit.x||r.z!==unit.z||r.floor!==height||r.a!==unit.a||r.rail!==rail||r.shuttle!==unit.shuttle||r.tilt!==unit.tilt){
    Object.assign(r,{x:unit.x,y:unit.y,z:unit.z,a:unit.a,tilt:unit.tilt,floor:height,rail,shuttle:unit.shuttle,
      c:Math.cos(unit.a),s:Math.sin(unit.a),length:rail?5.65:unit.shuttle?3.116:4.74,width:rail?1.295:unit.shuttle?1.072:1.21});
  }
  return r;
}
export function placeInCoach(part,unit){
  parts.set(part,unit);
  return part;
}
export function coachOf(part){
  const v=parts.get(part);
  return v?coachRig(v):null;
}
// A coach can be on a grade. Keep the same pivot for bodywork, seats,
// signage, lighting, people, camera and the contact patches.
export const upright=new Float32Array([1,0,0,0,1,0,0,0,1]);
export function coachVector(r,x,y,z){
  const m=r.tilt;
  return [m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z];
}
export function coachSurface(r,p){
  if(!r?.tilt)return p;
  const [x,y,z]=coachVector(r,p[0]-r.x,p[1]-r.y,p[2]-r.z);
  return [r.x+x,r.y+y,r.z+z];
}
function untilt(m,x,y,z){
  return [m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Canvas uses one filtered light level per polygon, after culling.
// Fade smoothly to the outdoor colour on the exterior and through the open door.
export function coachFill(r,p,n,day){
  let dx=p[0]-r.x,dz=p[2]-r.z,h=p[1]-r.floor;
  if(r.tilt){
    [dx,h,dz]=untilt(r.tilt,dx,p[1]-r.y,dz);
    h-=.326;
    n=untilt(r.tilt,...n);
  }
  const x=dx*r.c+dz*r.s,z=Math.abs(dz*r.c-dx*r.s);
  const weight=smooth((r.width-.016-Math.abs(x))/.124)*smooth((r.length-.16-z)/.29)*
    smooth((h+.026)/.025)*smooth((2.31-h)/.08);
  if(weight<=0)return null;
  const nx=n[0]*r.c+n[2]*r.s,nz=n[2]*r.c-n[0]*r.s;
  const y=fixture.height-h,tip=Math.min(0,r.length-fixture.inset-z);
  const end=tip*Math.sign(dz*r.c-dx*r.s);
  let power=0;
  for(let i=-1;i<=1;i+=2){
    const side=i*fixture.side-x;
    const q=1/Math.sqrt(side*side+y*y+end*end+.18);
    power+=(.46+.54*Math.max(0,(side*nx+y*n[1]+end*nz)*q))*q;
  }
  const led=Math.min(1.95,power)*smooth((y+.16)/.52);
  const window=day*(.115+.124*Math.abs(nx))*(.45+.55*smooth((h-.24)/.86));
  const seats=1-.22*smooth((Math.abs(x)-.39)/.44)*(1-smooth((h-.02)/.34));
  const ceiling=.28*smooth((h-2.02)/.2)*smooth((Math.abs(x)-.17)/.52);
  return {weight,power:seats*(.354+.084*day+(.322-.064*day)*led+window+.06*n[1])+ceiling};
}

export const coachLightShader=`
uniform vec4 uAnchor;
uniform vec4 uAisle;
uniform mat3 uCoachTilt;
vec3 carriageLight(vec3 original,vec3 n,vec3 ray,float dist){
  vec3 p=vScene;
  if(uAnchor.w<3.3){
    vec3 lift=vec3(0.,.326,0.);
    p=(p+lift)*uCoachTilt-lift;
    n=n*uCoachTilt;ray=ray*uCoachTilt;
  }
  vec2 side=uAisle.xy,along=vec2(-side.y,side.x);
  vec3 v=vec3(dot(p.xz,side),p.y,dot(p.xz,along));
  vec3 local=vec3(dot(n.xz,side),n.y,dot(n.xz,along));
  float x=abs(v.x),z=abs(v.z),h=v.y;
  // Exclude bodywork, the outside of the doors and the street below.
  float inside=smoothstep(.016,.14,uAisle.z-x)*smoothstep(.16,.45,uAnchor.w-z)
    *smoothstep(-.026,-.001,h)*(1.-smoothstep(2.23,2.31,h));
  if(inside<=0.||dist>56.)return original;
  float strength=inside*(1.-smoothstep(35.,56.,dist));
  float dy=${fixture.height}-h;
  float run=uAnchor.w-${fixture.inset},end=clamp(v.z,-run,run)-v.z;
  float led=0.,sheen=0.;
  vec3 view=vec3(dot(ray.xz,side),ray.y,dot(ray.xz,along));
  vec3 refl=reflect(view,local);
  for(int i=0;i<2;i++){
    float offset=(float(i)*2.-1.)*${fixture.side}-v.x;
    vec3 d=vec3(offset,dy,end);
    float inv=inversesqrt(dot(d,d)+.18);
    led+=(.46+.54*max(0.,dot(local,d)*inv))*inv;
    // Reflect long overhead strips on rails and coated seating.
    float rz=min(run,abs(v.z+refl.z*dy/max(.02,refl.y)));
    float stripSpec=max(0.,1.-abs(offset*refl.y-refl.x*dy)*4.);
    sheen+=stripSpec*stripSpec*smoothstep(.18,.74,refl.y)*(1.-smoothstep(run-.25,run,rz));
  }
  led=min(1.95,led)*smoothstep(-.16,.36,dy);
  float daylight=uLight*(1.-uWeather.x*.54);
  float window=daylight*(.115+.124*abs(local.x))*(.45+.55*smoothstep(.24,1.1,h));
  float rim=pow(1.-clamp(dot(n,-ray),0.,1.),2.);
  vec3 sky=mix(vec3(.71,.88,1.19),vec3(1.15,.77,.55),uDusk);
  vec3 colour=vec3(.318,.351,.415)+vec3(.095,.088,.082)*daylight;
  colour+=vec3(1.,.922,.776)*led*(.354-.067*daylight);
  colour+=sky*(window+.052*local.y);
  // Indirect light from the aisle softens faces turned away from a window.
  float human=vMat<-.5?1.:0.;
  colour+=vec3(.112,.082,.048)*human+(.07+.095*daylight)*rim;
  float row=uAnchor.w>5.?1.-smoothstep(1.74,2.12,z):1.-smoothstep(2.91,3.45,z);
  float under=(1.-smoothstep(.02,.38,h))*smoothstep(.39,.854,x)*row;
  float lower=1.-smoothstep(.04,.34,h);
  // Contact at the three pairs of stanchions, including the offset bus pair.
  vec3 poles=uAnchor.w>5.?vec3(-2.241,-.06,2.241):
    (v.x>0.?vec3(-2.824,.513,2.039):vec3(-2.812,-.64,2.026));
  vec3 dz=abs(poles-v.z);
  float steel=length(vec2(x-.581,min(min(dz.x,dz.y),dz.z)));
  float shade=1.-.335*under-.12*lower-.34*(1.-smoothstep(.035,.232,steel))*lower;
  shade-=.19*smoothstep(.87,1.25,x)*(1.-smoothstep(.35,.56,h))*row;
  vec3 lit=vColor*colour*shade;
  float coated=abs(vMat-1.)<.1?.183:abs(vMat-30.)<.1?.045:.013;
  lit+=vec3(1.,.947,.801)*sheen*coated;
  lit+=vec3(.02,.027,.042)*(1.-daylight);
  if(h>1.84){
    // The lenses sit below the return panels. The underside picks up
    // scattered warm light even where no light ray reaches it directly.
    float edge=abs(x-${fixture.side});
    float spill=(1.-smoothstep(.04,.81,edge))*(1.-smoothstep(run-.16,run+.48,z));
    lit+=vec3(.386,.351,.278)*smoothstep(1.84,2.265,h)*spill;
    if(h>2.259&&local.y<-.87&&x<.635){
      float seam=abs(fract(v.z*.71+.5)-.5);
      float footprint=uAisle.w*dist/max(.045,abs(view.y));
      float filterWidth=max(.003,.36*footprint);
      float gap=(1.-smoothstep(max(0.,.0035-filterWidth),.0035+filterWidth,seam))
        *min(1.,.004/filterWidth);
      float vent=smoothstep(.106,.115,x)*(1.-smoothstep(.184,.198,x));
      float slot=1.-smoothstep(.178,.373,abs(fract(v.z*26.)-.5));
      float near=1.-smoothstep(.008,.023,footprint);
      lit*=1.-.23*gap*(.17+.83*near)-.44*vent*mix(.44,slot,near);
    }
  }
  if(h<.012&&local.y>.88){
    // A small amount of aggregate and sheen along the resilient flooring.
    vec2 grain=texture2D(uSurface,v.xz*.88,.78).rg-.5;
    lit*=1.+(.19*grain.x+.115*grain.y)*(1.-smoothstep(2.8,7.,dist));
    lit+=vec3(.04,.038,.033)*sheen;
  }
  if(abs(vMat-30.)<.1&&h>.21&&h<1.36){
    vec2 cloth=vec2(local.x*local.x*local.y+v.z+v.x,h+v.x-v.z);
    float texture=texture2D(uSurface,cloth*1.34,.9).g-.5;
    lit*=1.+texture*.22*(1.-smoothstep(1.8,4.,dist));
  }
  // Keep some direct sun at an open vestibule without projecting light
  // from the road lamps through a closed roof.
  float dayMix=.09+.16*daylight;
  if(abs(vMat-4.)<.1)lit=vColor*1.23+vec3(.066,.056,.031);
  return mix(original,lit,strength*(1.-dayMix));
}
`;
