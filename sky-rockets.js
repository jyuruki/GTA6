import {addBlast,blastLifetime} from './explosion-effects.js';
// Moving sky traffic and the game's launcher share absolute world coordinates.
const tau=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const along=(p,d,t)=>({x:p.x+d.x*t,y:p.y+d.y*t,z:p.z+d.z*t});
function unit(x,y,z){
  const n=Math.hypot(x,y,z);
  return n>1e-7?{x:x/n,y:y/n,z:z/n}:null;
}
function boxHit(from,d,limit,box,y,hx,hy,hz){
  if(Math.abs(box.x-from.x)>limit+hx+hz||Math.abs(box.z-from.z)>limit+hx+hz)return Infinity;
  const c=Math.cos(box.a||0),s=Math.sin(box.a||0),x=from.x-box.x,z=from.z-box.z;
  let near=0,far=limit;
  for(const [v,k,h] of [[x*c+z*s,d.x*c+d.z*s,hx],[from.y-y,d.y,hy],[-x*s+z*c,-d.x*s+d.z*c,hz]]){
    if(Math.abs(k)<1e-8){if(Math.abs(v)>h)return Infinity;continue}
    const a=(-h-v)/k,b=(h-v)/k;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
    if(near>far)return Infinity;
  }
  return near;
}
function fly(p){
  const t=p.angle;
  p.x=p.cx-p.rx*Math.cos(t);p.z=p.cz+p.rz*Math.sin(t);
  p.y=p.alt+Math.sin(t*2)*3;p.a=Math.atan2(p.rx*Math.sin(t),-p.rz*Math.cos(t));
  p.roll=-.21+.07*Math.cos(t);p.tilt=.035*Math.cos(t*2);
}
function circuits(world,ground){
  if(world.kind!=='state')return [];
  const paths=[];
  for(const [id,rx,rz,paint] of [['beach',72,108,'#c34435'],['milezeroapron',109,89,'#248f9f']]){
    const mark=world.places?.find(p=>p.id===id);
    if(!mark)continue;
    const cx=mark.x+rx,cz=mark.z;
    let high=ground(mark.x,mark.z);
    for(let i=0;i<32;i++)high=Math.max(high,ground(cx-rx*Math.cos(tau*i/32),cz+rz*Math.sin(tau*i/32)));
    for(const b of world.blocks||[]){
      if(Math.abs(b.x-cx)<=rx+(b.w||0)/2+8&&Math.abs(b.z-cz)<=rz+(b.d||0)/2+8)
        high=Math.max(high,(b.baseY??ground(b.x,b.z))+(b.h||0));
    }
    const p={id,paint,cx,cz,rx,rz,alt:Math.max(ground(mark.x,mark.z)+54,high+15),angle:0,state:'flying',clock:0};
    fly(p);paths.push(p);
  }
  return paths;
}
export function createSkyTraffic(world,spatial,{cars,air,disableAir,hitCar,onImpact}){
  const ground=world.heightAt||(()=>0),planes=circuits(world,ground),rockets=[],bursts=[];
  const scene={planes:[],rockets,bursts};
  let enabled=false;
  function trace(from,d,range,ignore,aimAllowance=0){
    let limit=range,target=null;
    function offer(who,n){if(n<limit){target=who;limit=n}}
    for(const p of scene.planes)if(p.state==='flying'){
      offer(p,boxHit(from,d,limit,p,p.y,.84+aimAllowance,1+aimAllowance,3.38));
      offer(p,boxHit(from,d,limit,p,p.y,4.68,.46+aimAllowance,1.05+aimAllowance));
    }
    for(const u of air())if(['launch','enroute','orbit','return','landing'].includes(u.phase))
      offer(u,boxHit(from,d,limit,u,u.y+1.40,1.52+aimAllowance,1.56+aimAllowance,3.6));
    for(const v of cars()){
      if(v===ignore||v.destroyed||Math.abs(v.x-from.x)>limit+5||Math.abs(v.z-from.z)>limit+5)continue;
      const tall=v.style==='van'||v.style==='suv',base=ground(v.x,v.z)+(v.y||0);
      offer(v,boxHit(from,d,limit,v,base+(tall?1.12:.78),v.style==='boat'?1.42:1.04,tall?1.12:.78,tall?2.74:2.30));
    }
    const roomFraction=world.roomRayFraction?.(from,along(from,d,limit));
    if(roomFraction<1)offer('building',limit*roomFraction);
    // Subdivide the swept segment into overlapping samples for very thin
    // walls and bridge rails. Ground and rooftops can occlude a sky target.
    const steps=Math.max(1,Math.ceil(limit/.36));
    const solid=p=>p.y<=ground(p.x,p.z)+.055?'ground':spatial.hitAtHeight(p,.19,p.y)?'building':null;
    for(let i=0;i<=steps;i++){
      const t=i*limit/steps,kind=solid(along(from,d,t));
      if(kind){
        let lo=Math.max(0,t-limit/steps),hi=t;
        for(let j=0;j<5;j++){const mid=(lo+hi)*.5;if(solid(along(from,d,mid)))hi=mid;else lo=mid}
        return {target:kind,distance:hi};
      }
    }
    return {target,distance:limit};
  }
  function launch(from,heading,pitch,cam,range=230,ignore=null){
    let d=unit(Math.sin(heading)*Math.cos(pitch),Math.sin(pitch),-Math.cos(heading)*Math.cos(pitch));
    if(!d)return false;
    let mark,eye=from;
    if(cam&&[cam.x,cam.y,cam.z,cam.tx,cam.ty,cam.tz].every(Number.isFinite)){
      const sight=unit(cam.tx-cam.x,cam.ty-cam.y,cam.tz-cam.z);
      if(sight){
        eye=cam;
        const picked=trace(cam,sight,range+8,ignore,1.25);
        mark=picked.target;
        const goal=along(cam,sight,picked.distance);
        const aim=unit(goal.x-from.x,goal.y-from.y,goal.z-from.z);
        if(aim)d=aim;
      }
    }else mark=trace(from,d,range,ignore,1.25).target;
    let track=null;
    if(planes.includes(mark)||air().includes(mark)){
      // The small selection margin may peek around a roof; the actual
      // airframe must also be visible before a selection can follow it.
      const to=unit(mark.x-eye.x,mark.y+(mark.phase?1.4:0)-eye.y,mark.z-eye.z);
      if(to&&trace(eye,to,range+8,ignore).target===mark)track=mark;
    }
    rockets.push({...from,d,range,ignore,track});return true;
  }
  function burst(p,kind){
    addBlast(bursts,{...p,kind:kind||p.kind});
    onImpact?.(kind,p);
  }
  function tick(dt,free,observer){
    enabled=free;scene.planes=enabled?planes:empty;
    for(let i=bursts.length-1;i>=0;i--)if((bursts[i].age+=dt)>blastLifetime(bursts[i]))bursts.splice(i,1);
    if(enabled)for(const p of planes){
      if(p.state==='flying'){p.angle=(p.angle+dt*.102)%tau;fly(p)}
      if(p.state==='falling'){
        p.clock+=dt;p.roll+=dt*3.8;p.tilt=Math.min(1.10,p.tilt+dt*.57);
        p.x+=Math.sin(p.a)*dt*6;p.z-=Math.cos(p.a)*dt*6;p.y-=dt*(4+p.clock*7);
        if(p.y<=ground(p.x,p.z)+.8||spatial.hitAtHeight(p,.55,p.y)){
          p.state='away';p.clock=0;burst(p,'airframe');
        }
      }else if(p.state==='away'){
        p.clock+=dt;
        if(p.clock>32&&Math.hypot(observer.x-p.cx,observer.z-p.cz)>430){p.state='flying';p.clock=0;fly(p)}
      }
    }
    for(let i=rockets.length-1;i>=0;i--){
      const r=rockets[i],step=Math.min(r.range,dt*122),mark=r.track;
      // Keep a direct crosshair selection on its moving game object during
      // the animation. Every segment must still clear scenery and vehicles.
      if(mark&&(mark.state==='flying'||['launch','enroute','orbit','return','landing'].includes(mark.phase)))
        r.d=unit(mark.x-r.x,mark.y+(mark.phase?1.4:0)-r.y,mark.z-r.z)||r.d;
      const hit=trace(r,r.d,step,r.ignore);
      Object.assign(r,along(r,r.d,hit.distance));r.range-=hit.distance;
      if(!hit.target&&r.range>.001)continue;
      rockets.splice(i,1);
      if(!hit.target)continue;
      const t=hit.target;
      let kind=typeof t==='string'?t:'vehicle';
      if(planes.includes(t)){kind='plane';t.state='falling';t.clock=0}
      else if(air().includes(t)){kind='helicopter';disableAir(t)}
      else if(typeof t==='object')hitCar(t,r);
      burst(r,kind);
    }
  }
  const empty=[];
  function restore(record){
    rockets.length=bursts.length=0;
    for(const p of planes){
      const r=Array.isArray(record)&&record.find(q=>q?.id===p.id);
      p.angle=Number.isFinite(r?.angle)?r.angle%tau:0;p.clock=0;p.state='flying';fly(p);
      if(r&&['away','falling'].includes(r.state)&&[r.x,r.y,r.z,r.roll,r.tilt,r.clock].every(Number.isFinite))
        Object.assign(p,{state:r.state,x:r.x,y:r.y,z:r.z,roll:r.roll,tilt:r.tilt,clock:clamp(r.clock,0,3600)});
    }
  }
  return {scene,launch,tick,restore,burst:p=>addBlast(bursts,p),snapshot:()=>planes.map(({id,state,angle,x,y,z,roll,tilt,clock})=>({id,state,angle,x,y,z,roll,tilt,clock}))};
}
