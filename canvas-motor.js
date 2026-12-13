import {textureLevel} from './room-filter.js';
import {streetReflection} from './street-reflection.js';
import {reflectionSubject} from './motor-polish.js';
import {glassMaterial} from './vehicle-cabin.js';

const width=512,height=128,tau=Math.PI*2;
const pack=(r,g,b)=>0xff000000|Math.min(255,r)|Math.min(255,g)<<8|Math.min(255,b)<<16;
const mask=0xff00ff;

// The software renderer can light an entire angular row at once. Build
// only the mip levels the current view actually uses.
function ink(map,light,cloud,image){
  const {horizon,zenith,dusk}=light;
  const sky=light.light*(1-.37*cloud),source=map.data,colors=image.pixels;
  const strength=[(.21+.9*sky)*(1+.1*dusk),(.24+.85*sky)*(1-.073*dusk),(.296+.80*sky)*(1-.187*dusk)];
  for(let j=0;j<height;j++){
    const h=(j+.5-24)/102,t=Math.pow(Math.max(0,h),.54),k=Math.min(1,Math.max(0,(h+.19)/.21));
    const ground=(.45+.74*sky)*Math.max(28,81+103*h);
    const r=ground*(1-k)+k*(horizon[0]*(1-t)+zenith[0]*t);
    const g=ground*(1-k)+k*(horizon[1]*(1-t)+zenith[1]*t);
    const b=ground*(1-k)+k*(horizon[2]*(1-t)+zenith[2]*t);
    const backdrop=pack(r,g,b);
    for(let x=0,n=j*width;x<width;x++,n++){
      const p=n*4;
      if(j<7||!source[p+3]){colors[n]=backdrop;continue}
      const lamp=source[p]>229&&source[p+2]<142?1-sky:0;
      colors[n]=pack(source[p]*strength[0]+lamp*206,source[p+1]*strength[1]+lamp*129,source[p+2]*strength[2]+lamp*57);
    }
  }
  image.levels=null;
}

function sample(tex,u,v){
  const {w,h,pixels}=tex;
  const x=w*u-.5,y=Math.min(h-1,Math.max(0,v*h-.5)),i=Math.floor(x),j=Math.floor(y);
  const left=i&(w-1),right=(i+1)&(w-1),lo=w*j,hi=Math.min(h-1,j+1)*w;
  const a=pixels[lo+left],b=pixels[lo+right],c=pixels[hi+left],d=pixels[hi+right];
  if(a===b&&a===c&&a===d)return a;
  const p=((x-i)*16+.5)|0,q=((y-j)*16+.5)|0;
  const w3=p*q,w2=q*16-w3,w1=p*16-w3,w0=256-w3-w2-w1;
  const rb=(a&mask)*w0+(b&mask)*w1+(c&mask)*w2+(d&mask)*w3;
  const green=(a&0xff00)*w0+(b&0xff00)*w1+(c&0xff00)*w2+(d&0xff00)*w3;
  return (rb>>>8&mask)|(green>>>8&0xff00);
}

// Combine suspension travel, road slope and yaw once per chassis. The
// door hinge is in the original body frame, ahead of this rotation.
export function panelFrame(a,bank,pitch,camber,rake){
  const c=Math.cos(a),s=Math.sin(a);
  const cb=Math.cos(bank),sb=Math.sin(bank),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const bc=Math.cos(camber),bs=Math.sin(camber),pc=Math.cos(rake),ps=Math.sin(rake);
  const basis=[];
  for(let i=0;i<3;i++){
    let u=+(i===0),h=+(i===1),z=+(i===2);
    [u,h]=[cb*u+sb*h,-sb*u+cb*h];
    [h,z]=[cp*h-sp*z,sp*h+cp*z];
    [u,h]=[bc*u+bs*h,-bs*u+bc*h];
    [h,z]=[pc*h-ps*z,ps*h+pc*z];
    basis.push(u*c-z*s,h,u*s+z*c);
  }
  return basis;
}
function projection(map,eye,point,normal,turn,basis,sun){
  let [nx,ny,nz]=normal;
  if(turn){
    const c=Math.cos(turn),s=Math.sin(turn),t=c*nx-s*nz;
    nz=s*nx+c*nz;nx=t;
  }
  const a=nx*basis[0]+ny*basis[3]+nz*basis[6];
  const b=nx*basis[2]+ny*basis[5]+nz*basis[8];
  ny=nx*basis[1]+ny*basis[4]+nz*basis[7];
  const x=point[0]-eye[0],y=point[1]-eye[1],z=point[2]-eye[2];
  const norm=1/Math.max(.001,Math.sqrt(x*x+y*y+z*z));
  const incidence=(a*x+b*z+ny*y)*norm;
  const U=x*norm-2*incidence*a,V=y*norm-2*incidence*ny,W=z*norm-2*incidence*b;
  const distance=Math.max(0,U*sun[0]+V*sun[1]+W*sun[2]);
  const i=Math.floor((Math.atan2(W,U)/tau+.5)*width)&511;
  const u1=Math.min(1,Math.max(0,(V-.014)*7.14)),u2=Math.min(1,Math.max(0,(V-.14)*3.1));
  const range=(map.data[i*4]*(1-u1)+map.data[i*4+1]*u1)*(1-u2)+map.data[i*4+2]*u2;
  const gain=Math.min(.206,Math.max(.008,range/(3.71*255)));
  const u=U+(point[0]-map.x)*gain,v=V+(point[1]-map.y)*gain,w=W+(point[2]-map.z)*gain;
  const h=v/Math.sqrt(u*u+v*v+w*w+.000001);
  return [Math.atan2(w,u)/tau+.5,.1875+.796875*h,Math.abs(incidence),distance];
}

