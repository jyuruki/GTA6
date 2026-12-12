import {stridePhase} from './locomotion.js';
import {residentStyle} from './resident-style.js';
import {restoreVehicleRagdoll} from './vehicle-ragdoll.js';
// A resident keeps a small circuit of reachable addresses on their side of the
// street. Their shift, time of day and last errand determine which stop is next.
const first=['Marisol','Jonah','Tess','Dante','Eva','Nico','Imani','Rafa','Ana','Theo','Sol','Lena','Mateo','Kay','June','Miles'];
const last=['Flores','Grant','Santos','Parker','Kim','Ruiz','Vega','Reed','Ochoa','Wells','Bell','Silva','Liu','Ramos','Cole','Cruz'];
const given=[
  'Marisol Tess Eva Imani Ana Soleil Lena Kay June Hazel Kai Cleo Bea Mina Rae Renée Carmen Georgia Sana Briana Ruth Lena-May Rose Naomi'.split(' '),
  'Jonah Dante Nico Rafa Theo Sol Mateo Miles Owen Felix Asa Glenn Tim Andre Jesse Téo Joel Eli Caleb Isaiah Oscar Jude Luis Rafael'.split(' ')
];
const family=[...last,...'Duval Lim Adebayo Huang Ellis Patel Leon Soto Molina Finch Wellsby Perez Blake Little Castillo Blanc'.split(' ')];
const jobs=[
  {name:'parcel courier',role:'deckhand',start:6,end:17,travel:'carry',work:'handlebags',errand:'phone',
    task:'Sorting parcels',line:'Last box for this block. Then I can head back to the depot.',moving:'Got a delivery on this side of the street.'},
  {name:'market vendor',role:'owner',start:5,end:16,travel:'carry',work:'carry',errand:'phone',
    task:'Restocking the stand',line:'The early shift gets the best produce.',moving:'I’m bringing the next crate out.'},
  {name:'hotel porter',role:'concierge',start:12,end:23,travel:'luggage',work:'handlebags',errand:'watch',
    task:'Handling the luggage',line:'Check-in gets busy after the last flight lands.',moving:'I’ve got a bag to drop at the front desk.'},
  {name:'night clerk',role:'local',start:20,end:6,work:'phone',errand:'watch',
    task:'Checking the late shift',line:'I’ve got the night shift. Mornings are my evenings.',moving:'I’m covering the late shift tonight.'},
  {name:'street photographer',role:'guest',start:11,end:20,work:'watch',errand:'phone',
    task:'Watching the light',line:'Look at the light on those windows. Give it a minute.',moving:'Trying the next corner before the light changes.'},
  {name:'café cook',role:'owner',start:5,end:14,work:'handlebags',errand:'carry',
    task:'Preparing the order',line:'Our breakfast rush starts before the sun comes up.',moving:'Picking up the morning order.'},
  {name:'park gardener',role:'keeper',start:6,end:15,travel:'carry',work:'handlebags',errand:'watch',
    task:'Tending the flower beds',line:'The new trees are thirsty already.',moving:'These plants need to go in before noon.'},
  {name:'basketball coach',role:'athlete',start:13,end:21,work:'wave',errand:'phone',
    task:'Calling in the team',line:'First to eleven, we rotate after every game.',moving:'I promised I would open the gate early.'},
  {name:'train conductor',role:'gateAgent',start:15,end:1,work:'phone',errand:'watch',
    task:'Checking the departures',line:'I keep a paper timetable in my pocket.',moving:'I’m taking the evening run.'},
  {name:'fishmonger',role:'deckhand',start:4,end:13,travel:'carry',work:'handlebags',errand:'watch',
    task:'Setting out the catch',line:'You can still smell the ocean on it.',moving:'I’ve got a delivery for the counter.'},
  {name:'sound engineer',role:'performer',start:17,end:3,work:'phone',errand:'watch',
    task:'Recording the street',line:'Listen to those birds behind the traffic.',moving:'I’m looking for somewhere quiet to record.'},
  {name:'recreation aide',role:'athlete',start:8,end:17,work:'carry',errand:'phone',
    task:'Setting up for practice',line:'The lights stay on until ten tonight.',moving:'I’ve got a box of fresh jerseys.'}
];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
function hash(x,z){
  let v=Math.imul(Math.round(x*9),73856093)^Math.imul(Math.round(z*9),19349663);
  v=Math.imul(v^(v>>>16),0x45d9f3b);return (v^(v>>>16))>>>0;
}
function onShift(job,hour){return job.start<job.end?hour>=job.start&&hour<job.end:hour>=job.start||hour<job.end}
export function working(l,day){
  const job=jobs[l.job]||jobs[l.key%6];
  return onShift(job,(day*24+(l.key%9)*.09)%24);
}
function identity(p,key,index=key%jobs.length){
  const job=jobs[index];
  p.role=p.role||job.role;
  const names=p.life?.names===2?given[residentStyle(p).slim?0:1]:first;
  const surname=p.life?.names===2?family:last;
  p.name=names[(key>>>4)%names.length]+' '+surname[(key>>>11)%surname.length];
  p.occupation=job.name;
  return job;
}
function segmentOK(a,b,clear,stride=.70){
  const steps=Math.ceil(distance(a,b)/stride);
  for(let i=1;i<=steps;i++)if(!clear({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps}))return false;
  return true;
}

