// Smooth the same controls for the track builder, timetable and camera.
// Geometry is in metres. Arc length keeps the speed independent of vertex density.
const gap=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
export function travelPath(input,turn=22){
  const simple=[];
  for(const p of input)if(!simple.length||gap(p,simple.at(-1))>.1)simple.push(p);
  if(simple.length<2)return null;
  const nodes=[];
  let length=0;
  function add(q){
    const last=nodes.at(-1);
    if(last){
      const n=gap(last,q);
      if(n<.01)return;
      if(n>80){
        const count=Math.ceil(n/80);
        for(let i=1;i<count;i++)nodes.push({...mix(last,q,i/count),m:length+n*i/count});
      }
      length+=n;
    }
    nodes.push({...q,m:length});
  }
  add(simple[0]);
  for(let i=1;i<simple.length-1;i++){
    const a=simple[i-1],b=simple[i],c=simple[i+1],u=gap(a,b),v=gap(b,c);
    const reach=Math.min(turn,u*.46,v*.46);
    const bend=1-((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/(u*v);
    if(!turn||bend<.0005){add(b);continue}
    const start=mix(b,a,reach/u),end=mix(b,c,reach/v);
    const count=Math.min(16,Math.ceil(2+Math.sqrt(bend*reach)*3));
    for(let j=0;j<=count;j++){
      const t=j/count;
      add(mix(mix(start,b,t),mix(b,end,t),t));
    }
  }
  add(simple.at(-1));
  function at(m){
    let a=0,b=nodes.length-1;
    while(b>a+1){
      const k=(a+b)>>1;
      if(nodes[k].m<=m)a=k;else b=k;
    }
    const from=nodes[a],to=nodes[b];
    return mix(from,to,(m-from.m)/(to.m-from.m));
  }
  function pose(m,offset=0,span=1.6){
    const p=at(m),a=at(m-span),b=at(m+span);
    const angle=Math.atan2(b.x-a.x,a.z-b.z);
    return {x:p.x+Math.cos(angle)*offset,z:p.z+Math.sin(angle)*offset,a:angle};
  }
  return {nodes,length,pose};
}

export const minutesPerSecond=1440/1060;
export const railHeight=13.6;
export const trackOffset=1.72;
export function railPaths(knots){
  return knots.map(line=>travelPath(line.map(([x,z])=>({x,z}))));
}
