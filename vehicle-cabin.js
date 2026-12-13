import {createRoadPose} from './surface-pose.js';
import {actorFloor} from './walk-surfaces.js';
import {roadSpec} from './motor-catalog.js';
import {doorPull,steeringRim,dashboard} from './studio-motor.js';

// Road vehicles use the same local axes as the body mesh. -X is the driver's
// side and -Z points through the windscreen.
const shirts=['#b2604e','#648d88','#af945f','#6a769d','#9b6885','#7b8563','#b99886','#6a8190'];
export const isRoadVehicle=v=>!!v&&!['boat','plane','seaplane'].includes(v.style);
export function cabinDimensions(style){
  const tall=style==='suv'||style==='van',sport=style==='sport'||style==='coupe';
  return {hingeX:tall?-1.045:sport?-1.036:-.976,hingeZ:tall?-1.31:-1.06,
    seatX:tall?-.47:-.425,seatZ:sport?.065:-.08,seatY:sport?-.095:tall?.25:.035};
}
export function localToStreet(v,x,z){
  const c=Math.cos(v.a),s=Math.sin(v.a);
  return {x:v.x+c*x-s*z,z:v.z+s*x+c*z};
}
export function streetToLocal(v,p){
  const c=Math.cos(v.a),s=Math.sin(v.a),x=p.x-v.x,z=p.z-v.z;
  return {x:c*x+s*z,z:-s*x+c*z};
}
export function driverIdentity(v,passenger=false){
  if(v.livery==='ambulance')return {id:'paramedic/'+v.parkingBayId,role:'paramedic',color:'#527879'};
  return {id:(passenger?'observer-':'driver-')+v.id,swat:v.livery==='swat'&&v.driver==='police',color:shirts[Math.abs(v.id||0)%shirts.length],officer:v.driver==='police'};
}
export const hasSeatedDriver=v=>isRoadVehicle(v)&&!v.officerOnFoot&&!v.incident?.driver&&!v.boarding&&
  !v.destroyed&&(v.occupied||v.inactiveLead||v.driver==='police'||v.driver==='traffic'||v.waitingDriver||v.deadDriver);
export function seatedActors(v,eye,surface,steer=0,time=Infinity,driverView=false){
  if(!isRoadVehicle(v)||v.incident?.driver)return [];
  const normal=hasSeatedDriver(v);
  const observer=v.driver==='police'&&v.livery==='swat'&&!v.passengerOnFoot&&!v.boarding;
  if(!normal&&!v.boarding?.inSeat&&!observer)return [];
  const {seatX,seatY,seatZ}=cabinDimensions(v.style);
  const seatBasis=(surface.bank||surface.pitch||v.roll||v.bodyPitch)?basis(v,surface):null;
  const identities=v.occupied?[{lead:v.crewLead||'Lucia'},...(v.companion?[{lead:v.companion}]:[])]:v.inactiveLead?[{lead:v.inactiveLead}]:[normal||v.boarding?.inSeat?v.boarding?.identity||v.deadDriver||driverIdentity(v):null,...(observer?[driverIdentity(v,true)]:[])];
  return identities.flatMap((id,i)=>{
    if(!id)return [];
    const x=i?-seatX:seatX;
    const [sx,sy,sz]=seatBasis?seatBasis.point(x,seatY,seatZ):[x,seatY,seatZ];
    const p=localToStreet(v,sx,sz),floor=surface.height+(v.y||0)+.012+sy-seatY;
    const wheelView=!i&&driverView&&v.occupied;
    if(!wheelView&&Math.hypot(p.x-eye[0],p.z-eye[2])<.58&&Math.abs(eye[1]-floor-seatY-1.30)<.62)return [];
    const elapsed=time-v.shotTime,shooting=i===0&&v.occupied&&elapsed>=0&&elapsed<.68;
    return [{...id,...p,...(id.lead?{outfit:v.wardrobe?.[id.lead]}:{}),a:v.a,pose:i?'ride':v.deadDriver?'down':shooting?'driveFire':'drive',
      seatBasis,wheelView,rim:!i&&steeringRim(roadSpec(v),seatY),
      actionT:shooting?elapsed/.68:0,aimYaw:shooting?v.shotHeading:0,aimPitch:shooting?v.shotPitch:0,seatFloor:floor,y:seatY,steer:Math.max(-1,Math.min(1,steer)),walk:0}];
  });
}
export const glassMaterial=m=>m===38||m===39;
export function rotateDoor(x,z,d,angle){
  const c=Math.cos(angle),s=Math.sin(angle),dx=x-d.hingeX,dz=z-d.hingeZ;
  return [d.hingeX+c*dx-s*dz,d.hingeZ+s*dx+c*dz];
}

// Match the two rotations in the vehicle vertex shader. The first is the
// suspension about its centre, then the road slope about the contact plane.
function basis(v,surface,steady=false,weight=1){
  const roll=steady?0:-(v.roll||0)*weight,pitch=steady?0:(v.bodyPitch||0)*weight;
  const rotate=(bank,pitch)=>{
    const a=Math.cos(bank),b=Math.sin(bank),c=Math.cos(pitch),d=Math.sin(pitch);
    return ([x,y,z])=>[a*x+b*y,c*(a*y-b*x)-d*z,d*(a*y-b*x)+c*z];
  };
  const car=rotate(roll,pitch),hill=rotate(surface.bank*weight,surface.pitch*weight);
  const vector=p=>hill(car(p));
  const point=(x,y,z)=>{
    const [u,h,w]=car([x,y-.47,z]);
    return hill([u,h+.47,w]);
  };
  return {point,vector};
}

