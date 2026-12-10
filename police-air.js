// Air crews have permanent pads in the city. The dispatch clock, travel and
// landing all use simulation time so pausing or reloading cannot skip a flight.
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const turn=x=>Math.atan2(Math.sin(x),Math.cos(x));
const toward=(x,y,step)=>x+clamp(y-x,-step,step);
const modes=['parked','launch','enroute','orbit','return','landing','falling','grounded'];

function airfields(world){
  const terrain=world.heightAt||(()=>0),blocks=world.blocks||[];
  const sites=[...(world.policeStations||[]),...(world.venues||[]).filter(v=>v.type==='police')];
  const apron=world.places?.find(p=>p.id===(world.kind==='state'?'milezeroapron':'airport'));
  if(apron)sites.push(apron);
  const pads=[];
  for(const site of sites){
    let pad;
    if(site.footprints?.length){
      const place=site.footprints[0],p=place.toWorld({x:-place.w*.14,z:0});
      pad={...p,y:terrain(p.x,p.z)+9.08};
    }else{
      const p=site.door||site.road||site;
      const roof=blocks.filter(b=>b.w>=13&&b.d>=12&&b.h>=3&&gap(b,p)<120)
        .sort((a,b)=>gap(a,p)-gap(b,p))[0];
      if(roof)pad={x:roof.x,z:roof.z,y:(roof.baseY??terrain(roof.x,roof.z))+roof.h+.12,a:roof.a||0};
      else{
        // A raised station pad also works on small maps with a bare precinct.
        const a=site.bay?.a||0;
        pad={x:p.x-10*Math.cos(a),z:p.z-10*Math.sin(a),a,y:terrain(p.x,p.z)+.14};
      }
    }
    if(!pads.some(other=>gap(pad,other)<14))pads.push({...pad,id:site.id});
  }
  return pads;
}