// Sample parallel sidewalk strips, leaving the kerb and junction mouths alone.
// Move out around bins and lamp posts only after checking the whole short segment.
function sidewalk(origin,road,a,clear,key){
  const d={x:Math.sin(a),z:-Math.cos(a)},r={x:-d.z,z:d.x};
  const side=(origin.x-road.a.x)*r.x+(origin.z-road.a.z)*r.z>=0?1:-1;
  const t=(origin.x-road.a.x)*d.x+(origin.z-road.a.z)*d.z;
  function half(sign){
    const path=[];let prev=origin;
    const available=Math.max(0,(sign>0?road.length-t:t)-Math.min(7,road.length*.2));
    const max=Math.min(24+(key%22),available);
    for(let at=2.5;at<=max;at+=2.5){
      const anchor={x:origin.x+d.x*at*sign,z:origin.z+d.z*at*sign};
      let next;
      for(const offset of [0,.70,-.55,1.4,2.10]){
        const q={x:anchor.x+r.x*offset*side,z:anchor.z+r.z*offset*side};
        if(segmentOK(prev,q,clear)){next=q;break}
      }
      if(!next)break;
      path.push(next);prev=next;
    }
    return path;
  }
  const left=half(-1).reverse(),right=half(1);
  // Store the sidewalk's inward limit as a half plane. All later detours
  // must stay on this side of the kerb, even if the lane is empty.
  const curb={x:r.x*side,z:r.z*side};
  curb.limit=origin.x*curb.x+origin.z*curb.z-.59;
  return {points:[...left,{x:origin.x,z:origin.z},...right],index:left.length,curb};
}

