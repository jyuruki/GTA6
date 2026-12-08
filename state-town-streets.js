// Coordinates share the coastal chart's survey grid. One unit is approximately 25 m.
// Streets are east–west, avenues north–south, and county routes keep their through lanes.
export const townStops=[
  ['bayfrontrow','Bayfront Row',441,444.5],
  ['redlandexchange','Redland Exchange',173,38],
  ['cypresssquare','Cypress Square',317,-56]
];

function surveyedStreets(wx,wz){
  const streets=[];
  function plat(district){
    function line(name,points,collector=false){
      for(let i=1;i<points.length;i++){
        const [u,v]=points[i-1],[endU,endV]=points[i];
        streets.push({x1:wx(u),z1:wz(v),x2:wx(endU),z2:wz(endV),
          rank:collector?0:-1,type:collector?'regional':'urban',streetName:name,streetDistrict:district});
      }
    }
    return {
      street:(name,v,west,east,collector)=>line(name,[[west,v],[east,v]],collector),
      avenue:(name,u,north,south,collector)=>line(name,[[u,north],[u,south]],collector),
      line
    };
  }
  // The western termini meet the surveyed downtown artery. The promenade steps
  // back from the inlet and the mall keeps its full lot between 4th and 6th.
  const bay=plat('Bayfront Row');
  for(const [name,v,east] of [
    ['SE 1st Street',435,447],['SE 2nd Street',439,447.2],['SE 3rd Street',444.5,445.7],
    ['SE 4th Street',448,445.5],['SE 6th Street',454,445.5],['SE 7th Street',459.5,448],
    ['SE 8th Street',463,448]
  ])bay.street(name,v,421,east,name==='SE 3rd Street');
  for(const [name,u,north,south] of [
    ['SE 1st Avenue',426,435,463],['Civic Avenue',432,435,463],
    ['SE 3rd Avenue',437,435,454],['SE 4th Avenue',441,435,463]
  ])bay.avenue(name,u,north,south,name==='Civic Avenue');
  bay.line('Baywalk Drive',[[447,435],[447.2,439],[445.7,444.5],[445.5,448],
    [445.5,454],[445.5,457],[448,459.5],[448,463]]);
  // An agricultural town's longer packing-house blocks sit west of the
  // main street. The cropped eastern blocks serve the packing lots and groves.
  const market=plat('Redland Exchange');
  for(const [name,v,west,east] of [
    ['Orchard Street',29,160,185],['Grove Street',33.5,160,191],['Market Street',38,155,191],
    ['Packing House Road',48,155,191],['School Street',56,175,185],['South Grove Street',60,160,185]
  ])market.street(name,v,west,east,name==='Market Street');
  for(const [name,u,north,south] of [
    ['Siding Avenue',155,38,48],['Packing Avenue',160,29,60],['Depot Avenue',168,29,54],
    ['Lime Avenue',180,29,60],['Orchard Avenue',185,29,60],['Farm Gate Lane',191,33.5,48]
  ])market.avenue(name,u,north,south,name==='Packing Avenue');
  // The county seat numbers its streets and avenues outward in four quadrants.
  // The county road and highway form the address axes and are supplied separately.
  const seat=plat('Cypress Square');
  for(const [label,v,west,east] of [
    ['3rd',-66,300,331],['2nd',-61.5,300,331],['1st',-56,296,335],
    ['1st',-47.5,296,335],['2nd',-42.5,300,331],['3rd',-37.5,300,325]
  ]){
    const ns=v< -52?'N':'S';
    seat.street(ns+'W '+label+' Street',v,west,315,label==='2nd');
    seat.street(ns+'E '+label+' Street',v,315,east,label==='2nd');
  }
  for(const [label,u,north,south] of [
    ['4th',296,-56,-47.5],['3rd',300,-66,-37.5],['2nd',305.5,-66,-37.5],['1st',311,-66,-37.5],
    ['1st',319.5,-66,-37.5],['2nd',325,-66,-37.5],['3rd',331,-66,-42.5],['4th',335,-56,-47.5]
  ]){
    const ew=u<315?'W':'E';
    seat.avenue('N'+ew+' '+label+' Avenue',u,north,-52);
    seat.avenue('S'+ew+' '+label+' Avenue',u,-52,south);
  }
  return streets;
}

// The driving graph joins exact endpoints. Split only at the newly surveyed
// surface intersections, leaving grade-separated crossings on the chart intact.
export function addTownStreets(roads,wx,wz){
  const survey=surveyedStreets(wx,wz),first=roads.length,cuts=new Map(),points=new Map();
  roads.push(...survey);
  const key=(x,z)=>Math.round(x*10000)+','+Math.round(z*10000);
  for(const r of roads)for(const [x,z] of [[r.x1,r.z1],[r.x2,r.z2]]){
    const k=key(x,z);if(!points.has(k))points.set(k,{x,z});
  }
  function cut(r,t,p){
    if(t<1e-8||t>1-1e-8)return;
    if(!cuts.has(r))cuts.set(r,new Map());
    cuts.get(r).set(p,t);
  }
  for(let i=first;i<roads.length;i++){
    const a=roads[i],ax=a.x2-a.x1,az=a.z2-a.z1;
    for(let j=0;j<i;j++){
      const b=roads[j];
      if(b.rank===2||Math.max(b.x1,b.x2)<Math.min(a.x1,a.x2)-.0001||
        Math.max(a.x1,a.x2)<Math.min(b.x1,b.x2)-.0001||Math.max(b.z1,b.z2)<Math.min(a.z1,a.z2)-.0001||
        Math.max(a.z1,a.z2)<Math.min(b.z1,b.z2)-.0001)continue;
      const bx=b.x2-b.x1,bz=b.z2-b.z1,det=ax*bz-az*bx;if(Math.abs(det)<1e-7)continue;
      const x=b.x1-a.x1,z=b.z1-a.z1,t=(x*bz-z*bx)/det,s=(x*az-z*ax)/det;
      if(t< -1e-8||t>1+1e-8||s< -1e-8||s>1+1e-8)continue;
      const px=a.x1+t*ax,pz=a.z1+t*az,k=key(px,pz);
      if(!points.has(k))points.set(k,{x:px,z:pz});
      const p=points.get(k);cut(a,t,p);cut(b,s,p);
    }
  }
  const split=[];
  for(const r of roads){
    const nodes=cuts.get(r);
    if(!nodes){split.push(r);continue}
    let x1=r.x1,z1=r.z1;
    for(const [p] of [...nodes].sort((a,b)=>a[1]-b[1])){
      split.push({...r,x1,z1,x2:p.x,z2:p.z});x1=p.x;z1=p.z;
    }
    split.push({...r,x1,z1});
  }
  roads.splice(0,roads.length,...split);
}
