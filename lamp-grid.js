import {portalAxis} from './building-models.js';
// A world-locked grid keeps visible lights independent of which way the
// player entered a junction. Its central 320 m covers the entire light pass.
// Recenter in 64 m steps. No background work is needed in daylight.
const size=8,side=48,step=64,slots=20,row=slots*2*4,height=side*side/4;
const reach=23,half=side*size/2;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const empty=[];
export function lampPower(light,rain=0){
  const night=Math.max(1-light,rain*.42),q=clamp((night-.025)/.15,0,1);
  return night*q*q*(3-2*q);
}

// Families 1–4 are site lights, promenade lamps, bus shelter strips and
// street lamps. Sign, hotel and interior lights use the shorter throws below.
// Family 8 is the small downlight above a timber landing.
const limits=[0,23,23,4,23,8,8,5,3];
export function storeLights(world,add){
  for(const b of world.frontageInteriors||[]){
    const at=(u,v,h,family)=>add({x:b.x+b.c*u-b.s*v,y:b.baseY+h,z:b.z+b.s*u+b.c*v,family});
    at(0,b.d*.5+.82,4.24,5);
    // Use the portal deformation of the four hanging opaline shades. The
    // centre aisle, doorway and back counter stay at the authored widths.
    const side=portalAxis(3.32,b.w/14);
    for(const u of [-side,side])for(const z of [-2.97,2.01])at(u,portalAxis(z,b.d/12,6,0,4.5),2.79,7);
  }
  for(const h of world.hotelFrontages||[]){
    const {x,z,a}=h.entry,c=Math.cos(a),s=Math.sin(a);
    for(const v of [-1.74,1.74])add({x:x+1.61*c-v*s,y:3.656,z:z+1.61*s+v*c,family:6});
  }
}

export function createLampGrid(query,revision){
  const cells=Array.from({length:side*side},()=>[]);
  const grid={cells,lights:[],x:NaN,z:NaN,version:0};
  let last=-1;
  function at(x,z){
    const i=Math.floor((x-grid.x)/size),j=Math.floor((z-grid.z)/size);
    return i<0||j<0||i>=side||j>=side?empty:cells[j*side+i];
  }
  function focus(x,z){
    const left=Math.round(x/step)*step-half,front=Math.round(z/step)*step-half,rev=revision();
    if(left===grid.x&&front===grid.z&&rev===last)return grid;
    grid.x=left;grid.z=front;last=rev;grid.version++;
    const lights=grid.lights;
    lights.length=0;
    for(const bucket of cells)bucket.length=0;
    query(left-reach,front-reach,left+2*half+reach,front+2*half+reach,p=>lights.push(p));
    // Stable accumulation order keeps the same answer across grid updates.
    lights.sort((a,b)=>a.x-b.x||a.z-b.z||a.y-b.y);
    for(const p of lights){
      const r=limits[p.family||1],x=p.x-left,z=p.z-front;
      const i1=Math.min(side-1,Math.floor((x+r)/size)),j1=Math.min(side-1,Math.floor((z+r)/size));
      for(let j=Math.max(0,Math.floor((z-r)/size));j<=j1;j++){
        const dz=Math.max(0,Math.abs(z-size*(j+.5))-size*.5);
        for(let i=Math.max(0,Math.floor((x-r)/size));i<=i1;i++){
          const dx=Math.max(0,Math.abs(x-size*(i+.5))-size*.5);
          if(dx*dx+dz*dz<=r*r)cells[j*side+i].push(p);
        }
      }
    }
    return grid;
  }
  grid.at=at;
  return focus;
}

// Pack four cells per row, two texels per record. Store XZ relative to the cell,
// with fixed-point steps of 1/1024 m. Y uses 1/256 m from a -16 m datum.
// This works with WebGL 1 RGBA8, even without floating point textures.
export function packLampGrid(grid,buffer=new Uint8Array(row*height*4)){
  const floats=buffer instanceof Float32Array;
  buffer.fill(0);
  for(let cell=0;cell<side*side;cell++){
    const cx=grid.x+(cell%side+.5)*size,cz=grid.z+(Math.floor(cell/side)+.5)*size;
    const list=grid.cells[cell];
    for(let i=0;i<Math.min(list.length,slots);i++){
      const p=list[i],at=(floats?4:8)*(slots*cell+i);
      const x=Math.round((p.x-cx)*1024)+32768,z=Math.round((p.z-cz)*1024)+32768;
      const y=clamp(Math.round((p.y+16)*256),0,65535);
      if(floats){
        buffer[at]=x/1024-32;buffer[at+1]=y/256-16;buffer[at+2]=z/1024-32;
        buffer[at+3]=(i+1===list.length?-1:1)*(p.family||1);
        continue;
      }
      buffer[at]=x>>8;buffer[at+1]=y>>8;buffer[at+2]=z>>8;buffer[at+3]=p.family||1;
      buffer[at+4]=x;buffer[at+5]=y;buffer[at+6]=z;
      buffer[at+7]=i+1===list.length?0:255;
    }
  }
  return buffer;
}

export function bindDistrict(gl,u,pass){
  gl.uniform1i(u.uLamps,7);
  const grid=pass.district;
  gl.uniform3f(u.uDistrict,grid?.x||0,grid?.z||0,grid?pass.streetPower:0);
}

export function lampProgram(gl,frag){
  return gl.getExtension('OES_texture_float')?'#define FLOAT_LAMPS\n'+frag:frag;
}