function surfaceAt(v,world){
  if(!world)return {pitch:0,bank:0,height:0};
  let grade=groundCache.get(world);
  if(!grade){grade=createRoadPose(world);groundCache.set(world,grade)}
  return grade(v);
}

// Start in exactly the same suspended frame as the occupied seat. Fade
// the rotation into street space as the hips move past the rocker.
export function seatAnchor(v,p,world,weight,driver){
  const floor=surfaceAt(v,world),frame=basis(v,floor,false,weight);
  const {x,z}=streetToLocal(v,p),height=p.y,[a,b,c]=basis(v,floor).point(x,p.y,z);
  Object.assign(p,localToStreet(v,x+(a-x)*weight,z+(c-z)*weight));
  const ground=world?.heightAt?.(p.x,p.z)||0;
  p.y+=(floor.height+(v.y||0)+.012+b-p.y-ground)*weight;
  const yaw=p.a-v.a,co=Math.cos(yaw),si=Math.sin(yaw);
  const axes=[[co,0,si],[0,1,0],[-si,0,co]].map(dir=>{
    const [x,y,z]=frame.vector(dir);
    return [co*x+si*z,y,co*z-si*x];
  });
  return {axes,weight,height,rim:driver&&steeringRim(roadSpec(v),cabinDimensions(v.style).seatY)};
}

// Apply the hinge, suspension and slope before moving into actor space.
// The inside and outside grips have opposite palm normals.
export function doorFrame(v,p,world,side,angle,inside){
  const [x,h,z]=doorPull(v,inside),d=cabinDimensions(v.style);
  const [u,w]=rotateDoor(-x,z,d,angle),floor=surfaceAt(v,world);
  const frame=basis(v,floor),[a,b,c]=frame.point(-side*u,h,w);
  const origin=streetToLocal(v,p),yaw=v.a-p.a,co=Math.cos(yaw),si=Math.sin(yaw);
  const local=([x,y,z])=>[co*x-si*z,y,si*x+co*z];
  const ground=world?.heightAt?actorFloor(p,world.heightAt,world.walkHeightAt):0;
  const y=floor.height+(v.y||0)+.012-ground-(p.y||0);
  const sign=inside?-1:1;
  return {point:local([a-origin.x,b+y,c-origin.z]),inside,side,slope:-side*Math.sin(floor.bank),
    normal:local(frame.vector([side*sign*Math.cos(angle),0,-sign*Math.sin(angle)])),
    up:local(frame.vector([0,1,0]))};
}

export function driverCamera(v,world,frame,orbit=0,aspect=1.7){
  const ground=surfaceAt(v,world),{point}=basis(v,ground,frame.reducedMotion);
  const {seatX,seatZ,seatY}=cabinDimensions(v.style);
  const y0=ground.height+(v.y||0)+.012;
  function aim(x,h,z){
    const [u,b,w]=point(x,h,z),p=localToStreet(v,u,w);
    return [p.x,y0+b,p.z];
  }
  const x0=seatX,z0=seatZ+.022,h0=seatY+1.242;
  const [x,y,z]=aim(x0,h0,z0);
  const [tx,ty,tz]=aim(x0+12*Math.sin(orbit),h0-2.15,z0-12*Math.cos(orbit));
  const roll=frame.reducedMotion?0:Math.min(.104,Math.max(-.104,ground.bank*.52*Math.cos(orbit)));
  return {x,y,z,tx,ty,tz,roll,fov:aspect<1?84:72,driverView:true};
}

// Seat and arm transforms follow the same grade as the steering column,
// even when the car is simultaneously cresting a hill and cornering.
export function seatedMotion(actor,pose){
  if(!actor.seatBasis)return pose;
  const src=pose.matrices,out=new Float32Array(src.length);
  for(let i=0;i<src.length;i+=4){
    const [x,y,z]=actor.seatBasis.vector([src[i],src[i+1],src[i+2]]);
    out[i]=x;out[i+1]=y;out[i+2]=z;out[i+3]=src[i+3];
  }
  return {matrices:out,expression:pose.expression};
}
const groundCache=new WeakMap();
export const visibleFromSeat=bone=>bone===12||bone===13||bone===16||bone===17||bone>=39&&bone<=46;

export function visitDashboard(frame,roadPose,triangle,lights){
  if(!frame.cam.driverView)return;
  const v=frame.cars?.find(v=>v.occupied&&isRoadVehicle(v));
  if(!v)return;
  const ground=roadPose(v),{point}=basis(v,ground);
  const y0=ground.height+(v.y||0)+.012;
  dashboard(v,(x,y,z)=>{
    const [u,h,w]=point(x,y,z),p=localToStreet(v,u,w);
    return [p.x,y0+h,p.z];
  },triangle,lights);
}
