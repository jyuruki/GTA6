import {team,loadShoreTeam} from './shore-team.js';
import {directShore} from './shore-direction.js';
import {createPacer} from './swim-race.js';
import {trackStride,resetStride} from './locomotion.js';
import {eyeContact} from './facial-motion.js';

const pi=Math.PI,tau=2*pi;
const range=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const signed=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,rate)=>a+(b-a)*rate;
export const coaches=['tess','omar','noor'];
const swimmers=['beck','lani','wally','jun','aria','pat'];
const runners=['dion','rosa','bea','ken','coral','vern'];
const chairOrder=['coral','vern','rosa','ken','bea','dion'];
const local=(s,x,z)=>({x:s.x+s.c*x-s.s*z,z:s.z+s.s*x+s.c*z});
const runnerRadius=3.15,journey=801,curve=pi*runnerRadius;
const parameter=(journey+curve)*2;

// There is room for two running lanes above the umbrellas. Run the
// U-turns on circular end caps so the pace, direction and feet continue
// around the bends instead of reversing a pedestrian on the spot.
function bend(shore,t){
  const r=runnerRadius,first=-67,last=first+journey;
  let z,offset;
  if(t<journey){z=first+t;offset=r}
  else if(t<journey+curve){
    const a=(t-journey)/r;
    z=last+r*Math.sin(a);offset=r*Math.cos(a);
  }else if(t<parameter-curve){
    z=last-(t-journey-curve);offset=-r;
  }else{
    const a=(t-parameter+curve)/r;
    z=first-r*Math.sin(a);offset=-r*Math.cos(a);
  }
  const edge=(shore.waterline(z-1.45)+2*shore.waterline(z)+shore.waterline(z+1.45))*.25;
  return {x:edge-38+offset,z};
}

// Shore cross sections are not spaced in metres along a path. Measure
// one complete lap, including both turns, before advancing by pace.
export function joggingRoute(shore){
  const n=4096;
  const x=new Float64Array(n+1),z=new Float64Array(n+1),at=new Float64Array(n+1);
  for(let i=0;i<=n;i++){
    const q=bend(shore,i*parameter/n);
    x[i]=q.x;z[i]=q.z;
    if(i)at[i]=at[i-1]+Math.hypot(x[i]-x[i-1],z[i]-z[i-1]);
  }
  const length=at[n];
  function spot(distance){
    const d=distance>=0&&distance<length?distance:((distance%length)+length)%length;
    let a=0,b=n;
    while(b-a>1){
      const i=(a+b)>>1;
      if(at[i]>d)b=i;else a=i;
    }
    // Hermite tangents on both sides of a knot agree, including
    // across the lap boundary. A sidestep follows the same smooth arc.
    const prev=a?a-1:n-1,next=b===n?1:b+1;
    const span=at[b]-at[a],f=(d-at[a])/span;
    const wa=f*(1-f)*(1-f)*span/(a?at[b]-at[prev]:span+length-at[prev]);
    const wb=f*f*(f-1)*span/(b===n?span+at[next]:at[next]-at[a]);
    const t=f*f*(3-2*f);
    const axis=v=>smooth(v[a],v[b],t)+wa*(v[b]-v[prev])+wb*(v[next]-v[a]);
    return {x:axis(x),z:axis(z)};
  }
  return {length,spot};
}

export function duty(s){
  const pos=local(s,1.298,1.354);
  return {...pos,id:'watch-'+s.id,role:'coach',shoreKit:coaches[s.number-1],
    a:s.a+pi/2-.48,pose:'idle',walk:0,speed:0,hello:-100};
}
function directCoach(p,s,state,dt){
  const {time,player}=state;
  const distance=range(player,p);
  const front=pi/2+s.a;
  const a=Math.atan2(player.x-p.x,p.z-player.z);
  const attending=distance<7.5&&!state.vehicle;
  const target=attending?clamp(signed(a-front),-1.31,.71):-.36;
  p.a+=signed(front+target-p.a)*(1-Math.exp(-5*dt));
  if(attending&&distance<5.4&&time-p.hello>17)p.hello=time;
  const u=time-p.hello,j=(time+3.137*s.number)%10.83;
  const kind=u<2.6?'welcome':j<3.7?'watch':j<6.25?'turn':'watch';
  const t=u<2.6?u:j<3.7?j:j<6.25?j-3.7:j-6.25;
  const gaze=attending?eyeContact(p,{...player,lead:state.protagonist},a=>s.y-(a!==p&&distance>2?(distance-2)*.144:0)):undefined;
  // Keep the wave and the pointing hand above the clear part of the deck.
  directShore(p,kind,t,kind==='turn'?0:s.number%2,gaze);
}

