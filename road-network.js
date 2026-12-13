// At a slip road, the legal movement continues in the direction of travel.
// Only the ramp mouth is directional; ordinary cross streets can turn either way.
export function permittedTurn(from,node,to,incoming,outgoing){
  if(!node.rampGate||!incoming||!outgoing)return true;
  if(incoming.roadClass!=='ramp'&&outgoing.roadClass!=='ramp')return true;
  return (node.x-from.x)*(to.x-node.x)+(node.z-from.z)*(to.z-node.z)>=-.01;
}

// Right-hand traffic. Offsets are measured from the road centre in the
// direction a vehicle travels. Index zero is the lane nearest the median.
export function laneCenter(road,index=0){
  if(!road)return 0;
  if(road.oneWay)return 0;
  if(!road.laneWidth)return road.w*.21;
  const i=Math.max(0,Math.min(road.lanes-1,index));
  return road.medianWidth/2+(i+.5)*road.laneWidth;
}

function profile(r){
  const x=(r.x1+r.x2)/2,z=(r.z1+r.z2)/2;
  const shoreBoulevard=r.rank===0&&x>5500&&z>-1100&&z<1200;
  const metro=x>1300&&z>-1450&&z<2850;
  if(r.rank===2){
    Object.assign(r,{roadClass:'freeway',lanes:metro?3:2,laneWidth:3.65,medianWidth:3.2,shoulder:2});
  }else if(r.rank===1||shoreBoulevard){
    Object.assign(r,{roadClass:metro||shoreBoulevard?'arterial':'highway',lanes:2,laneWidth:3.5,medianWidth:.8,shoulder:1.05});
  }else{
    const roadClass=r.rank===0?(r.streetDistrict?'collector':'highway'):'local';
    Object.assign(r,{roadClass,lanes:1,laneWidth:r.rank===0?3.5:3.2,medianWidth:0,shoulder:r.rank===0?1.1:.85});
  }
  r.w=2*(r.lanes*r.laneWidth+r.shoulder)+r.medianWidth;
}

