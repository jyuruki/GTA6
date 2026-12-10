import {restoreVehicleRagdoll} from './vehicle-ragdoll.js';
// A resident keeps a small circuit of reachable addresses on their side of the
// street. Their shift, time of day and last errand determine which stop is next.
const first=['Marisol','Jonah','Tess','Dante','Eva','Nico','Imani','Rafa','Ana','Theo','Sol','Lena','Mateo','Kay','June','Miles'];
const last=['Flores','Grant','Santos','Parker','Kim','Ruiz','Vega','Reed','Ochoa','Wells','Bell','Silva','Liu','Ramos','Cole','Cruz'];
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
    task:'Preparing the order',line:'Our breakfast rush starts before the sun comes up.',moving:'Picking up the morning order.'}
];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
function hash(x,z){
  let v=Math.imul(Math.round(x*9),73856093)^Math.imul(Math.round(z*9),19349663);
  v=Math.imul(v^(v>>>16),0x45d9f3b);return (v^(v>>>16))>>>0;
}
function onShift(job,hour){return job.start<job.end?hour>=job.start&&hour<job.end:hour>=job.start||hour<job.end}
function identity(p,key){
  const job=jobs[key%jobs.length];
  Object.assign(p,{name:first[(key>>>4)%first.length]+' '+last[(key>>>11)%last.length],occupation:job.name});
  p.role=p.role||job.role;return job;
}
function segmentOK(a,b,clear){
  const steps=Math.ceil(distance(a,b)/.70);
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
  return {points:[...left,{x:origin.x,z:origin.z},...right],index:left.length};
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
  identity(p,key);p.health=100;
  const life={key,...route,goal:route.index,stop:0,round:(key>>>9)%4,wait:0,met:false};
  p.id=p.id||'local-'+key.toString(36);p.life=life;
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
  const l=p.life,job=jobs[l.key%jobs.length],hour=(day*24+(l.key%9)*.09)%24;
  l.round=(l.round+1)%4;l.met=false;l.wait=0;l.blocked=0;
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
  const l=p.life,job=jobs[l.key%jobs.length],hour=(day*24+(l.key%9)*.09)%24,work=onShift(job,hour);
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
  p.speed=speed;p.walk=(p.walk||.01)+dt*speed*4.8;
  return t>=1;
}
export function tickResident(p,dt,day,time,clear,neighbors){
  const l=p.life;p.pose=l.pose||'idle';
  if(l.wait>0){
    l.wait-=dt;p.speed=0;p.walk=0;
    if(!l.met&&l.wait>2&&(l.chatAt||0)<time){
      l.chatAt=time+2.3;
      const other=neighbors.find(o=>o!==p&&o.life?.wait>2&&!o.life.met&&!o.duel&&!o.fallen&&distance(o,p)<3.3&&distance(o,p)>.6);
      if(other){
        l.met=true;other.life.met=true;
        l.wait=other.life.wait=Math.min(6,l.wait,other.life.wait);
        p.activity=other.activity='Catching up';
        p.greeting='I was catching up with '+other.name.split(' ')[0]+'.';
        other.greeting='I ran into '+p.name.split(' ')[0]+' on the way over.';
        p.pose=l.pose=other.pose=other.life.pose='talk';
        p.a=Math.atan2(other.x-p.x,p.z-other.z);other.a=wrap(p.a+Math.PI);
      }
    }
    if(l.wait<=0)chooseStop(p,day);
    return;
  }
  if(l.goal===l.index){pauseAtStop(p,day);return}
  const step=Math.sign(l.goal-l.index),next=l.points[l.index+step];
  const before={x:p.x,z:p.z};
  if(advance(p,next,dt*p.pace,dt,clear,p.pace)){
    l.index+=step;l.blocked=0;
    if(l.goal===l.index)pauseAtStop(p,day);
  }else if(p.x===before.x&&p.z===before.z){
    p.walk=0;p.speed=0;l.blocked=(l.blocked||0)+dt;
    if(l.blocked>2.2){l.goal=l.index;pauseAtStop(p,day);l.wait=3;l.blocked=0;}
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
       !Number.isInteger(l.key)||!Array.isArray(l.points)||!l.points.length||l.points.length>48||
       !l.points.every(valid)||![l.goal,l.index].every(i=>Number.isInteger(i)&&i>=0&&i<l.points.length)||
       !Number.isFinite(l.wait)||!Number.isInteger(l.round)||!Number.isInteger(l.stop))continue;
    const {reaction,...actor}=r,{chatWait,...life}=l;
    const p={...actor,duel:loadReaction(reaction,time),life:{...life,points:l.points.map(q=>({x:q.x,z:q.z})),chatAt:time+bounded(chatWait,2.3)}};
    p.health=Number.isFinite(p.health)?Math.max(0,Math.min(100,p.health)):100;p.incapacitated=p.health===0;
    identity(p,l.key);p.pace=Math.min(2,Math.max(.7,Number(p.pace)||1.2));p.a=Number(p.a)||0;
    ids.add(p.id);restored.push(p);
  }
  if(!restored.length)return;
  for(let i=people.length-1;i>=0;i--)if(people[i].life&&(ids.has(people[i].id)||!merge&&distance(people[i],player)<225))people.splice(i,1);
  people.push(...restored);
}
