// Shared target selection for street civilians, responding officers and mission actors.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const profiles={
  punch:{range:2.1,angle:.88},sidearm:{range:23,angle:.18},
  moreland:{range:17,angle:.26},mediator:{range:38,angle:.15}
};
export function createStreetCombat({player,time,clear,walkable,available,crime,signal,damage}){
  let action=null,readyAt=0,guard=false,lastHit=-10;
  function aim(kind,view,actors){
    const spec=profiles[kind]||profiles.sidearm;
    if(kind!=='punch'&&Math.abs(view?.pitch||0)>.58)return null;
    const heading=Number.isFinite(view?.heading)?view.heading:player.a;
    let chosen=null,best=Infinity;
    for(const p of actors){
      if(!p||p.down||p.fallen>0||p.recovery!==undefined||p.lead||p.duel?.phase==='fall')continue;
      const gap=distance(player,p);if(gap>spec.range||gap<.04)continue;
      const off=Math.abs(delta(bearing(player,p),heading));
      const score=gap*(1+off*1.8);
      if(off<=spec.angle&&score<best&&clear(player,p)){chosen=p;best=score}
    }
    return chosen;
  }
  function playerAction(pose,duration,heading){
    action={pose,start:time(),end:time()+duration,heading};
  }
  function playerPose(){
    if(action&&time()<action.end)return {pose:action.pose,actionT:(time()-action.start)/(action.end-action.start),a:action.heading};
    if(guard)return {pose:'block',actionT:.55};
    return action?.pose==='fire'&&time()<action.end+.74?{pose:'aim',actionT:1,a:action.heading}:null;
  }
  function retreat(p){p.duel={phase:'flee',start:time(),end:time()+4.8};}
  function witnesses(actors,target,radius){
    for(const p of actors){
      if(p===target||p.fallen>0||p.recovery!==undefined||p.duel||distance(p,player)>radius)continue;
      if(clear(player,p))retreat(p);
    }
  }
  function strike(kind,view,actors,bystanders){
    if(guard||time()<readyAt)return false;
    const melee=kind==='punch',p=aim(kind,view,actors);
    const a=p?bearing(player,p):Number.isFinite(view?.heading)?view.heading:player.a;
    player.a=a;playerAction(melee?'punch':'fire',melee?.49:.31,a);
    readyAt=time()+(melee?.54:kind==='moreland'?.72:kind==='mediator'?.22:.4);
    signal(melee?'swing':'fire');
    if(!melee||p){crime();witnesses(bystanders,p,melee?8:21)}
    if(!p)return true;
    lastHit=time();if(melee)signal('strike');
    if(p.rival){p.hp-=melee||kind==='sidearm'?1:2;p.down=p.hp<=0;p.hitUntil=time()+.32;return true}
    if(p.dutyOfficer){p.fallen=melee?.65:3.7;return true}
    // A first shove provokes a brief scuffle. A second clean hit knocks the NPC down.
    const fighting=['hit','swing','square'].includes(p.duel?.phase);
    p.a=bearing(p,player);p.walk=0;p.speed=0;
    p.duel={phase:(!melee||fighting)?'fall':'hit',start:time(),end:time()+(!melee||fighting?3.4:.42)};
    return true;
  }
  function stepActor(p,a,dt,speed){
    for(const offset of [0,.62,-.62,1.38,-1.38]){
      const dir=a+offset,q={x:p.x+Math.sin(dir)*dt*speed,z:p.z-Math.cos(dir)*dt*speed};
      if(!walkable(q))continue;
      p.x=q.x;p.z=q.z;p.a=dir;p.speed=speed;p.walk=(p.walk||0)+dt*speed*1.85;return true;
    }
    p.walk=0;p.speed=0;return false;
  }
  function tickActor(p,dt){
    const d=p.duel;if(!d)return false;
    const now=time(),age=now-d.start,gap=distance(player,p);
    if(d.phase==='flee'){
      if(now>=d.end||gap>34){delete p.duel;delete p.pose;delete p.actionT;return false}
      delete p.pose;delete p.actionT;stepActor(p,bearing(player,p),dt,4.4);return true;
    }
    p.speed=0;p.walk=0;
    if(d.phase==='conversation'){
      if(now>=d.end||gap>4||!available()){delete p.pose;delete p.duel;return false}
      p.pose='talk';p.a=bearing(p,player);return true;
    }
    if(d.phase==='fall'){
      p.pose=age<.42?'eject':age<2.18?'down':'rise';
      p.actionT=age<.42?age/.42:age<2.18?1:Math.min(1,(age-2.18)/1.22);
      if(now>=d.end)retreat(p);return true;
    }
    p.a=bearing(p,player);
    if(d.phase==='hit'){
      p.pose='hit';p.actionT=Math.min(1,age/.42);
      if(now>=d.end){d.phase='square';d.start=now;d.next=now+.62;d.end=now+5}
      return true;
    }
    if(now>d.end||gap>7||!available()){retreat(p);return true}
    if(d.phase==='swing'){
      const progress=(now-d.start)/.62;p.pose='punch';p.actionT=Math.min(1,progress);
      if(!d.contact&&progress>=.48){d.contact=true;if(gap<2.05&&clear(p,player)){hurt(5);}}
      if(progress>=1){d.phase='square';d.next=now+.86}
    }else if(gap>1.64){
      delete p.pose;delete p.actionT;stepActor(p,p.a,dt,2.1);
    }else if(now>=d.next){d.phase='swing';d.start=now;d.contact=false}
    else{p.pose='block';p.actionT=.45}
    return true;
  }
  function hurt(amount){
    if(!available())return;
    damage(guard?0:amount);signal(guard?'guard':'strike');
    if(!guard)playerAction('hit',.30,player.a);
  }
  function reset(){action=null;guard=false;readyAt=0;lastHit=-10}
  return {aim,strike,hurt,playerPose,tickActor,reset,get hit(){return time()-lastHit<.23},get guarding(){return guard},
    guard(value){guard=!!value;if(guard)action=null},
    reload(){guard=false;playerAction('reload',1.05,player.a)},
    talk(p){p.duel={phase:'conversation',start:time(),end:time()+2.5}}
  };
}
