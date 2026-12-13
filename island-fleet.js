// Ward's retired packet and the Island Line's Daybreak share a hull.
// Its seating plan, gate travel and antenna pivot come from Blender.
import boats from './studio-ferry.js';
import {studioMesh} from './studio-mesh.js';
import {ferryPose,ferryPoint} from './harbor-motion.js';
import {minutesPerSecond} from './transit-path.js';

const daybreak={...boats.Osprey14.palette,hull:'#df6237',plimsoll:'#183947',chine:'#ae432d',
  gel:'#ffefd0',stripe:'#ffcf54',enamel:'#134356',frame:'#394f65',transom:'#e2ae4e',
  canvas:'#25616b',cushion:'#479790',lamp:'#ffecaf'};
const tags={glass:2,sky:2,smoke:2,chrome:1,hull:1,frame:1,enamel:1,stripe:1,metal:1,gel:1,
  lamp:4,white:4,red:4,green:4};
export const packet=boats.Osprey14.meta;
export const fleetDetail=(v,eye,software=false,zoom=1)=>
  (v.x-eye[0])**2+(v.z-eye[2])**2+(2.7-eye[1])**2 < ((software?34:94)*zoom)**2;

function drawPacket(v,near,moving,transform,draw){
  const model=near?boats.Osprey14:boats.Osprey14Lo;
  const paint=v.retired?model.palette:daybreak;
  for(const p of studioMesh(model)){
    if(moving!==(p.bone>=2&&!v.retired))continue;
    const pts=transform?p.vertices.map(pt=>transform(pt,p.bone)):p.vertices;
    for(const {ids,slot} of p.faces)draw(ids.map(i=>pts[i]),paint[slot],tags[slot]||0);
  }
}
export function packetMesh(g,v,near){
  drawPacket(v,near,false,null,(points,c,tag)=>{
    if(points.length===4)g.quad(...points,c,tag);
    else g.tri(...points,c,tag);
  });
  return g;
}
// The sliding gate translates parallel to the rail. Rotate the antenna in
// vessel space before applying roll and pitch, even in the sun pass.
function gear(v,pose,draw){
  if(v.retired)return;
  const [mx,,mz]=packet.mast,c=Math.cos(pose.spin),s=Math.sin(pose.spin);
  drawPacket(v,true,true,([x,y,z],joint)=>{
    if(joint===2)z+=packet.travel*v.gateOpen;
    if(joint===3){
      const u=x-mx,w=z-mz;x=mx+c*u-s*w;z=mz+s*u+c*w;
    }
    return ferryPoint(v,pose,x,y,z);
  },draw);
}
export function ferryMechanisms(frame,eye,triangle){
  for(const v of frame.ferries||[]){
    if(v.retired||!fleetDetail(v,eye,false,frame.cam?.spyglass))continue;
    gear(v,ferryPose(v,frame),([a,b,c,d],col,tag)=>{
      triangle(a,b,c,col,tag);
      if(d)triangle(a,c,d,col,tag);
    });
  }
}
export function projectPacket(v,frame,eye,draw){
  const q=ferryPose(v,frame),near=fleetDetail(v,eye,true,frame.cam?.spyglass);
  drawPacket(v,near,false,p=>ferryPoint(v,q,...p),draw);
  if(near)gear(v,q,draw);
}

// Trace both stern tracks from the same arc-length curve as the timetable.
// Sampling the last few seconds makes the foam continuous after a save,
// clock wrap or dropped frame. Each strip fans out as the wave ages.
export const waterSamples=28;
export function packetWake(v,draw){
  if(!v?.leg||v.waiting||v.speed<.15)return;
  const elapsed=-v.remaining,life=Math.min(elapsed,4.6*minutesPerSecond);
  const line=[null,null,null,null];
  for(let i=0;i<=waterSamples;i++){
    const age=life*i/waterSamples,dt=age/minutesPerSecond;
    const p=i?v.leg.position(elapsed-age):v,c=Math.cos(p.a),s=Math.sin(p.a);
    const k=dt/4.6,energy=Math.min(1,p.speed*p.speed/72)*(1-k)**1.7;
    const ripple=.085*Math.sin(13*dt-59*v.clock*Math.PI/180);
    for(let j=0;j<4;j++){
      const side=j%2?1:-1,inside=j<2;
      const radius=inside?1.403+dt*.37+ripple:2.021+dt*1.96+ripple;
      const half=inside?.485+.281*dt:.219+.21*dt;
      const point=u=>[p.x+c*side*u-s*6.61,-.586,p.z+s*side*u+c*6.61];
      const outer=point(radius+half),inner=point(radius-half);
      const last=line[j];
      if(last&&energy>.003)draw(last[0],last[1],outer,inner,energy*(inside?.77:.54),true);
      line[j]=[inner,outer];
    }
  }
}
