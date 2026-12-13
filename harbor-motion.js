// All three passes (solid, glass, shadow) and the software rasterizer
// sample one waterline, one spindle and the same bank/pitch transform.
export const isWatercraft=style=>style==='boat'||style==='seaplane'||style==='plane';
const draft=v=>v.style==='boat'?-.862:-.801;
const props=new WeakMap();
function propAngle(v,time,slow){
  let state=props.get(v);
  if(!state){state={at:time,angle:0,speed:0};props.set(v,state)}
  if(state.at===time)return state.angle;
  const dt=Math.min(.2,Math.max(0,time-state.at));
  state.at=time;
  // Integrate angular velocity. Multiplying the absolute clock by engine
  // speed made the propeller jump whenever the pilot adjusted the throttle.
  const target=v.occupied?(slow?4:18+.115*Math.abs(v.speed||0)):0;
  state.speed+=(target-state.speed)*(1-Math.exp(-dt*(target?4.35:1.89)));
  state.angle=(state.angle+state.speed*dt)%(2*Math.PI);
  return state.angle;
}
// Daybreak repeats every six game hours. Use whole cycles of that clock
// so the bridge pilot, passengers, cameras and replay all see the same swell.
export function ferryPose(v,frame={}){
  const t=v.retired?(frame.time||0)/252:((v.clock||0)%360)/360,a=t*2*Math.PI;
  const strength=frame.reducedMotion?0:v.retired?.42:Math.min(1,(v.speed||0)*.29);
  const bank=.019*strength*Math.sin(a*46),pitch=.011*strength*Math.sin(a*27+.43);
  const lift=strength*(.029*Math.sin(a*55)+.012*Math.sin(a*31+.5));
  return {bank,pitch,lift,y:lift,pivot:.55,spin:frame.reducedMotion||v.retired?0:a*88,
    cr:Math.cos(bank),sr:Math.sin(bank),cp:Math.cos(pitch),sp:Math.sin(pitch)};
}
export function ferryPoint(v,q,x,y,z){
  const c=Math.cos(v.a),s=Math.sin(v.a),[u,h,w]=craftPoint(q,x,y,z);
  return [v.x+u*c-w*s,q.y+h,v.z+u*s+w*c];
}
export function craftPose(v,frame){
  if(v.kind==='ferry')return ferryPose(v,frame);
  const time=frame.time||0,plane=v.style!=='boat',still=frame.reducedMotion;
  const wave=still?0:time*1.65+v.x*.1+v.z*.17;
  const lift=still?0:.036*Math.sin(time*1.65+v.x)*Math.max(0,1-(v.y||0));
  const bank=plane?v.bank||0:.041*Math.sin(wave),pitch=plane?v.pitch||0:.028*Math.sin(wave*.7);
  return {bank,pitch,lift,y:draft(v)+(v.y||0)+lift,pivot:plane?1.9:.47,
    spin:plane?propAngle(v,time,still):0,
    cr:Math.cos(bank),sr:Math.sin(bank),cp:Math.cos(pitch),sp:Math.sin(pitch)};
}
export function craftPoint(q,x,y,z){
  const h=y-q.pivot,b=-q.sr*x+q.cr*h;
  return [q.cr*x+q.sr*h,q.cp*b-q.sp*z+q.pivot,q.sp*b+q.cp*z];
}

// Seats are measured in the Blender scene. A passenger moves to the bow
// during the buoy handoff, retaining the same identity and outfit.
export function onDeck(v,actor,index){
  const pilot=actor.pose==='helm'||!index&&!['line','watch'].includes(actor.pose);
  const standing=['line','watch'].includes(actor.pose);
  const plane=v.style!=='boat',yaw=standing?(actor.pose==='line'?1:-.36):0;
  const x=plane?(pilot?-.317:.317):pilot?.40:-.40;
  const z=plane?-.212:standing?-1.12:pilot?.20:.68;
  const y=plane?1.352:standing?.935:.607;
  const c=Math.cos(v.a),s=Math.sin(v.a);
  return {...actor,pose:standing?actor.pose:pilot?'drive':'ride',walk:0,a:v.a+yaw,
    x:v.x+x*c-z*s,z:v.z+x*s+z*c,seatFloor:draft(v)+(v.y||0),y,
    steer:v.helmTurn||0,carrier:{v,x,y,z,yaw,pilot}};
}
const aboard=new WeakMap();
export function deckMotion(p,pose,frame){
  if(!p.carrier)return pose;
  // Convert the hull rotation to actor-local space. Roll the skeleton and
  // the seat anchor together, keeping hands, shoes and seat in contact.
  const {v,x,y,z,yaw}=p.carrier,q=craftPose(v,frame);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const [u,h,w]=craftPoint(q,x,y,z);
  const tx=c*(u-x)+s*(w-z),ty=h-y+q.lift,tz=-s*(u-x)+c*(w-z);
  const src=pose.matrices;
  let out=aboard.get(p);
  if(!out||out.matrices.length!==src.length){
    out={matrices:new Float32Array(src.length)};aboard.set(p,out);
  }
  out.expression=pose.expression;
  const dest=out.matrices;
  for(let i=0;i<src.length;i+=4){
    const x=c*src[i]-s*src[i+2],y=src[i+1],z=s*src[i]+c*src[i+2];
    const r=q.cr*x+q.sr*y,b=-q.sr*x+q.cr*y,d=q.sp*b+q.cp*z;
    const t=src[i+3];
    dest[i]=c*r+s*d+tx*t;dest[i+1]=q.cp*b-q.sp*z+ty*t;
    dest[i+2]=-s*r+c*d+tz*t;dest[i+3]=t;
  }
  return out;
}

// Put the camera above the pilot's shoulder, inside the actual cabin. Both
// the eye and the look target tilt with the craft. Horizon roll is modest
// so that a mobile player still has a stable reference on a steep bank.
export function helmCamera(v,frame,orbit=0,aspect=1.7){
  const q=craftPose(v,frame),plane=v.style!=='boat';
  const x=plane?-.317:.40,h=plane?2.69:1.924,z=plane?-.325:.095;
  const c=Math.cos(v.a),s=Math.sin(v.a);
  function world(x,h,z){
    const [u,y,w]=craftPoint(q,x,h,z);
    return [v.x+u*c-w*s,q.y+y,v.z+u*s+w*c];
  }
  const eye=world(x,h,z);
  const [tx,ty,tz]=world(x+12*Math.sin(orbit),h-(plane?2.25:2.57),z-12*Math.cos(orbit));
  const overscan=frame.reducedMotion?0:plane?.26:.024;
  const roll=Math.max(-overscan,Math.min(overscan,q.bank*.54*Math.cos(orbit)));
  return {x:eye[0],y:eye[1],z:eye[2],tx,ty,tz,fov:aspect<1?82:69,helm:true,roll,overscan};
}