function benches(watch){
  const seats=[];
  let index=0,last=-Infinity;
  for(const item of watch.sites){
    if(item.name!=='BlueSling'&&item.name!=='BeachSling'||item.z<last+26)continue;
    // Never seat a visitor on top of a bag or cooler. The sling and
    // its frame already have a permanent collision volume.
    const phase=((index+2)*3.861)%tau;
    seats.push({x:item.x,z:item.z,a:item.a+pi/2,id:'sling-'+index,role:'sunbather',
      shoreKit:chairOrder[index%chairOrder.length],pose:'idle',walk:0,speed:0,
      seatFloor:item.y,recliner:{phase,look:0,turn:0}});
    last=item.z;index++;
  }
  return seats;
}

function train(station,world,hit){
  const index=station.number-1;
  const point=station.apron;
  let rival,clock=0,cycle=0,pause=0,returning=0;
  const make=()=>{
    const who=swimmers[index*2+cycle%2];
    rival=createPacer(world,station,{role:'swimmer',shoreKit:who,id:'lane-'+station.id},hit);
    clock=returning=pause=0;
  };
  return (dt,open,player)=>{
    if(!rival){
      if(!open)return;
      make();
      // For the first approach the swimmers are already on separate legs.
      clock=4.08+index*7.34;
    }
    const p=rival.actor;
    if(!rival.finish){
      clock+=dt;
      rival.update(dt,clock);
    }else if(!returning){
      pause+=dt;
      trackStride(p,dt,0,p.a,world.walkHeightAt);
      directShore(p,'count',pause-.35,index%2);
      if(pause>3.7){
        returning=1;delete p.acting;delete p.eyeContact;
      }
    }else{
      // Round the outside of the timing flags before rejoining the heat.
      const path=[[-3,-1.24],[-3,1.23],[0,1.23]];
      const [u,v]=path[returning-1],dx=point.x+u-p.x,dz=point.z+v-p.z;
      const distance=Math.hypot(dx,dz),goal=Math.atan2(dx,-dz);
      p.a+=signed(goal-p.a)*(1-Math.exp(-9*dt));
      const step=Math.min(distance,dt*1.51);
      if(distance>.001){p.x+=dx/distance*step;p.z+=dz/distance*step}
      trackStride(p,dt,step,goal,world.walkHeightAt);
      if(distance<=.04&&++returning>path.length){
        if(!open&&range(p,player)>42){rival=null;return}
        // The swimmer stays the same while close. Change shifts only
        // out of view, after both feet have reached the flags.
        if(range(p,player)>72)cycle++;
        make();
      }
    }
    return rival.actor;
  };
}

