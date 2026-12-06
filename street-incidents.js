import {driverIdentity} from './vehicle-cabin.js';
// A roadside incident lasts in simulation time. Nearby walkers keep their regular
// routes and resume them when the driver has had a look at the damage.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const facing=(p,at)=>Math.atan2(at.x-p.x,p.z-at.z);
const roadCar=v=>v && v.style!=='boat' && v.style!=='plane' && v.style!=='seaplane';
export function createStreetIncidents(){
  const scenes=[],drivers=[],honks=new WeakMap();
  const react=(v,other,closing,at,time,player,pedestrians,event)=>{
    if(!roadCar(v)||(other&&!roadCar(other))||closing<1.2||distance(at,player)>58)return;
    const traffic=v.driver==='traffic'?v:other?.driver==='traffic'?other:null;
    if(traffic&&closing<9.5){
      if((honks.get(traffic)??-20)+6<time){honks.set(traffic,time);event('driver-horn')}
      return;
    }
    if(closing<9.5||scenes.length>=2||scenes.some(s=>distance(s,at)<13))return;
    const scene={x:at.x,z:at.z,start:time,end:time+11,car:traffic,driver:null};
    scenes.push(scene);
    if(traffic){traffic.incident=scene;traffic.hazards=true}
    let count=0;
    for(const p of pedestrians.slice().sort((a,b)=>distance(a,at)-distance(b,at))){
      if(count===4||distance(p,at)>32)break;
      if(p.fallen>0)continue;
      p.reaction={scene,until:scene.end-1.3-count*.65};
      p.pose=count===0?'phone':'watch';count++;
    }
  };
  function watch(p,time){
    if(!p.reaction)return false;
    if(time>=p.reaction.until){delete p.reaction;delete p.pose;return false}
    p.a=facing(p,p.reaction.scene);p.walk=0;return true;
  }
  function update(time,player,fleet,clear){
    let changed=false;
    for(let i=scenes.length-1;i>=0;i--){
      const s=scenes[i],v=s.car;
      if(time>=s.end||distance(player,s)>125||(v&&(!fleet.includes(v)||v.driver!=='traffic'))){
        if(v){
          delete v.incident;delete v.hazards;
          // A hit physically pushes the car beyond its previous point on the route.
          // Resume from that position so a bumper behind it cannot trap it in reverse.
          const n=v.nav;
          if(v.driver==='traffic'&&n?.from&&n.to){
            const dx=n.to.x-n.from.x,dz=n.to.z-n.from.z,length=Math.hypot(dx,dz)||1;
            const x=v.x-n.from.x,z=v.z-n.from.z;
            n.t=Math.max(0,Math.min(n.edge.length,(x*dx+z*dz)/length));
            n.lateralOffset=(-x*dz+z*dx)/length;
          }
        }
        if(s.driver){drivers.splice(drivers.indexOf(s.driver),1);changed=true}
        scenes.splice(i,1);continue;
      }
      if(s.driver){
        // The driver takes a few steps from the door and returns before the hazards go out.
        const towardCurb=Math.max(0,Math.min(1,(time-s.leftCar)/1.3,(s.end-time-.25)/1.3));
        const d=s.driver;
        d.x=s.door.x+(s.curb.x-s.door.x)*towardCurb;d.z=s.door.z+(s.curb.z-s.door.z)*towardCurb;
        d.a=towardCurb<1?facing(d,time<s.end-1.55?s.curb:s.door):facing(d,v);
        d.pose=towardCurb<1?'idle':'watch';d.walk=towardCurb<1?2+time*5:0;
        continue;
      }
      if(!v||time<s.start+1.7||time>=s.end-2||Math.abs(v.speed)>1.1)continue;
      const rx=Math.cos(v.a),rz=Math.sin(v.a),fx=Math.sin(v.a),fz=-Math.cos(v.a);
      const lateral=Math.max(2.2,(v.nav?.edge?.w||10)/2-(v.nav?.lateralOffset||2)+.65);
      // If the vehicle couldn't reach the outer lane, the driver stays inside.
      if(lateral>4.5)continue;
      const spots=[[lateral,.6],[lateral,-1.5],[lateral+.6,-.5]];
      for(const [side,along] of spots){
        const p={x:v.x+rx*side+fx*along,z:v.z+rz*side+fz*along};
        const door={x:v.x+rx*1.66+fx*along,z:v.z+rz*1.66+fz*along};
        if(![0,.33,.67,1].every(t=>clear({x:door.x+t*(p.x-door.x),z:door.z+t*(p.z-door.z)})))continue;
        s.door=door;s.curb=p;s.leftCar=time;
        s.driver={...door,a:facing(door,p),walk:0,pose:'idle',...driverIdentity(v)};
        drivers.push(s.driver);changed=true;break;
      }
    }
    return changed;
  }
  function speedLimit(v,time){
    if(v.incident)return time<v.incident.start+1.4?3.2:0;
    // Drivers approaching the same lane already brake for an occupied lane.
    // Leave clear lanes usable while slowing traffic immediately beside the scene.
    for(const s of scenes){
      const dx=s.x-v.x,dz=s.z-v.z,along=dx*Math.sin(v.a)-dz*Math.cos(v.a);
      if(along>-4&&along<21&&Math.abs(dx*Math.cos(v.a)+dz*Math.sin(v.a))<6)return 7.1;
    }
    return Infinity;
  }
  function pullOver(v,nominal){
    const e=v.nav.edge;
    if(!v.incident||v.nav.laneIndex+1<(e.lanes||1))return nominal;
    return Math.max(nominal,Math.min(nominal+1.3,e.w*.5-1.18));
  }
  function releaseDriver(v){
    const scene=v.incident,actor=scene?.driver;
    if(!actor)return null;
    scene.car=scene.driver=null;delete v.hazards;delete v.incident;
    const i=drivers.indexOf(actor);if(i>=0)drivers.splice(i,1);
    return actor;
  }
  function clear(){
    for(const s of scenes)if(s.car){delete s.car.incident;delete s.car.hazards}
    scenes.length=0;drivers.length=0;
  }
  return {react,watch,update,releaseDriver,speedLimit,pullOver,clear,drivers};
}
