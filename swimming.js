// Positive depth is measured down from the water. The walkable mesh
// reaches mean sea level. In the surf we extend its slope under the water
// and then steepen it gradually until the swimmer is buoyant.
const tau=Math.PI*2;
const sat=x=>Math.max(0,Math.min(1,x));
function ease(x,a=0,b=1){const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const directions=Array.from({length:8},(_,i)=>[Math.cos(i*tau/8),Math.sin(i*tau/8)]);

export function shelf(world,x,z){
  const sea=world.waterHeightAt?.(x,z)??(world.kind==='campaign'?-.67:-.62);
  const strand=world.strand,reach=2.56;
  const lip=y=>Math.max(0,Math.min(1.36,y-sea));
  const rise=(span,y)=>(1.6+lip(y))*ease(span,0,reach)-lip(y);
  const quay=world.quays?.bank?.(x,z,reach);
  const limit=quay?rise(quay.span,quay.y):1.6;
  if(strand&&z>=strand.top&&z<=strand.bottom){
    const edge=strand.waterline(z),d=x-edge;
    if(d>=0&&d<9.2){
      // The last 28 metres at either end of the beach climb gradually
      // up to the chart. Join the shorter bank profile at both ends.
      const bank=strand.height?.(edge,z)??sea;
      const width=ease(Math.min(z-strand.top,strand.bottom-z),0,17);
      const deep=rise(d,bank),shoal=Math.min(1.6,d*(.056+.019*d)-lip(bank));
      const shore=world.quays?.shore?.(x,z)??Infinity;
      const depth=Math.min(limit,deep+width*(shoal-deep));
      return {sea,depth:depth*ease(shore,0,1.38)};
    }
  }
  // On the rest of the chart, measure short approaches to nearby banks.
  // Compare actual depths instead of switching between different bank
  // elevations at the halfway point between a wall and a landing.
  let depth=limit;
  for(const [u,v] of directions){
    if(world.ground(x+u*reach,z+v*reach)==='water')continue;
    let lo=0,hi=reach;
    for(let n=0;n<9;n++){
      const d=(lo+hi)*.5;
      if(world.ground(x+u*d,z+v*d)==='water')lo=d;
      else hi=d;
    }
    const px=x+u*hi,pz=z+v*hi;
    if(world.quays?.support?.(px,pz)>0)continue;
    const bank=world.walkHeightAt?.(px,pz)??world.heightAt?.(px,pz)??0;
    depth=Math.min(depth,rise(hi,bank));
  }
  return {sea,depth};
}

export function swimPace(person,sprint,slow){
  const depth=person.swim?.depth;
  const wade=depth==null?1:ease(depth,-.01,.64)*(1-ease(depth,.61,1.18));
  const pace=slow?1.04:sprint?2.61:1.78;
  return pace*(1-.223*wade);
}

// Stroke and scull clocks keep running while their weights change. The
// two sides stay half a cycle apart through a stop or a reversal.
export function advanceSwim(person,world,dt,travel,sprint=false){
  const {x,z}=person;
  const speed=dt>0?travel/dt:0;
  const water=shelf(world,x,z);
  const afloat=ease(water.depth,.584,1.216);
  const pace=ease(speed,.08,1.55);
  const target=sat(.992*pace+.192*ease(speed,.042,.883));
  const old=person.swim;
  const swim=old||{stroke:0,scull:0,effort:target,power:0};
  const rate=target>swim.effort?2.66:2.24;
  swim.effort+=Math.max(-dt*rate,Math.min(dt*rate,target-swim.effort));
  swim.speed=speed;
  swim.power+=((sprint?pace:0)-swim.power)*(1-Math.exp(-dt*7.5));
  swim.stroke=(swim.stroke+dt*tau*(.516+.192*swim.effort+.192*swim.power)+Math.min(.061,travel)*.382)%tau;
  swim.scull=(swim.scull+dt*3.82)%tau;
  swim.drive=ease(swim.effort);
  // A short intake while the head rolls clear of the recovering arm.
  // Close the lips before the mouth reaches the next trough.
  swim.breath=afloat*swim.drive*ease(Math.cos(swim.stroke-.529),.698,.965);
  swim.sea=water.sea;
  swim.depth=water.depth;
  swim.afloat=afloat;
  person.swim=swim;
  person.swimming=true;
  return swim;
}

export function swimmerHeight(p,time){
  const swim=p.swim;
  if(!swim)return -.62-(p.walk?1.053:1.335)+.022*Math.sin(time*2.4);
  const {stroke,scull,drive,afloat,depth,sea}=swim;
  const tread=-1.355+.036*Math.cos(2*scull)+.012*Math.sin(scull);
  const prone=-1.044+.022*Math.cos(2*stroke+.54)+.008*Math.sin(stroke);
  const buoyancy=tread+drive*(prone-tread);
  return sea-depth+(depth+buoyancy)*afloat;
}

// Keep the horizon stable across alternate recovery strokes. Frame the
// head above mean water and give the legs more room as the hips rise.
export function swimView({depth,sea,afloat}){
  const floor=sea-depth,rest=1-afloat;
  return {
    lead:1.1-.58*afloat,
    shoulder:.75-.338*afloat,
    back:5.1-1.63*afloat,
    height:sea+(2.50-.759*depth)*rest+1.37*afloat,
    focus:(floor+1.2)*rest+(sea+.137)*afloat,
    head:(floor+1.608)*rest+(sea+.174)*afloat,
    zoom:afloat*10
  };
}

// Ground probes can land ahead of a runner before their centre crosses
// the shoreline. Use the submerged slope for the whole stride in that
// strip. Leave the many distant street and indoor probes unchanged.
export function walkingBottom(world){
  const surface=world.walkHeightAt||world.heightAt;
  function bottom(x,z){
    if(world.ground(x,z)!=='water')return surface?.(x,z)??0;
    const {sea,depth}=shelf(world,x,z);
    return sea-depth;
  }
  return p=>{
    if(p.swim?.afloat===1)return null;
    if(p.swimming)return bottom;
    const strip=world.strand;
    if(strip&&p.z>strip.top-1&&p.z<strip.bottom+1&&Math.abs(p.x-strip.waterline(p.z))<2.2)return bottom;
    return surface;
  };
}

// A runner crossing the last few metres of wet sand shortens their
// stride before the ankle enters water. Apply the same curve going out.
export function shorePace(world,p,pace,sprint,slow){
  const strip=world.strand;
  if(!strip||p.z<strip.top||p.z>strip.bottom)return pace;
  const distance=strip.waterline(p.z)-p.x;
  const start=slow?1.04:sprint?2.61:1.78;
  const length=slow?1.11:sprint?4.68:3.64;
  if(distance>length)return pace;
  const walk=world.quays;
  // The pier continues high above the surf. Keep its full speed until
  // the descent along the stair wings.
  if(walk?.support?.(p.x,p.z)>0)return pace;
  if(walk?.steps?.(p.x,p.z)!=null){
    const remaining=-walk.shore(p.x,p.z);
    return start+(pace-start)*ease(remaining,.137,2.63);
  }
  if(distance<0)return pace;
  return start+(pace-start)*ease(distance,.032,length);
}

// The fixed point ahead of a walker can cross the waterline before
// their feet. Over the last few metres, blend both ends of the boom
// onto the walker's own ground plane. Keep high piers at their level.
export function shoreFrame(world,p,alt,view){
  const strip=world.strand;
  if(!strip||p.z<strip.top||p.z>strip.bottom)return;
  const edge=strip.waterline(p.z);
  if(p.x<edge-6.2||p.x>edge+6.2)return;
  if(world.quays?.support?.(p.x,p.z)>0)return;
  const stairs=world.quays?.steps?.(p.x,p.z)!=null;
  const distance=stairs?-world.quays.shore(p.x,p.z):edge-p.x;
  if(distance<-.01)return;
  const weight=1-ease(distance,.05,stairs?2.63:5.79);
  if(weight<=0)return;
  // Use sea level where aiming out to sea, even when a terrain query
  // would have returned the default chart datum.
  const surface=strip.height?.(edge,p.z)??alt;
  if(world.ground(view.tx,view.tz)==='water')view.ty=surface+1.2;
  if(world.ground(view.x,view.z)==='water')view.y=surface+2.5;
  view.y+=((alt+2.5)-view.y)*weight;
  view.ty+=((alt+1.2)-view.ty)*weight;
}

// In open water the catch accelerates the torso and the legs trail
// behind it. Brake into a tight turn, scull around and push off along
// the new heading. Fade this out as the feet take weight again.
export function swimGlide(p,swim,dt,angle,demand){
  const a=p.a,v=Math.max(0,Math.min(2.61,swim.speed??p.speed??0));
  const weight=ease(swim.afloat,.16,.91);
  const delta=Math.atan2(Math.sin(angle-a),Math.cos(angle-a));
  const rate=5.32-1.45*ease(v,.77,2.42);
  const maxTurn=Math.min(rate*dt,Math.abs(delta)*(1-Math.exp(-dt*12)));
  const yaw=(1-weight)*delta*Math.min(1,dt*12)+weight*Math.sign(delta)*maxTurn;
  const target=demand*(1-.923*ease(Math.abs(delta),.22,1.75));
  const speed=v+Math.max(-7.9*dt,Math.min(6.75*dt,target-v));
  return {speed:demand*(1-weight)+speed*weight,facing:a+yaw,travel:angle+weight*(yaw-delta)};
}
