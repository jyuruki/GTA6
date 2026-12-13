import {courtCamera} from './court-camera.js';
import {supportSection} from './court-crowd.js';
import {sportBasis} from './sport-art.js';
import {hoop,distance,clamp,pointsAt,releaseWindow,jumpShot,ballStep,bounceHeight} from './court-physics.js';
import {createNet,moveNet,netShape} from './court-net.js';
import {actorGeometry} from './actor-model.js';
import {trackStride,strideSnapshot} from './locomotion.js';
import {athleteY,ballAt,localCatch,dribbleMark,shootingMark,shotProgress,shotLift,
  shotEnd,passLoad,passEnd,passingMark,passProgress,prepareCatch,catchRadius,receiveTime} from './ball-handling.js';

const clockLength=14;
// Start at the stripe, work both sides of the arc and finish from deep.
// Players may dribble away from each starting point before they shoot.
const spots=[[0,7.8,'Free throw'],[-6.92,12.13,'Corner'],[1.42,12.29,'Layup'],
  [4.71,9.61,'Right wing'],[0,5.55,'Top of the arc']];
const turn=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
const athlete=(id)=>({id,team:id%2,energy:1,x:0,z:0,vx:0,vz:0,a:0,
  gazeX:0,gazeY:0,gazeD:2,gather:null,blend:null,receive:0,trap:false,incoming:null,crossFrom:null,spin:0,
  runner:null,dribble:0,hand:id%2?-1:1,cool:0,stun:0,burst:0,step:0,jump:0,
  shot:0,pass:0,reach:0,charge:null,layup:false,hold:0,decision:2,guard:0});
function setPose(p,x,z,a){
  Object.assign(p,athlete(p.id),{energy:clamp(p.energy+.28),x,z,a,runner:{x:-x,z,a:Math.PI+a}});
}
function keepIn(p){
  p.x=clamp(p.x,-7.24,7.24);
  p.z=clamp(p.z,.28,13.69);
}

