// Patrols are ordinary world vehicles. Dispatch only assigns a destination to an
// officer who already has a cruiser on the street or in a marked station bay.
import {vehicleReport,vehicleStreets} from './wanted.js';
import {laneCenter} from './road-network.js';
import {createManeuver} from './road-maneuver.js';
import {createFootPatrol} from './foot-patrol.js';
import {createAirSupport} from './police-air.js';
import {searchSeconds,searchStreets} from './police-search.js';
import {createPolicePerception,interceptStreet,allyBlocksShot} from './police-tactics.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const point=p=>({x:p.x,z:p.z});
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const radioDelay=7, localPatrolRange=500;
// Count real assigned cruisers or their officers, including units still en route.
const responseLimit=[0,1,2,4,6,10],backupInterval=[0,9,7,5,3.6,2.6];

export function createPoliceDispatch(world,graph,fleet,makeCar,spatial,canStream,rosterChanged,clock){
  const state=world.kind==='state',places=new Map(world.places.map(p=>[p.id,p]));
  const anchors=state?['beach','downtown','cuba','airport','rockridge','gellhorn','capri','bellville','waning','millport','park','marsh','marina','keys']:
    ['beach','downtown','port','gellhorn','marina','sugar'];
  const stations=[...(world.policeStations||[]),...(world.venues||[]).filter(v=>v.type==='police')];
  const posts=[
    ...stations.map(s=>({id:s.id+'-reserve',at:s.road,door:s.door,bay:s.bays?.[0]||s.bay,station:true})),
    ...anchors.filter(id=>places.has(id)).map(id=>({id,at:places.get(id)})),
    ...['redlandexchange','cypresssquare'].filter(id=>places.has(id)).map(id=>({id,at:places.get(id),since:3}))
  ];
  // Garage and district-watch shifts exist before a call. In the large map,
  // urban beats also have a second street patrol so backup has a shorter drive.
  const beats=posts.filter(post=>!post.station);
  if(beats.length>=3){
    for(const station of stations)for(let i=1;i<=3;i++)
      posts.push({id:station.id+'-garage-'+i,at:station.road,door:station.door,bay:station.bays?.[i],station:true,swat:i!==2,shift:[-18,32,-34][i-1],extra:true});
    if(state)for(const post of beats.filter(p=>['beach','downtown','gellhorn','marina','keys','cuba'].includes(p.id)))
      posts.push({id:post.id+'-second-watch',at:post.at,shift:68,extra:true});
    if(state)for(const post of beats.filter(p=>['beach','downtown','gellhorn','marina'].includes(p.id))){
      // Three district beats around busy waterfronts and commercial centres,
      // on the nearest real roads rather than all at the landmark entrance.
      const edge=graph.nearestEdge(post.at).edge;if(!edge)continue;
      const a=heading(edge.a,edge.b);
      for(const [i,along,across] of [[1,175,45],[2,-210,-40],[3,320,-85]]){
        const q={x:post.at.x+Math.sin(a)*along+Math.cos(a)*across,z:post.at.z-Math.cos(a)*along+Math.sin(a)*across};
        posts.push({id:post.id+'-district-'+i,at:graph.nearestEdge(q).point,extra:true});
      }
    }
    if(!state)for(const id of ['downtown','beach','port'])
      if(places.has(id))posts.push({id:id+'-second-watch',at:places.get(id),shift:48,extra:true});
  }
  const air=createAirSupport(world,spatial);
  const foot=createFootPatrol(world,spatial,fleet,rosterChanged,clock);
  let lastKnown=null,radio=0,elapsed=0,unseen=0,custody=0,spotted=false,hadContact=false,surrenderTime=-1,level=0,recentGunfire=0;
  let searchOrigin=null,streets=[],scanIn=0,perceptionTime=0,contactTime=-1;
  let reportedRide=null;
  let observedVelocity={x:0,z:0};
  const observe=createPolicePerception(clearSight);
  const searchSectors=new Map();
  function searchGoal(unit,position){
    if(unseen<2.5||!hadContact&&elapsed<radioDelay+4)return lastKnown;
    if(!searchOrigin||gap(searchOrigin,lastKnown)>10||searchOrigin.level!==level){
      searchOrigin={...lastKnown,level};streets=vehicleStreets(searchStreets(graph,lastKnown,level),lastKnown,reportedRide);searchSectors.clear();
    }
    if(!streets.length)return lastKnown;
    // First visit the original report. When there is more than one responder,
    // subsequent beats fan out from that street to different blocks.
    if(unit.searchOrigin!==searchOrigin){
      unit.searchOrigin=searchOrigin;unit.searchIndex=-1;unit.searchPause=0;
      const key=String(unit.postId||unit.id);
      if(!searchSectors.has(key))searchSectors.set(key,searchSectors.size%streets.length);
      unit.searchOffset=searchSectors.get(key);
    }
    const destination=()=>unit.searchIndex<0?lastKnown:streets[(unit.searchOffset+unit.searchIndex)%streets.length];
    if(gap(position,unit.searchIndex<0?graph.nearestEdge(lastKnown).point:destination())<14){
      if(!unit.searchPause)unit.searchPause=perceptionTime+1.6;
      if(perceptionTime>=unit.searchPause){unit.searchIndex++;unit.searchPause=0;}
    }else unit.searchPause=0;
    return destination();
  }
  function sighting(p,vehicle,time=perceptionTime){
    // An older cached cruiser observation must not overwrite a newer report.
    spotted=hadContact=true;
    if(time<contactTime)return;
    // A cached position cannot identify a car that arrived after the sample.
    if(time===perceptionTime&&time>contactTime)reportedRide=vehicleReport(vehicle);
    const dt=time-contactTime;
    if(lastKnown&&contactTime>=0&&dt>.04){
      const x=(p.x-lastKnown.x)/dt,z=(p.z-lastKnown.z)/dt;
      observedVelocity=Math.hypot(x,z)<55?{x:observedVelocity.x*.3+x*.7,z:observedVelocity.z*.3+z*.7}:{x:0,z:0};
    }
    lastKnown=point(p);contactTime=time;searchOrigin=null;
  }
  const officers=()=>fleet.filter(v=>v.driver==='police');
  function laneNav(edge,pose){
    const base=heading(edge.a,edge.b),reverse=!edge.oneWay&&Math.cos(pose.a-base)<0;
    const from=reverse?edge.b:edge.a,to=reverse?edge.a:edge.b,a=heading(from,to);
    const x=pose.x-from.x,z=pose.z-from.z;
    return {edge,from,to,t:clamp(x*Math.sin(a)-z*Math.cos(a),0,edge.length),
      lateralOffset:x*Math.cos(a)+z*Math.sin(a),laneIndex:0};
  }
  function place(post,i,saved,relief=false){
    if(!post.at||!graph.edges.length)return;
    const edge=graph.nearestEdge(post.at).edge;
    if(!edge)return;
    const a=heading(edge.a,edge.b),fx=Math.sin(a),fz=-Math.cos(a),rx=Math.cos(a),rz=Math.sin(a);
    const stationSide=post.door?(post.door.x-post.at.x)*rx+(post.door.z-post.at.z)*rz:1;
    const side=edge.oneWay?1:post.station?Math.sign(stationSide)||1:i%2?1:-1;
    const closest=(post.at.x-edge.a.x)*fx+(post.at.z-edge.a.z)*fz;
    const offset=side*(post.station?edge.w/2+1.55:laneCenter(edge));
    for(const shift of (saved?[0]:post.station?[12,-12,20,-20,6,-6]:[20,-20,34,-34,9,-9,0])){
      const along=clamp(closest+shift+(post.shift||0),Math.min(4,edge.length/2),Math.max(4,edge.length-4));
      // Keep extra reserve bays clear of the intersection and its turning lanes.
      if(post.station&&post.extra&&!post.bay&&!saved&&Math.min(along,edge.length-along)<15)continue;
      const pose=saved||(post.bay&&shift===12?post.bay:null)||{x:edge.a.x+along*fx+offset*rx,z:edge.a.z+along*fz+offset*rz,a:a+(side<0?Math.PI:0)};
      if(relief&&!canStream(pose))continue;
      const style=post.swat?'van':'police';
      if(!spatial.canPlace({...pose,style},fleet,'land')&&!saved)continue;
      const v=makeCar(style,pose,pose.a,post.swat?'#384b4c':'#344957');
      if(post.swat){v.livery='swat';v.passengerCondition=saved?.passengerCondition}
      v.driver='police';v.postId=post.id;v.officerCondition=saved?.officerCondition;v.policeDuty=saved?.duty||(post.station?'station':'patrol');
      if(post.station)v.stationBay=saved?.home||{...point(pose),a:pose.a};
      v.cruise=8.5+i%5;v.speed=saved?clamp(saved.speed||0,0,32):post.station?0:v.cruise;
      // Splitting a street at a new junction changes old numeric edge IDs.
      const old=saved&&graph.edges[saved.edge];
      const coords=saved?.road;
      const sameStreet=old&&coords&&coords[0]===old.x1&&coords[1]===old.z1&&coords[2]===old.x2&&coords[3]===old.z2;
      const e=sameStreet?old:graph.nearestEdge(v).edge;
      v.nav=laneNav(e,v);fleet.push(v);return v;
    }
  }
  function populate(saved){
    // Called during initial world construction and when loading a save, before
    // frames begin. An empty roll after repeated cruiser thefts stays empty.
    for(let i=fleet.length-1;i>=0;i--)if(fleet[i].driver==='police')fleet.splice(i,1);
    const list=Array.isArray(saved?.units)?saved.units:null;
    posts.forEach((post,i)=>{
      const entry=list?.find(u=>u.id===post.id);
      const newPost=post.since&&(saved?.rosterVersion||0)<post.since;
      if(!list||valid(entry)&&Number.isFinite(entry.a)||newPost||post.extra&&!saved?.rosterVersion)place(post,i,entry);
    });
    air.restore(saved?.aircraft);foot.restore(saved?.foot,officers());
  }
  function patrol(v){
    const near=graph.nearestEdge(v);
    if(!near.edge)return;
    v.policeDuty=v.stationBay?'return':'patrol';v.nav=laneNav(near.edge,v);
    delete v.curb;delete v.responsePath;delete v.responseGoal;delete v.responseCheck;delete v.detour;delete v.maneuver;
  }
  function end(){
    air.resetCase(null);
    for(const f of foot.roster.values())f.engaged=false;
    for(const v of officers())if(v.policeDuty==='response'){
      if(v.officerOnFoot)v.policeDuty='regroup';else patrol(v);
    }
    reportedRide=null;lastKnown=searchOrigin=null;scanIn=0;contactTime=-1;observedVelocity={x:0,z:0};radio=elapsed=unseen=custody=level=recentGunfire=0;surrenderTime=-1;spotted=hadContact=false;
  }
  function report(p,stars=level||1,vehicle=null){
    reportedRide=vehicleReport(vehicle);
    const next=clamp(Math.ceil(stars),1,5);
    if(lastKnown&&elapsed>=radioDelay&&next>level)radio=Math.min(radio,backupInterval[next]);
    level=next;
    if(level>2){custody=0;surrenderTime=-1}
    if(!lastKnown){radio=radioDelay;elapsed=0;hadContact=spotted=false;}
    lastKnown=point(p);searchOrigin=null;unseen=0;contactTime=-1;observedVelocity={x:0,z:0};
  }
  function caseSnapshot(){
    if(!lastKnown)return null;
    return {...air.caseData(),reportedRide:reportedRide&&{...reportedRide},lastKnown:point(lastKnown),radio,elapsed,unseen,custody,surrenderTime,hadContact,recentGunfire,
      assignedPosts:[...new Set([...officers().filter(v=>v.policeDuty==='response').map(v=>v.postId),
        ...Array.from(foot.roster.values()).filter(f=>f.engaged).map(f=>f.id)])]};
  }
  function snapshot(){
    return {...caseSnapshot(),rosterVersion:3,aircraft:air.snapshot(),
      units:officers().map(v=>({id:v.postId,...point(v),a:v.a,speed:v.speed,duty:v.policeDuty,officerCondition:v.officerCondition,passengerCondition:v.passengerCondition,home:v.stationBay,edge:v.nav?.edge.index,road:v.nav&&[v.nav.edge.x1,v.nav.edge.z1,v.nav.edge.x2,v.nav.edge.z2]})),
      foot:foot.snap()};
  }
  function resumeCase(saved,heat,player){
    level=clamp(heat,0,5);recentGunfire=clamp(saved?.recentGunfire||0,0,9);custody=level<=2?clamp(saved?.custody||0,0,.99):0;
    surrenderTime=level<=2&&Number.isFinite(saved?.surrenderTime)?clamp(saved.surrenderTime,-1,12):-1;
    air.resetCase(saved);
    reportedRide=null;lastKnown=searchOrigin=null;scanIn=0;contactTime=-1;observedVelocity={x:0,z:0};radio=elapsed=unseen=0;spotted=hadContact=false;
    if(!heat){end();return}
    if(!valid(saved?.lastKnown)){report(player,heat);return}
    reportedRide=vehicleReport(saved.reportedRide);
    lastKnown=point(saved.lastKnown);radio=clamp(saved.radio||0,0,radioDelay+2);
    elapsed=clamp(saved.elapsed||0,0,180);unseen=clamp(saved.unseen||0,0,searchSeconds[level]);hadContact=!!saved.hadContact;
    if(Array.isArray(saved.assignedPosts)){
      const assigned=new Set(saved.assignedPosts);
      for(const v of officers())if(assigned.has(v.postId)&&!v.officerOnFoot?.actor.incapacitated)v.policeDuty='response';
      for(const f of foot.roster.values())if(assigned.has(f.id)&&!f.actor.incapacitated)f.engaged=true;
    }
  }
  function restore(saved,heat,player){populate(saved);resumeCase(saved,heat,player)}
  function route(v,goal){
    const snapped=graph.nearestEdge(goal).point;
    const path=graph.route(v,snapped,true,v.a);
    if(!path.length)return null;
    // The navigable road centreline starts at the nearest projected point.
    // Offset each segment onto the travel lane and meet adjacent lanes at turns.
    const points=path.filter((p,i)=>i===0||gap(p,path[i-1])>.15);
    if(points.length>1&&gap(points[1],graph.nearestEdge(v).point)<.3)points.shift();
    const lanes=[];
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],a=heading(p,q),mid={x:(p.x+q.x)/2,z:(p.z+q.z)/2};
      const road=graph.nearestEdge(mid).edge,k=laneCenter(road);
      const offset={x:Math.cos(a)*k,z:Math.sin(a)*k};
      if(i>1&&lanes.length){const last=lanes.at(-1);last.x=(last.x+p.x+offset.x)/2;last.z=(last.z+p.z+offset.z)/2;}
      lanes.push({x:q.x+offset.x,z:q.z+offset.z});
    }
    return lanes.length?lanes:[snapped];
  }
  function assign(available,goal){
    // An officer already on the street takes a local call, including an officer
    // driving back to the station. Distance is the connected route to the call.
    const roadGoal=graph.nearestEdge(goal).point;
    const order=available.sort((a,b)=>gap(a,roadGoal)-gap(b,roadGoal));
    let local=null,closest=null;
    for(const v of order){
      const limit=local?.metres??Math.max(localPatrolRange,closest?.metres??Infinity);
      if(gap(v,roadGoal)>limit+10)break;
      const path=route(v,goal);if(!path)continue;
      const metres=path.reduce((sum,p,i)=>sum+gap(i?path[i-1]:v,p),0);
      const candidate={v,path,metres};
      if(!closest||metres<closest.metres)closest=candidate;
      if(v.policeDuty!=='station'&&metres<=localPatrolRange&&(!local||metres<local.metres))local=candidate;
    }
    const unit=local||closest;
    if(unit){
      const {v,path}=unit;v.policeDuty='response';v.responsePath=path;v.responseGoal=point(goal);v.responseCheck=2;
      v.maneuver=null;v.detour=null;v.blocked=0;
    }
  }
  function clearSight(v,p,range=53){
    if(gap(v,p)>range)return false;
    const eye=(v.worldY??((world.heightAt?.(v.x,v.z)||0)+(v.y||0)))+1.58;
    const head=(p.worldY??((world.heightAt?.(p.x,p.z)||0)+(p.y||0)))+1.48;
    if(world.roomLineClear?.(v,p,eye,head)===false)return false;
    const steps=Math.ceil(gap(v,p)/1.4);
    for(let i=1;i<steps;i++){
      const t=i/steps;
      const sample={x:v.x+t*(p.x-v.x),z:v.z+t*(p.z-v.z)},height=eye+t*(head-eye);
      if(height<(world.heightAt?.(sample.x,sample.z)||0)+.12||spatial.hitAtHeight(sample,.12,height))return false;
    }
    return true;
  }
  // A street officer can see a person beyond a car, but the shot itself must
  // clear its body and any solid wall. An occupied target vehicle is the endpoint.
  function fireLine(from,to,targetCar,shooter,checkAllies=true){
    if(checkAllies&&allyBlocksShot(from,to,foot.actors(),shooter))return false;
    const d=gap(from,to),n=Math.max(1,Math.ceil(d/.7)),height=world.heightAt||(()=>0);
    const gunY=(from.worldY??(height(from.x,from.z)+(from.y||0)))+1.36,targetY=(to.worldY??(height(to.x,to.z)+(to.y||0)))+(targetCar?1.04:1.22);
    if(world.roomLineClear?.(from,to,gunY,targetY)===false)return false;
    const near=fleet.filter(v=>v!==targetCar&&(!v.y||v.y<2)&&
      v.x>=Math.min(from.x,to.x)-6&&v.x<=Math.max(from.x,to.x)+6&&v.z>=Math.min(from.z,to.z)-6&&v.z<=Math.max(from.z,to.z)+6);
    for(let i=1;i<n;i++){
      const t=i/n,p={x:from.x+t*(to.x-from.x),z:from.z+t*(to.z-from.z)};
      const shotHeight=gunY+t*(targetY-gunY);
      if(shotHeight<height(p.x,p.z)+.12||spatial.hitAtHeight(p,.08,shotHeight)||near.some(v=>Math.abs(v.x-p.x)<4&&Math.abs(v.z-p.z)<4&&spatial.touchesVehicle(p,.10,v)))return false;
    }
    return true;
  }
  function heardShot(p){
    if(!lastKnown)return;
    if(officers().some(v=>v.policeDuty==='response'&&gap(v,p)<63)||Array.from(foot.roster.values()).some(f=>f.engaged&&gap(f.actor,p)<63))recentGunfire=9;
  }
  function canSurrender(p){
    if(!lastKnown||level>2||surrenderTime>=0)return false;
    for(const f of foot.roster.values()){
      if(f.engaged&&f.phase==='pursue'&&!f.actor.duel&&!f.actor.fallen&&gap(p,f.actor)<=9&&clearSight(p,f.actor))return true;
    }
    return false;
  }
  function surrender(p){
    if(!canSurrender(p))return false;
    surrenderTime=0;return true;
  }
  function stationRelease(p,canStand){
    const nearest=stations.filter(s=>valid(s.door)&&valid(s.road)).sort((a,b)=>gap(p,a.door)-gap(p,b.door));
    for(const station of nearest){
      const a=heading(station.door,station.road),fx=Math.sin(a),fz=-Math.cos(a);
      // Walk out towards the forecourt. If a car is in front of the entrance,
      // use a clear point alongside the same public doorway.
      for(const ahead of [2.2,3.8,1.2,6,9])for(const side of [0,1.6,-1.6,3,-3,6,-6]){
        const at={x:station.door.x+fx*ahead-fz*side,z:station.door.z+fz*ahead+fx*side,a};
        if(canStand(at))return {at,station:station.id,name:station.name||(station.id==='downtown-precinct'?'Downtown Precinct':'Police precinct')};
      }
    }
    return null;
  }
  // If traffic has stopped in the approach lane, guide the cruiser along a
  // clear parallel line and rejoin the same route beyond the rear vehicle.
  function aroundTraffic(v,target,goal){
    if(gap(v,target)<7)return null;
    const a=heading(v,target),fx=Math.sin(a),fz=-Math.cos(a),rx=-fz,rz=fx;
    let blocker=null,nearest=18;
    for(const other of fleet){
      if(other===v||gap(other,goal)<3||other.style==='boat'||other.style==='seaplane')continue;
      const x=other.x-v.x,z=other.z-v.z,ahead=x*fx+z*fz;
      if(ahead>0&&ahead<nearest&&Math.abs(x*rx+z*rz)<2.2&&other.speed<6){blocker=other;nearest=ahead;}
    }
    if(!blocker)return null;
    for(const side of [-1,1]){
      const waypoint={x:blocker.x+3.3*rx*side+fx*1.5,z:blocker.z+3.3*rz*side+fz*1.5};
      const snap=graph.nearestEdge(waypoint);
      if(snap.d>snap.edge.w/2-.9)continue;
      const h=heading(v,waypoint);
      if([.35,.67,1].every(f=>spatial.canPlace({style:'police',a:h,x:v.x+f*(waypoint.x-v.x),z:v.z+f*(waypoint.z-v.z)},fleet,'land',v)))return waypoint;
    }
    return null;
  }
  function drive(v,dt,goal,stars,targetVisible,impact,stopAt=3.8,followSpeed=0){
    if(v.impactMotion)return;
    v.responseCheck=(v.responseCheck||0)-dt;
    if(!v.responsePath||v.responseCheck<=0&&gap(v.responseGoal,goal)>(followSpeed>5?6:12)){
      const path=route(v,goal);if(path){v.responsePath=path;v.responseGoal=point(goal);}
      v.responseCheck=followSpeed>5?.75:2.5;
    }
    const path=v.responsePath;
    if(!path?.length){v.speed=0;v.braking=true;return}
    while(path.length>1&&gap(v,path[0])<3.3)path.shift();
    const returning=v.policeDuty==='return';
    const closing=targetVisible&&gap(v,goal)<18;
    const routeTarget=closing?goal:path[0];
    v.trafficCheck=(v.trafficCheck||0)-dt;
    if(v.trafficCheck<=0){
      if(!v.detour||gap(v,v.detour)<2)v.detour=aroundTraffic(v,routeTarget,goal);
      v.trafficCheck=.6;
    }
    const target=v.detour||routeTarget,d=gap(v,target);
    if(v.maneuver){
      const c=v.maneuver(dt,v);
      if(c.finished||c.failed){
        v.maneuver=null;v.blocked=0;v.speed=0;
      }else{
        const speed=c.handbrake?0:clamp(v.speed+((c.throttle||0)*4-(c.brake||0)*5)*dt,-2.8,2.8);
        const a=v.a+speed*Math.tan((c.steer||0)*.58)*dt/2.65;
        spatial.move(v,a,Math.sin(a)*speed*dt,-Math.cos(a)*speed*dt,fleet,'land');
        v.speed=speed;v.braking=!!c.handbrake||c.brake>.1;
        return;
      }
    }
    const stop=returning?.2:closing?stopAt:1.5;
    const delta=turn(heading(v,target)-v.a);
    const final=!v.detour&&(closing||path.length===1);
    const closingSpeed=followSpeed>5?Math.min(followSpeed,Math.max(0,d-stop)*1.9):0;
    const desired=Math.min(returning?v.cruise:followSpeed>5?30+stars*2.4:19+stars*1.6,
      final?Math.sqrt(Math.max(0,9*(d-stop)))+closingSpeed:Infinity)*
      (1-Math.min(.80,Math.abs(delta)*.40));
    v.speed+=clamp(desired-v.speed,-dt*10,dt*(followSpeed>5?6.3:4.8));v.braking=desired<v.speed-.3;
    const a=turn(v.a+clamp(delta,-dt*2.05,dt*2.05));
    const run=Math.min(dt*v.speed,final?Math.max(0,d-stop):d),dx=Math.sin(a)*run,dz=-Math.cos(a)*run;
    const contacts=spatial.move(v,a,dx,dz,fleet,'land');
    if(contacts.length){
      for(const h of contacts)impact(v,h,Math.sin(a)*v.speed,-Math.cos(a)*v.speed);
      v.speed*=Math.exp(-dt*5);
      v.blocked=(v.blocked||0)+dt;
      if(v.blocked>1.1&&d>6){
        const h=heading(v,routeTarget),ahead=Math.min(12,gap(v,routeTarget));
        const merge={x:v.x+Math.sin(h)*ahead,z:v.z-Math.cos(h)*ahead,a:h};
        const clear=(x,z,a)=>{
          const near=graph.nearestEdge({x,z});
          return near.d<near.edge.w/2+2&&spatial.canPlace({x,z,a,style:'police'},fleet,'land',v);
        };
        v.maneuver=createManeuver(v,merge,clear);v.detour=null;v.blocked=0;
      }
    }else v.blocked=0;
  }
  function returnToStation(v,dt,impact){
    drive(v,dt,v.stationBay,0,true,impact);
    if(gap(v,v.stationBay)<1.2){
      v.speed=0;v.braking=true;v.policeDuty='station';v.responsePath=null;v.maneuver=null;
    }
  }
  function curbNear(v,goal){
    // Stop on the verge on the same side as the approaching lane. A blocked
    // verge falls back to a stop in the road rather than crossing parked cars.
    const near=graph.nearestEdge(goal),e=near.edge;
    if(!e)return null;
    const a=heading(e.a,e.b),fx=Math.sin(a),fz=-Math.cos(a),rx=-fz,rz=fx;
    const sign=Math.cos(v.a-a)<0?-1:1;
    for(const back of [6,10,3])for(const offset of [e.w/2+1.45,e.w/2-.95,laneCenter(e)]){
      const at={x:near.point.x+sign*(rx*offset-fx*back),z:near.point.z+sign*(rz*offset-fz*back)};
      const angle=a+(sign<0?Math.PI:0);
      if(spatial.canPlace({...at,a:angle,style:'police'},fleet,'land',v))return at;
    }
    return null;
  }
  function respond(v,dt,stars,player,inside,vehicle,impact){
    const observation=observe(v,player,perceptionTime,!inside,vehicle?82+stars*5:59+stars*2),seen=!!observation;
    if(seen)sighting(observation.position,vehicle,observation.time);
    if(!seen&&!spotted&&unseen>2.5){
      const goal=searchGoal(v,v);
      if(goal!==lastKnown){
        delete v.curb;drive(v,dt,goal,stars,false,impact);return;
      }
    }
    const nearRoad=gap(v,graph.nearestEdge(lastKnown).point)<25;
    const tracked=seen&&reportedRide;
    const slowTarget=!tracked||tracked.speed<3.6;
    if(!nearRoad||!slowTarget)delete v.curb;
    else if(!v.curb||gap(v.curb.goal,lastKnown)>5){
      const bay=curbNear(v,lastKnown);
      v.curb={at:bay||point(v),goal:point(lastKnown)};
    }
    const bay=v.curb?.at;
    const pursuit=tracked&&gap(v,lastKnown)>25?interceptStreet(graph,lastKnown,observedVelocity,v.responseRank):lastKnown;
    v.policeTactic=bay?'dismount':pursuit!==lastKnown?'intercept':seen?'follow':'search';
    drive(v,dt,bay||pursuit,stars,!!bay||seen,impact,bay ? .3 : 3.8,tracked?tracked.speed:0);
    if(bay&&gap(v,bay)<2.7&&Math.abs(v.speed)<3&&foot.begin(v))return;
    if(stars>=3&&slowTarget&&seen&&Math.abs(v.speed)<3&&gap(v,lastKnown)<38&&
      (v.blocked>.4||fleet.some(other=>other!==v&&other.officerOnFoot&&gap(v,other)<15))){foot.begin(v);return}
    if(bay&&v.blocked>.65&&Math.abs(v.speed)<1&&gap(v,lastKnown)<20)foot.begin(v);
  }
  function tick(dt,stars,player,inside,vehicle,impact,arrest,shoot){
    perceptionTime+=dt;level=stars;recentGunfire=Math.max(0,recentGunfire-dt);
    if(level>2){custody=0;surrenderTime=-1}
    const active=stars>0&&!!lastKnown;
    const room=inside&&typeof inside==='object'?world.streamedRoom?.(inside):null;
    const groundHidden=!!inside&&!room,airHidden=!!inside&&room?.site?.type!=='zoo';
    const airborneContact=air.tick(dt,stars,lastKnown,player,airHidden);
    if(!active&&!foot.roster.size)return false;
    spotted=airborneContact;
    if(airborneContact&&air.contact)sighting(air.contact.position,vehicle,air.contact.time)
    if(active){
      elapsed+=dt;radio-=dt;
      const units=officers(),responding=units.filter(v=>v.policeDuty==='response'&&!v.officerOnFoot?.actor.incapacitated);
      responding.sort((a,b)=>gap(a,lastKnown)-gap(b,lastKnown)).forEach((v,i)=>v.responseRank=i);
      scanIn-=dt;
      if(elapsed>=radioDelay&&!groundHidden&&scanIn<=0){
        scanIn=.3;
        if(units.some(v=>v.policeDuty==='patrol'&&!v.officerOnFoot&&(gap(v,player)<12||Math.cos(turn(heading(v,player)-v.a))>-.2)&&clearSight(v,player,vehicle?82:58)))sighting(player,vehicle);
      }
      const deployed=Array.from(foot.roster.values());
      const stranded=deployed.filter(f=>!f.passenger&&!f.car&&f.engaged&&!f.actor.incapacitated&&gap(f.actor,lastKnown)<50).length;
      if(radio<=0&&responding.length+stranded<responseLimit[stars]){
        const special=responding.filter(v=>v.livery==='swat').length;
        const wantSpecial=stars>=4&&responding.length>=2&&special<stars-3;
        const fresh=units.filter(v=>v.policeDuty!=='response'&&!v.officerOnFoot&&!v.passengerOnFoot);
        const vans=wantSpecial?fresh.filter(v=>v.livery==='swat'):[];
        const available=vans.length?vans:fresh.filter(v=>v.livery!=='swat'||wantSpecial);
        if(!available.length&&elapsed>35){
          const i=posts.findIndex(p=>p.station&&(!p.swat||wantSpecial)&&!foot.roster.has(p.id)&&!units.some(v=>v.postId===p.id)&&canStream(p.at));
          if(i>=0){const relief=place(posts[i],i,null,true);if(relief)available.push(relief);}
        }
        const walker=deployed.filter(f=>!f.engaged&&!f.actor.incapacitated&&gap(f.actor,lastKnown)<48)
          .sort((a,b)=>gap(a.actor,lastKnown)-gap(b.actor,lastKnown))[0];
        if(walker){walker.engaged=true;if(walker.car)walker.car.policeDuty='response';}
        else assign(available,lastKnown);
        radio=backupInterval[stars];
      }
      for(const v of units)if(v.policeDuty==='response'&&!v.officerOnFoot&&!v.passengerOnFoot)respond(v,dt,stars,player,groundHidden,vehicle,impact);
    }
    let contact=false;
    for(const f of foot.roster.values()){
      const responding=active&&f.engaged;
      const seen=responding&&!groundHidden&&!f.actor.duel&&!f.actor.fallen&&clearSight(f.actor,player);
      if(seen)sighting(player,vehicle);
      const armed=responding&&surrenderTime<0&&(stars>=3||recentGunfire>0);
      const caught=foot.tick(f,dt,{stars:responding?stars:0,player,vehicle,seen,goal:responding&&!spotted&&unseen>2.5?searchGoal(f,f.actor):lastKnown,armed,fireLine:(from,to,target)=>fireLine(from,to,target,f.actor),coverLine:(from,to,target)=>fireLine(from,to,target,f.actor,false),shoot},v=>{
        if(v.officerOnFoot||v.passengerOnFoot)return;
        if(!responding){patrol(v);return}
        v.policeDuty='response';delete v.responsePath;delete v.curb;
      });
      if(caught)contact=true;
    }
    if(!active)return false;
    if(surrenderTime>=0){
      surrenderTime+=dt;
      // A parked vehicle can cut off an officer partway through the approach.
      // Give control back if nobody can physically reach the raised hands.
      if(!contact&&surrenderTime>12)surrenderTime=-1;
    }
    if(stars<=2){
      const bookingSeconds=surrenderTime>=0?1.4:vehicle?18:5.5;
      custody=clamp(custody+(contact?dt/bookingSeconds:-dt*.85),0,1);
    }
    if(custody===1){arrest();return false}
    const searching=hadContact||inside||gap(player,lastKnown)>65||elapsed>100;
    if(spotted)unseen=0;else if(searching)unseen+=dt;
    return unseen>=searchSeconds[level];
  }
  return {aircraft:air.units,disableAir:air.disable,get special(){return officers().filter(v=>v.livery==='swat'&&v.policeDuty==='response').length},populate,report,heardShot,end,snapshot,restore,caseSnapshot,resumeCase,tick,returnToStation,actors:foot.actors,takeCruiser:foot.take,canSurrender,surrender,stationRelease,
    get assigned(){return officers().filter(v=>v.policeDuty==='response'&&!v.officerOnFoot?.actor.incapacitated).length+
      Array.from(foot.roster.values()).filter(f=>!f.passenger&&!f.car&&f.engaged&&!f.actor.incapacitated).length},
    get reportedRide(){return reportedRide},get surrenderTime(){return surrenderTime},
    get custody(){return custody},get escape(){return level?unseen/searchSeconds[level]:0},
    get phase(){return !lastKnown?'':spotted||hadContact&&unseen<1.5?'PURSUIT':unseen>=1.5?'SEARCH':'DISPATCH'}};
}
