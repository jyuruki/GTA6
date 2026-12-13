import {laneCenter,permittedTurn} from './road-network.js';
import {travelPath} from './transit-path.js';
import {breezeLayout} from './breeze-model.js';

const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const at=(p,d,along,side)=>({x:p.x+d.dx*along-d.dz*side,z:p.z+d.dz*along+d.dx*side});
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

// A state is a road AND its direction. Reaching the same intersection
// from the opposite direction does not give access to the same curb.
// Make these tables on the first request and share one search between
// all destination previews from the same approach.
// A two-lane boulevard with a flush median has room to reverse direction
// without leaving its pavement. Add routing nodes away from intersections,
// bridge rails and boarding marks. No cuts enter the ordinary traffic graph.
function boulevardSections(edge,bays){
  const {length:n,a,b}=edge;
  if(n<66||edge.w<16.8||edge.w>18||edge.deck||edge.oneWay||edge.rampJunction)return [edge];
  const dx=(b.x-a.x)/n,dz=(b.z-a.z)/n;
  const stops=(bays||[]).map(p=>(p.x-a.x)*dx+(p.z-a.z)*dz);
  const sections=[];
  let previous=a,s=0;
  function section(q,t){
    sections.push({...edge,a:previous,b:q,length:t-s});
    previous=q;s=t;
  }
  const count=Math.max(1,Math.ceil((n-62)/160)+1);
  for(let i=0;i<count;i++){
    const d=31+(n-62)*i/(count-1);
    if(d-s<30||stops.some(p=>Math.abs(p-d)<24))continue;
    section({x:a.x+dx*d,z:a.z+dz*d,median:true},d);
  }
  if(!sections.length)return [edge];
  section(b,n);
  return sections;
}

