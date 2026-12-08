// All coordinates in this planner are metres along/across the selected road route.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const smooth=t=>t*t*(3-2*t);

function laneOptions(road,home,from,blockers){
  const edge=road.w/2-1.12;
  const divided=road.roadClass==='freeway'||road.divided||road.raisedMedian;
  const lo=(divided&&!road.oneWay?(road.medianWidth||0)/2+1.12:-edge)-home,hi=edge-home;
  const options=[];
  function add(offset,priority){
    if(offset<lo-.01||offset>hi+.01||Math.abs(offset)<.4)return;
    if(options.some(o=>Math.abs(o.offset-offset)<.12))return;
    options.push({offset,score:priority+Math.abs(from-offset)*.42+Math.abs(offset)*.2});
  }
  const lanes=road.lanes||1,width=road.laneWidth||home*2;
  for(let i=1;i<lanes;i++)add(-i*width,0);
  // Favour the lane centres, including a quiet opposing lane. If those are
  // occupied, also try the actual spaces between bumpers and shoulder edges.
  if(!divided&&!road.oneWay)for(let i=0;i<lanes;i++)add(-2*home+i*width,2);
  function gap(offset){add(offset,home+offset<0?5:3);}
  for(const b of blockers){
    gap(b.offset-b.across-1.55);
    gap(b.offset+b.across+1.55);
  }
  gap(lo);gap(hi);
  for(let n=lo;n<=hi;n+=.5)gap(n);
  return options.sort((a,b)=>a.score-b.score);
}

export function laneChange(from,to,speed){
  const delta=to-from;
  const length=Math.max(7,Math.abs(delta)*3.25,speed*Math.sqrt(.65*Math.abs(delta)));
  return {length,at(distance){
    const t=clamp(distance/length,0,1);
    return {offset:from+delta*smooth(t),slope:delta*6*t*(1-t)/length};
  }};
}

// Predict the centre and rotated footprint at the same time as nearby cars.
// Three-metre samples overlap the vehicle body, including on the merge-back.
function clearStep(ctx,s,t,pose,ds,dt){
  const {offset,slope}=pose,angle=Math.atan(slope);
  const width=1.07*Math.cos(angle)+2.5*Math.abs(Math.sin(angle));
  for(const b of ctx.obstacles){
    const longitudinal=b.ahead+b.forward*t-s;
    const lateral=b.offset+b.sideways*t-offset;
    // The margin covers relative movement between samples, including a fast
    // opposing car crossing the sample between two updates.
    if(Math.abs(longitudinal)>b.halfLength+2.6+Math.abs(b.forward*dt-ds)*.52)continue;
    if(Math.abs(lateral)<b.across+width+.20+Math.abs(b.sideways*dt-slope*ds)*.52)return false;
  }
  const q=ctx.sample(ctx.along+s),leg=q.leg;
  if(Math.abs(leg.lane+offset)+width>(leg.road?.w||9)/2+.015)return false;
  return ctx.safePoint(q.x-leg.dz*offset,q.z+leg.dx*offset,leg.angle+angle);
}

function forecast(speed,cruise,s,accel){
  const vmax=Math.max(speed,cruise),ramp=(vmax*vmax-speed*speed)/(2*accel);
  if(s>ramp)return (vmax-speed)/accel+(s-ramp)/vmax;
  return (Math.sqrt(speed*speed+2*accel*s)-speed)/accel;
}

function testPath(ctx,offset,last){
  const {speed,cruise,from,run}=ctx;
  const entry=laneChange(from,offset,speed);
  const accel=ctx.accel;
  let mergeStart=last?Infinity:0,merge=last?null:laneChange(from,0,speed);
  let elapsed=0,previous=0;
  const step=2.7;
  for(let s=Math.min(step,run);s<=run&&s>0;s=Math.min(run,s+step)){
    const t=forecast(speed,cruise,s,accel);
    if(last&&!merge&&s>=entry.length&&s-last.ahead-last.forward*t>=9+speed*.22){
      mergeStart=s;
      merge=laneChange(offset,0,Math.min(cruise,speed+accel*t));
    }
    const pose=merge?merge.at(s-mergeStart):entry.at(s);
    if(!clearStep(ctx,s,t,pose,s-previous,t-elapsed))return false;
    if(merge&&s>=mergeStart+merge.length)return true;
    previous=s;
    if(s===run)break;
    elapsed=t;
  }
  return false;
}

export function clearReturn(ctx){
  return testPath(ctx,0,null);
}

export function findPassingCorridor(ctx,leads){
  if(!ctx.road||ctx.run<12||!leads.length)return null;
  // If there is no usable gap in the queue, test a return beyond its next car.
  const queue=[leads[0]];
  for(const b of leads.slice(1)){
    if(b.ahead-queue.at(-1).ahead>Math.max(28,ctx.speed*1.65))break;
    queue.push(b);
  }
  for(const {offset} of laneOptions(ctx.road,ctx.home,ctx.from,ctx.obstacles)){
    // The player may still be matching the lead speed while steering out.
    // Reserve the swept lanes for a faster vehicle already overtaking from behind.
    const cutIn=ctx.obstacles.some(b=>b.forward>ctx.speed+1&&
      Math.abs(b.offset-ctx.from)>b.across+1.0&&
      b.offset>=Math.min(offset,ctx.from)-b.across-1.15&&b.offset<=Math.max(offset,ctx.from)+b.across+1.15&&
      b.ahead<9+ctx.speed*.15&&b.ahead+(b.forward-ctx.speed)*2.5>-(5+b.halfLength+ctx.speed*.20));
    if(cutIn)continue;
    if(Math.abs(offset-queue[0].offset)<queue[0].across+1.27)continue;
    for(const last of queue){
      if(testPath(ctx,offset,last))return {offset,target:last.o};
    }
  }
  return null;
}
