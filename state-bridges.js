import {shoulderGrade} from './bridge-surface.js';
// Overwater deck heights propagate through shared road nodes. Intersections and
// adjacent road chains then agree at a landfall or the middle of a bridge.
// Clip rail intervals against the road rectangles that join this deck at the
// same mapped node. Nearby bridges which cross at different nodes stay solid.
function railOpening(road,sign,other,node,bend=false){
  const dx=(road.x2-road.x1)/road.lengthMetres,dz=(road.z2-road.z1)/road.lengthMetres;
  const offset=sign*(road.w/2+.58);
  const x=road.x1-dz*offset-node.x,z=road.z1+dx*offset-node.z;
  const length=other.lengthMetres;
  const ox=(other.x1===node.x&&other.z1===node.z?other.x2:other.x1)-node.x;
  const oz=(other.x1===node.x&&other.z1===node.z?other.z2:other.z1)-node.z;
  const ux=ox/length,uz=oz/length;
  let lo=0,hi=road.lengthMetres;
  function clip(origin,rate,min,max){
    if(Math.abs(rate)<1e-8)return origin>=min&&origin<=max;
    const a=(min-origin)/rate,b=(max-origin)/rate;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
    return hi>lo+.01;
  }
  // Include the rail post width and a little turning clearance at the corner.
  const half=other.w/2+.85;
  if(!clip(x*ux+z*uz,dx*ux+dz*uz,bend?0:-.8,length))return null;
  if(!clip(-x*uz+z*ux,-dx*uz+dz*ux,-half,half))return null;
  return [lo,hi];
}
export function buildBridgeProfiles(roads,terrain) {
  const nodes=new Map(),edges=[],junctions=new Map();
  function sample(x,z,key){
    if(key&&nodes.has(key))return nodes.get(key);
    const overWater=terrain(x,z)==='water';
    const q={x,z,h:overWater?7.2:0,overWater};
    if(key)nodes.set(key,q);return q;
  }
  for(const r of roads){
    const len=Math.hypot(r.x2-r.x1,r.z2-r.z1),n=Math.max(1,Math.ceil(len/29)),points=[];
    for(let i=0;i<=n;i++){
      const t=i/n,x=i===n?r.x2:r.x1+(r.x2-r.x1)*t,z=i===n?r.z2:r.z1+(r.z2-r.z1)*t;
      points.push(sample(x,z,i===0||i===n?x+','+z:null));
      if(i)edges.push([points[i-1],points[i],len/n*.057]);
    }
    r.deck=points;r.lengthMetres=len;delete r.railOpenings;
    for(const node of [points[0],points.at(-1)]){
      if(!junctions.has(node))junctions.set(node,[]);
      junctions.get(node).push(r);
    }
  }
  // A 5.7% abutment approach to a 7.2m deck extends about 126 metres.
  for(let j=0;j<24;j++){
    let changed=false;
    for(const [a,b,fall] of edges){
      if(a.h<b.h-fall-.001){a.h=b.h-fall;changed=true;}
      if(b.h<a.h-fall-.001){b.h=a.h-fall;changed=true;}
    }
    if(!changed)break;
  }
  let crossings=0;
  for(const r of roads){
    if(!r.deck.some(q=>q.h>0))delete r.deck;
    else if(r.deck.some(q=>q.overWater))crossings++;
  }
  for(const [node,branches] of junctions){
    if(branches.length<2||node.h<1.8)continue;
    for(const r of branches){
      if(!r.deck)continue;
      const gaps=r.railOpenings??=new Map([[-1,[]],[1,[]]]);
      for(const [side,list] of gaps){
        for(const other of branches){
          if(r===other)continue;
          const interval=railOpening(r,side,other,node,branches.length===2);
          if(interval)list.push(interval);
        }
        list.sort((a,b)=>a[0]-b[0]);
      }
    }
  }
  // A curved slip road peels off over several short spans. Its second and
  // third spans can still share a deck with the through lane after the graph
  // split. Cut rails wherever members of this same interchange overlap.
  const ramps=new Map();
  for(const r of roads)if(r.rampJunction){
    const members=ramps.get(r.rampJunction)||[];
    members.push(r);ramps.set(r.rampJunction,members);
  }
  for(const members of ramps.values())for(const r of members){
    if(!r.deck)continue;
    const gaps=r.railOpenings??=new Map([[-1,[]],[1,[]]]);
    for(const [side,list] of gaps){
      for(const other of members){
        if(other===r||r.roadClass!=='ramp'&&other.roadClass!=='ramp')continue;
        const interval=railOpening(r,side,other,{x:other.x1,z:other.z1});
        if(interval)list.push(interval);
      }
      list.sort((a,b)=>a[0]-b[0]);
    }
  }
  return crossings;
}
// Only let decks whose footprints touch supply height to each other.
// In particular, exclude the street running beside a flyover.
function projection(p,x,z){
  const dx=(p.x2-p.x1)/p.lengthMetres,dz=(p.z2-p.z1)/p.lengthMetres;
  const u=x-p.x1,v=z-p.z1;
  const t=Math.max(0,Math.min(p.lengthMetres,u*dx+v*dz));
  return (u-dx*t)**2+(v-dz*t)**2;
}
function touch(a,b){
  const r=(a.w/2+b.w/2+2.4)**2;
  return projection(a,b.x1,b.z1)<r||projection(a,b.x2,b.z2)<r||
    projection(b,a.x1,a.z1)<r||projection(b,a.x2,a.z2)<r;
}
export function bridgeApproaches(roads){
  const groups=new Map();
  for(const source of roads){
    if(!source.deck)continue;
    const x0=Math.min(source.x1,source.x2)-source.w/2-2.4,x1=Math.max(source.x1,source.x2)+source.w/2+2.4;
    const z0=Math.min(source.z1,source.z2)-source.w/2-2.4,z1=Math.max(source.z1,source.z2)+source.w/2+2.4;
    for(const other of roads){
      if(other.bed)continue;
      if(source.rampJunction&&source.rampJunction===other.rampJunction){
        if(!groups.has(other))groups.set(other,[]);
        groups.get(other).push(source);
        continue;
      }
      const w=other.w/2;
      if(Math.max(other.x1,other.x2)+w<x0||Math.min(other.x1,other.x2)-w>x1||
         Math.max(other.z1,other.z2)+w<z0||Math.min(other.z1,other.z2)-w>z1)continue;
      if(!touch(source,other))continue;
      if(!groups.has(other))groups.set(other,[]);
      groups.get(other).push(source);
    }
  }
  // A short joining span can carry another deck through the edge of a
  // crossing even when their centrelines do not meet. Include one hop
  // through the common span so the paint and road probes see that lift.
  const joined=new Map();
  for(const [r,sources] of groups){
    const shared=new Set(sources);
    for(const side of sources)for(const other of groups.get(side)||[])shared.add(other);
    joined.set(r,[...shared]);
  }
  return joined;
}
// Let one arm of a merge support the other across the overlap. The
// longitudinal and transverse ramps join continuously at the road edge.
// This is only queried on pavement. Unrelated ground below stays put.
export function shoulderLift(r,x,z){
  const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
  const u=x-r.x1,v=z-r.z1,s=u*dx+v*dz;
  const end=Math.max(0,-s,s-r.lengthMetres);
  const cross=Math.max(0,Math.abs(v*dx-u*dz)-r.w/2-.91);
  const d=end+cross;
  if(d*shoulderGrade>=7.2)return 0;
  return deckLift(r,x,z)-d*shoulderGrade;
}
export function deckLift(r,x,z){
  const p=r.deck;if(!p)return 0;
  const dx=r.x2-r.x1,dz=r.z2-r.z1;
  const t=Math.max(0,Math.min(1,((x-r.x1)*dx+(z-r.z1)*dz)/(dx*dx+dz*dz)));
  const j=t*(p.length-1),i=Math.min(p.length-2,Math.floor(j));
  return p[i].h+(p[i+1].h-p[i].h)*(j-i);
}
export function paintBridge(g,r,solids,landHeightAt,piers,heightAt){
  const p=r.deck;if(!p)return;
  const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
  const heading=Math.atan2(-dx,dz),edge=r.w/2+.58;
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i];
    if(Math.min(a.h,b.h)<1.8)continue;
    const za=landHeightAt(a.x,a.z)+a.h,zb=landHeightAt(b.x,b.z)+b.h;
    const segment=r.lengthMetres/(p.length-1),start=(i-1)*segment,end=i*segment;
    const point=(s,h,o)=>{
      const t=Math.max(0,Math.min(1,(s-start)/segment));
      const x=a.x+(b.x-a.x)*t-dz*o,z=a.z+(b.z-a.z)*t+dx*o;
      return [x,(heightAt?heightAt(x,z):za+(zb-za)*t)+h,z];
    };
    for(const side of [-1,1]){
      const inner=edge*side,outer=(edge+.23)*side;
      function paint(lo,hi){
        if(hi-lo<.05)return;
        g.quad(point(lo,-.75,outer),point(hi,-.75,outer),point(hi,.09,outer),point(lo,.09,outer),'#9ba9a3');
        if(!a.overWater&&!b.overWater)return;
        g.quad(point(lo,.70,inner),point(hi,.70,inner),point(hi,1.00,inner),point(lo,1.00,inner),'#a7b9b4');
        const [x,y,z]=point((lo+hi)/2,0,inner);
        g.box(x,y+.41,z,.18,.84,.25,'#718384',heading);
        solids.push({x,z,w:.24,d:hi-lo,a:heading,h:1,baseY:y,bridge:true});
      }
      let cursor=start;
      for(const [lo,hi] of r.railOpenings?.get(side)||[]){
        if(lo>=end)break;
        if(hi<=cursor)continue;
        paint(cursor,Math.min(lo,end));cursor=Math.max(cursor,hi);
      }
      paint(cursor,end);
    }
    if(b.overWater&&(i%2===0||p.length===2)){
      const key=Math.round(b.x)+','+Math.round(b.z);if(piers.has(key))continue;piers.add(key);
      g.box(b.x,(zb-.75)*.5-.7,b.z,r.w*.67,zb+.65,1.20,'#8c9994',heading);
    }
  }
}
