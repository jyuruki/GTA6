import {vehicleShape,shapedContact,shapedTouches,contactPoint} from './vehicle-hull.js';
// Positions and velocities are in metres and seconds. Heading zero points north (-z).
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const epsilon = 1e-7;
const halfSize = {
  sport:[1.00,2.22], coupe:[.94,2.19], sedan:[.96,2.25], taxi:[.96,2.25],
  suv:[1.02,2.26], van:[1.03,2.49], police:[.97,2.28],
  boat:[1.00,2.40], seaplane:[4.60,3.70]
};

function rect(x,z,w,d,a=0) {
  return {x,z,w,d,c:Math.cos(a),s:Math.sin(a)};
}
function hull(v,a=v.a||0) {
  const [w,d]=halfSize[v.style]||halfSize.sedan;
  const body=rect(v.x,v.z,w,d,a);
  body.shape=vehicleShape(v,w,d,a);
  return body;
}
function projection(b,x,z) {
  return b.w*Math.abs(x*b.c+z*b.s)+b.d*Math.abs(x*b.s-z*b.c);
}

// Entry and exit times on both pairs of face normals give a continuous
// rectangle-vs-rectangle sweep, including thin rails and moving contacts.
function rectangleContact(m,b,dx,dz) {
  let enter=-Infinity, leave=Infinity, nx=0, nz=0, depth=Infinity, px=0, pz=0;
  const sx=m.x-b.x, sz=m.z-b.z;
  for(const [x,z] of [[m.c,m.s],[m.s,-m.c],[b.c,b.s],[b.s,-b.c]]){
    const center=sx*x+sz*z, radius=projection(m,x,z)+projection(b,x,z);
    const vel=dx*x+dz*z, overlap=radius-Math.abs(center);
    if(overlap<depth){depth=overlap;const sign=center===0?(vel>0?-1:1):Math.sign(center);px=sign*x;pz=sign*z;}
    if(Math.abs(vel)<epsilon){if(overlap<0)return null;continue}
    const t1=(-radius-center)/vel,t2=(radius-center)/vel,t=Math.min(t1,t2);
    if(t>enter){enter=t;nx=vel>0?-x:x;nz=vel>0?-z:z}
    leave=Math.min(leave,Math.max(t1,t2));
    if(leave<enter-epsilon)return null;
  }
  if(depth>epsilon)return {t:0,nx:px,nz:pz,depth,obstacle:b};
  if(enter<-epsilon||enter>1+epsilon||leave<-epsilon||dx*nx+dz*nz>=-epsilon)return null;
  return {t:Math.max(0,enter),nx,nz,depth:0,obstacle:b};
}

// In car coordinates a circular bollard sweeps against a rounded rectangle.
// Straight sides and the four exact quarter-circles meet without square corner snags.
function roundContact(m,b,dx,dz){
  const rx=b.x-m.x,rz=b.z-m.z,x=rx*m.c+rz*m.s,z=rx*m.s-rz*m.c;
  const u=-dx*m.c-dz*m.s,v=-dx*m.s+dz*m.c;
  let t=Infinity,ax=0,az=0,depth=0;
  const ex=x-clamp(x,-m.w,m.w),ez=z-clamp(z,-m.d,m.d),ds=Math.hypot(ex,ez);
  if(ds<b.r-epsilon){
    depth=b.r-ds;t=0;
    if(ds>epsilon){ax=ex/ds;az=ez/ds}
    else if(m.w-Math.abs(x)<m.d-Math.abs(z)){ax=Math.sign(x)||1;depth+=m.w-Math.abs(x)}
    else{az=Math.sign(z)||1;depth+=m.d-Math.abs(z)}
  }else{
    for(const sign of [-1,1]){
      if(sign*u<-epsilon){const tt=(sign*(m.w+b.r)-x)/u;if(tt>=-epsilon&&tt<=1&&tt<t&&Math.abs(z+v*tt)<=m.d){t=Math.max(0,tt);ax=sign;az=0}}
      if(sign*v<-epsilon){const tt=(sign*(m.d+b.r)-z)/v;if(tt>=-epsilon&&tt<=1&&tt<t&&Math.abs(x+u*tt)<=m.w){t=Math.max(0,tt);ax=0;az=sign}}
    }
    const speed2=u*u+v*v;
    if(speed2>epsilon)for(const sx of [-1,1])for(const sz of [-1,1]){
      const cx=x-sx*m.w,cz=z-sz*m.d,B=cx*u+cz*v,C=cx*cx+cz*cz-b.r*b.r,disc=B*B-speed2*C;
      if(disc<0||B>=0)continue;
      const tt=(-B-Math.sqrt(disc))/speed2;
      if(tt<-epsilon||tt>1||tt>=t)continue;
      const hx=cx+u*tt,hz=cz+v*tt;
      if(hx*sx<0||hz*sz<0)continue;
      ax=hx/b.r;az=hz/b.r;t=Math.max(0,tt);
    }
  }
  return t===Infinity?null:{t,nx:-(ax*m.c+az*m.s),nz:-(ax*m.s-az*m.c),depth,obstacle:b};
}

