import {stridePhase} from './locomotion.js';
import {laneCenter} from './road-network.js';
const gap=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const bearing=(p,q)=>Math.atan2(q.x-p.x,p.z-q.z);
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
const point=p=>({x:p.x,z:p.z});
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const paint=['#8cabb3','#aa705e','#b5a387','#66887a','#767082'];
const emsPhases=['radio','outbound','unload','approach','attend','walkBack','return'];
function roadPath(graph,car,goal,parking){
  const line=graph.route(car,goal,true,car.a);
  if(!line?.length)return [];
  const nodes=[];
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i],d=gap(p,q);if(d<.22)continue;
    const a=bearing(p,q),road=graph.nearestEdge({x:(p.x+q.x)/2,z:(p.z+q.z)/2}).edge;
    const lane=road?laneCenter(road):1.6,dx=Math.cos(a)*lane,dz=Math.sin(a)*lane;
    if(i===1&&gap(car,{x:p.x+dx,z:p.z+dz})>3)nodes.push({x:p.x+dx,z:p.z+dz});
    nodes.push({x:q.x+dx,z:q.z+dz});
  }
  if(parking||!nodes.length)nodes.push(point(goal));
  return nodes;
}
export function createCityFleet(world,graph,fleet,createCar,spatial,player,personAt,clock){
  const bases=world.parkingBays||[],jobs=new Map(),medics=new Map(),units=new Map();
  const idOf=v=>v.parkingBayId;
  function restore(saved,owned=[]){
    const held=new Set(owned.filter(Boolean));jobs.clear();medics.clear();units.clear();
    for(let i=fleet.length-1;i>=0;i--)if(idOf(fleet[i])&&!held.has(fleet[i]))fleet.splice(i,1);
    const records=new Map((Array.isArray(saved)?saved:[]).filter(r=>r&&typeof r.id==='string').map(r=>[r.id,r]));
    for(const [i,bay] of bases.entries()){
      if(!bay.occupied||bay.kind==='police'||bay.kind==='accessible')continue;
      const prior=records.get(bay.id),isAmbulance=bay.kind==='ambulance',loading=bay.kind==='loading';
      let v=fleet.find(c=>idOf(c)===bay.id);
      if(!v){
        const where=valid(prior)&&Number.isFinite(prior.a)?prior:bay;
        v=createCar(isAmbulance||loading?'van':bay.kind==='taxi'?'taxi':['sedan','suv','coupe'][i%3],where,where.a,isAmbulance?'#f1eadf':loading?'#c4aa88':paint[i%paint.length]);
        if(!spatial.canPlace(v,fleet,'land'))continue;
        v.parkingBayId=bay.id;fleet.push(v);
      }
      units.set(bay.id,v);
      if(isAmbulance)v.livery='ambulance';
      if(loading)v.livery='parcel';
      if(held.has(v))continue;
      const staffed=prior?prior.staffed:isAmbulance||bay.kind==='taxi'||loading;
      v.waitingDriver=!!staffed;
      if(!isAmbulance||!staffed)continue;
      const j=prior?.job;
      if(j&&valid(j.target)&&emsPhases.includes(j.phase)){
        const job={phase:j.phase,elapsed:Math.max(0,Number(j.elapsed)||0),target:j.target,site:j.site,patient:j.patient,bay,
          medic:valid(j.medic)?{...j.medic}:null,path:[],stuck:0};
        if(job.medic){medics.set(bay.id,job.medic);v.waitingDriver=false}
        jobs.set(v,job);
      }
    }
  }
  function call(patient){
    // Each casualty has one call. A unit only accepts a reachable service area.
    if(!patient||patient.dutyOfficer||patient.role==='paramedic'||!valid(patient)||patient.health>55)return;
    for(const j of jobs.values()){
      if(j.patient===patient.id){
        if(j.phase==='attend')change(j,'walkBack');
        return;
      }
      if(gap(patient,j.target)<18)return;
    }
    const options=bases.filter(b=>{
      const v=units.get(b.id);
      return b.kind==='ambulance'&&v&&v.waitingDriver&&!v.occupied&&!v.inactiveLead&&!v.boarding&&!jobs.has(v);
    }).sort((a,b)=>gap(a,patient)-gap(b,patient));
    const bay=options[0];if(!bay||gap(bay,patient)>(world.kind==='state'?6300:850))return;
    const site=patient.indoorSite&&(world.venues||[]).find(s=>s.id===patient.indoorSite);
    jobs.set(units.get(bay.id),{phase:'radio',elapsed:0,target:point(patient),site:site?.id,patient:patient.id,bay,path:[],stuck:0});
  }
  function change(j,phase){j.phase=phase;j.elapsed=0;j.path=[];j.stuck=0}
  function release(v,j){
    jobs.delete(v);medics.delete(j.bay.id);v.emergencyLights=false;v.speed=0;
  }
  function medicWalk(p,target,dt){
    const a=bearing(p,target),d=gap(p,target);
    if(d<1.25)return true;
    for(const offset of [0,.51,-.51,1.12,-1.12,1.55,-1.55]){
      const angle=a+offset,step=Math.min(d,dt*2.7),q={x:p.x+step*Math.sin(angle),z:p.z-step*Math.cos(angle)};
      if(spatial.hit(q,.27)||world.ground(q.x,q.z)==='water'||fleet.some(v=>gap(v,q)<1.62))continue;
      Object.assign(p,q,{a:angle,pose:'carryCase',walk:stridePhase(p.walk,step,2.7),speed:2.7});return false;
    }
    p.walk=p.speed=0;return false;
  }
  function drive(v,j,goal,dt,parking){
    if(!j.path.length)j.path=roadPath(graph,v,goal,parking);
    if(!j.path.length)return false;
    let target=j.path[0],d=gap(v,target);
    while(d<2.5&&j.path.length>1){j.path.shift();target=j.path[0];d=gap(v,target)}
    if(parking&&j.path.length===1&&d<3){
      const delta=turn(j.bay.a-v.a),yaw=v.a+Math.max(-dt*.92,Math.min(dt*.92,delta));
      const shift=Math.min(1,dt*.95/Math.max(.01,d));
      spatial.move(v,yaw,(goal.x-v.x)*shift,(goal.z-v.z)*shift,fleet,'land');
      v.speed=0;v.braking=true;return gap(v,goal)<.08&&Math.abs(turn(j.bay.a-v.a))<.04;
    }
    if(!parking&&j.path.length===1&&d<3.0){v.speed=0;v.braking=true;return true}
    const a=bearing(v,target),da=turn(a-v.a),next=v.a+Math.max(-dt*1.95,Math.min(dt*1.95,da));
    const cruise=Math.max(1.6,Math.min(parking?12:18,18/(1+3.6*Math.abs(da)),j.path.length===1?Math.sqrt(Math.max(.5,5.5*d)):60));
    const start=point(v);v.speed+=Math.max(-dt*9,Math.min(dt*3.8,cruise-v.speed));
    spatial.move(v,next,Math.sin(next)*v.speed*dt,-Math.cos(next)*v.speed*dt,fleet,'land');
    const distance=gap(start,v);v.braking=cruise<v.speed-.2;j.stuck=distance<dt*.15?j.stuck+dt:0;
    if(j.stuck>1.5)v.speed=0;
    if(j.stuck>5&&!parking&&gap(v,goal)<32)return true;
    if(j.stuck>8){j.path=[];j.stuck=0}
    return false;
  }
  function steadyPatient(patient,medic){
    const prev=patient.duel,now=clock();
    if(patient.incapacitated||!patient.health)return;
    if(prev?.phase==='care'){prev.end=now+.35;return}
    if(prev&&(!['fall','flee'].includes(prev.phase)||prev.alarm))return;
    patient.duel={phase:'care',pose:prev?.phase==='fall'&&patient.pose!=='rise'?'down':'receiveCare',start:now,end:now+.35};
    patient.a=bearing(patient,medic);
  }
  function tick(dt,stars){
    for(const [v,j] of jobs){
      if(v.occupied||v.inactiveLead||v.boarding||!fleet.includes(v)||(!j.medic&&!v.waitingDriver)){release(v,j);continue}
      j.elapsed+=dt;
      const site=j.site&&world.venues?.find(s=>s.id===j.site),pickup=site?.exteriorDoor||j.target;
      if(j.phase==='radio'){
        if(j.elapsed>=3.5){change(j,'outbound');v.emergencyLights=true}continue;
      }
      if(j.phase==='outbound'){
        v.emergencyLights=true;
        if(drive(v,j,graph.nearestEdge(pickup).point,dt,false)){v.speed=0;change(j,'unload')}continue;
      }
      if(j.phase==='return'){
        v.emergencyLights=false;
        if(drive(v,j,j.bay,dt,true)){v.waitingDriver=true;release(v,j)}continue;
      }
      const door={x:v.x-Math.cos(v.a)*1.77,z:v.z-Math.sin(v.a)*1.77};
      if(j.phase==='unload'){
        if(j.elapsed<1.05||stars>=3&&gap(player,v)<55)continue;
        j.medic={id:'paramedic/'+j.bay.id,role:'paramedic',color:'#527879',...door,a:v.a,walk:0,pose:'carryCase',actionT:0};
        v.waitingDriver=false;medics.set(j.bay.id,j.medic);change(j,'approach');continue;
      }
      const p=j.medic;if(!p){change(j,'return');v.waitingDriver=true;continue}
      const live=personAt(p.id);
      if(live?.incapacitated){v.waitingDriver=false;release(v,j);continue}
      if(live?.duel){j.interrupted=true;continue}
      if(j.interrupted&&live){Object.assign(p,point(live));j.interrupted=false;change(j,'walkBack')}
      if(j.phase==='approach'){
        const patient=j.patient!=null&&personAt(j.patient);
        if(patient&&valid(patient)&&gap(patient,j.target)<15&&!site)Object.assign(j.target,point(patient));
        if(medicWalk(p,pickup,dt)){
          change(j,'attend');p.walk=p.speed=0;p.a=bearing(p,pickup);
          if(patient&&gap(p,patient)<2.5)steadyPatient(patient,p);
        }
        else if(j.elapsed>26)change(j,'walkBack');
      }else if(j.phase==='attend'){
        const patient=personAt(j.patient),reached=patient&&gap(p,patient)<2.5;
        // At an indoor address the crew waits at the entrance unless the patient is in reach.
        if(!reached){
          p.pose='carryCase';p.walk=p.speed=0;
          if(!site||j.elapsed>=7)change(j,'walkBack');
          continue;
        }
        if(patient.duel?.alarm){change(j,'walkBack');continue}
        steadyPatient(patient,p);
        p.pose='attend';p.a=bearing(p,patient);p.walk=0;p.actionT=Math.min(1,j.elapsed/.75);
        if(j.elapsed>=7){
          if(patient.health>0&&!patient.incapacitated)patient.health=Math.min(100,patient.health+16);
          change(j,'walkBack');
        }
      }else if(j.phase==='walkBack'&&medicWalk(p,door,dt)){
        medics.delete(j.bay.id);j.medic=null;v.waitingDriver=true;change(j,'return');
      }
    }
  }
  function snapshot(){
    return [...units].filter(([,v])=>fleet.includes(v)).map(([id,v])=>{
      const j=jobs.get(v);
      return {id,...point(v),a:v.a,staffed:!!(v.waitingDriver||j?.medic),job:j&&{phase:j.phase,elapsed:j.elapsed,
        target:j.target,site:j.site,patient:j.patient,medic:j.medic&&{...j.medic}}};
    });
  }

  return {restore,call,tick,snapshot,people:()=>[...medics.values()],get calls(){return [...jobs.values()].map(j=>({phase:j.phase,bay:j.bay.id,patient:j.patient}))}};
}
