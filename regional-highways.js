// Original survey alignments in the same chart coordinates as the statewide road network.
// Shared controls are real junctions. A setback on a control rounds a bend in metres.
const corridors=[
  {
    regionalId:'palmettopike', streetName:'Palmetto Pike', rank:1,
    points:[[312,121],[315,109,76],[315,43],[315,-52],[315,-78]]
  },
  {
    regionalId:'graysonfarm', streetName:'Grayson Farm Road', rank:0,
    points:[[238,181],[235,149,120],[225,126,140],[225,92,120],[216,83,95],
      [182,72,95],[175,65,100],[175,54],[175,43],[175,11]]
  },
  {
    regionalId:'hammockhighway', streetName:'Hammock Highway', rank:0,
    points:[[175,11],[185,-3,130],[202,-10,100],[210,-25,110],[224,-29,130],[234,-31,110],[245,-38,140],[256,-52,115],
      [258,-52],[315,-52],[370,-52],[377,-52,146],[382,-47,105],[382,-30]]
  },
  {
    regionalId:'basinroad', streetName:'East Basin Road', rank:0,
    points:[[382,-30],[382,-4,120],[390,15,135],[390,43],[390,58,100],[385,71,105],
      [385,88,110],[388,99,125],[397,115,145],[397,135,110],[396,148]]
  },
  {
    regionalId:'canalgrade', streetName:'Canal Grade', rank:1,
    points:[[145,43],[175,43],[256,43],[315,43],[390,43]]
  },
  {
    regionalId:'reserveloop', streetName:'Cypress Reserve Road', rank:0,
    points:[[258,-52],[258,-65],[269,-76,100],[286,-83,110],[300,-83,100],[315,-78]]
  },
  {
    regionalId:'juniperroad', streetName:'Lake Juniper Road', rank:0,
    points:[[175,11],[164,8,110],[147,8,115],[135,1,135],[135,-23,125],
      [145,-39,160],[160,-48,110],[175,-52,90],[196,-52,105],[203,-54,50],[207,-65,90],
      [211,-71,120],[225,-76,110],[239,-76,115],[258,-65]]
  },
  {
    regionalId:'basinlanding', streetName:'Landing Road', rank:-1,
    points:[[390,43],[398,43]]
  },
  {
    regionalId:'packinglane', streetName:'Packinghouse Lane', rank:-1,
    points:[[145,43],[145,51,32],[148,54,37],[175,54]]
  },
  {
    regionalId:'canefreight', streetName:'Cane Haul Road', rank:0,
    points:[[267,322],[267,340,95],[265,348,120],[265,376],[265,385],[265,403],[265,427,100],[274,439]]
  },
  {
    regionalId:'scalesaccess', streetName:'Scale House Lane', rank:-1,
    points:[[265,376],[266,377.8,8],[266,383.2,8],[265,385]]
  },
  {
    regionalId:'sectionline', streetName:'Section Line Road', rank:0,
    points:[[249,408],[262,403,95],[265,403],[341,403]]
  }
];

export const regionalPlaces=[
  ['packinghouse','Redland Packinghouse',145,48],
  ['canalmarket','Canal Grade Farm Stand',256,43],
  ['cypressreserve','Cypress Reserve Overlook',291,-83],
  ['eastbasin','East Basin Landing',398,43],
  ['juniperpier','Lake Juniper Fishing Pier',203,-54],
  ['canescales','Cane Haul Freight Scales',266,381]
];

function alignment(controls,wx,wz){
  const points=controls.map(([u,v,setback])=>({x:wx(u),z:wz(v),setback}));
  const path=[points[0]];
  for(let i=1;i+1<points.length;i++){
    const b=points[i];
    if(!b.setback){path.push(b);continue}
    const a=points[i-1],c=points[i+1];
    const incoming=Math.hypot(a.x-b.x,a.z-b.z),outgoing=Math.hypot(c.x-b.x,c.z-b.z);
    const trim=Math.min(b.setback,incoming*.4,outgoing*.4);
    const p={x:b.x+(a.x-b.x)*trim/incoming,z:b.z+(a.z-b.z)*trim/incoming};
    const q={x:b.x+(c.x-b.x)*trim/outgoing,z:b.z+(c.z-b.z)*trim/outgoing};
    path.push(p);
    const steps=Math.ceil(2*trim/30);
    for(let step=1;step<=steps;step++){
      const t=step/steps,s=1-t;
      path.push({x:s*s*p.x+2*s*t*b.x+t*t*q.x,z:s*s*p.z+2*s*t*b.z+t*t*q.z});
    }
  }
  path.push(points.at(-1));
  return path;
}

export function addRegionalRoads(roads,wx,wz){
  for(const {regionalId,streetName,rank,points} of corridors){
    const path=alignment(points,wx,wz);
    const type=['urban','regional','route'][rank+1];
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      roads.push({x1:a.x,z1:a.z,x2:b.x,z2:b.z,type,rank,regionalId,streetName});
    }
  }
}