// Store highest rooftop or terrain by flight cell. Flight uses this only for
// clearance; spotlight visibility uses the world's own collision geometry.
function skyline(world){
  const cell=32,roofs=new Map(),height=world.heightAt||(()=>0);
  for(const b of world.blocks||[]){
    if(!Number.isFinite(b.h))continue;
    const c=Math.abs(Math.cos(b.a||0)),s=Math.abs(Math.sin(b.a||0));
    const w=(c*b.w+s*b.d)*.5+5,d=(s*b.w+c*b.d)*.5+5,h=(b.baseY??height(b.x,b.z))+b.h;
    for(let x=Math.floor((b.x-w)/cell);x<=Math.floor((b.x+w)/cell);x++)
      for(let z=Math.floor((b.z-d)/cell);z<=Math.floor((b.z+d)/cell);z++){
        const k=x+','+z;roofs.set(k,Math.max(roofs.get(k)??-Infinity,h));
      }
  }
  return p=>Math.max(height(p.x,p.z),roofs.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))??-Infinity);
}
export function createAirSupport(world,spatial){
  const pads=airfields(world),ground=world.heightAt||(()=>0);
  let highest,airAge=0,secondAge=0,time=0,contact=null;
  const units=pads.map((base,i)=>({...base,base,index:i,phase:'parked',speed:0,clock:0,rotor:0,rpm:0,seen:false}));
  const assigned=u=>['launch','enroute','orbit'].includes(u.phase);
  function disable(u){
    if(!units.includes(u)||u.phase==='parked'||u.phase==='grounded'||u.phase==='falling')return false;
    Object.assign(u,{phase:'falling',clock:0,beam:null,seen:false,roll:0});
    return true;
  }
  function tickUnit(u,dt,report,player,hidden){
    if(u.phase==='parked')return false;
    if(u.phase==='falling'){
      u.clock+=dt;u.y-=dt*(3.5+u.clock*7);u.roll=Math.min(.9,u.clock*.7);
      u.a=turn(u.a+dt*.85);u.rotor+=dt*11;
      if(u.y<=ground(u.x,u.z)+.25||spatial.hitAtHeight(u,.6,u.y)){
        u.phase='grounded';u.clock=0;u.speed=u.rpm=0;u.y=Math.max(ground(u.x,u.z)+.2,u.y);
      }
      return false;
    }
    if(u.phase==='grounded'){
      u.clock+=dt;
      if(u.clock>36&&gap(u,player)>430&&gap(u.base,player)>430){
        Object.assign(u,u.base,{phase:'parked',clock:0,roll:0,rpm:0,rotor:0});
      }
      return false;
    }
    u.clock+=dt;u.rpm=toward(u.rpm,1,dt*.44);u.rotor=(u.rotor+dt*u.rpm*29)%(Math.PI*2);
    if(u.phase==='launch'){
      if(u.clock>1.7)u.y=toward(u.y,u.base.y+18,dt*6);
      if(u.y>=u.base.y+18)u.phase=report?'enroute':'return';
      return false;
    }
    if(u.phase==='landing'){
      u.y=toward(u.y,u.base.y,dt*5.5);
      if(u.y===u.base.y){
        u.rpm=toward(u.rpm,0,dt*.98);
        if(u.rpm<.01)Object.assign(u,{phase:'parked',rpm:0,clock:0,rotor:0,a:u.base.a||0});
      }
      return false;
    }
    const returning=u.phase==='return',goal=returning?u.base:report;
    if(!goal)return false;
    if(!returning&&gap(u,goal)<81)u.phase='orbit';
    if(u.phase==='orbit'&&gap(u,goal)>105)u.phase='enroute';
    const angle=u.clock*.21+u.index*2.5;
    let destination=goal;
    if(u.phase==='orbit'){
      const radius=32+u.index*4;
      destination={x:goal.x+Math.sin(angle)*radius,z:goal.z+Math.cos(angle)*radius};
    }
    const dist=gap(u,destination),dx=(destination.x-u.x)/(dist||1),dz=(destination.z-u.z)/(dist||1);
    const desired=Math.min(u.phase==='orbit'?17:70,Math.sqrt(dist*10));
    u.speed=toward(u.speed,desired,dt*(desired>u.speed?9:14));
    // Look ahead far enough to climb before crossing high terrain or a roof.
    const ahead=Math.min(dist,Math.max(20,u.speed*3.5));
    u.recheck=(u.recheck||0)-dt;
    if(u.recheck<=0){
      highest??=skyline(world);u.recheck=.26;
      const clear=returning&&dist<24?11:u.phase==='orbit'?30+u.index*6:42;
      u.floor=highest(u)+clear;
      for(let s=1;s<=Math.ceil(ahead/20);s++){
        const step=Math.min(ahead,s*20);
        u.floor=Math.max(u.floor,highest({x:u.x+dx*step,z:u.z+dz*step})+clear);
      }
    }
    u.y=toward(u.y,u.floor,dt*(u.y<u.floor?13:7));
    const travel=Math.min(dist,u.speed*dt)*(u.floor-u.y>22?.16:1);
    u.x+=dx*travel;u.z+=dz*travel;
    if(dist>.08)u.a=turn(u.a+clamp(turn(Math.atan2(dx,-dz)-u.a),-dt*1.7,dt*1.7));
    if(returning&&dist<.24){Object.assign(u,{x:u.base.x,z:u.base.z,phase:'landing',speed:0});return false}
    if(u.phase!=='orbit'){u.beam=null;u.seen=false;return false}
    u.scan=(u.scan||0)-dt;
    if(u.scan<=0){
      u.scan=.23;u.seen=!hidden&&gap(u,player)<94;u.observation=null;
      if(u.seen){
        const targetY=(player.worldY??(ground(player.x,player.z)+(player.y||0)))+1.28;
        if(world.roomLineClear?.(u,player,u.y,targetY)===false)u.seen=false;
        const n=Math.max(2,Math.ceil(Math.hypot(gap(u,player),u.y-targetY)/2.4));
        for(let i=1;u.seen&&i<n;i++){
          const t=i/n,p={x:u.x+(player.x-u.x)*t,z:u.z+(player.z-u.z)*t},y=u.y+(targetY-u.y)*t;
          if(y<ground(p.x,p.z)+.12||spatial.hitAtHeight(p,.06,y)){u.seen=false;break}
        }
      }
    }
    if(hidden){u.seen=false;u.observation=null}
    if(u.seen&&!u.observation)u.observation={position:{x:player.x,z:player.z},time};
    if(u.seen&&u.observation&&(!contact||u.observation.time>contact.time))contact=u.observation;
    // A search that has lost sight sweeps the last reported street.
    const mark=u.seen&&!hidden?u.observation.position:{x:goal.x+13*Math.sin(angle*.84),z:goal.z+10*Math.cos(angle*1.26)};
    u.beam={x:mark.x,z:mark.z,y:ground(mark.x,mark.z)+.12,r:6.5+u.index*.8};
    return u.seen&&!hidden;
  }
  function tick(dt,stars,report,player,hidden){
    time+=dt;contact=null;
    airAge=report&&stars>=4?Math.min(60,airAge+dt):0;
    secondAge=report&&stars>=5?Math.min(60,secondAge+dt):0;
    const wanted=Number(airAge>=8)+Number(secondAge>=18&&airAge>=8);
    const onCall=units.filter(assigned);
    while(onCall.length>wanted){
      const u=onCall.pop();u.phase='return';u.beam=null;u.seen=false;
    }
    if(onCall.length<wanted&&report){
      const next=units.filter(u=>['parked','landing','return'].includes(u.phase)).sort((a,b)=>gap(a,report)-gap(b,report))[0];
      if(next){next.phase=next.phase==='parked'||next.phase==='landing'?'launch':'enroute';next.clock=0;next.scan=0;next.recheck=0}
    }
    let found=false;
    for(const u of units)if(tickUnit(u,dt,report,player,hidden))found=true;
    return found;
  }
  function resetCase(record){
    airAge=clamp(Number(record?.airAge)||0,0,60);secondAge=clamp(Number(record?.secondAge)||0,0,60);
    if(!record)for(const u of units)if(assigned(u)){u.phase='return';u.beam=null;u.seen=false}
  }
  function restore(records){
    for(const u of units){
      const r=Array.isArray(records)&&records.find(p=>p?.id===u.id);
      Object.assign(u,u.base,{phase:'parked',rpm:0,rotor:0,speed:0,clock:0,roll:0,seen:false,beam:null,recheck:0,scan:0});
      if(!r||!modes.includes(r.phase)||r.phase==='parked'||![r.x,r.y,r.z,r.a].every(Number.isFinite))continue;
      Object.assign(u,{phase:r.phase,x:r.x,y:r.y,z:r.z,a:r.a,speed:clamp(Number(r.speed)||0,0,70),rotor:Number(r.rotor)||0,
        rpm:clamp(Number(r.rpm)||0,0,1),roll:clamp(Number(r.roll)||0,0,.9),clock:Math.max(0,Number(r.clock)||0)});
    }
  }
  return {units,tick,disable,resetCase,restore,get contact(){return contact},caseData:()=>({airAge,secondAge}),
    snapshot:()=>units.filter(u=>u.phase!=='parked').map(({id,phase,x,y,z,a,speed,rpm,rotor,clock,roll})=>({id,phase,x,y,z,a,speed,rpm,rotor,clock,roll}))};
}