export function roadPlanner(world,graph){
  const edges=graph.edges,ways=[],ends=[],bays=new Map();
  for(const p of [...(world.transitSites||[]),...(world.roadside?.shelters||[])]){
    const {edge}=graph.nearestEdge(p.road);
    if(!edge)continue;
    if(!bays.has(edge))bays.set(edge,[]);
    bays.get(edge).push(p.road);
  }
  for(const whole of edges){
    const parts=boulevardSections(whole,bays.get(whole));
    const start=ways.length;
    for(const edge of parts){
      for(const reverse of [false,true]){
        const from=reverse?edge.b:edge.a,to=reverse?edge.a:edge.b;
        const {length}=edge;
        const dx=(to.x-from.x)/length,dz=(to.z-from.z)/length;
        const way={edge,from,to,dx,dz,offset:laneCenter(edge,edge.lanes-1),index:ways.length,links:[]};
        if(to.median)way.circle={x:to.x,z:to.z,dx,dz,median:true};
        ways.push(way);
      }
    }
    ends.push([start,ways.length-1]);
  }
  for(const p of world.turningCircles||[]){
    const e=ways[ends[p.index]?.[p.end?0:1]];
    if(e)e.circle=p;
  }
  for(const way of ways){
    const {from,to,edge,index,links}=way;
    if(index%2&&edge.oneWay)continue;
    if(to.median){
      const next=ways[index+(index%2?-2:2)];
      links.push({road:next,cost:next.edge.length},{road:ways[index^1],cost:edge.length+81});
      continue;
    }
    for(const {edge:e,node} of to.neighbors){
      const road=ways[ends[e.index][e.a===to?0:1]];
      const turn=way.dx*road.dx+way.dz*road.dz;
      const apron=edge===e&&way.circle;
      if(!apron&&(edge===e||turn<-.574||!permittedTurn(from,to,node,edge,e)))continue;
      // Leave clearance for a steering arc in short blocks.
      const side=Math.sign(way.dx*road.dz-way.dz*road.dx);
      const reach=(4.2+side*1.6)*Math.sqrt(Math.max(0,1-turn)/Math.max(1e-8,1+turn));
      const tight=reach>.48*Math.min(e.length,edge.length);
      links.push({road,cost:road.edge.length+(apron?59:(1-turn)*13+(tight?1800:0))});
    }
  }
  function direction(p){
    const edge=graph.nearestEdge(p.road).edge;
    if(!edge)return null;
    const [first,end]=ends[edge.index];
    let f=ways[first];
    for(let i=first;i+2<end;i+=2){
      if((p.road.x-f.to.x)*f.dx+(p.road.z-f.to.z)*f.dz<0)break;
      f=ways[i+2];
    }
    return f.dx*p.dx+f.dz*p.dz>=0?f:ways[f.index+1];
  }
  let source,prev;
  function search(start){
    if(source===start)return;
    source=start;
    const score=new Float64Array(ways.length).fill(Infinity);
    prev=new Int32Array(ways.length).fill(-2);
    // The start edge is initially free to revisit. This also handles
    // destinations *behind* the start on the same side of one block.
    const heap=[];
    function push(record){
      let i=heap.length;
      while(i>0){
        const parent=(i-1)>>1;
        if(heap[parent].cost<=record.cost)break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=record;
    }
    function pop(){
      const top=heap[0],last=heap.pop();
      if(!heap.length)return top;
      let i=0;
      while(i*2+1<heap.length){
        let j=i*2+1;
        if(j+1<heap.length&&heap[j+1].cost<heap[j].cost)j++;
        if(heap[j].cost>=last.cost)break;
        heap[i]=heap[j];i=j;
      }
      heap[i]=last;
      return top;
    }
    function relax(way,value,previous){
      for(const {road,cost} of way.links){
        const n=value+cost,i=road.index;
        if(n>=score[i])continue;
        score[i]=n;prev[i]=previous;push({road,cost:n});
      }
    }
    relax(start,0,-1);
    while(heap.length){
      const {road,cost}=pop(),i=road.index;
      if(cost===score[i])relax(road,cost,i);
    }
  }
  function roads(a,b){
    const first=direction(a),last=direction(b);
    if(!first||!last)return [];
    const forward=(b.road.x-a.road.x)*first.dx+(b.road.z-a.road.z)*first.dz;
    if(first===last&&forward>7)return [first];
    search(first);
    if(prev[last.index]===-2)return [];
    const leg=[];
    for(let i=last.index;i!==-1;i=prev[i])leg.push(ways[i]);
    leg.push(first);
    return leg.reverse();
  }
  return {roads,path:(a,b)=>streetPath(a,b,roads(a,b))};
}

// Align the door, not the centre of the wheelbase, with the boarding mark.
function bay(stop,road){
  // At short corners leave the nose room to square up with the curb.
  const corner=Math.min(gap(stop.road,road.a),gap(stop.road,road.b));
  return road.w/2-1.46-(corner<13.5?.62:0);
}
export function curb(stop,road){
  return at(stop.road,stop,breezeLayout.door,bay(stop,road));
}

const transition=8.68;
function bulb(p,lane,points){
  // Four-wheel steering takes the bus around the painted centre. Ease
  // across to the turning circle and back over the last nine metres.
  const r=3.974,slices=44;
  const side=(d,s)=>at(p,p,d,s);
  const ramp=(i,sign)=>side(transition*(i/9-1),sign*(lane+(r-lane)*.5*(1-Math.cos(i*Math.PI/9))));
  for(let i=0;i<9;i++)points.push(ramp(i,1));
  for(let i=0;i<=slices;i++)points.push(side(r*Math.sin(i*Math.PI/slices),r*Math.cos(i*Math.PI/slices)));
  for(let i=8;i>=0;i--)points.push(ramp(i,-1));
}

// Allocate a circular arc on either side of a junction. Its tangent points
// are measured on parallel lines at d metres right of each road centre.
// In a right turn the inside lane uses more of the straight to turn.
const radius=4.21;
function corner(u,v){
  if(u.edge===v.edge){
    const {circle:p}=u;
    const reach=transition-((p.x-u.to.x)*u.dx+(p.z-u.to.z)*u.dz);
    return {circle:p,d:u.offset,reach,lock:true};
  }
  const angle=Math.atan2(u.dx*v.dz-u.dz*v.dx,u.dx*v.dx+u.dz*v.dz);
  const sign=Math.sign(angle),tan=Math.tan(Math.abs(angle)/2);
  const offset=p=>angle<-.47?laneCenter(p.edge):p.offset;
  const sag=1-Math.cos(angle/2);
  const width=Math.min(u.edge.w,v.edge.w)/2-1.13;
  const d=Math.min(offset(u),offset(v),sign>0?width-radius*sag:width);
  return {angle,tan,sign,d,sag,width};
}

function allocate(turns,lengths){
  function min(p){
    if(p.lock)return p.reach;
    return Math.max(0,(radius+p.d*p.sign)*p.tan);
  }
  // Through short blocks select a common lane before turning. Hold the
  // boarding mark fixed and merge between lanes only with space to do so.
  for(let n=0;n<5;n++){
    for(let i=0;i<lengths.length;i++){
      const p=turns[i],q=turns[i+1];
      const space=lengths[i]-min(p)-min(q);
      let a=p,b=q;
      if(a.lock||!b.lock&&a.d<b.d){a=q;b=p}
      if(a.lock)continue;
      const delta=Math.max(0,space)**2/28;
      a.d=clamp(a.d,b.d-delta,b.d+delta);
      if(space<0&&!p.lock&&!q.lock){
        const change=p.tan*p.sign+q.tan*q.sign;
        if(Math.abs(change)>.001)p.d=q.d=clamp((lengths[i]-radius*(p.tan+q.tan))/change,0,Math.min(p.width,q.width)+.32);
      }
    }
  }
  for(const p of turns)if(!p.lock){
    p.reach=min(p);
    const limit=(p.width-p.sign*p.d)/Math.max(.0001,p.sag);
    p.extra=clamp(10.8-p.reach,0,Math.max(0,Math.min(40,limit-radius))*p.tan);
  }
  for(let i=0;i<lengths.length;i++){
    const p=turns[i],q=turns[i+1];
    const room=lengths[i]-p.reach-q.reach-Math.sqrt(Math.abs(p.d-q.d)*35);
    const target=(p.extra||0)+(q.extra||0);
    if(target>0&&room<target){
      if(p.extra)p.extra*=Math.max(0,room/target);
      if(q.extra)q.extra*=Math.max(0,room/target);
    }
  }
  for(const p of turns)if(p.extra)p.reach+=p.extra;
}
function laneChange(pts,p,u,d,e,length){
  const point=(s,lane)=>at(p,u,s,lane);
  const line=(s,n,a,b)=>{
    if(Math.abs(a-b)<.01){pts.push(point(s+n,b));return}
    const count=Math.max(7,Math.min(16,Math.ceil(n*.54)));
    for(let i=1;i<=count;i++){
      const t=i/count;
      pts.push(point(s+n*t,a+(b-a)*t*t*(3-2*t)));
    }
  };
  const enter=Math.max(17,Math.abs(d-u.offset)*3.6);
  const exit=Math.max(17,Math.abs(e-u.offset)*3.6);
  if(length>enter+exit){
    line(0,enter,d,u.offset);
    pts.push(point(length-exit,u.offset));
    line(length-exit,exit,u.offset,e);
  }else line(0,length,d,e);
}

export function streetPath(a,b,roads){
  if(!roads.length)return null;
  roads=roads.slice();
  for(let i=1;i+2<roads.length;i++){
    const p=roads[i],q=roads[i+1];
    if(p.edge.length<2.2&&p.dx*q.dx+p.dz*q.dz>.98){
      const n=gap(p.from,q.to);
      roads.splice(i,2,{...q,from:p.from,dx:(q.to.x-p.from.x)/n,dz:(q.to.z-p.from.z)/n});
    }
  }
  const first=roads[0],last=roads.at(-1);
  const start=curb(a,first.edge),end=curb(b,last.edge);
  const stop=(p,u)=>({d:bay(p,u.edge),reach:2.34,lock:true});
  const turns=[stop(a,first)],lengths=[];
  for(let i=0;i<roads.length;i++){
    const u=roads[i],v=roads[i+1];
    if(v)turns.push(corner(u,v));
    const p=i?u.from:a.road,q=v?u.to:b.road;
    lengths.push(gap(p,q)+(!v?breezeLayout.door:0)-(i?0:breezeLayout.door));
  }
  turns.push(stop(b,last));
  allocate(turns,lengths);
  const pts=[start];
  for(let i=0;i<roads.length;i++){
    const u=roads[i],p=turns[i],q=turns[i+1];
    const origin=i?at(u.from,u,p.reach,0):at(a.road,u,p.reach+breezeLayout.door,0);
    if(!i)pts.push(at(origin,u,0,p.d));
    laneChange(pts,origin,u,p.d,q.d,lengths[i]-p.reach-q.reach);
    if(q.circle)bulb(q.circle,q.d,pts);
    else if(q.tan>1e-6){
      const r=q.reach/q.tan-q.d*q.sign;
      const count=Math.max(2,Math.ceil(Math.abs(q.angle)*Math.max(11,r/1.6)));
      for(let j=1;j<=count;j++){
        const t=q.angle*j/count;
        pts.push(at(u.to,u,-q.reach+r*q.sign*Math.sin(t),q.d+q.sign*r*(1-Math.cos(t))));
      }
    }
  }
  pts.push(end);
  return travelPath(pts,0);
}