export function createBeachLife(world,state,club,hit){
  const stations=world.watch?.stations||[];
  const guards=stations.map(duty);
  let heats=stations.map(s=>train(s,world,hit));
  const deck=stations.length?benches(world.watch):[];
  let route;
  const group=runners.map((shoreKit,i)=>({
    id:'beach-jog-'+i,shoreKit,role:'runner',pose:'walk',walk:0,speed:0,
    distance:null,pace:3.02+.182*(i%3),side:0
  }));
  let shown=[],nextLoad=-Infinity;
  function clear(){
    nextLoad=-Infinity;
    for(const p of guards)p.hello=-100;
    for(const p of deck)p.present=false;
    for(const p of group)if(p.present){p.present=false;resetStride(p)}
    shown.length=0;
  }
  function reset(){
    clear();
    for(const p of group){p.side=0;p.distance=null}
    for(const [i,p] of guards.entries())Object.assign(p,duty(stations[i]));
    heats=stations.map(s=>train(s,world,hit));
  }
  // The hut floor stays walkable. Reserve just the space the coach
  // occupies, allowing players already inside to walk back out.
  function occupied(next){
    if(!team||!shown.length||next.x<5790)return false;
    for(const p of guards){
      if(Math.abs(p.z-next.z)>.61||Math.abs(p.x-next.x)>.61)continue;
      const gap=range(next,p);
      if(gap<.61&&gap<=range(state.player,p))return true;
    }
    return false;
  }
  function step(dt){
    const {player,time,day}=state;
    const zone=world.strand;
    if(!stations.length||player.x<5600||player.z<zone.top-162||player.z>zone.bottom+162||
       player.x<zone.promenade(player.z)+29||state.interior){
      if(shown.length)clear();
      return;
    }
    if(!team){
      if(time>=nextLoad){
        nextLoad=time+16;
        void loadShoreTeam();
      }
      return;
    }
    const rain=state.weather?.rain||0;
    const good=day>.238&&day<.806&&rain<.33;
    const running=day>.205&&day<.854&&rain<.73;
    shown.length=0;
    for(const [i,s] of stations.entries()){
      if(Math.abs(player.z-s.z)>196)continue;
      const guard=guards[i];
      directCoach(guard,s,state,dt);
      if(range(player,guard)<145)shown.push(guard);
      if(club.current?.station===s)continue;
      const warming=heats[i](dt,good,player);
      if(warming&&range(player,warming)<143)shown.push(warming);
    }
    route??=joggingRoute(zone);
    for(const [i,p] of group.entries()){
      p.distance??=route.length*i/group.length+65;
      p.distance=(p.distance+p.pace*dt)%route.length;
      const spot=route.spot(p.distance),gap=range(spot,player);
      if(gap>140||!running&&(!p.present||gap>62)){
        if(p.present){p.present=false;resetStride(p)}
        continue;
      }
      const next=route.spot(p.distance+.262);
      const a=Math.atan2(next.x-spot.x,spot.z-next.z);
      // A soft sidestep gives a visitor on the running path room.
      // Commit to one side until clear so a small player movement
      // cannot send the runner back across the centre line.
      if(gap>=7||!p.present)p.dodge=0;
      if(gap<7&&!p.dodge){
        const offset=(player.x-spot.x)*Math.cos(a)+(player.z-spot.z)*Math.sin(a);
        p.dodge=offset>0?-1:1;
      }
      const side=p.dodge*clamp((7-gap)*.255,0,1.06);
      p.side=smooth(p.side,side,1-Math.exp(-dt*3.7));
      const x=spot.x+Math.cos(a)*p.side,z=spot.z+Math.sin(a)*p.side;
      const yaw=p.present?Math.atan2(x-p.x,p.z-z):a;
      const meters=p.present?Math.hypot(x-p.x,z-p.z):p.pace*dt;
      p.a=p.present?p.a+signed(yaw-p.a)*(1-Math.exp(-dt*11)):a;
      p.x=x;p.z=z;p.present=true;
      trackStride(p,dt,meters,yaw,world.walkHeightAt);
      shown.push(p);
    }
    for(const p of deck){
      const d=range(p,player);
      if(d>123||!good&&(!p.present||d>47)){p.present=false;continue}
      const rest=p.recliner;
      const interest=clamp((5.6-d)/2.8,0,1);
      const a=signed(Math.atan2(player.x-p.x,p.z-player.z)-p.a);
      rest.look=smooth(rest.look,interest,1-Math.exp(-dt*4.6));
      rest.turn=smooth(rest.turn,clamp(a,-1,1)*interest,1-Math.exp(-dt*4));
      p.eyeContact={yaw:.33*rest.turn,pitch:.25*rest.look,distance:d};
      p.present=true;shown.push(p);
    }
  }
  return {step,reset,occupied,actors:()=>shown,coach:s=>guards[s.number-1]};
}
