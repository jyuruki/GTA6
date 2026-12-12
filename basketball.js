import {sportBasis,sportHand} from './sport-art.js';
import {hoop,radius,distance,clamp,pointsAt,releaseWindow,jumpShot,ballStep,bounceHeight} from './court-physics.js';

const clockLength=14;
const turn=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
const athlete=(id)=>({id,team:id%2,energy:1,x:0,z:0,vx:0,vz:0,a:0,
  stride:0,dribble:0,hand:id%2?-1:1,cool:0,stun:0,burst:0,step:0,jump:0,
  shot:0,pass:0,reach:0,charge:null,layup:false,hold:0,decision:2,guard:0});
function setPose(p,x,z,a){
  Object.assign(p,athlete(p.id),{energy:clamp(p.energy+.28),x,z,a});
}
function keepIn(p){
  p.x=clamp(p.x,-7.24,7.24);
  p.z=clamp(p.z,.28,13.69);
}

export function createBasketball(site,mode,io){
  const {world,camera,angle}=sportBasis(site);
  const teamSize=mode==='doubles'?2:1;
  const people=Array.from({length:teamSize*2},(_,i)=>athlete(i));
  const me=people[0],scores=[0,0],records={twos:0,threes:0,attempts:0,steals:0,blocks:0,rebounds:0,assists:0};
  let phase='live',team=0,owner=me,ball=null,clock=0,shotClock=clockLength;
  let clear=false,restart=0,feedback='',until=0,result=null,lastAssist=-100,nextBounce=0;
  let passes=0,passAt=-5;
  let seed=0x5323aa^Math.round(site.x*91),carry=0,serves=0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function say(text,hold=1.45){feedback=text;until=clock+hold}
  function openCheck(side){
    team=side;clear=false;ball=null;shotClock=clockLength;phase='live';serves++;passes=0;passAt=-5;
    for(const p of people){
      const attack=p.team===team;
      if(p.id<2)setPose(p,0,attack?5.55:7.53,attack?0:Math.PI);
      else setPose(p,(serves%2?1:-1)*(attack?5.43:4.47),attack?8.11:9.02,attack?-.72:Math.PI);
    }
    assign(people[team]);
    lastAssist=-100;
  }
  function assign(p){
    if(p.team!==team){team=p.team;clear=pointsAt(p)===2;shotClock=clockLength;lastAssist=-100;passes=0;passAt=-5}
    owner=p;ball=null;p.hold=0;p.dribble=0;p.decision=1.52+random()*1.58;p.passLook=teamSize===2&&random()<.38;p.charge=null;
  }
  function stop(message,side){
    owner=null;team=side;restart=1.46;phase='check';say(message,1.48);
    for(const p of people)p.charge=null;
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
    const q=defender(p),range=distance(p,q),fraction=Math.cos(turn(p,q)-turn(p,hoop));
    return clamp((2.25-range)/1.54)*clamp(.57+.43*fraction)*(q.stun>0?.12:q.jump>0||q.guard>0?1:.78);
  }
  function windowFor(p){return releaseWindow(distance(p,hoop),pressure(p),p.energy)}
  function startShot(p){
    if(p.charge!==null||p.pass>0||p.stun>0||p.shot>0)return;
    if(clear){if(p===me)say('Take the ball beyond the arc first');return}
    p.charge=0;p.layup=distance(p,hoop)<2.31;
  }
  function releaseShot(p){
    if(owner!==p||p.charge===null)return;
    const d=distance(p,hoop),fade=pressure(p),power=clamp(p.charge),band=windowFor(p);
    const target=(band[0]+band[1])*.5;
    const miss=Math.max(0,Math.abs(power-target)-(band[1]-band[0])*.5);
    const landing=miss?clamp(.196+miss*2.87,.209,1.54):.012+.023*fade;
    const a=miss?Math.atan2(-p.x,hoop.z-p.z)+(power<target?Math.PI:0)+(random()-.5)*1.24:random()*Math.PI*2;
    const pos={x:p.x+Math.sin(turn(p,hoop))*.22,z:Math.min(13.56,p.z+Math.cos(turn(p,hoop))*.22),y:p.layup?2.32:2.18};
    const value=pointsAt(p);
    ball=jumpShot(pos,{x:Math.sin(a)*landing,z:Math.cos(a)*landing},.72+.071*d,p.id,value);
    ball.layup=p.layup;
    p.charge=null;p.shot=.43;p.energy=clamp(p.energy-.091);owner=null;
    if(!p.team)records.attempts++;
    if(p===me)say(miss?(power<target?'Early':'Late')+(fade>.53?' · contested':''):'Good release',.79);
    io.sound('swish-air');
  }
  function pass(to){
    if(!owner||owner===to||owner.team!==to.team||owner.pass>0||owner.charge!==null)return;
    const from=owner,t=clamp(distance(from,to)/14,.23,.81);
    const destX=clamp(to.x+to.vx*t*.53,-7,7),destZ=clamp(to.z+to.vz*t*.53,.5,13.38);
    from.a=turn(from,to);from.pass=.42;passes++;passAt=clock;
    ball={x:from.x,y:1.36,z:from.z,vx:(destX-from.x)/t,vz:(destZ-from.z)/t,vy:4.905*t,
      kind:'pass',age:0,receiver:to.id,shooter:from.id,frame:t,spin:0};
    owner=null;io.sound('swish-air');
  }
  function reach(p){
    if(p.cool>0||p.stun>0)return;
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
    if(p.jump>0||p.cool>.4||p.energy<.06)return;
    p.jump=.69;p.energy=clamp(p.energy-.13);p.cool=.84;
  }
  function cut(p,retreat=false){
    if(p.charge!==null||p.cool>0||p.energy<.1)return;
    p.hand*=-1;p.burst=.33;p.step=retreat?1:0;p.energy=clamp(p.energy-.11);p.cool=.54;
    const q=defender(p);
    if(distance(p,q)<1.68&&q.jump<=0)q.stun=.2;
    io.sound('shoe');
  }
  function press(key){
    if(phase!=='live')return;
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
    const throttle=p.charge!==null||p.shot>0?.16:p.stun>0?.09:p.jump>.08?.51:1;
    const speed=(fast?6.3:4.05)*(.82+.18*p.energy)*throttle;
    const smoothing=1-Math.exp(-dt*(mag>.2?9.8:16));
    p.vx+=(dx*speed-p.vx)*smoothing;p.vz+=(dz*speed-p.vz)*smoothing;
    p.x+=p.vx*dt;p.z+=p.vz*dt;keepIn(p);
    const v=Math.hypot(p.vx,p.vz);
    p.stride+=v*dt*2.59;
    p.energy=clamp(p.energy+dt*(fast&&mag>.42?-.17:v>3?.013:.095));
    const look=p===owner?p.charge!==null||v<.52?hoop:{x:p.x+p.vx,z:p.z+p.vz}:owner||ball||hoop;
    if(p.pass<=0)p.a+=angleDiff(p.a,turn(p,look))*Math.min(1,dt*12.4);
  }
  function chase(p,goal,dt,speed=.89,sprint=false){
    const dx=goal.x-p.x,dz=goal.z-p.z,k=speed/Math.max(.72,Math.hypot(dx,dz));
    move(p,dx*k,dz*k,dt,sprint);
  }
  function cpu(p,dt){
    if(!owner){
      if(ball?.kind==='pass'){
        const goal=ball.receiver===p.id?{x:ball.x+ball.vx*(ball.frame-ball.age),z:ball.z+ball.vz*(ball.frame-ball.age)}:ball;
        chase(p,goal,dt,.76);return;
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
    ballStep(b,dt,io.sound);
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
      if(b.age>=b.frame){
        const target=people[b.receiver];
        if(distance(b,target)<2.32){
          assign(target);
          if(!b.shooter)lastAssist=clock;
          say(target===me?'Pass received':'Pass complete',.7);
        }else b.kind='loose';
      }
      return;
    }
    let best=null,reach=.98;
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
      if(ball?.scored)ballStep(ball,dt,io.sound);
      restart-=dt;
      if(restart<=0){
        if(result){phase='final';return}
        openCheck(team);
      }
      return;
    }
    if(ball?.kind!=='shot'||ball.rim)shotClock=Math.max(0,shotClock-dt);
    if(shotClock<=0){
      ball=null;stop('Shot clock · possession changes',1-team);
      io.sound('whistle');return;
    }
    for(const p of people){
      for(const k of ['cool','stun','burst','jump','shot','pass','reach','guard'])p[k]=Math.max(0,p[k]-dt);
      if(p===owner){
        p.hold+=dt;
        if(p.charge!==null){
          p.charge+=dt*1.108;
          if(p.charge>=1.088)releaseShot(p);
        }else{
          const previous=p.dribble;
          p.dribble+=dt*(1.68+Math.min(1.34,Math.hypot(p.vx,p.vz)*.19));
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
    if(clear&&owner&&pointsAt(owner)===3){clear=false;say('Ball cleared',.64)}
    looseBall(dt);
  }
  function update(dt,input={}){
    carry+=clamp(dt,0,.25);
    while(carry>=1/120){step(1/120,input);carry-=1/120}
  }
  function view(aspect){
    const items=[],actors=[],guides=[];
    for(const p of people){
      const actor=io.athlete(p.id),speed=Math.hypot(p.vx,p.vz);
      let pose=p===owner?'dribble':p.team!==team?'defend':'walk',actionT=0,y=0;
      if(phase!=='live'){pose='watch'}
      else if(p.shot||p.charge!==null){
        pose=p.layup?'layup':'basketball';
        actionT=p.shot?.61+.39*(1-p.shot/.43):clamp(p.charge*.84,0,.599);
        y=(p.layup?.47:.32)*Math.sin(Math.PI*clamp((actionT-.37)/.54));
      }else if(p.jump>0){
        pose='contest';actionT=1-p.jump/.69;
        y=.55*Math.sin(Math.PI*clamp((actionT-.18)/.7));
      }else if(p.pass>0||p.reach>0){
        pose='chestPass';actionT=1-(p.reach?p.reach/.27:p.pass/.42);
      }else if(p===owner)actionT=bounceHeight(p.dribble);
      const q=world(p.x,0,p.z);
      Object.assign(actor,{x:q.x,z:q.z,y:.042+y,groundY:site.baseY+.056,a:angle(p.a),pose,actionT,speed,
        walk:speed>.1?p.stride:0,gaitBlend:clamp(speed*.61),hand:p.hand});
      actors.push(actor);
      guides.push({...world(p.x,.083,p.z),r:p===me?.52:.4,ring:true,color:p===me?'#9bffeb':p.team?'#f49068':'#59c7d8'});
    }
    // Local spectators turn toward the play and cheer after a basket.
    const focus=ball||owner||hoop;
    for(const [id,x,z,color] of [['rene',-6.32,15.13,'#78bfd4'],['mavis',-5.52,15.41,'#f3ba60'],
      ['jas',3.63,15.03,'#97bd91'],['mo',4.44,15.5,'#d85c55']]){
      const spot=world(x,0,z);
      actors.push({id:'sideline/'+id,x:spot.x,z:spot.z,y:.034,role:'local',color,
        a:angle(turn({x,z},focus)),pose:phase==='check'&&ball?.scored?'wave':'watch'});
    }
    if(ball){
      items.push({...world(ball.x,ball.y,ball.z),name:'Basketball',a:angle(0),spin:ball.spin});
      guides.push({...world(ball.x,.078,ball.z),r:.129,color:'#764535'});
    }else if(owner){
      const p=actors[owner.id],hand=owner.hand;
      const a=sportHand(p,clock,hand,site.baseY),b=sportHand(p,clock,-hand,site.baseY);
      const held=p.pose!=='dribble';
      if(held){
        const one=p.pose==='layup'&&p.actionT>.14;
        items.push({x:one?a.x:(a.x+b.x)/2,y:(one?a.y:(a.y+b.y)/2)+.044,z:one?a.z:(a.z+b.z)/2,
          name:'Basketball',a:p.a});
      }else{
        const lift=bounceHeight(owner.dribble),floor=site.baseY+.042+radius;
        const cross=owner.burst>0&&!owner.step?1-2*ease(owner.burst/.33):1;
        const upper=world(owner.x+.35*hand*cross*Math.cos(owner.a)+.33*Math.sin(owner.a),0,
          owner.z-.35*hand*cross*Math.sin(owner.a)+.33*Math.cos(owner.a));
        const blend=clamp(lift*lift*(1-Math.abs(1-cross)*.75));
        const x=upper.x+(a.x-upper.x)*blend,z=upper.z+(a.z-upper.z)*blend;
        items.push({x,z,y:floor+lift*(a.y-.101-floor),name:'Basketball',a:p.a,spin:owner.dribble*3.8});
        guides.push({x,z,y:site.baseY+.076,r:.11,color:'#774432'});
      }
    }
    const target=owner||ball||hoop;
    const x=clamp((me.x+target.x)*.24,-2.6,2.6);
    const z=clamp((me.z+target.z)*.21+5.28,6.25,10.73);
    const narrow=clamp((1.35-aspect)/.8);
    // Keep the player and the active ball in shot on a narrow phone, even
    // when they're on opposite wings. Avoid the baseline behind the camera.
    const focusX=x+clamp((1-aspect)*1.9)*((me.x+target.x)*.48-x);
    const spread=Math.abs(me.x-target.x);
    const extra=clamp((1/Math.max(.39,aspect)-1)*(4.55+spread*.39),0,11.5);
    const cam=camera([focusX*.98,5.46+1.89*narrow,Math.max(-13.2,Math.min(z-9.61,me.z-4.24)-extra)],
      [focusX*.87,1.48,z+1.41],58+narrow*11);
    return {actors,items,guides,cam};
  }
  function hud(){
    const attack=owner===me,ours=team===0,ally=owner&&owner!==me&&ours;
    const hint=result&&phase==='final'?result.label:clock<until?feedback:clear?(ours?'Dribble outside the arc':'Keep them inside'):
      !owner?'Go for the rebound':attack?'Hold to shoot · release in the green':ally?'Cut toward the basket':'Stay between the ball and the basket';
    return {kind:'basketball',score:[...scores],time:shotClock,title:teamSize===2?'2 on 2':'1 on 1',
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
      !(Math.max(...cp.scores)>=11&&Math.abs(cp.scores[0]-cp.scores[1])>=2)){
    scores.splice(0,2,...cp.scores);
    for(const key in records)if(Number.isSafeInteger(cp.records?.[key])&&cp.records[key]>=0)records[key]=Math.min(999,cp.records[key]);
    seed=cp.seed>>>0;serves=cp.serves>>>0;
    openCheck(cp.team===1?1:0);say('Back on court · check ball');
  }else openCheck(0);
  return {kind:'basketball',mode,site,update,press,release,view,hud,snapshot,
    get phase(){return phase},get result(){return result},get carrier(){return owner?.id},get ball(){return ball},
    get players(){return people},get clearRequired(){return clear}};
}
