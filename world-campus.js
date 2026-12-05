import {sectionSurvey,streetParcels,reserveYards} from './world-campus-data.js';

const yaw=a=>Math.atan2(Math.sin(a),Math.cos(a));
const entranceX={mall:8,hospital:4.8,police:4.6,grocery:0,convenience:0,gas:0,zoo:0,aquarium:0};

// x follows the frontage; v points from the kerb through the public entrance.
function position(site,u,v){
  const c=Math.cos(site.a),s=Math.sin(site.a),offset=site.half+v;
  return {x:site.x+c*u-s*offset,z:site.z+s*u+c*offset};
}
function sectionSite(site,i,frontDepth){
  const t=site.type,style=streetParcels[site.id][0],v=site.fore+frontDepth,j=i-1;
  if(!i)return [entranceX[t],site.fore+frontDepth/2,0];
  if(t==='zoo')return [...reserveYards[j],0];
  if(t==='aquarium'){
    // Paired galleries share a below-grade reinforced box under the waterfront.
    // The top of the first hall stays below the street and promenade overhead.
    return [(j%2?1:-1)*169,site.fore+168,-18-15*Math.floor(j/2)];
  }
  if(t==='grocery'||t==='convenience'){
    const w=t==='grocery'?110:64,d=t==='grocery'?83.3:48.3;
    if(style===1)return [(j%2?1:-1)*w/2,v+3+(Math.floor(j/2)+.5)*d,0];
    return [0,v+4+(j+.5)*d,0];
  }
  // A public level has three wings. Downtown fits a long frontage. Neighborhood
  // hospitals wrap two courtyards. The beach precinct is a narrow department tower.
  const level=Math.floor(j/3),k=j%3;
  if(style===0)return [(k-1)*260,v+110,level*16];
  if(style===1)return [k<2?(k-.5)*260:0,v+110+(k===2?213:0),level*16];
  return [0,v+110,j*16];
}

export function prepareCampus(venue){
  const rows=sectionSurvey[venue.type],first=rows[0],frontDepth=first[5]-first[4]+(venue.type==='zoo'||venue.type==='aquarium'?1.2:.6);
  venue.portalWidth=venue.type==='convenience'||venue.type==='gas'?2.6:3.2;
  venue.entryLocal={x:entranceX[venue.type],z:first[5],a:0,width:venue.portalWidth,height:2.85};
  venue.footprints=[];venue.sectionsById=new Map();
  for(let i=0;i<rows.length;i++){
    const [id,name,left,right,north,south,gates]=rows[i];
    const [u,v,floor]=sectionSite(venue,i,frontDepth);
    const a=yaw(venue.a+Math.PI),c=Math.cos(a),s=Math.sin(a);
    const origin=position(venue,u,v);
    // Both outdoor and room cameras use heading zero toward -Z, positive right.
    function toWorld(p){
      return {x:origin.x+c*p.x-s*p.z,z:origin.z+s*p.x+c*p.z,y:floor+(p.y||0),a:yaw(a+(p.a||0)),pitch:p.pitch||0};
    }
    function toLocal(p){
      const dx=p.x-origin.x,dz=p.z-origin.z;
      return {x:c*dx+s*dz,z:-s*dx+c*dz,y:(p.y??floor)-floor,a:yaw((p.a??a)-a),pitch:p.pitch||0};
    }
    const outline=[[left,north],[right,north],[right,south],[left,south]].map(([x,z])=>toWorld({x,z}));
    const placement={id,name,a,origin,floor,u,v,openings:[],w:right-left+.6,d:south-north+.6,bounds:[left,right,north,south],outline,toWorld,toLocal,
      levelName:floor===0?'Ground level':floor<0?'Lower gallery '+(1+Math.round((-floor-18)/15)):'Level '+(1+Math.round(floor/16)),
      gates:new Map(gates.map(([to,x,z,a])=>[to,{x,z,a}]))};
    // The artist may use a survey origin offset a few metres from the centre.
    const center=toWorld({x:(left+right)/2,z:(north+south)/2});placement.center=center;
    placement.cu=u-(left+right)/2;placement.cv=v-(north+south)/2;
    venue.sectionsById.set(id,placement);venue.footprints.push(placement);
  }
  const entry=venue.sectionsById.get('entry');
  venue.threshold=entry.toWorld(venue.entryLocal);
  venue.exteriorDoor={...venue.threshold,a:yaw(entry.a+Math.PI)};
  venue.links=[];
  for(const part of venue.footprints)for(const [dest,gate] of part.gates){
    const other=venue.sectionsById.get(dest);
    if(!other||other.id<part.id||!other.gates.has(part.id))continue;
    const points=layPassage(venue,part,gate,other,other.gates.get(part.id));
    venue.links.push({a:part.id,b:dest,points});
  }
  return venue;
}
export function campusPlacement(venue,id){return venue.sectionsById?.get(id)||null}