function contact(body,obstacle,dx,dz){
  if(body.shape||obstacle.shape)return shapedContact(body,obstacle,dx,dz);
  return obstacle.r?roundContact(body,obstacle,dx,dz):rectangleContact(body,obstacle,dx,dz);
}
const circleTouches=(x,z,r,b)=>{
  const dx=x-b.x,dz=z-b.z;
  if(b.shape)return shapedTouches(b,x,z,r);
  if(b.r)return dx*dx+dz*dz<(r+b.r)**2;
  const ex=Math.max(Math.abs(dx*b.c+dz*b.s)-b.w,0),ez=Math.max(Math.abs(dx*b.s-dz*b.c)-b.d,0);
  return ex*ex+ez*ez<r*r;
};

export function createCollisionWorld(world){
  const cells=new Map(),cell=24,{bounds}=world;
  // A coach follows its published path. Use a moving oriented box in the
  // normal sweep, without adding a duplicate driveable car to the fleet.
  const coaches=new Map();
  function setCoaches(nearby){
    for(const [id,c] of coaches)c.seen=false;
    for(const v of nearby){
      const key=v.id+'/'+v.start;
      let box=coaches.get(key);
      if(!box){
        box=v.shuttle?rect(v.x,v.z,1.072,3.178,v.a):rect(v.x,v.z,1.23,4.73,v.a);
        coaches.set(key,box);
      }
      box.x=v.x;box.z=v.z;box.c=Math.cos(v.a);box.s=Math.sin(v.a);
      box.seen=true;box.service=v;
    }
    for(const [id,c] of coaches)if(!c.seen)coaches.delete(id);
  }
  function coachAt(p,r){
    for(const c of coaches.values())if(circleTouches(p.x,p.z,r,c))return true;
    return false;
  }
  function addStatic(raw){
    const b=raw.r?{x:raw.x,z:raw.z,r:raw.r}:rect(raw.x,raw.z,raw.w/2,raw.d/2,raw.a||0);
    if(raw.prop)b.prop=raw.prop;
    b.h=raw.h;b.baseY=Number.isFinite(raw.baseY)?raw.baseY:world.heightAt?.(raw.x,raw.z)||0;
    const w=b.r||projection(b,1,0),d=b.r||projection(b,0,1);
    for(let i=Math.floor((b.x-w)/cell);i<=Math.floor((b.x+w)/cell);i++)for(let j=Math.floor((b.z-d)/cell);j<=Math.floor((b.z+d)/cell);j++){
      const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(b);
    }
  }
  for(const raw of [...world.blocks,...(world.solids||[])])addStatic(raw);
  function each(x0,z0,x1,z1,callback){
    for(let i=Math.floor(x0/cell);i<=Math.floor(x1/cell);i++)for(let j=Math.floor(z0/cell);j<=Math.floor(z1/cell);j++){
      for(const b of cells.get(i+','+j)||[])if(!b.prop?.loose&&callback(b))return true;
    }
    return world.visitScenerySolids?.(x0,z0,x1,z1,callback)||false;
  }
  const hit=(p,r)=>each(p.x-r,p.z-r,p.x+r,p.z+r,b=>circleTouches(p.x,p.z,r,b));
  const hitAtHeight=(p,r,y)=>each(p.x-r,p.z-r,p.x+r,p.z+r,b=>
    (!Number.isFinite(b.h)||y>=(b.baseY||0)-r&&y<=(b.baseY||0)+b.h+r)&&circleTouches(p.x,p.z,r,b));
  function nearby(v,dx,dz,vehicles,ignore,moveLoose=false){
    const pad=Math.hypot(...(halfSize[v.style]||halfSize.sedan))+.25;
    const x0=v.x+Math.min(0,dx)-pad,x1=v.x+Math.max(0,dx)+pad;
    const z0=v.z+Math.min(0,dz)-pad,z1=v.z+Math.max(0,dz)+pad;
    const out=new Set(),alt=v.style==='seaplane'?v.y||0:0;
    each(x0,z0,x1,z1,b=>{if(alt<=1.7||Number.isFinite(b.h)&&(b.baseY||0)+b.h+.2>=alt)out.add(b)});
    if(moveLoose&&alt<=1.7)world.roadProps?.nearby(x0,z0,x1,z1,b=>out.add(b.collider));
    if(alt<3.4&&coaches.size)for(const box of coaches.values()){
      if(box.x>=x0-5&&box.x<=x1+5&&box.z>=z0-5&&box.z<=z1+5)out.add(box);
    }
    for(const other of vehicles){
      if(other===v||other===ignore||other.x<x0-6||other.x>x1+6||other.z<z0-6||other.z>z1+6)continue;
      if(other.style==='seaplane'||v.style==='seaplane'){
        const otherY=other.style==='seaplane'?other.y||0:world.heightAt?.(other.x,other.z)||0;
        const actorY=v.style==='seaplane'?alt:world.heightAt?.(v.x,v.z)||0;
        if(Math.abs(otherY-actorY)>2.5)continue;
      }
      const o=hull(other);o.actor=other;out.add(o);
    }
    return out;
  }
  function probe(body,medium){
    const {x,z,w,d,c,s}=body;
    const samples=body.shape?body.shape.probes:[[ -c*w+s*d,-s*w-c*d],[c*w+s*d,s*w-c*d],[-c*w-s*d,-s*w+c*d],[c*w-s*d,s*w+c*d]];
    for(let i=-1;i<samples.length;i++){
      const px=i<0?x:x+samples[i][0],pz=i<0?z:z+samples[i][1];
      if(px<bounds.minX||px>bounds.maxX||pz<bounds.minZ||pz>bounds.maxZ)return {x:px,z:pz,edge:true};
      if(medium&&((world.ground(px,pz)==='water')!==(medium==='water')))return {x:px,z:pz};
    }
    return null;
  }
  function surfaceContact(body,dx,dz,medium){
    // Sample the swept tyre/bumper positions as well as the destination. Bracket
    // and bisect the first shoreline crossing to stop at a consistent distance.
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.55));
    const at=t=>probe({...body,x:body.x+t*dx,z:body.z+t*dz},medium);
    let previousBad;
    for(let i=1;i<=steps;i++){
      const t=i/steps, bad=at(t);if(!bad)continue;
      let lo=(i-1)/steps,hi=t;
      if(previousBad===undefined)previousBad=at(lo);
      if(previousBad){ // Existing saves can start with a bumper beyond the coastline.
        const movingOut=(dx*(previousBad.x-body.x)+dz*(previousBad.z-body.z))<0;
        if(movingOut)continue;
      }
      for(let j=0;j<10;j++){const mid=(lo+hi)/2;if(at(mid))hi=mid;else lo=mid;}
      const p=at(hi)||bad;
      const good=(x,z)=>x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ&&(!medium||((world.ground(x,z)==='water')===(medium==='water')));
      let nx=Number(good(p.x+.4,p.z))-Number(good(p.x-.4,p.z));
      let nz=Number(good(p.x,p.z+.4))-Number(good(p.x,p.z-.4));
      let mag=Math.hypot(nx,nz);
      if(mag<.1||nx*dx+nz*dz>=0){mag=Math.hypot(dx,dz)||1;nx=-dx;nz=-dz}
      return {t:lo,nx:nx/mag,nz:nz/mag,depth:0,obstacle:null,surface:true,point:{x:p.x,z:p.z}};
    }
    return null;
  }
  function move(v,desiredAngle,dx,dz,vehicles=[],medium='land',ignore=null){
    const obstacles=nearby(v,dx,dz,vehicles,ignore,!!(dx||dz));
    const initial=hull(v),yaw=Math.atan2(Math.sin(desiredAngle-v.a),Math.cos(desiredAngle-v.a));
    const base=new Map();for(const b of obstacles){const h=contact(initial,b,0,0);if(h?.depth)base.set(b,h.depth)}
    if(Math.abs(yaw)>.00001){
      const startsBad=probe(initial,medium);let fraction=0;
      const rotatedOK=k=>{const r=hull(v,v.a+yaw*k);
        if(!startsBad&&probe(r,medium))return false;
        for(const b of obstacles)if(!b.loose&&(contact(r,b,0,0)?.depth||0)>(base.get(b)||0)+.0001)return false;
        return true};
      const steps=Math.max(1,Math.ceil(Math.abs(yaw)/.045));
      for(let i=1;i<=steps;i++){const t=i/steps;if(rotatedOK(t)){fraction=t;continue}
        let lo=fraction,hi=t;for(let j=0;j<7;j++){const mid=(lo+hi)/2;if(rotatedOK(mid))lo=mid;else hi=mid}fraction=lo;break}
      v.a+=yaw*fraction;
    }
    const body=hull(v),contacts=[];
    for(let pass=0;pass<4;pass++){
      let first=null;
      for(const b of obstacles){const h=contact(body,b,dx,dz);if(!h)continue;
        if(!first||h.t<first.t||h.t===first.t&&h.depth>first.depth)first=h}
      if(Math.abs(dx)+Math.abs(dz)>.000001){
        const h=surfaceContact(body,dx,dz,medium);
        if(h&&(!first||h.t<first.t))first=h;
      }
      if(!first){body.x+=dx;body.z+=dz;break}
      if(first.obstacle?.prop&&world.roadProps.strike(first.obstacle,v,dx,dz,first)){
        // Continue the same sweep through the released mount. Other obstacles
        // immediately behind the prop must still stop the vehicle.
        obstacles.delete(first.obstacle);pass--;continue;
      }
      const {t,nx,nz,depth}=first;
      if(!first.point)first.point=contactPoint(body,first.obstacle,dx,dz,first);
      body.x+=dx*t+nx*(depth+.0015);body.z+=dz*t+nz*(depth+.0015);
      dx*=1-t;dz*=1-t;
      const normalSpeed=Math.min(0,dx*nx+dz*nz);dx-=normalSpeed*nx;dz-=normalSpeed*nz;
      contacts.push(first);
      if(!depth&&Math.abs(dx)+Math.abs(dz)<.000001)break;
    }
    v.x=body.x;v.z=body.z;
    return contacts;
  }
  function canPlace(v,vehicles=[],medium='land',ignore=null){
    const body=hull(v);
    if(probe(body,medium))return false;
    for(const b of nearby(v,0,0,vehicles,ignore))if(contact(body,b,0,0)?.depth)return false;
    return true;
  }
  function touchesVehicle(p,r,v){
    // A pedestrian can walk below the floatplane's high-mounted wings.
    const b=v.style==='seaplane'?rect(v.x,v.z,.78,3.65,v.a):hull(v);
    return circleTouches(p.x,p.z,r,b);
  }
  return {hit,hitAtHeight,move,canPlace,touchesVehicle,addStatic,setCoaches,coachAt};
}
