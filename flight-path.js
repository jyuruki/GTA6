// One ground track in opposite directions, anchored to actual marked strips.
// Arc length and the speed integral are tabulated once, so a save needs only
// an elapsed time. They are independent of frame rate or background traffic.
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const offset=(p,d,r=0)=>({x:p.x+p.dx*d-p.dz*r,z:p.z+p.dz*d+p.dx*r});
const mix=(a,b,t)=>a+(b-a)*t;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function axis(r){
  const dx=r.x2-r.x1,dz=r.z2-r.z1,length=Math.hypot(dx,dz);
  return {x:r.x1,z:r.z1,dx:dx/length,dz:dz/length};
}
function curve(p,q,r,s,t){
  const h=1-t;
  const at=k=>p[k]*h**3+3*q[k]*t*h*h+3*r[k]*t*t*h+s[k]*t**3;
  return {x:at('x'),z:at('z')};
}

function groundTrack(intl,keys){
  const a=axis(intl),b=axis(keys),start=offset(a,767),end=offset(b,736);
  const table=[{...start,m:0,t:0}];
  function point(p){
    const prev=table.at(-1);
    table.push({...p,m:prev.m+gap(p,prev)});
  }
  function bend(q,r,s){
    const p=table.at(-1),n=Math.ceil((gap(p,q)+gap(q,r)+gap(r,s))/4);
    for(let i=1;i<=n;i++)point(curve(p,q,r,s,i/n));
  }
  function line(s){
    const p=table.at(-1),n=Math.ceil(gap(p,s)/4);
    for(let i=1;i<=n;i++)point({x:mix(p.x,s.x,i/n),z:mix(p.z,s.z,i/n)});
  }
  line(offset(a,2240));
  bend(offset(a,3290),{x:2770,z:3870},{x:1760,z:4510});
  // A pair of tangent quarter circles give the Tern room to turn over
  // open water, well south of the threshold and north of the map edge.
  const final=2240,r=1020,k=r*4*(Math.SQRT2-1)/3;
  bend({x:500,z:5308.42},offset(b,final-1970,-2*r),offset(b,final,-2*r));
  bend(offset(b,final+k,-2*r),offset(b,final+r,-r-k),offset(b,final+r,-r));
  bend(offset(b,final+r,-r+k),offset(b,final+k),offset(b,final));
  line(end);
  const length=table.at(-1).m;
  // Long urban runway, short island field. Maintain constant acceleration
  // on the ground and blend smoothly up to cruise after clearing each end.
  function speed(s,ground){
    return s<ground?51*Math.sqrt(s/ground):51+34*smooth((s-ground)/1700);
  }
  let prev=table[0];prev.speed=0;
  for(let i=1;i<table.length;i++){
    const p=table[i];
    p.speed=Math.min(speed(p.m,541),speed(length-p.m,297));
    p.t=prev.t+2*(p.m-prev.m)/(p.speed+prev.speed);
    prev=p;
  }
  return table;
}
function section(table,key,n){
  let a=0,b=table.length-1;
  while(b-a>1){
    const j=(a+b)>>1;
    if(table[j][key]<n)a=j;else b=j;
  }
  return [table[a],table[b]];
}
function bankAngle(table,m,speed,sign){
  const p=at(table,m-150),q=at(table,m),r=at(table,m+150);
  const a=Math.atan2(q.x-p.x,p.z-q.z),b=Math.atan2(r.x-q.x,q.z-r.z);
  const angle=Math.atan2(Math.sin(b-a),Math.cos(b-a));
  return sign*clamp(Math.atan(speed*speed*angle/(150*9.81)),-.635,.635);
}
function at(table,m){
  const [p,q]=section(table,'m',m),u=clamp((m-p.m)/(q.m-p.m));
  return {x:mix(p.x,q.x,u),z:mix(p.z,q.z,u)};
}
function climb(d){
  // Blend into and out of a constant 1-in-6 climb over the first/last
  // 168 metres of rotation and 632 metres of levelling off. This clears
  // the lighting masts beyond Mile Zero even on the lower wing.
  const u=clamp(d,0,3100);
  return (u<168?u*u/336:u>2468?2700-(3100-u)**2/1264:u-84)/6;
}
export function flightPath(runways){
  if(!runways?.[1]||!runways[3])return null;
  const table=groundTrack(runways[3],runways[1]),{m:length,t:duration}=table.at(-1);
  function pose(elapsed,returning=false){
    const sign=returning?-1:1,t=clamp(returning?duration-elapsed:elapsed,0,duration);
    const [p,q]=section(table,'t',t),dt=t-p.t;
    const speed=mix(p.speed,q.speed,dt/(q.t-p.t));
    const m=clamp(p.m+dt*(speed+p.speed)/2,0,length);
    const pos=at(table,m),back=at(table,m-16*sign),nose=at(table,m+16*sign);
    const a=Math.atan2(nose.x-back.x,back.z-nose.z);
    const near=m-541,far=length-m-297,y=climb(Math.min(near,far));
    const out=returning?far:near,arrival=returning?near:far;
    const bank=near<650||far<650?0:bankAngle(table,m,speed,sign);
    const pitch=.152*smooth((out+105)/211)*(1-smooth((out-2580)/520))
      -.106*smooth((3100-arrival)/500)*smooth((arrival-20)/340)
      +.049*smooth((arrival+103)/102)*(1-smooth(arrival/160));
    const gear=1-smooth((out-146)/260)*smooth((arrival-452)/380);
    const phase=out<0?'Takeoff':out<3050?'Climb':arrival<0?'Landing':
      arrival<970?'Final approach':arrival<3100?'Descent':'Cruise';
    const progress=returning?1-m/length:m/length;
    return {...pos,y,a,bank,pitch,gear,speed,progress,phase,time:elapsed,
      spin:elapsed*8.2+progress*length*.204};
  }
  return {pose,duration,length};
}