export function createBasketball(site,mode,io){
  const basis=sportBasis(site),{world,camera,angle}=basis;
  const net=createNet();
  const practice=mode==='practice',teamSize=mode==='doubles'?2:1;
  const people=Array.from({length:practice?1:teamSize*2},(_,i)=>athlete(i));
  // Match the release point to each actor's fitted shoulders.
  for(const p of people)p.shoulder=actorGeometry(io.athlete(p.id),false).pivots[13][1]-1.414;
  const coral=io.athlete(0).outfit==='away';
  const me=people[0],scores=[0,0],records={twos:0,threes:0,attempts:0,steals:0,blocks:0,rebounds:0,assists:0};
  let phase='live',team=0,owner=me,ball=null,clock=0,shotClock=clockLength;
  let clear=false,restart=0,feedback='',until=0,result=null,lastAssist=-100,nextBounce=0;
  let passes=0,passAt=-5;
  let seed=0x5323aa^Math.round(site.x*91),carry=0,serves=0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function say(text,hold=1.45){feedback=text;until=clock+hold}
  function openCheck(side){
    owner=null;team=side;clear=false;ball=null;shotClock=clockLength;phase='live';serves++;passes=0;passAt=-5;
    if(practice){
      const [x,z]=spots[records.attempts];
      setPose(me,x,z,turn({x,z},hoop));
      assign(me);shotClock=spots.length-records.attempts;
      return;
    }
    for(const p of people){
      const attack=p.team===team;
      if(p.id<2)setPose(p,0,attack?5.55:7.53,attack?0:Math.PI);
      else setPose(p,(serves%2?1:-1)*(attack?5.43:4.47),attack?8.11:9.02,attack?-.72:Math.PI);
    }
    assign(people[team]);
    lastAssist=-100;
  }
  function assign(p){
    if(ball||owner)transition(p,p.jump>0?.241:.148);
    if(owner&&owner!==p)transition(owner);
    if(p.team!==team){team=p.team;clear=pointsAt(p)===2;shotClock=clockLength;lastAssist=-100;passes=0;passAt=-5}
    const caught=ball||(owner&&ballAt(owner,dribbleMark(owner)));
    p.incoming=caught?localCatch(p,caught):null;p.receive=caught?receiveTime:0;
    p.trap=ball?.kind==='pass';
    p.spin=ball?.spin??owner?.spin??0;
    p.burst=p.jump=p.shot=p.pass=p.reach=0;
    p.crossFrom=p.gather=null;
    owner=p;ball=null;p.hold=0;p.dribble=0;p.decision=1.52+random()*1.58;p.passLook=teamSize===2&&random()<.38;p.charge=null;
  }
  function stop(message,side){
    for(const p of people)transition(p,.207);
    owner=null;team=side;restart=1.46;phase='check';say(message,1.48);
    for(const p of people)p.charge=null;
  }
  function settlePractice(made){
    records.attempts++;
    scores[made?0:1]++;
    if(made){
      records[ball.value===3?'threes':'twos']++;
      io.sound('collect');
    }
    shotClock=spots.length-records.attempts;
    const message=made?(ball.bank?'Banked in':ball.rim?'Rolled in':'Swish'):ball.rim?'Off the rim':'Miss';
    stop(message+' · '+scores[0]+' / '+records.attempts,0);
    if(!shotClock){
      result={...records,score:scores[0],misses:scores[1],label:scores[0]===spots.length?'Perfect round':'Round complete'};
      io.finish(result);
    }
  }
  function score(){
    const value=ball.value,side=people[ball.shooter].team;
    scores[side]+=value;
    if(!side){
      records[value===3?'threes':'twos']++;
      if(ball.shooter===2&&clock-lastAssist<4)records.assists++;
    }
    const prefix=ball.bank?'Off the glass':value===3?'Three!':ball.layup?'Layup':'Basket';
    io.sound('collect');
    stop(prefix+'  ·  '+(side?'Visitors':'Home')+' +'+value,1-side);
    if(scores[side]>=11&&scores[side]-scores[1-side]>=2){
      result={...records,score:scores[0],opponent:scores[1],label:side?'Visitors win':'Home wins'};
      io.finish(result);
    }
  }
  function defender(p){
    let best,range=Infinity;
    for(const other of people)if(other.team!==p.team){
      const d=distance(p,other);
      if(d<range){best=other;range=d}
    }
    return best;
  }
  function pressure(p){
    if(practice)return 0;
    const q=defender(p),range=distance(p,q),fraction=Math.cos(turn(p,q)-turn(p,hoop));
    return clamp((2.25-range)/1.54)*clamp(.57+.43*fraction)*(q.stun>0?.12:q.jump>0||q.guard>0?1:.78);
  }
  function windowFor(p){return releaseWindow(distance(p,hoop),pressure(p),p.energy)}
  function startShot(p){
    if(p.charge!==null||p.pass>0||p.stun>0||p.shot>0)return;
    if(clear){if(p===me)say('Take the ball beyond the arc first');return}
    transition(p,.173);
    p.gather={mark:dribbleMark(p)};
    p.charge=0;p.layup=distance(p,hoop)<2.31;
  }
  function releaseShot(p){
    if(owner!==p||p.charge===null)return;
    const d=distance(p,hoop),fade=pressure(p),power=clamp(p.charge),band=windowFor(p);
    const target=(band[0]+band[1])*.5;
    const miss=Math.max(0,Math.abs(power-target)-(band[1]-band[0])*.5);
    const landing=miss?clamp(.196+miss*2.87,.209,1.54):.012+.023*fade;
    const a=miss?Math.atan2(-p.x,hoop.z-p.z)+(power<target?Math.PI:0)+(random()-.5)*1.24:random()*Math.PI*2;
    // Commit the timing and scoring decision immediately, then complete
    // the upward motion before transferring control to the free ball.
    const t=shotProgress(p),duration=(shotEnd-t)*.921;
    Object.assign(p.gather,{start:t,duration});
    const pos=ballAt(p,shootingMark(p,t),shotLift(t,p.layup));
    const offset={x:Math.sin(a)*landing,z:Math.cos(a)*landing};
    ball=jumpShot(pos,offset,.72+.071*d,p.id,pointsAt(p));
    ball.loading={offset};ball.layup=p.layup;ball.spin=p.spin;
    p.charge=null;p.shot=.43+duration;p.energy=clamp(p.energy-.091);owner=null;
    if(!practice&&!p.team)records.attempts++;
    if(p===me)say(miss?(power<target?'Early':'Late')+(fade>.53?' · contested':''):'Good release',.79);
  }
  function passTarget(from,to){
    const t=clamp(distance(from,to)/14,.23,.72);
    const lead=t*(to===me?1.154:.53);
    return {x:clamp(to.x+to.vx*lead,-7,7),z:clamp(to.z+to.vz*lead,.5,13.38),t};
  }
  function pass(to){
    if(!owner||owner===to||owner.team!==to.team||owner.pass>0||owner.charge!==null)return;
    const from=owner,aim=passTarget(from,to);
    transition(from,.144);
    from.gather={mark:dribbleMark(from),aim:turn(from,to)};
    from.pass=.42+passLoad;passes++;passAt=clock;
    ball={...ballAt(from,from.gather.mark),vx:0,vz:0,vy:0,loading:{aim},
      kind:'pass',age:0,receiver:to.id,shooter:from.id,frame:aim.t,spin:from.spin};
    owner=null;
  }
  function pushOff(b){
    const p=people[b.shooter],shot=b.kind==='shot';
    const ready=shot?p.shot<=.43:p.pass<=.42;
    const t=shot?(ready?shotEnd:shotProgress(p)):(ready?passEnd:passProgress(p));
    const at=shot?ballAt(p,shootingMark(p,t),shotLift(t,p.layup)):ballAt(p,passingMark(p,t));
    Object.assign(b,at);
    if(!ready)return;
    if(shot){
      p.shot=.43;
      Object.assign(b,jumpShot(at,b.loading.offset,b.frame,b.shooter,b.value),{spin:p.spin});
    }else{
      p.pass=.42;
      const target=passTarget(p,people[b.receiver]),time=target.t;
      b.frame=time;b.vx=(target.x-at.x)/time;b.vz=(target.z-at.z)/time;
      b.vy=4.905*time+(1.36+athleteY-at.y)/time;
    }
    delete b.loading;
    io.sound('swish-air');
  }
  function reach(p){
    if(p.cool>0||p.stun>0)return;
    transition(p,.094);
    p.reach=.27;p.energy=clamp(p.energy-.08);p.cool=.89;
    if(!owner||owner.team===p.team||owner.charge!==null)return;
    const gap=distance(p,owner),open=bounceHeight(owner.dribble)<.7;
    const side=(p.x-owner.x)*Math.cos(owner.a)-(p.z-owner.z)*Math.sin(owner.a);
    if(gap<1.37&&owner.burst<=0&&open&&side*owner.hand>-.26){
      if(!p.team)records.steals++;
      assign(p);say('Steal · clear the arc');io.sound('checkpoint');return;
    }
    p.stun=.28;
    if(p===me)say('Missed the steal',.68);
  }
  function jump(p){
    if(p.jump>0||p.pass>0||p.shot>0||p.cool>.4||p.energy<.06)return;
    transition(p,.139);
    p.jump=.69;p.energy=clamp(p.energy-.13);p.cool=.84;
  }
  function cut(p,retreat=false){
    if(p.charge!==null||p.cool>0||p.energy<.1)return;
    p.crossFrom=dribbleMark(p);p.dribble=0;
    p.hand*=-1;p.burst=.33;p.step=retreat?1:0;p.energy=clamp(p.energy-.11);p.cool=.54;
    const q=defender(p);
    if(q&&distance(p,q)<1.68&&q.jump<=0)q.stun=.2;
    io.sound('shoe');
  }
  function press(key){
    if(phase!=='live'||practice&&!owner)return;
    if(key==='primary'){
      if(owner===me)startShot(me);
      else if(owner?.team!==me.team||ball)jump(me);
      else pass(me);
    }
    if(key==='move'){
      if(owner===me)cut(me);
      else if(owner?.team===1)reach(me);
      else if(!owner)jump(me);
      else pass(me);
    }
    if(key==='pass'){
      if(owner===me){
        if(teamSize===2)pass(people[2]);else cut(me,true);
      }else if(owner?.team===0)cut(me);
      else me.guard=1.16;
    }
  }
  function release(key){
    if(key==='primary')releaseShot(me);
  }
  function move(p,dx,dz,dt,sprint=false){
    let mag=Math.hypot(dx,dz);
    if(mag>1){dx/=mag;dz/=mag;mag=1}
    if(p.burst>0){
      const gain=ease(p.burst/.24);
      dx+=p.step?0:p.hand*1.4*gain;dz+=p.step?-1.47*gain:.25*gain;
    }
    const fast=sprint&&p.energy>.04;
    const throttle=p.charge!==null||p.shot>0||p.pass>.42?.16:p.stun>0?.09:p.jump>.08?.51:1;
    const speed=(fast?6.3:4.05)*(.82+.18*p.energy)*throttle;
    const smoothing=1-Math.exp(-dt*(mag>.2?9.8:16));
    p.vx+=(dx*speed-p.vx)*smoothing;p.vz+=(dz*speed-p.vz)*smoothing;
    p.x+=p.vx*dt;p.z+=p.vz*dt;keepIn(p);
    const v=Math.hypot(p.vx,p.vz);
    p.energy=clamp(p.energy+dt*(fast&&mag>.42?-.17:v>3?.013:.095));
    // Keep the defender and hoop in view during a lateral cut. The feet
    // follow travel while the chest only turns part way into the change.
    let aim=p.pass>0?p.gather.aim:turn(p,p.shot>0||p===owner?hoop:owner||ball||hoop);
    if(p===owner&&p.charge===null&&v>.25){
      const across=(p.vx*Math.cos(aim)-p.vz*Math.sin(aim))/v;
      aim+=.459*across*ease((v-.25)/2.05);
    }
    p.a+=angleDiff(p.a,aim)*Math.min(1,dt*(p.pass>0?18:12.4));
  }
  function chase(p,goal,dt,speed=.89,sprint=false){
    const dx=goal.x-p.x,dz=goal.z-p.z,k=speed/Math.max(.72,Math.hypot(dx,dz));
    move(p,dx*k,dz*k,dt,sprint);
  }
  function cpu(p,dt){
    if(!owner){
      if(ball?.kind==='pass'){
        const target=people[ball.receiver];
        if(ball.shooter===p.id){move(p,0,0,dt);return}
        if(target===p){
          const t=ball.frame-ball.age;
          const aim=ball.loading?.aim||{x:ball.x+ball.vx*t,z:ball.z+ball.vz*t};
          chase(p,aim,dt,.76);return;
        }
        // The off-ball defender stays in the lane between their assignment
        // and the basket. An exposed passing lane still invites a steal.
        const mark=people[p.id^1];
        const k=1.06/Math.max(1.84,distance(mark,hoop));
        const goal={x:mark.x*(1-k),z:mark.z+(hoop.z-mark.z)*k};
        chase(p,distance(ball,p)<1.72?ball:goal,dt,.79);return;
      }
      const goal=ball?.kind==='shot'&&ball.vy>0?{x:p.id%2?1.7:-1.7,z:11.76}:ball||hoop;
      chase(p,goal,dt,.85);
      if(ball&&distance(p,ball)<1.29&&ball.y<2.8&&ball.vy<0&&ball.age>.35)jump(p);
      return;
    }
    if(owner===p){
      if(clear){chase(p,{x:p.id===1?2.71:-2.71,z:5},dt,1,true);return}
      const pressureNow=pressure(p);
      if(p.charge!==null){
        move(p,0,0,dt);
        if(p.charge>=p.release)releaseShot(p);
        return;
      }
      const wing=(serves+p.id)%2?1:-1,hoopDistance=distance(p,hoop);
      const mate=people[p.id^2];
      if(mate&&passes<2&&clock-passAt>2&&p.hold>.87&&p.hold<p.decision&&shotClock>4.6&&
          ((p.passLook&&pressure(mate)<.73&&p.id!==2)||(pressureNow>.65&&pressure(mate)<.34))){
        pass(mate);return;
      }
      if(p.hold>p.decision||shotClock<1.35||hoopDistance<1.61){
        startShot(p);
        const [lo,hi]=windowFor(p),width=.188+.134*pressureNow+hoopDistance*.009;
        p.release=clamp((lo+hi)*.5+(random()-.5)*width*2,.43,.98);
        move(p,0,0,dt);return;
      }
      if(pressureNow>.59&&p.hold>.46&&p.cool<=0&&random()<dt*2.44)cut(p);
      const lane={x:wing*(p.hold<1.12?3.47:1.46),z:p.hold<1.23?7.23:12.73};
      chase(p,lane,dt,.91);return;
    }
    if(p.team===team){
      const x=owner.x>0?-5.98:5.98;
      chase(p,{x,z:8.27+Math.sin(clock*.98)*1.97},dt,.94);return;
    }
    const target=teamSize===1?owner:people[p.id^1];
    const direct=target===owner;
    const k=(direct?1.32:1.75)/Math.max(1.58,distance(target,hoop));
    const goal={x:target.x*(1-k)+target.vx*.062,z:target.z+(hoop.z-target.z)*k};
    if(direct&&target.charge!==null&&target.charge>.27&&distance(p,target)<1.98&&p.cool<=0&&random()<dt*1.72)jump(p);
    if(direct&&target.hold>2.5&&target.charge===null&&distance(p,target)<1.29&&random()<dt*.56)reach(p);
    chase(p,goal,dt,.9,distance(p,goal)>2.7);
  }
  function looseBall(dt){
    if(!ball)return;
    const b=ball;
    if(b.loading){pushOff(b);return}
    ballStep(b,dt,io.sound);
    if(practice){
      if(b.scored||b.kind==='loose'||b.age>3.5||Math.abs(b.x)>8||b.z<0||b.z>15)
        settlePractice(b.scored);
      return;
    }
    if(b.scored){if(phase==='live')score();return}
    if(phase!=='live')return;
    if(Math.abs(b.x)>7.48||b.z<.04||b.z>14.14){
      stop('Out of bounds · turnover',1-team);return;
    }
    if(b.kind==='pass'){
      for(const p of people)if(p.team!==team&&distance(p,b)<.53&&b.y<1.95&&b.age>.078){
        if(!p.team)records.steals++;
        assign(p);say('Intercepted · clear the arc');return;
      }
      const target=people[b.receiver],d=distance(b,target);
      if(b.age>.062&&d<=catchRadius&&b.y<1.866){
        // Solve the first contact along the last step, without snapping
        // the ball sideways when the pass arrives at an angle.
        const speed2=b.vx*b.vx+b.vz*b.vz;
        const along=(b.x-target.x)*b.vx+(b.z-target.z)*b.vz;
        const root=Math.sqrt(along*along+speed2*(catchRadius*catchRadius-d*d));
        const back=clamp((along+root)/(speed2||1),0,dt);
        b.x-=b.vx*back;b.z-=b.vz*back;b.y-=(b.vy+4.905*back)*back;
        assign(target);
        if(!b.shooter)lastAssist=clock;
        say(target===me?'Pass received':'Pass complete',.7);
      }else if(b.age>=b.frame+.078)b.kind='loose';
      return;
    }
    let best=null,reach=b.receiver!=null?.52:.81;
    for(const p of people){
      const d=distance(p,b);
      if(b.kind==='shot'&&p.team!==team&&p.jump>.155&&p.jump<.514&&b.age<.26&&b.y<2.75&&d<.739){
        b.kind='loose';b.blocked=true;b.vx=2*(p.x-b.x);b.vz=-3.71;b.vy=-1.4;
        if(!p.team)records.blocks++;
        say('Blocked!');io.sound('rim');return;
      }
      if(b.kind==='shot'&&(b.age<.39||b.vy>0))continue;
      const height=p.jump>.064&&p.jump<.57?2.5:1.38;
      if(b.y<=height&&d<reach){reach=d;best=p}
    }
    if(best){
      const changed=best.team!==team;
      if(!best.team)records.rebounds++;
      if(!changed&&b.rim)shotClock=12;
      assign(best);say(changed&&clear?'Rebound · take it outside':changed?'Possession changed':'Offensive rebound',1);
    }
  }
  function step(dt,input){
    clock+=dt;
    if(phase==='final')return;
    if(phase==='check'){
      for(const p of people)trackStride(p.runner,dt,0,p.a+Math.PI,null,true);
      if(ball&&(ball.scored||practice))ballStep(ball,dt,io.sound);
      restart-=dt;
      if(restart<=0){
        if(result){phase='final';return}
        openCheck(team);
      }
      return;
    }
    if(!practice&&(ball?.kind!=='shot'||ball.rim))shotClock=Math.max(0,shotClock-dt);
    if(shotClock<=0){
      ball=null;stop('Shot clock · possession changes',1-team);
      io.sound('whistle');return;
    }
    for(const p of people){
      if(p.blend&&clock-p.blend.at>=p.blend.span)p.blend=null;
      if(p.shot>0&&p.shot<=dt||p.pass>0&&p.pass<=dt||p.reach>0&&p.reach<=dt||p.jump>0&&p.jump<=dt)
        transition(p,.179);
      for(const k of ['cool','stun','burst','jump','shot','pass','reach','guard','receive'])p[k]=Math.max(0,p[k]-dt);
      if(p===owner){
        p.hold+=dt;
        if(p.charge!==null){
          p.charge+=dt*1.108;
          if(p.charge>=1.088)releaseShot(p);
        }else{
          const previous=p.dribble;
          if(p.burst>0&&p.crossFrom)p.dribble=clamp(1-p.burst/.33);
          else if(p.receive<=0)p.dribble+=dt*(1.68+Math.min(1.34,Math.hypot(p.vx,p.vz)*.19));
          p.spin+=3.8*(p.dribble-previous);
          if(Math.floor(p.dribble+.5)>Math.floor(previous+.5)&&clock>=nextBounce){
            io.sound('bounce');nextBounce=clock+.2;
          }
        }
      }
      if(p===me){
        if(p.guard>0&&owner?.team===1&&Math.hypot(input.moveX||0,input.moveY||0)<.15){
          const k=1.1/Math.max(1.5,distance(owner,hoop));
          chase(p,{x:owner.x*(1-k),z:owner.z+(hoop.z-owner.z)*k},dt);
        }else move(p,input.moveX||0,input.moveY||0,dt,input.sprint);
      }else cpu(p,dt);
    }
    // Separate bodies symmetrically. Neither an input spike nor a late closeout
    // lets one player occupy the same spot as a defender.
    for(const [i,p] of people.entries())for(let j=0;j<i;j++){
      const q=people[j],d=distance(p,q);
      if(d>=.79)continue;
      const k=(.79-d)*.5/(d||1),x=d?(p.x-q.x)*k:.396,z=(p.z-q.z)*k;
      p.x+=x;p.z+=z;q.x-=x;q.z-=z;keepIn(p);keepIn(q);
    }
    for(const p of people){
      const r=p.runner,dx=p.x+r.x,dz=p.z-r.z;
      r.x=-p.x;r.z=p.z;r.a=Math.PI+p.a;
      const heading=Math.PI+Math.atan2(dx,dz);
      if(!r.gaitBlend)r.direction=heading;
      else if(Math.hypot(dx,dz)>dt*.043)
        r.direction+=clamp(angleDiff(r.direction,heading),-dt*15,dt*15);
      trackStride(r,dt,Math.hypot(dx,dz),r.direction,null,true);
    }
    if(clear&&owner&&pointsAt(owner)===3){clear=false;say('Ball cleared',.64)}
    looseBall(dt);
  }
  function update(dt,input={}){
    carry+=clamp(dt,0,.25);
    const h=1/120;
    while(carry>=h){
      step(h,input);
      moveNet(net,ball,h);
      for(const p of people)followPlay(p,h);
      carry-=h;
    }
  }
  // Track the rim on the gather and the flight of the ball once it
  // clears the shooter's sightline. Turn the head only as far as the
  // shoulders allow, even if the play passes directly behind a defender.
  function followPlay(p,h){
    const shot=p.charge!==null||p.shot||ball?.shooter===p.id&&ball.age<.346;
    const target=shot?hoop:owner||ball||hoop;
    const aim=target===p?defender(p)||hoop:target;
    const distanceToPlay=distance(p,aim);
    const height=aim===hoop?hoop.y:aim===ball?ball.y:1.46;
    const delta=angleDiff(p.a,turn(p,aim));
    const yaw=clamp(delta,-.94,.94)*ease((Math.PI-Math.abs(delta))/1.41);
    const pitch=clamp(Math.atan2(height-1.59,Math.max(.51,distanceToPlay)),-.39,.65);
    const above=phase!=='live'&&ball?.scored&&people[ball.shooter].team===p.team;
    p.gazeD=distanceToPlay;
    p.gazeX+=clamp((yaw-p.gazeX)*14,-4.83,4.83)*h;
    p.gazeY+=clamp(((above?.22:pitch)-p.gazeY)*11,-3.94,3.94)*h;
  }
  function actorPose(p,freeze=false){
    const actor=io.athlete(p.id),speed=p.runner.speed||0;
    let pose=p===owner?'dribble':p.team!==team?'defend':'walk',actionT=0,y=0,basket=null;
    if(phase!=='live'){
      pose='watch';
      if(ball?.scored){
        const won=people[ball.shooter].team===p.team;
        const lift=ease((1.46-restart-(p.id===ball.shooter?0:.114))/.461);
        actor.ovation=(won?1:-1)*lift*(result?1:.76*(1-ease((.57-restart)/.57)));
      }
    }
    else if(p.shot||p.charge!==null){
      pose=p.layup?'layup':'basketball';
      actionT=shotProgress(p);
      y=shotLift(actionT,p.layup);
      basket={kind:'shot',mark:shootingMark(p,actionT)};
    }else if(p.pass>0){
      pose='chestPass';actionT=passProgress(p);
      basket={kind:'pass',mark:passingMark(p,actionT)};
    }else if(p===owner){
      pose='dribble';
      const hand=p.burst>.165&&p.crossFrom?-p.hand:p.hand;
      basket={kind:'dribble',mark:dribbleMark(p),hand};
      actionT=clamp((basket.mark[1]-.119)/.895);
      if(p.trap&&p.receive>0){
        basket.kind='catch';basket.grip=ease(p.receive/receiveTime);
      }
    }else if(p.jump>0){
      pose='contest';actionT=1-p.jump/.69;
      y=.55*Math.sin(Math.PI*clamp((actionT-.18)/.7));
    }else if(p.reach>0){
      pose='chestPass';actionT=1-p.reach/.27;
    }
    if(!basket&&phase==='live')basket=prepareCatch(p,ball);
    const q=world(p.x,0,p.z);
    Object.assign(actor,{x:q.x,z:q.z,y:athleteY+y,basket,sportClock:clock,eyeContact:{yaw:p.gazeX,pitch:p.gazeY,distance:p.gazeD},groundY:site.baseY+.056,a:angle(p.a),pose,actionT,speed,
      walk:p.runner.walk||0,gaitBlend:p.runner.gaitBlend||0,footwork:strideSnapshot(p.runner,freeze),
      hand:basket?.hand??p.hand});
    if(p.blend&&clock-p.blend.at<p.blend.span){
      const t=ease((clock-p.blend.at)/p.blend.span),from=p.blend.from;
      actor.bodyBlend={from,t};
      if(from.y>athleteY&&!y){
        const landing=(from.y-athleteY)*(1-t);
        actor.y+=landing;
        if(basket)basket.mark[1]-=landing;
      }
    }
    return actor;
  }
  function transition(p,span=.148){
    if(p.blend?.at===clock)return;
    const from=actorPose(p,true);
    // Transfer the body posture. The new pose still solves its own
    // fingers against the same moving ball on the very first frame.
    if(from.basket)from.basket={...from.basket,weight:0};
    p.blend={from,at:clock,span};
  }
  function view(aspect){
    const items=[],actors=[],guides=[];
    for(const p of people){
      const actor=actorPose(p);
      actors.push(actor);
      guides.push({...world(p.x,.083,p.z),r:p===me?.52:.4,ring:true,color:p===me?'#fff5ce':Boolean(p.team)!==coral?'#f49068':'#59c7d8'});
    }
    const made=phase!=='live'&&ball?.scored;
    supportSection(actors,basis,ball||owner||hoop,clock,made?1.46-restart:0,made?people[ball.shooter].team:0);
    if(ball){
      items.push({...world(ball.x,ball.y,ball.z),name:'Basketball',a:angle(0),spin:ball.spin});
      guides.push({...world(ball.x,.078,ball.z),r:.129,color:'#764535'});
    }else if(owner){
      const p=actors[owner.id];
      const pos=ballAt(owner,p.basket.mark,p.y-athleteY);
      const at=world(pos.x,pos.y,pos.z);
      items.push({...at,name:'Basketball',a:angle(0),spin:owner.spin});
      guides.push({x:at.x,z:at.z,y:site.baseY+.076,r:.11,color:'#774432'});
    }
    const cam=courtCamera(camera,me,owner||ball||hoop,aspect);
    const court={id:site.id,score:[...scores],shotClock,net:netShape(net)};
    return {actors,items,guides,cam,court};
  }
  function hud(){
    const attack=owner===me,ours=team===0,ally=owner&&owner!==me&&ours;
    if(practice){
      const hint=clock<until?feedback:ball?'Watch the shot':'Hold Shoot · release in the green';
      return {kind:'basketball',coral,practice:true,title:'Five-shot practice',score:[...scores],time:shotClock,
        detail:spots[records.attempts]?.[2]||'Five shots',hint,energy:me.energy,band:windowFor(me),
        power:clamp(me.charge||0),active:me.charge!==null,
        controls:attack?{primary:me.charge!==null?'Release':distance(me,hoop)<2.31?'Layup':'Shoot',
          move:'Cross',pass:'Step back',run:'Sprint'}:{},done:phase==='final',result};
    }
    const hint=result&&phase==='final'?result.label:clock<until?feedback:clear?(ours?'Dribble outside the arc':'Keep them inside'):
      !owner?'Go for the rebound':attack?'Hold to shoot · release in the green':ally?'Cut toward the basket':'Stay between the ball and the basket';
    return {kind:'basketball',coral,score:[...scores],time:shotClock,title:teamSize===2?'2 on 2':'1 on 1',
      team,hint,energy:me.energy,band:windowFor(me),power:clamp(me.charge||0),active:me.charge!==null,
      controls:{primary:attack?(me.charge!==null?'Release':distance(me,hoop)<2.31?'Layup':'Shoot'):ally?'Call':'Jump',
        move:attack?'Cross':ally?'Call':owner?'Steal':'Rebound',
        pass:attack?teamSize===1?'Step back':'Pass':ally?'Cut':'Guard',run:'Sprint'},
      done:phase==='final',result};
  }
  function snapshot(){
    return {scores:[...scores],records:{...records},team,seed,serves};
  }
  const cp=io.checkpoint;
  if(Array.isArray(cp?.scores)&&cp.scores.length===2&&cp.scores.every(n=>Number.isSafeInteger(n)&&n>=0&&n<1000)&&
      (!practice||cp.scores[0]+cp.scores[1]<spots.length)&&
      !(Math.max(...cp.scores)>=11&&Math.abs(cp.scores[0]-cp.scores[1])>=2)){
    scores.splice(0,2,...cp.scores);
    for(const key in records)if(Number.isSafeInteger(cp.records?.[key])&&cp.records[key]>=0)records[key]=Math.min(999,cp.records[key]);
    seed=cp.seed>>>0;serves=cp.serves>>>0;
    if(practice){
      records.attempts=scores[0]+scores[1];
      records.threes=Math.min(records.threes,scores[0]);
      records.twos=scores[0]-records.threes;
    }
    openCheck(!practice&&cp.team===1?1:0);say(practice?'Back on court · finish your round':'Back on court · check ball');
  }else openCheck(0);
  return {kind:'basketball',mode,site,update,press,release,view,hud,snapshot,
    get phase(){return phase},get result(){return result},get carrier(){return owner?.id},get ball(){return ball},
    get players(){return people},get clearRequired(){return clear}};
}