// Walk around occupied floorplates. Corners of the expanded rectangles are
// sufficient for a shortest path around any rectangular building on this floor.
function promenade(site,from,gate,to,back){
  const margin=1.84;
  const bounds=p=>[p.u-p.bounds[1],p.u-p.bounds[0],p.v-p.bounds[3],p.v-p.bounds[2]];
  const rects=site.footprints.filter(p=>p.floor===from.floor).map(p=>{
    const [l,r,n,s]=bounds(p);
    // Keep covered wing corridors away from the live street entrance, its
    // parking bays and the road. Pedestrians can circulate around the rear.
    const outerEdge=p.id==='entry'&&p.floor===0?-Infinity:n;
    return [l-margin,r+margin,outerEdge-margin,s+margin];
  });
  function exit(p,g){
    const [l,r,n,s]=bounds(p),u=p.u-g.x,v=p.v-g.z;
    const faces=[{u:l-margin,v,side:'left',offset:v,dist:u-l},{u:r+margin,v,side:'right',offset:v,dist:r-u},
      {u,v:n-margin,side:'front',offset:u,dist:v-n},{u,v:s+margin,side:'back',offset:u,dist:s-v}];
    if(p.id==='entry')faces.splice(2,1); // the public-facing entrance stays on its own approach
    return faces.sort((a,b)=>a.dist-b.dist)[0];
  }
  const a=exit(from,gate),b=exit(to,back);
  if(Math.max(a.dist,b.dist)>14)return null;
  const nodes=[a,b];
  for(const [l,r,n,s] of rects)for(const u of [l,r])for(const v of [n,s])if(Number.isFinite(v))nodes.push({u,v});
  function intersects(p,q,[l,r,n,s]){
    let lo=0,hi=1;
    for(const [start,end,min,max] of [[p.u,q.u,l+.0001,r-.0001],[p.v,q.v,n+.0001,s-.0001]]){
      const delta=end-start;
      if(Math.abs(delta)<1e-8){if(start<min||start>max)return false;continue}
      const t=(min-start)/delta,T=(max-start)/delta;lo=Math.max(lo,Math.min(t,T));hi=Math.min(hi,Math.max(t,T));
      if(lo>hi)return false;
    }
    return true;
  }
  const n=nodes.length,cost=Array(n).fill(Infinity),prev=Array(n).fill(-1),seen=new Set();
  cost[0]=0;
  while(seen.size<n){
    let i=-1;
    for(let j=0;j<n;j++)if(!seen.has(j)&&Number.isFinite(cost[j])&&(i<0||cost[j]<cost[i]))i=j;
    if(i<0)return null;
    if(i===1)break;seen.add(i);
    for(let j=0;j<n;j++){
      if(seen.has(j))continue;
      const p=nodes[i],q=nodes[j],d=cost[i]+Math.hypot(p.u-q.u,p.v-q.v);
      if(d>=cost[j]||rects.some(box=>intersects(p,q,box)))continue;
      cost[j]=d;prev[j]=i;
    }
  }
  const knots=[];for(let i=1;i>=0;i=prev[i])knots.unshift({...position(site,nodes[i].u,nodes[i].v),y:from.floor});
  from.openings.push({...a,to:to.name});to.openings.push({...b,to:from.name});
  return [from.toWorld({...gate,y:0}),...knots,to.toWorld({...back,y:0})];
}
function layPassage(site,from,gate,to,back){
  const a=from.toWorld({...gate,y:0}),b=to.toWorld({...back,y:0});
  const zoo=site.type==='zoo',marine=site.type==='aquarium';
  if(!zoo&&!marine&&from.floor===to.floor){
    const walk=promenade(site,from,gate,to,back);
    if(walk)return walk;
  }
  // Each shaft at a gate only reaches its own ceiling/foundation gallery.
  // A shared vertical core just outside the wings serves inter-floor changes.
  const source=zoo?19:from.floor+(marine?-4.1:11.2),dest=zoo?19:to.floor+(marine?-4.1:11.2);
  if(source===dest)return [a,{...a,y:source},{...b,y:dest},b];
  const core=position(site,0,marine?site.fore-3:site.fore+site.footprints[0].d+2);
  return [a,{...a,y:source},{...core,y:source},{...core,y:dest},{...b,y:dest},b];
}
export function campusPassage(venue,fromId,fromGate,toId,toGate){
  const link=venue.links?.find(l=>l.a===fromId&&l.b===toId||l.b===fromId&&l.a===toId);
  if(!link)return [];
  const points=link.a===fromId?link.points.slice():link.points.slice().reverse();
  // Use the restored active gates so sub-millimetre survey rounding never moves a visitor.
  points[0]=campusPlacement(venue,fromId).toWorld({...fromGate,y:0});
  points[points.length-1]=campusPlacement(venue,toId).toWorld({...toGate,y:0});
  return points;
}
