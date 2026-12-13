// All bay centres are in metres. The long axis is also the vehicle's heading.
import {createCollisionWorld} from './physics.js';
const colors={visitor:'#e2deca',accessible:'#7ab5d1',police:'#aec4d4',ambulance:'#d59471',loading:'#eac27d',taxi:'#e6c674'};
function stripeBay(f,u,v,width,kind){
  const ink=colors[kind],depth=kind==='ambulance'?6.3:5.5;
  f.floor(u,v+depth/2,width,.11,ink,.127);
  for(const sign of [-1,1])f.floor(u+sign*width/2,v,.105,depth,ink,.128);
  if(kind==='accessible'){
    f.floor(u,v+.35,1.18,1.28,'#43778e',.129);
    f.floor(u-.17,v+.43,.54,.12,'#f2edda',.132);
    f.floor(u+.05,v+.21,.12,.53,'#f2edda',.132);
    f.floor(u-.05,v+.02,.29,.12,'#f2edda',.133);
    for(let k=0;k<6;k++)f.floor(u+width*.36,v-depth/2+.46+k*.86,.57,.13,ink,.13);
  }
  if(kind==='police'||kind==='ambulance'||kind==='loading')for(let i=0;i<3;i++){
    f.floor(u-.66+i*.66,v+depth*.39,.40,.19,ink,.13);
  }
}
export function markForecourtParking(f,site){
  const {type}=site,c=site.footprints[0].cu,half=site.w/2,slots=[],left=c-half+.65,right=c+half-.65;
  function add(u,kind,occupied,v=3.75){
    const width=kind==='accessible'?3.65:3.05;
    stripeBay(f,u,v,width,kind);
    slots.push({...f.at(u,v,site.a),kind,occupied,id:site.id+'-'+slots.length});
  }
  if(type!=='gas'){
    const positions=[];
    for(const side of [-1,1])for(let n=0;n<7;n++){
      const u=side*(4.78+n*3.65);
      if(u-1.53>=left&&u+1.53<=right)positions.push(u);
    }
    positions.sort((a,b)=>a-b);
    let visitor=0;
    for(let i=0;i<positions.length;i++){
      const u=positions[i];
      if(type==='police'&&i<Math.min(3,positions.length-1))add(u,'police',false);
      else if(type==='hospital'&&i===0)add(u,'ambulance',true);
      else if(!visitor++){add(u,'accessible',false)}
      else if(type==='grocery'&&i===positions.length-1)add(u,'loading',true);
      else add(u,'visitor',visitor%3!==0);
    }
  }
  // Small corner shops and gas forecourts reserve a short curb space away from the pumps.
  if(!slots.length&&type!=='gas')add(c+(c<0?-1:1)*(half-1.82),'accessible',false,3.6);
  site.parkingBays=slots;
  if(type==='police'){site.bays=slots.filter(s=>s.kind==='police');site.bay=site.bays[0]}
  if(type==='hospital'){
    const bay=slots.find(s=>s.kind==='ambulance');
    if(bay){const u=positionsU(site,bay);f.sign(u,1.8,7.5,'EMS',2.45,.54,'#884e42','#fff0cf');f.pipe(u+1.0,.81,7.5,.065,.065,1.64,'#72787b',6)}
  }
}
function positionsU(site,p){return (p.x-site.x)*Math.cos(site.a)+(p.z-site.z)*Math.sin(site.a)}
function project(p,r){
  const dx=r.x2-r.x1,dz=r.z2-r.z1,n=Math.hypot(dx,dz);
  if(n<1)return {distance:Infinity};
  const t=Math.max(0,Math.min(n,((p.x-r.x1)*dx+(p.z-r.z1)*dz)/n));
  const x=r.x1+dx*t/n,z=r.z1+dz*t/n;
  return {x,z,t,n,distance:Math.hypot(x-p.x,z-p.z),a:Math.atan2(dx,-dz)};
}
export function installDistrictParking(g,world){
  const bays=world.parkingBays=(world.venues||[]).flatMap(v=>v.parkingBays||[]);
  const spatial=createCollisionWorld(world),height=world.heightAt||(()=>0);
  const districts=world.kind==='state'?['downtown','beach','gellhorn','airportservice','marina','capri','bellville','sugar','keys']:
    ['downtown','port','beach','marina','gellhorn','motel'];
  for(const id of districts){
    const p=world.places.find(p=>p.id===id);if(!p)continue;
    const candidates=world.roads.map(r=>({...project(p,r),r})).filter(e=>e.distance<125&&e.n>25&&
      !e.r.bridge&&!['freeway','ramp','runway'].includes(e.r.roadClass)).sort((a,b)=>a.distance-b.distance);
    let installed=false;
    for(const e of candidates){
      const {a,r}=e,ux=Math.sin(a),uz=-Math.cos(a),rx=Math.cos(a),rz=Math.sin(a);
      for(const offset of [0,18,-18,36,-36])for(const side of [1,-1]){
        if(installed)break;
        const t=Math.max(10,Math.min(e.n-10,e.t+offset)),roadX=r.x1+t*ux,roadZ=r.z1+t*uz;
        const center={x:roadX+rx*side*(r.w/2+4.4),z:roadZ+rz*side*(r.w/2+4.4)};
        if(world.oceanHotel?.reserved?.(center.x,center.z,12)||world.keyLento?.isReserved?.(center.x,center.z,12)||
          world.oceanHotel?.curb&&Math.hypot(center.x-world.oceanHotel.curb.x,center.z-world.oceanHotel.curb.z)<52||
          (world.venues||[]).some(v=>v.reserved?.(center.x,center.z,9)))continue;
        const yaw=a-side*Math.PI/2,co=Math.cos(yaw),si=Math.sin(yaw);
        const at=(u,v)=>({x:center.x+co*u-si*v,z:center.z+si*u+co*v,a:yaw});
        const spots=[-3.55,0,3.55].map(u=>at(u,0));
        const corners=[at(-5.4,-3.2),at(5.4,-3.2),at(-5.4,3.2),at(5.4,3.2),...spots],base=height(center.x,center.z);
        if(corners.some(q=>world.ground(q.x,q.z)==='water'||Math.abs(height(q.x,q.z)-base)>.26||spatial.hit(q,.35)))continue;
        if(spots.some(q=>!spatial.canPlace({...q,style:'van'},[],'land')||
          candidates.some(edge=>edge.r!==r&&project(q,edge.r).distance<edge.r.w/2+3.6)))continue;
        const f={floor(u,v,w,d,color,level=.12){
          const pts=[[u-w/2,v-d/2],[u-w/2,v+d/2],[u+w/2,v+d/2],[u+w/2,v-d/2]]
            .map(([x,z])=>{const p=at(x,z);return [p.x,height(p.x,p.z)+level,p.z]});
          if(w>=1.1&&d>=1.1)g.pave?.(...pts);
          if(g.quad)g.quad(...pts,color);else if(g.tri){g.tri(pts[0],pts[1],pts[2],color);g.tri(pts[0],pts[2],pts[3],color)}
        }};
        f.floor(0,0,11.1,6.45,'#747779',.108);
        for(let i=0;i<3;i++){
          const kind=i===1?'accessible':id==='port'&&i===0?'loading':id==='downtown'&&world.kind==='campaign'&&i===0?'ambulance':id==='beach'&&i===2?'taxi':'visitor';
          stripeBay(f,(i-1)*3.55,0,3.24,kind);
          bays.push({...spots[i],id:id+'-curb-'+i,kind,occupied:i===0||kind==='taxi'});
        }
        installed=true;
      }
      if(installed)break;
    }
  }
  return world;
}