export function makeResident(p,road,a,clear,day,sites=[]){
  const key=hash(p.x,p.z),route=sidewalk(p,road,a,clear,key);
  // Link a sidewalk to an actual counter, freight stack or viewpoint when it is
  // on this side of the road and a continuous clear walk reaches its frontage.
  const direction={x:Math.sin(a),z:-Math.cos(a)};
  const side=q=>(q.z-road.a.z)*direction.x-(q.x-road.a.x)*direction.z;
  let closest=null;
  for(const site of sites){
    const q={x:site.x+site.dz*1.35,z:site.z-site.dx*1.35};
    if(side(p)*side(q)<=0)continue;
    for(const i of [0,route.points.length-1]){
      const d=distance(route.points[i],q);
      if(d<1||d>12||closest&&d>=closest.d||!segmentOK(route.points[i],q,clear))continue;
      closest={i,q,d,site};
    }
  }
  if(closest){
    if(closest.i===0){route.points.unshift(closest.q);route.index++}else route.points.push(closest.q);
    route.address=closest.site.setting;
    route.addressIndex=closest.i===0?0:route.points.length-1;
  }
  p.health=100;
  const life={key,names:2,job:key%jobs.length,...route,goal:route.index,stop:0,round:(key>>>9)%4,wait:0,met:false};
  p.id=p.id||'local-'+key.toString(36);p.life=life;identity(p,key);
  p.pace=1.04+((key>>>19)%35)/100;
  if(life.points.length>1)chooseStop(p,day);else pauseAtStop(p,day);
  // A few people are already working or on a call when the street loads.
  if(key%3===0){
    life.goal=life.index;pauseAtStop(p,day);
    life.wait=2+(key%9);
  }
  return p;
}
function chooseStop(p,day){
  const l=p.life,job=jobs[l.job]||jobs[l.key%6],hour=(day*24+(l.key%9)*.09)%24;
  delete l.bypass;l.round=(l.round+1)%4;l.met=false;l.wait=0;l.blocked=0;
  const duty=onShift(job,hour),night=hour>=22||hour<5;
  // Home at one end and a regular workplace at the other. Lunch, breaks and
  // the return journey visit a third stop between those addresses.
  const sequence=duty?[2,1,2,0]:night?[0,1,0,2]:[1,0,2,1];
  l.stop=sequence[l.round];
  const last=l.points.length-1,relative=[0,Math.round(last*.46),last];
  l.goal=relative[l.stop];if(l.key&8)l.goal=last-l.goal;
  if(l.goal===l.index&&last>1){l.round=(l.round+1)%4;l.stop=sequence[l.round];l.goal=relative[l.stop];if(l.key&8)l.goal=last-l.goal}
  p.activity=duty&&l.stop===2?'Going to work':l.stop===0?'Walking home':'Running errands';
  p.greeting=duty?job.moving:l.stop===0?'I’m on my way home. See you around.':'I’ve got a couple of stops to make before I head home.';
  p.pose=l.pose=duty&&l.stop===2&&job.travel?job.travel:'idle';
}
function pauseAtStop(p,day){
  const l=p.life,job=jobs[l.job]||jobs[l.key%6],hour=(day*24+(l.key%9)*.09)%24,work=onShift(job,hour);
  l.wait=work&&l.stop===2?13+l.key%14:5+(l.round*5+l.key)%12;
  p.walk=0;p.speed=0;
  if(work&&l.stop===2){p.activity=job.task;p.pose=job.work;p.greeting=job.line;}
  else if(l.stop===1){p.activity=work?'Taking a break':'Checking in';p.pose=work?job.errand:'phone';p.greeting='Just checking in with someone before my next stop.';}
  else if(hour>=20||hour<6){p.activity='Winding down';p.pose='phone';p.greeting='Long day. I’m calling home.';}
  else{p.activity='Watching the street';p.pose='watch';p.greeting='I know most of the faces on this block.';}
  if(l.index===l.addressIndex){
    if(l.address==='market'){
      p.activity=work&&job.role==='owner'?'Delivering produce':'Browsing the market';
      p.pose=work&&job.role==='owner'?'carry':'watch';p.greeting='I always stop here for the fresh produce.';
    }else if(l.address==='cargo'){
      p.activity=work&&job.travel==='carry'?'Delivering a parcel':'Checking a shipment';
      p.pose=work&&job.travel==='carry'?'handlebags':'phone';p.greeting='This is where the delivery truck meets us.';
    }else if(l.address==='travel'){
      p.activity='Waiting for a ride';p.pose=job.travel==='luggage'?'luggage':'phone';p.greeting='Meeting a ride here. They know which corner.';
    }else if(l.address==='view'||l.address==='hike'){
      p.activity='Taking in the view';p.pose='watch';p.greeting='I like to stop here on my way home.';
    }
  }
  l.pose=p.pose;
}
function advance(p,q,step,dt,clear,speed){
  const dx=q.x-p.x,dz=q.z-p.z,gap=Math.hypot(dx,dz);
  if(gap<.04)return true;
  const t=Math.min(1,step/gap),x=p.x+dx*t,z=p.z+dz*t;
  if(!clear({x,z}))return false;
  p.x=x;p.z=z;p.a+=wrap(Math.atan2(dx,-dz)-p.a)*Math.min(1,dt*9);
  p.speed=speed;p.walk=stridePhase(p.walk||.01,t*gap,speed);
  return t>=1;
}
// Walk a short arc around a stopped cart or another pedestrian, returning to
// the original path before the next corner. Never cut through an obstacle.
function passAround(p,next,clear,others){
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
  if(d<.04)return;
  const curb=p.life.curb;
  const check=q=>(!curb||curb.x*q.x+curb.z*q.z>=curb.limit)&&clear(q)&&
    !others.some(o=>o!==p&&o.life&&distance(o,q)<.64);
  const side=p.life.key&1?1:-1;
  for(const share of [.46,.04])for(const offset of [.84,-.84,1.28,-1.28]){
    const q={x:p.x+dx*share+dz/d*offset*side,z:p.z+dz*share-dx/d*offset*side};
    if(segmentOK(p,q,check,.13)&&segmentOK(q,next,check,.13))return q;
  }
}
function weatherStop(p,wet,day){
  const l=p.life;
  if(wet&&!l.shower){
    l.shower=true;
    if(l.addressIndex!==undefined&&['market','travel','cargo'].includes(l.address)){
      l.shelter=true;l.goal=l.addressIndex;l.wait=0;l.met=false;delete l.bypass;
      p.activity='Heading for cover';p.greeting='I’m hoping it lets up in a minute.';
    }else if(l.wait>0)l.wait=Math.min(2.5,l.wait);
  }else if(!wet&&l.shower){
    l.shower=false;
    if(l.shelter){l.shelter=false;chooseStop(p,day)}
  }
  if(l.shelter&&l.goal===l.index&&!l.bypass&&distance(p,l.points[l.index])<.06){
    p.walk=0;p.speed=0;p.pose='watch';p.activity='Waiting out the shower';
    return true;
  }
  return false;
}
export function tickResident(p,dt,day,time,clear,neighbors,rain=0,friend){
  const l=p.life,wet=rain>.36||(l.shower&&rain>.16);p.pose=l.pose||'idle';
  if(weatherStop(p,wet,day))return;
  if(l.wait>0){
    l.wait-=dt;p.speed=0;p.walk=0;
    if(!l.met&&!wet&&l.wait>2&&(l.chatAt||0)<time){
      l.chatAt=time+2.3;
      const other=neighbors.find(o=>o!==p&&o.life?.wait>2&&!o.life.met&&!o.duel&&!o.fallen&&
        distance(o,p)<3.3&&distance(o,p)>.72&&segmentOK(p,o,clear));
      if(other){
        l.met=true;other.life.met=true;
        l.wait=other.life.wait=Math.min(7,l.wait,other.life.wait);
        l.first=true;other.life.first=false;
        p.activity=other.activity='Catching up';
        p.greeting='I was catching up with '+other.name.split(' ')[0]+'.';
        other.greeting='I ran into '+p.name.split(' ')[0]+' on the way over.';
        p.a=Math.atan2(other.x-p.x,p.z-other.z);other.a=wrap(p.a+Math.PI);
      }
    }
    if(l.met){
      const speaking=(Math.floor(l.wait/1.72)%2===0)===!!l.first;
      p.pose=speaking?'talk':'watch';
    }else if(friend&&distance(friend,p)<5&&distance(friend,p)>1&&l.wait>1.1){
      p.pose='wave';p.a+=wrap(Math.atan2(friend.x-p.x,p.z-friend.z)-p.a)*Math.min(1,dt*5);
    }
    if(l.wait<=0)chooseStop(p,day);
    return;
  }
  if(l.goal===l.index&&!l.shelter){pauseAtStop(p,day);return}
  const step=Math.sign(l.goal-l.index),next=l.points[l.index+step];
  const before={x:p.x,z:p.z},pace=p.pace*(wet?1.42:1);
  // Stagger pedestrian scans and reserve narrow gaps for just one passer.
  if(!l.blocked&&!l.bypass&&(l.passIn||0)<=0){
    l.passIn=.32;
    const near=neighbors.find(o=>o!==p&&o.life&&distance(p,o)<1.48&&
      (next.x-p.x)*(o.x-p.x)+(next.z-p.z)*(o.z-p.z)>0);
    if(near&&(near.speed<.1||l.key>near.life.key))l.bypass=passAround(p,next,clear,neighbors);
  }
  l.passIn=(l.passIn||0)-dt;
  if(advance(p,l.bypass||next,dt*pace,dt,clear,pace)){
    l.blocked=0;
    if(l.bypass){delete l.bypass;return}
    l.index+=step;
    if(l.goal===l.index&&!l.shelter)pauseAtStop(p,day);
  }else if(p.x===before.x&&p.z===before.z){
    p.walk=0;p.speed=0;l.blocked=(l.blocked||0)+dt;
    if(l.blocked>2.2){
      l.goal=l.index;l.shelter=false;delete l.bypass;pauseAtStop(p,day);l.wait=3;l.blocked=0;
    }else if(l.blocked>.15&&!l.bypass&&l.passIn<=.04){
      l.passIn=.32;l.bypass=passAround(p,next,clear,neighbors);
    }
  }
}
// Simulation time restarts on reload. Preserve each phase's age and remaining
// time, including whether the current swing has already made contact.
const reactionPhases=new Set(['conversation','flee','hit','square','swing','fall','care','jostle']);
const bounded=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(n,max)):0;
function alarmRecord(d){
  return d.alarm&&[d.threatX,d.threatZ].every(Number.isFinite)?{alarm:true,threatX:d.threatX,threatZ:d.threatZ,
    reflex:Math.max(0,Math.min(4,d.reflex|0)),width:d.width<0?-1:1}:{};
}
export function saveReaction(d,time){
  if(!d||!reactionPhases.has(d.phase))return;
  return {...alarmRecord(d),rig:d.rig,phase:d.phase,pose:d.pose,age:bounded(time-d.start,8),remaining:bounded(d.end-time,8),
    nextIn:bounded(d.next-time,2),contact:d.contact===true};
}
export function loadReaction(r,time){
  if(!r||!reactionPhases.has(r.phase)||!Number.isFinite(r.age)||!Number.isFinite(r.remaining))return;
  return {...alarmRecord(r),rig:restoreVehicleRagdoll(r.rig),phase:r.phase,pose:r.pose,start:time-bounded(r.age,8),end:time+bounded(r.remaining,8),
    next:time+bounded(r.nextIn,2),contact:r.contact===true};
}
export function residentSnapshot(people,player,time){
  return people.filter(p=>p.life&&distance(p,player)<225)
    .sort((a,b)=>distance(a,player)-distance(b,player)).slice(0,48).map(p=>{
      const {id,x,z,a,color,role,pose,activity,greeting,pace,walk,speed,fallen,recovery,actionT}=p;
      const {chatAt,...life}=p.life;life.chatWait=bounded(chatAt-time,2.3);
      return {id,x,z,a,color,role,pose,activity,greeting,life,pace,walk,speed,fallen,recovery,actionT,health:p.health,blood:p.blood,incapacitated:p.incapacitated,reaction:saveReaction(p.duel,time)};
    });
}
export function restoreResidents(saved,people,player,clear,time,merge=false){
  if(!Array.isArray(saved))return;
  const restored=[],ids=new Set();
  for(const r of saved.slice(0,48)){
    const l=r?.life;
    if(!valid(r)||typeof r.id!=='string'||ids.has(r.id)||distance(r,player)>225||!clear(r)||!l||
       !Number.isInteger(l.key)||l.key<0||l.key>4294967295||!Array.isArray(l.points)||!l.points.length||l.points.length>48||
       !l.points.every(valid)||![l.goal,l.index].every(i=>Number.isInteger(i)&&i>=0&&i<l.points.length)||
       !Number.isFinite(l.wait)||!Number.isInteger(l.round)||!Number.isInteger(l.stop))continue;
    const {reaction,...actor}=r,{chatWait,...life}=l;
    const p={...actor,duel:loadReaction(reaction,time),life:{...life,points:l.points.map(q=>({x:q.x,z:q.z})),chatAt:time+bounded(chatWait,2.3)}};
    p.health=Number.isFinite(p.health)?Math.max(0,Math.min(100,p.health)):100;p.incapacitated=p.health===0;
    p.life.job=Number.isInteger(l.job)&&jobs[l.job]?l.job:l.key%6;
    if(!valid(l.curb)||!Number.isFinite(l.curb.limit))delete p.life.curb;
    if(!valid(p.life.bypass)||distance(p,p.life.bypass)>15)delete p.life.bypass;
    if(!Number.isInteger(l.addressIndex)||!l.points[l.addressIndex]){delete p.life.addressIndex;delete p.life.shelter}
    identity(p,l.key,p.life.job);p.pace=Math.min(2,Math.max(.7,Number(p.pace)||1.2));p.a=Number(p.a)||0;
    ids.add(p.id);restored.push(p);
  }
  if(!restored.length)return;
  for(let i=people.length-1;i>=0;i--)if(people[i].life&&(ids.has(people[i].id)||!merge&&distance(people[i],player)<225))people.splice(i,1);
  people.push(...restored);
}