// Each junction is an existing T on the chart. Replace the mouth of its
// side road with a pair of right-in/right-out ramps tangent to the mainline.
// The chart's original highway remains continuous through the junction.
const exits=[
  [2769,1122,2,12,'Downtown Vice City','viceexit'],
  [3442,-3864,2,25,'Waning Sands','waningexit'],
  [-2669,-3091,2,41,'Port Gellhorn','gellhornexit'],
  [-2120,-4512,2,47,'Kalaga State Route','kalagaexit'],
  [-3755,531,2,58,'Capri','capriexit'],
  [200,474,1,8,'Vice City International','airportexit'],
  [1247,3714,1,17,'Grassrivers','marshexit'],
  [1073,6980,1,31,'Key Lento','keysexit']
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const key=(x,z)=>x+','+z;
const nodeAt=(r,rev)=>rev?{x:r.x2,z:r.z2}:{x:r.x1,z:r.z1};
function junctions(roads){
  const byPoint=new Map();
  for(const r of roads)for(const rev of [false,true]){
    const a=nodeAt(r,rev),b=nodeAt(r,!rev),k=key(a.x,a.z);
    let j=byPoint.get(k);if(!j){j={...a,arms:[]};byPoint.set(k,j);}
    const n=dist(a,b);
    j.arms.push({r,rev,n,dx:(b.x-a.x)/n,dz:(b.z-a.z)/n});
  }
  return byPoint;
}
const from=(origin,arm,metres)=>({x:origin.x+arm.dx*metres,z:origin.z+arm.dz*metres});
const segment=(r,a,b)=>({...r,x1:a.x,z1:a.z,x2:b.x,z2:b.z});
function split(roads,arm,p){
  const r=arm.r,a=nodeAt(r,false),b=nodeAt(r,true);
  const before=segment(r,a,p),after=segment(r,p,b);
  roads.splice(roads.indexOf(r),1,before,after);
  return arm.rev?before:after;
}
function rampCurve(roads,a,b,c,d,meta){
  let previous=a;
  const approximate=dist(a,b)+dist(b,c)+dist(c,d),steps=Math.max(4,Math.ceil(approximate/16));
  for(let i=1;i<=steps;i++){
    const t=i/steps,s=1-t;
    const p=i===steps?d:{
      x:s*s*s*a.x+3*s*s*t*b.x+3*s*t*t*c.x+t*t*t*d.x,
      z:s*s*s*a.z+3*s*s*t*b.z+3*s*t*t*c.z+t*t*t*d.z
    };
    const r=segment(meta,previous,p);
    if(i===Math.ceil(steps*.62))r.rampArrow=true;
    roads.push(r);previous=p;
  }
}
export function prepareStateRoads(roads){
  for(const r of roads)profile(r);
  const interchanges=[];
  for(const [x,z,rank,number,name,id] of exits){
    const j=[...junctions(roads).values()].find(p=>Math.abs(p.x-x)<1&&Math.abs(p.z-z)<1);
    if(!j||j.arms.length!==3)continue;
    const sides=j.arms.filter(a=>a.r.rank===rank),branch=j.arms.find(a=>a.r.rank!==rank);
    if(sides.length!==2||!branch)continue;
    const entry=sides.find(a=>a.dz*branch.dx-a.dx*branch.dz>0);
    if(!entry)continue;
    const onward=sides.find(a=>a!==entry);
    const exitLen=Math.min(111,entry.n*.65),mergeLen=Math.min(116,onward.n*.72);
    const throatLen=Math.min(52,branch.n*.55);
    const takeoff=from(j,entry,exitLen),merge=from(j,onward,mergeLen),throat=from(j,branch,throatLen);
    for(const arm of [entry,onward,branch])arm.r.rampJunction=id;
    const feeder=split(roads,entry,takeoff);split(roads,onward,merge);
    const far=nodeAt(branch.r,!branch.rev);
    const arm=branch.rev?segment(branch.r,far,throat):segment(branch.r,throat,far);
    roads.splice(roads.indexOf(branch.r),1,arm);
    const meta={rampJunction:id,type:'ramp',rank:0,roadClass:'ramp',oneWay:true,lanes:1,laneWidth:3.65,
      medianWidth:0,shoulder:.95,w:5.55,exitName:name,exitNumber:number};
    rampCurve(roads,takeoff,from(j,entry,exitLen*.40),from(j,branch,throatLen*.62),throat,{...meta,direction:'exit'});
    rampCurve(roads,throat,from(j,branch,throatLen*.56),from(j,onward,mergeLen*.44),merge,{...meta,direction:'entrance'});
    const preview=from(j,entry,exitLen+Math.min(75,(entry.n-exitLen)*.45));
    const guide={...preview,a:Math.atan2(-entry.dx,entry.dz),edge:feeder};
    const approach=from(j,entry,exitLen+Math.min(186,(entry.n-exitLen)*.94));
    interchanges.push({x:j.x,z:j.z,name,number,id,guide,approach,takeoff,merge,throat});
  }
  const joints=junctions(roads);
  for(const j of joints.values()){
    j.w=Math.max(...j.arms.map(a=>a.r.w));j.count=j.arms.length;
    for(const arm of j.arms){
      const suffix=arm.rev?'End':'Start';
      arm.r['junction'+suffix]=j.count>=3;
      if(j.count<3)continue;
      const turns={left:false,right:false,straight:false};
      for(const other of j.arms){
        if(other===arm||other.r.oneWay&&other.rev)continue;
        const dot=-arm.dx*other.dx-arm.dz*other.dz;
        const cross=arm.dz*other.dx-arm.dx*other.dz;
        if(dot>.81)turns.straight=true;
        else if(cross>.24)turns.right=true;
        else if(cross<-.24)turns.left=true;
      }
      arm.r['turns'+suffix]=turns;
    }
  }
  return {joints,interchanges};
}
