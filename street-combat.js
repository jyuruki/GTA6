import {weapons as firearm} from './armory.js';
import {startVehicleRagdoll,tickImpactFall} from './vehicle-ragdoll.js';
// Attack contact, pedestrian condition and reactions share simulation time with the rigs.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

const moves={
  jab:{time:.40,contact:.34,damage:16},cross:{time:.48,contact:.41,damage:22},hook:{time:.57,contact:.48,damage:26},
  bodyshot:{time:.54,contact:.43,damage:20},uppercut:{time:.77,contact:.54,damage:34,fall:true},
  shove:{time:.64,contact:.43,damage:12,fall:true,push:.77},frontkick:{time:.83,contact:.56,damage:37,fall:true},
  tackle:{time:.98,contact:.42,damage:25,fall:true,push:1.05,carry:true},
  stomp:{time:.72,contact:.58,damage:34,fall:true,ground:true},
  stampLeft:{time:.59,contact:.48,damage:25,fall:true,ground:true},
  heelDrop:{time:.87,contact:.62,damage:37,fall:true,ground:true}
};
const lights=['jab','cross','hook','bodyshot'],heavies=['shove','uppercut','frontkick'];
const standingMoves=['jab','hook','shove','cross','uppercut','bodyshot','tackle','frontkick'];
const groundMoves=['stomp','stampLeft','heelDrop'];
export const isGrounded=p=>!!(p.incapacitated||p.rival&&p.down||p.fallen>0||p.recovery!==undefined||p.duel?.phase==='fall');
const reach=(p,heavy)=>isGrounded(p)?2.00:heavy?2.58:2.45;
export function createStreetCombat({player,time,clear,walkable,available,crime,signal,damage,impact,engage,heightAt=()=>0,impactBlocked,onDriverDeath}){
  let action=null,readyAt=0,guard=false,lastImpact=null,light=0,heavy=0,chainAt=-10,queued=null;
  let standingIndex=0,groundIndex=0,previousStanding='';
  function aim(kind,view,actors){
    if(firearm[kind]?.projectile)return null;
    const gun=firearm[kind],melee=!gun,heading=Number.isFinite(view?.heading)?view.heading:player.a;
    if(gun&&!view?.project&&Math.abs(view?.pitch||0)>.58)return null;
    let chosen=null,best=Infinity;
    for(const p of actors){
      if(!p||p.lead||p.protected||p.incapacitated||p.down||p.health===0)continue;
      const gap=distance(player,p);
      if(gap<.015||gap>(gun?.range||reach(p,kind==='heavy')))continue;
      const focus=!!view?.focus&&(view.focus===p||p.id!=null&&view.focus.id===p.id);
      const off=Math.abs(delta(bearing(player,p),heading));
      let score,visible=true;
      if(melee){
        const facing=Math.abs(delta(bearing(player,p),player.a));
        if(!focus&&gap>1.12&&Math.min(off,facing)>1.83)continue;
        score=gap+.56*Math.min(off,facing)+(p.incapacitated?.7:0);
        if(focus&&view?.project){const pt=view.project(p,isGrounded(p)?.30:1.07);visible=!!pt&&pt.x>=0&&pt.x<=1&&pt.y>=0&&pt.y<=1}
      }else if(view?.project){
        // The third-person camera is elevated and can slide in against a wall.
        // Select from actual projected bodies, including crouched and downed actors.
        const grounded=isGrounded(p),feet=view.project(p,grounded?.08:.10),top=view.project(p,grounded?.60:1.80);
        if(!feet||!top)continue;
        const x=(top.x+feet.x)*.5,lo=Math.min(top.y,feet.y),hi=Math.max(top.y,feet.y);
        if(x<0||x>1||hi<0||lo>1||off>Math.PI*.72)continue;
        const aspect=view.aspect||1,height=Math.max(.015,hi-lo);
        const dx=Math.max(0,Math.abs(x-.5)*aspect-Math.max(.009,height*(grounded?.75:.22)));
        const dy=Math.max(0,lo-.5,.5-hi);
        const miss=Math.hypot(dx,dy);
        if(!focus&&miss>.145)continue;
        score=miss*70+gap*.038;
      }else{
        if(off>gun.cone)continue;
        score=off*35+gap*.055;
      }
      if(focus&&!visible)continue;
      if(focus)score=-1;
      if(score<best&&clear(player,p)){chosen=p;best=score}
    }
    return chosen;
  }
  function playerAction(pose,duration,heading){
    action={pose,start:time(),end:time()+duration,heading};
  }
  function playerPose(){
    if(action&&time()<action.end)return {pose:action.pose,actionT:(time()-action.start)/(action.end-action.start),a:action.heading,aimPitch:action.aimPitch};
    if(guard)return {pose:'block',actionT:.55};
    return action?.pose==='fire'&&time()<action.end+.74?{pose:'aim',actionT:1,a:action.heading,aimPitch:action.aimPitch}:null;
  }
  function retreat(p){p.duel={phase:'flee',start:time(),end:time()+4.8}}
  function witnesses(actors,target,radius){
    const now=time(),major=radius>10,direct=[];
    const eligible=p=>p!==target&&!p.vehicleRef&&!p.lead&&!p.rival&&!p.protected&&!p.dutyOfficer&&!isGrounded(p)&&
      (!p.duel||p.duel.phase==='conversation'||p.duel.phase==='flee'||p.duel.phase==='care');
    function alarm(p,delay=0){
      const existing=p.duel?.phase==='flee'?p.duel:null;
      if(existing?.alarm){
        existing.end=Math.max(existing.end,now+(major?5:3));
        return;
      }
      const variation=Math.abs(Math.round(p.x*11+p.z*7))%5;
      engage(p);
      p.duel={phase:'flee',alarm:true,start:now+delay,end:now+delay+(major?7.3:4.1)+variation*.22,
        threatX:player.x,threatZ:player.z,reflex:variation,width:variation%2?1:-1};
    }
    for(const p of actors){
      if(!eligible(p)||distance(p,player)>radius||!clear(player,p))continue;
      alarm(p);direct.push(p);
    }
    // People beyond the first group react when someone nearby sees the commotion.
    for(const p of actors){
      if(!eligible(p)||p.duel?.alarm||distance(p,player)>radius+9)continue;
      const witness=direct.find(w=>distance(w,p)<9&&clear(w,p));
      if(witness)alarm(p,.32+distance(witness,p)*.065);
    }
  }
  function wound(p,amount,pose,heading,forceFall=false,zone='torso'){
    const gun=!!firearm[pose],grounded=isGrounded(p),now=time(),rival=p.rival===true,previousRig=p.duel?.rig;
    const old=p.health??100;
    // Gear Up tracks opponents in hits. Preserve its job progression alongside
    // the street health display and emit one impact for either kind of actor.
    if(rival){p.hp=Math.max(0,p.hp-(gun&&pose!=='sidearm'?2:1));p.down=p.hp===0;p.hitUntil=now+.32}
    p.health=rival?clamp(p.hp*50,0,100):Math.max(0,old-amount);
    const fatal=old>0&&p.health===0;
    const kind=gun?'shot':pose==='vehicle'?'vehicle':moves[pose]?.ground?'stomp':'melee';
    const reaction=pose==='bodyshot'||pose==='frontkick'||pose==='tackle'?'hitBody':pose==='shove'||pose==='hook'?'stagger':'hitFace';
    lastImpact={actor:p,damage:old-p.health,health:p.health,pose,time:now,fatal,grounded};
    if(fatal&&zone==='head'&&gun)p.headDestroyed=true;
    if(!p.vehicleRef)engage(p);
    impact(p,{kind,heading,grounded,fatal,severe:fatal||gun||forceFall,zone:gun?zone:reaction==='hitBody'?'torso':grounded?'torso':'head'});
    if(p.vehicleRef){if(fatal){p.incapacitated=true;onDriverDeath?.(p)}return;}
    if(rival||p.incapacitated)return;
    p.incapacitated=p.health===0;
    const wasFighting=['hit','swing','square'].includes(p.duel?.phase);
    p.walk=p.speed=0;
    if(!grounded)p.a=heading+Math.PI;
    delete p.recovery;p.fallen=0;
    const fall=gun||grounded||forceFall||fatal||wasFighting&&p.health<=30;
    if(fall){
      const start=grounded?now-.56:now;
      p.duel={phase:'fall',start,end:p.incapacitated?0:now+3.40};
      if(previousRig)p.duel.rig=previousRig;
      p.pose=grounded?'down':'collapse';p.actionT=grounded?1:0;
    }else{
      p.duel={phase:'hit',pose:reaction,start:now,end:now+.43};p.pose=reaction;p.actionT=0;
    }
  }
  function nextMelee(p){
    if(p&&isGrounded(p))return groundMoves[groundIndex++%groundMoves.length];
    let pose=standingMoves[standingIndex++%standingMoves.length];
    if(p&&player.speed>6.2&&distance(player,p)>1.05&&previousStanding!=='tackle')pose='tackle';
    if(pose===previousStanding)pose=standingMoves[standingIndex++%standingMoves.length];
    previousStanding=pose;
    return pose;
  }
  function strike(kind,view,actors,bystanders){
    const now=time(),gun=firearm[kind];
    if(guard)return false;
    if(now<readyAt){
      if(!gun&&action?.move&&!queued&&(kind==='melee'||readyAt-now<=.18)){queued={kind,view,actors,bystanders};return true}
      return false;
    }
    const p=aim(kind,view,actors),a=p?bearing(player,p):Number.isFinite(view?.heading)?view.heading:player.a;
    player.a=a;
    if(gun){
      playerAction('fire',.31,a);
      const dy=p?heightAt(p.x,p.z)+(p.y||0)+(isGrounded(p) ? .28 : p.pose==='sit' ? .94 : 1.31)
        -heightAt(player.x,player.z)-1.35:0;
      action.aimPitch=clamp(p?Math.atan2(dy,distance(player,p)):view?.cameraPitch??view?.pitch??0,-Math.PI/2,Math.PI/2);
      readyAt=now+gun.delay;signal('fire');crime();witnesses(bystanders,p,21);
      if(p){
        const head=view?.project?.(p,1.73),body=view?.project?.(p,1.12),aspect=view?.aspect||1;
        const headshot=head&&body&&Math.abs(head.x-.5)*aspect<.038&&Math.abs(head.y-.5)<.055&&Math.abs(head.y-body.y)>.009;
        wound(p,headshot?Math.max(110,gun.damage*2):gun.damage,kind,a,false,headshot?'head':'torso');
      }
      return true;
    }
    if(now-chainAt>1.5)light=0;
    const pose=kind==='melee'?nextMelee(p):p&&isGrounded(p)?'stomp':kind==='heavy'?heavies[heavy++%heavies.length]:lights[light++%lights.length];
    const move=moves[pose];chainAt=now;
    playerAction(pose,move.time,a);
    Object.assign(action,{p,move,bystanders,contact:false});
    readyAt=action.end;signal('swing');return true;
  }
  function stepActor(p,a,dt,speed){
    for(const offset of [0,.62,-.62,1.38,-1.38]){
      const dir=a+offset,q={x:p.x+Math.sin(dir)*dt*speed,z:p.z-Math.cos(dir)*dt*speed};
      if(!walkable(q,p))continue;
      p.x=q.x;p.z=q.z;p.a=dir;p.speed=speed;p.walk=(p.walk||0)+dt*speed*1.85;return true;
    }
    p.walk=0;p.speed=0;return false;
  }
  function followThrough(){
    // Apply the authored displacement in short steps so both rigs stop at
    // their own collision surfaces, even if a frame comes in late.
    const {p,move,heading}=action;
    const phase=clamp(((time()-action.start)/move.time-move.contact)/.35,0,1);
    const distanceNow=move.push*(1-(1-phase)**2);
    const dx=Math.sin(heading),dz=-Math.cos(heading);
    while(action.pushed+1e-6<distanceNow){
      const step=Math.min(.12,distanceNow-action.pushed);
      const next={x:p.x+dx*step,z:p.z+dz*step};
      if(!walkable(next,p)){delete action.pushed;return}
      p.x=next.x;p.z=next.z;
      if(move.carry&&distance(player,p)<=1.32){
        const body={x:player.x+dx*step,z:player.z+dz*step};
        if(walkable(body,player)){player.x=body.x;player.z=body.z}
      }
      action.pushed+=step;
    }
    if(phase===1)delete action.pushed;
  }
  function tick(dt){
    if(!available()){if(action?.move)action=null;queued=null;return}
    if(action?.move&&!action.contact){
      const {p,move}=action,now=time(),u=(now-action.start)/move.time;
      // The fighter steps in during the wind-up, but cannot pass through a
      // car, wall or the target. Contact can miss if the target moved away.
      if(p&&u<move.contact&&distance(player,p)>.86){
        const a=bearing(player,p),step=Math.min(dt*4.7,distance(player,p)-.86);
        const q={x:player.x+Math.sin(a)*step,z:player.z-Math.cos(a)*step};
        if(walkable(q,player)){player.x=q.x;player.z=q.z}
        action.heading=player.a=a;
      }
      if(u>=move.contact){
        action.contact=true;
        if(p&&distance(player,p)<=reach(p,move.fall)+.10&&clear(player,p)){
          const standing=!isGrounded(p);
          crime();witnesses(action.bystanders,p,8);
          signal(move.ground?'stomp-impact':move.fall?'heavy-impact':'strike');
          wound(p,move.damage,action.pose,action.heading,move.fall);
          if(move.push&&standing)action.pushed=0;
        }
      }
    }
    if(action?.pushed!=null)followThrough();
    if(queued&&time()>=readyAt){const q=queued;queued=null;strike(q.kind,q.view,q.actors,q.bystanders)}
  }
  function tickActor(p,dt){
    const d=p.duel;
    if(!d)return false;
    const now=time(),age=now-d.start,gap=distance(player,p);
    if(d.phase==='flee'&&d.alarm&&now<d.end){
      if(age<0)return true;
      const away=bearing({x:d.threatX,z:d.threatZ},p);
      const duck=d.reflex===0?1.5:d.reflex===1?.82:.31;
      if(age<duck){
        p.pose=d.reflex<2?'cower':'startled';p.walk=0;p.speed=0;p.a=away+Math.PI;
        p.actionT=clamp(age/.28,0,1);return true;
      }
      if(d.reflex===4&&age>3.1&&distance(p,{x:d.threatX,z:d.threatZ})>9){
        p.pose='phone';p.walk=0;p.speed=0;p.a=away+Math.PI;return true;
      }
      p.pose='panicRun';delete p.actionT;
      if(!stepActor(p,away+d.width*.39,dt,4.1+.20*d.reflex)){
        p.pose='cower';p.actionT=1;
      }
      return true;
    }
    if(d.phase==='flee'){
      if(now>=d.end||gap>34){delete p.duel;delete p.pose;delete p.actionT;return false}
      delete p.pose;delete p.actionT;stepActor(p,bearing(player,p),dt,4.4);return true;
    }
    p.speed=0;p.walk=0;
    if(d.phase==='jostle'){
      if(now>=d.end){delete p.pose;delete p.duel;delete p.actionT;return false}
      p.pose='stagger';p.actionT=clamp(age/.65,0,1);return true;
    }
    if(d.phase==='care'){
      if(now>=d.end){delete p.pose;delete p.duel;delete p.actionT;return false}
      p.pose=d.pose;p.actionT=1;return true;
    }
    if(d.phase==='conversation'){
      if(now>=d.end||gap>4||!available()){delete p.pose;delete p.duel;return false}
      p.pose='talk';p.a=bearing(p,player);return true;
    }
    if(d.phase==='fall'){
      if(d.rig){
        if(!tickImpactFall(p,dt,heightAt,impactBlocked))return true;
        if(p.dutyOfficer){delete p.duel;delete p.pose;delete p.actionT;return false}
        retreat(p);return true;
      }
      const rising=!p.incapacitated&&now>d.end-1.22;
      p.pose=age<.56?'collapse':rising?'rise':'down';
      p.actionT=age<.56?age/.56:rising?clamp(1-(d.end-now)/1.22,0,1):1;
      if(!p.incapacitated&&now>=d.end){
        if(p.dutyOfficer){delete p.duel;delete p.pose;delete p.actionT;return false}
        retreat(p);
      }
      return true;
    }
    p.a=bearing(p,player);
    if(d.phase==='hit'){
      p.pose=d.pose||'hitFace';p.actionT=Math.min(1,age/.43);
      if(now>=d.end){
        if(p.dutyOfficer){delete p.duel;delete p.pose;return false}
        d.phase='square';d.start=now;d.next=now+.62;d.end=now+5;
      }
      return true;
    }
    if(now>d.end||gap>7||!available()){retreat(p);return true}
    if(d.phase==='swing'){
      const progress=(now-d.start)/.62;p.pose=d.pose||'cross';p.actionT=Math.min(1,progress);
      if(!d.contact&&progress>=.43){d.contact=true;if(gap<2.05&&clear(p,player))hurt(5)}
      if(progress>=1){d.phase='square';d.next=now+.86}
    }else if(gap>1.30){
      delete p.pose;delete p.actionT;stepActor(p,p.a,dt,2.1);
    }else if(now>=d.next){d.phase='swing';d.start=now;d.contact=false;d.pose=d.pose==='cross'?'bodyshot':'cross'}
    else{p.pose='block';p.actionT=.45}
    return true;
  }
  function hurt(amount){
    if(!available())return;
    damage(guard?0:amount);signal(guard?'guard':'strike');
    if(!guard){playerAction('hitBody',.30,player.a);queued=null}
  }
  function reset(){action=null;guard=false;readyAt=0;lastImpact=null;queued=null;light=heavy=0;chainAt=-10;standingIndex=groundIndex=0;previousStanding=''}
  function vehicleStrike(p,speed,heading,nearby,side=0){
    const direction=speed<0?heading+Math.PI:heading;
    const rig=startVehicleRagdoll(p,speed,direction,side);
    wound(p,Math.min(100,Math.round(Math.abs(speed)*3.6)),'vehicle',direction,true);
    if(p.duel?.phase==='fall'){p.duel.rig=rig;p.a=rig.heading}
    witnesses(nearby,p,17);
  }
  const bumped=new WeakMap();
  function bump(p,heading,speed){
    const now=time();
    if(speed<4||p.lead||p.protected||p.vehicleRef||isGrounded(p)||p.duel||now-(bumped.get(p)??-10)<1.8)return false;
    const floor=actor=>actor.worldY??(heightAt(actor.x,actor.z)+(actor.y||0));
    if(Math.abs(floor(player)-floor(p))>.9||!clear(player,p))return false;
    bumped.set(p,now);engage(p);
    const push=clamp((speed-3)*.14,.18,.68),dx=Math.sin(heading),dz=-Math.cos(heading);
    for(let moved=0;moved<push;){
      const step=Math.min(.08,push-moved),q={x:p.x+dx*step,z:p.z+dz*step};
      if(!walkable(q,p))break;
      p.x=q.x;p.z=q.z;moved+=step;
    }
    p.a=heading+Math.PI;p.walk=p.speed=0;p.pose='stagger';p.actionT=0;
    p.duel={phase:'jostle',start:now,end:now+.65};
    // Incidental contact is a non-damaging reaction, not a melee attack.
    playerAction('shove',.32,heading);signal('bump');return true;
  }
  return {aim,strike,hurt,wound,vehicleStrike,bump,playerPose,tick,tickActor,reset,
    get lastImpact(){return lastImpact&&time()-lastImpact.time<1.6?lastImpact:null},
    get hit(){return lastImpact!=null&&time()-lastImpact.time<.30},get guarding(){return guard},
    guard(value){guard=!!value;if(guard){action=null;queued=null}},
    reload(){queued=null;guard=false;playerAction('reload',1.05,player.a)},
    talk(p){p.duel={phase:'conversation',start:time(),end:time()+2.5}}
  };
}