function surface(map,sky,eye,sun,body,points,xy,depth,glass,light){
  const {face,rotation,basis,weight}=body;
  const a=projection(map,eye,points[0],face.n,rotation,basis,sun);
  const b=projection(map,eye,points[1],face.n1,rotation,basis,sun);
  const c=projection(map,eye,points[2],face.n2,rotation,basis,sun);
  // Unwrap the rear seam before perspective interpolation. Otherwise one
  // narrow panel could contain a complete 360 degree sweep of the road.
  b[0]-=Math.round(b[0]-a[0]);c[0]-=Math.round(c[0]-a[0]);
  const x0=xy[0],y0=xy[1],ax=xy[2]-x0,ay=xy[3]-y0,bx=xy[4]-x0,by=xy[5]-y0;
  const det=ax*by-ay*bx;
  function gradient(k){
    const p=a[k]*depth[0],q=b[k]*depth[1]-p,r=c[k]*depth[2]-p;
    return [p,(q*by-ay*r)/det,(ax*r-bx*q)/det];
  }
  const [u,ux,uy]=gradient(0),[v,vx,vy]=gradient(1);
  const d=3/(depth[0]+depth[1]+depth[2]);
  // Perspective division contributes its own derivative. Ignoring it
  // makes the chosen mip change at the longitude seam of the panorama.
  const p=depth[1]-depth[0],q=depth[2]-depth[0];
  const dx=(p*by-ay*q)/det,dy=(ax*q-bx*p)/det;
  const avgU=(u+(ux*(ax+bx)+uy*(ay+by))/3)*d;
  const avgV=(v+(vx*(ax+bx)+vy*(ay+by))/3)*d;
  const size=d*Math.max(Math.abs((ux-avgU*dx)*width),Math.abs((uy-avgU*dy)*width),
    Math.abs((vx-avgV*dx)*height),Math.abs((vy-avgV*dy)*height));
  const level=Math.min(5,Math.max(0,Math.round(Math.log2(Math.max(sky.movement,size)))));
  const atlas=level?textureLevel(sky,level):sky;
  const normal=Math.min(1,(a[2]+b[2]+c[2])/3),edge=1-normal;
  const coating=glass?.679+.224*edge:.20+.49*edge**4;
  const amount=coating*weight;
  const shade=1-weight+weight*(glass?.228:(.69+.30*normal)*(1-.45*coating));
  const luster=weight*light*(glass?51:136)*Math.max(0,((a[3]+b[3]+c[3])/3-.914)/.086)**3;
  return (x,y,inv,base)=>{
    x-=x0;y-=y0;
    const a=sample(atlas,(u+ux*x+uy*y)/inv,(v+vx*x+vy*y)/inv);
    return pack((base&255)*shade+(a&255)*amount+luster,
      (base>>>8&255)*shade+(a>>>8&255)*amount+.89*luster,
      (base>>>16&255)*shade+(a>>>16&255)*amount+.74*luster);
  };
}

export function canvasMotor(world,stage,stream,heightAt){
  let map,sky,last,eye,sun,light,cx=NaN,cz=NaN;
  function prepare(vehicles,cam,lighting,cloud,bin){
    const car=reflectionSubject(vehicles,cam);
    if(!car)return false;
    if(!map){
      const base=[];
      for(const cell of stage.tiles.values())if(cell.buildings)base.push(...cell.buildings);
      map=streetReflection(world,base);
      sky={w:width,h:height,pixels:new Uint32Array(width*height)};
    }
    const travel=Math.hypot(cx-car.x,cz-car.z);
    // A moving skyline crosses many angular texels between samples.
    // Use a wider footprint on the move, keeping the same exposure.
    // A teleport starts a fresh view and has no usable prior motion.
    sky.movement=travel<4?Math.min(28,1.21+travel*24):1;
    cx=car.x;cz=car.z;
    const moved=map.collect(car.x,heightAt(car.x,car.z)+1.016+(car.y||0),car.z,stream);
    if(moved||last!==bin){ink(map,lighting,cloud,sky);last=bin}
    eye=cam;sun=lighting.sun;light=lighting.light*(1-cloud*.74);
    return true;
  }
  function paint(body,points,xy,depth){
    return surface(map,sky,eye,sun,body,points,xy,depth,glassMaterial(body.face.mat),light);
  }
  return {prepare,paint};
}
