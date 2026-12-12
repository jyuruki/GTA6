import assert from 'node:assert/strict';
import test from 'node:test';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';
import {motorCatalog,roadSpec} from '../motor-catalog.js';
import {driverCamera,seatedActors,visibleFromSeat} from '../vehicle-cabin.js';
import {studioMesh} from '../studio-mesh.js';
import {gripSocket,steeringTarget} from '../driving-pose.js';
import {jointIndex} from '../actor-skin.js';
import library from '../studio-motors.js';

const up=.934583,rake=.355745,tau=Math.PI*2;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const road={heightAt:()=>0};
const bodies=[...motorCatalog.map(v=>({model:v.name,style:v.style})),{style:'van',livery:'ambulance'}];
const shells=new Map(bodies.map(v=>[roadSpec(v).shell,v]));

function* drivers(){
  for(const [shell,body] of shells)for(const crewLead of ['Lucia','Jason']){
    const car={...body,x:0,z:0,a:0,occupied:true,crewLead};
    const [actor]=seatedActors(car,[0,10,0],{height:0},0,3,true);
    yield {actor,car,shell,mesh:actorGeometry(actor,true),label:shell+' '+crewLead};
  }
}

// Undo the steering rake to recover the 56 sections of the actual rim,
// including the raised grip pads. Triangulate in the same order as WebGL.
const groups=new Map();
function ring(shell){
  const [name]=library[shell].meta.mounts[0];
  if(!groups.has(name)){
    const p=studioMesh(library[name])[0];
    const vertices=p.vertices.map(([x,y,z])=>[x,up*y-rake*z,rake*y+up*z]);
    const slices=Array.from({length:56},(_,j)=>{
      const polys=p.faces.slice(j*10,j*10+10);
      return polys.flatMap(({ids})=>{
        assert.equal(ids.length,4);
        const [a,b,c,d]=ids.map(i=>vertices[i]);
        return [[a,b,c],[a,c,d]];
      });
    });
    groups.set(name,slices);
  }
  return groups.get(name);
}

// Cast out from inside the tube to the hand. A hit beyond the hand
// indicates a penetration. This is a radial gap, not a signed distance field.
function gap(rim,x,y,z){
  const slice=Math.floor(Math.atan2(y,x)*rim.length/tau+rim.length)%rim.length;
  const scale=.17/Math.hypot(x,y),ox=x*scale,oy=y*scale;
  const dx=x-ox,dy=y-oy,dz=z;
  for(let side=0;side<3;side++){
    const index=slice+(side===0?0:side===1?-1:1);
    const slab=rim[(index+rim.length)%rim.length];
    for(const [a,b,c] of slab){
      const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
      const r=c[0]-a[0],s=c[1]-a[1],m=c[2]-a[2];
      const i=dy*m-dz*s,j=dz*r-dx*m,k=dx*s-dy*r;
      const inv=1/(u*i+v*j+w*k);
      const X=ox-a[0],Y=oy-a[1],Z=-a[2];
      const alpha=(X*i+Y*j+Z*k)*inv;
      if(alpha<0||alpha>1)continue;
      const P=Y*w-Z*v,Q=Z*u-X*w,R=X*v-Y*u;
      const beta=(dx*P+dy*Q+dz*R)*inv;
      if(beta<0||alpha+beta>1)continue;
      const t=(r*P+s*Q+m*R)*inv;
      if(t>0)return Math.hypot(dx,dy,dz)*(1-t);
    }
  }
  throw Error('Missing rim');
}

test('thumb and finger arcs follow the actual rim across all steering positions',()=>{
  assert.equal(shells.size,20);
  for(const {mesh,actor,shell,label} of drivers()){
    const shape=ring(shell);
    const digits=[0,1].map(j=>mesh.vertices.filter(v=>[39+j,41+j,45+j].includes(v[3])));
    for(let k=-8;k<=8;k++){
      actor.steer=k/8;
      const motion=actorMovement(actor,3.2+actor.steer,mesh);
      const a=.75*actor.steer,c=Math.cos(a),s=Math.sin(a);
      for(let side=0;side<2;side++){
        let best=Infinity,thumb=Infinity,fingers=Infinity;
        for(const v of digits[side]){
          const [x,y,z]=articulatePoint(v,motion);
          const h=(y-actor.rim.y)*up-(z-actor.rim.z)*rake;
          const d=(y-actor.rim.y)*rake+(z-actor.rim.z)*up;
          const offset=gap(shape,x*c-h*s,x*s+h*c,d);
          if(v[3]===45+side)thumb=Math.min(thumb,offset);
          if(v[3]===41+side)fingers=Math.min(fingers,offset);
          best=Math.min(best,offset);
        }
        const note=label+' turn '+actor.steer+' hand '+side+' gaps '+[best,thumb,fingers];
        assert(best>=0&&best<.0025&&thumb<.005&&fingers<.005,note);
      }
    }
  }
  assert.equal(groups.size,4);
});

test('links stay joined, knuckles move continuously and the digital speed stays clear',()=>{
  for(const {actor,car,shell,mesh,label} of drivers()){
    const eye=driverCamera(car,road,{});
    const [,cx,cy,cz]=library[shell].meta.mounts[2];
    const arm=mesh.vertices.filter(v=>visibleFromSeat(v[3])&&v[0]>0);
    const j=mesh.pivots;
    let previous=null;
    for(let k=-32;k<=32;k++){
      actor.steer=k/32;
      const motion=actorMovement(actor,3.2+actor.steer,mesh);
      const point=(p,id)=>articulatePoint([...p,id],motion);
      for(const side of [0,1]){
        const s=side*2-1,upper=12+side,lower=16+side,palm=39+side;
        const shoulder=point(j[upper],33),elbow=point(j[lower],lower),wrist=point(j[palm],palm);
        assert(Math.abs(distance(shoulder,elbow)-distance(j[upper],j[lower]))<1e-6,label);
        assert(Math.abs(distance(elbow,wrist)-distance(j[lower],j[palm]))<1e-6,label);
        assert(distance(wrist,point(j[palm],lower))<1e-6,label);
        assert(distance(point(gripSocket(mesh,s),palm),steeringTarget(actor,s))<1e-6,label);
        if(previous)for(const joint of [upper,lower,palm,41+side,45+side]){
          const offset=16*jointIndex[joint];
          let trace=0;
          for(let r=0;r<3;r++)for(let c=0;c<3;c++){
            const i=offset+4*c+r;
            trace+=motion.matrices[i]*previous[i];
          }
          assert((trace-1)*.5>Math.cos(.095),label+' at '+actor.steer+' joint '+joint);
        }
      }
      previous=motion.matrices.slice();
      // Project arm vertices onto the actual digit plane. Allow 1 cm
      // extra at either end and check the full third digit, including zero.
      for(const v of arm){
        const [x,y,z]=articulatePoint(v,motion);
        const scale=(eye.z-cz-.006)/(eye.z-actor.z-z);
        if(scale<1)continue;
        const h=eye.y-actor.seatFloor+scale*(actor.y+actor.seatFloor+y-eye.y);
        if(Math.abs(h-cy+.038)>.051)continue;
        assert(eye.x+(x+actor.x-eye.x)*scale<cx-.112,label+' at '+actor.steer);
      }
    }
  }
});
