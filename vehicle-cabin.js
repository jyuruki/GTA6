import {carSpec} from './motor-catalog.js';
import {steeringRim} from './studio-motor.js';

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
export function seatedActors(v,eye,surface,steer=0,time=Infinity){
  if(!isRoadVehicle(v)||v.incident?.driver)return [];
  const normal=hasSeatedDriver(v);
  const observer=v.driver==='police'&&v.livery==='swat'&&!v.passengerOnFoot&&!v.boarding;
  if(!normal&&!v.boarding?.inSeat&&!observer)return [];
  const {seatX,seatY,seatZ}=cabinDimensions(v.style);
  const identities=v.occupied?[{lead:v.crewLead||'Lucia'},...(v.companion?[{lead:v.companion}]:[])]:v.inactiveLead?[{lead:v.inactiveLead}]:[normal||v.boarding?.inSeat?v.boarding?.identity||v.deadDriver||driverIdentity(v):null,...(observer?[driverIdentity(v,true)]:[])];
  return identities.flatMap((id,i)=>{
    if(!id)return [];
    const x=i?-seatX:seatX,p=localToStreet(v,x,seatZ);
    const floor=surface.height+(v.y||0)-x*Math.sin(surface.bank)-seatZ*Math.sin(surface.pitch);
    if(Math.hypot(p.x-eye[0],p.z-eye[2])<.58&&Math.abs(eye[1]-floor-seatY-1.30)<.62)return [];
    const elapsed=time-v.shotTime,shooting=i===0&&v.occupied&&elapsed>=0&&elapsed<.68;
    return [{...id,...p,...(id.lead?{outfit:v.wardrobe?.[id.lead]}:{}),a:v.a,pose:i?'ride':v.deadDriver?'down':shooting?'driveFire':'drive',
      rim:!i&&steeringRim(!v.livery&&carSpec(v),v.style,seatY),
      actionT:shooting?elapsed/.68:0,aimYaw:shooting?v.shotHeading:0,aimPitch:shooting?v.shotPitch:0,seatFloor:floor,y:seatY,steer:Math.max(-1,Math.min(1,steer)),walk:0}];
  });
}
export const glassMaterial=m=>m===38||m===39;
export function rotateDoor(x,z,d,angle){
  const c=Math.cos(angle),s=Math.sin(angle),dx=x-d.hingeX,dz=z-d.hingeZ;
  return [d.hingeX+c*dx-s*dz,d.hingeZ+s*dx+c*dz];
}