export function streetLighting(gl,roadside){
  const floats=gl.getExtension('OES_texture_float');
  const width=floats?row/2:row,type=floats?gl.FLOAT:gl.UNSIGNED_BYTE;
  const texture=gl.createTexture(),buffer=new (floats?Float32Array:Uint8Array)(width*height*4);
  let version=0;
  gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,type,null);
  function set(u,cam,strength){
    gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(u.uLamps,7);
    if(strength<=0||!roadside?.lighting){gl.uniform3f(u.uDistrict,0,0,0);return}
    const grid=roadside.lighting(cam.x,cam.z);
    if(version!==grid.version){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,type,packLampGrid(grid,buffer));
      version=grid.version;
    }
    gl.uniform3f(u.uDistrict,grid.x,grid.z,strength);
    return grid;
  }
  return {set,dispose(){gl.deleteTexture(texture)}};
}

export const lampShader=`
uniform highp sampler2D uLamps;
uniform vec3 uDistrict;
vec3 localLights(vec3 p,vec3 n,vec3 ray,vec3 albedo,float dist,float film,float gloss){
  vec2 coord=(p.xz-uDistrict.xy)/${size}.;
  vec2 cell=floor(coord);
  float u=mod(cell.x,4.)*.25;
  float v=(floor(cell.x*.25)+${side/4}.*cell.y+.5)/${height}.;
  vec2 local=p.xz-(floor(p.xz/${size}.)+.5)*${size}.;
  vec3 diffuse=vec3(0.),spec=vec3(0.);
  vec3 mirror=reflect(ray,n);
  vec2 crossway=vec2(ray.z,-ray.x);
  for(int i=0;i<${slots};i++){
    #ifdef FLOAT_LAMPS
    vec2 uv=vec2(u+(2.*float(i)+1.)/${row}.,v);
    vec4 value=texture2D(uLamps,uv);
    float kind=abs(value.a);
    if(kind<.5)break;
    vec3 d=value.xyz;
    bool last=value.a<0.;
    #else
    vec2 uv=vec2(u+(2.*float(i)+.5)/${row}.,v);
    vec4 hi=floor(texture2D(uLamps,uv)*255.+.5);
    float kind=hi.a;
    if(kind<.5)break;
    vec4 lo=floor(texture2D(uLamps,uv+vec2(1./${row}.,0.))*255.+.5);
    vec3 d=(hi.rgb+lo.rgb/256.)*vec3(.25,1.,.25)-vec3(32.,16.,32.);
    bool last=lo.a<.5;
    #endif
    d.xz-=local;d.y-=p.y;
    if(d.y<=0.||d.y>=16.){if(last)break;continue;}
    bool canopy=kind==3.;
    bool beach=kind==2.;
    vec3 tint=canopy?vec3(.83,.963,1.):(beach?vec3(1.,.697,.382):
              (kind==1.?vec3(1.,.812,.582):vec3(1.,.899,.744)));
    if(kind==5.)tint=vec3(1.,.704,.365);
    if(kind==6.)tint=vec3(.312,1.,.745);
    if(kind==7.)tint=vec3(1.,.862,.679);
    if(kind==8.)tint=vec3(1.,.738,.472);
    float radius=canopy?clamp(d.y*.84+1.37,1.,4.):clamp(1.53*d.y+2.56,1.,23.);
    if(kind>4.5)radius=min(radius,kind==7.?5.:(kind==8.?3.:8.));
    float width=max(0.,1.-dot(d.xz,d.xz)/(radius*radius));
    if(width<=0.){if(last)break;continue;}
    float down=canopy?smoothstep(0.,.6,d.y)*(1.-smoothstep(2.35,3.35,d.y)):
                       smoothstep(0.,2.97,d.y)*(1.-smoothstep(13.,16.,d.y));
    if(kind>4.5){
      down=smoothstep(0.,1.15,d.y)*(1.-smoothstep(4.5,5.3,d.y));
      down*=kind==7.?.324:(kind==6.?.59:.64);
      if(kind==8.)down*=1.-smoothstep(1.99,2.22,d.y);
    }
    vec3 toLight=d*inversesqrt(.001+dot(d,d));
    float wrap=.36+.64*max(0.,dot(n,toLight));
    float direct=down*width*width;
    diffuse+=tint*(direct*wrap*(canopy?.88:(beach?1.15:1.)));
    if(film>0.||gloss>0.){
      vec3 error=mirror-toLight;
      float across=dot(error.xz,crossway);
      float lobe=1./(1.+dot(error,error)*21.+across*across*245.);
      float specular=1./(1.+dot(error,error)*91.);
      spec+=tint*down*(film*lobe*lobe*sqrt(width)*.58+.54*gloss*specular*specular*width);
    }
    if(last)break;
  }
  float fade=1.-smoothstep(114.,158.,dist);
  return (min(diffuse,vec3(1.38))*(.147+.47*albedo)+spec)*uDistrict.z*fade;
}
`;

const ice=[1,.925,.756],honey=[1,.716,.384],core=[1,.984,.829];
export function lampGlows(grid,cam,right,up,power,emit){
  if(!grid||power<.025)return;
  for(const p of grid.lights){
    if(p.family!==2&&p.family!==4)continue;
    const distance=Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z);
    const angle=clamp((p.y-cam.y+.5)*.42,0,1);
    const intensity=angle*power*clamp((155-distance)*.02,0,1)*clamp((distance-1.2)*.45,0,1);
    if(intensity<=.018)continue;
    const beach=p.family===2;
    const glow=(r,color,a)=>emit(p.x,p.y-.054,p.z,
      r*right[0],r*right[1],r*right[2],r*up[0],r*up[1],r*up[2],color,a*intensity,2);
    glow(.71+distance*.019,beach?honey:ice,.158);
    glow(.22+distance*.0065,beach?honey:ice,.37);
    glow(.094+distance*.0038,core,.67);
  }
}
