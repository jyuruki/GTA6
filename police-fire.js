// A short pose telegraphs each incoming shot. The marker is committed before
// contact, so moving out of it or breaking sight during the animation matters.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=p=>({x:p.x,z:p.z});
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const phases=['move','aim','fire','cover'];
function offset(p,angle,distance){return {x:p.x+Math.sin(angle)*distance,z:p.z-Math.cos(angle)*distance}}
function seed(id){let n=0;for(const c of id)n=(n*31+c.charCodeAt(0))>>>0;return n}
export function restoreFire(saved){
  if(!saved||!phases.includes(saved.phase))return null;
  const location=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)?point(p):null;
  const mark=location(saved.mark);
  return {phase:saved.phase==='aim'&&!mark?'move':saved.phase,age:Math.min(10,Math.max(0,saved.age||0)),shots:Math.max(0,saved.shots|0),
    mark,spot:location(saved.spot)};
}
export function tickPoliceFire(f,dt,{stars,player,vehicle,fireLine,coverLine=fireLine,shoot},walk,clear){
  const p=f.actor,key=seed(f.id),side=key%2?1:-1;
  const fire=f.fire||={phase:'move',age:0,shots:0,mark:null,spot:null};
  const change=(phase,spot=null)=>{
    fire.phase=phase;fire.age=0;fire.spot=spot;f.path=null;f.goal=null;f.navTime=0;
  };
  const face=()=>{p.a=heading(p,player);p.speed=p.walk=0;};
  const open=q=>clear(q)&&fireLine(q,player,vehicle);
  // Use a few distinct nearby marks so responders do not all stand on top
  // of one another. When their own cruiser is handy it can serve as a screen.
  function newMark(behind){
    const v=f.car;
    if(v&&gap(v,p)<10&&gap(v,player)<30){
      const away=heading(player,v);
      const midway=offset(v,away,behind?3.9:1.35);
      for(const direction of [side,-side]){
        const q=offset(midway,away+direction*Math.PI/2,behind?1.0:4.4);
        if((behind?clear(q)&&!coverLine(q,player,vehicle):open(q))&&gap(q,p)>.65)return q;
      }
    }
    if(behind){
      // Probe nearby corners, pillars and walls as well as the assigned cruiser.
      // Only sample when choosing cover, not on every animation frame.
      const away=heading(player,p);
      for(const radius of [2.5,4.5,6])for(const angle of [side*.8,-side*.8,side*1.5,-side*1.5,0]){
        const q=offset(p,away+angle,radius);
        if(clear(q)&&!coverLine(q,player,vehicle))return q;
      }
      return null;
    }
    const a=heading(player,p),range=Math.min(20,Math.max(7,gap(player,p)));
    for(const angle of [side*.32,-side*.43,side*.68,0]){
      const q=offset(player,a+angle,range);
      if(gap(q,p)>.8&&open(q))return q;
    }
    return null;
  }
  const d=gap(p,player);fire.age+=dt;
  if(d>31){
    if(fire.phase!=='move'||fire.spot)change('move');
    p.pose='idle';walk(f,player,dt,4.15,18);return;
  }
  if(fire.phase==='cover'){
    const arrived=fire.spot&&walk(f,fire.spot,dt,3.6,.35);
    p.pose=arrived?'block':'idle';
    if(arrived){p.a=heading(p,player);p.actionT=.46}
    if(fire.age>1.7){change('move',newMark(false))}
    return;
  }
  if(fire.phase==='fire'){
    face();p.pose='fire';p.actionT=Math.min(1,fire.age/.27);
    if(fire.age>=.32){
      const cover=fire.shots%2===1&&newMark(true);
      change(cover?'cover':'move',cover||newMark(false));
    }
    return;
  }
  if(fire.phase==='move'){
    if(fire.spot){
      const arrived=walk(f,fire.spot,dt,3.2,.35);p.pose='idle';
      if(!arrived&&fire.age<1.65)return;
    }
    fire.nextLook=(fire.nextLook||0)-dt;
    if(fire.nextLook<=0){fire.nextLook=.24;fire.open=fireLine(p,player,vehicle)}
    if(!fire.open){
      if(fire.age>.84){
        const next=newMark(false);if(next)change('move',next);else fire.age=0;
      }
      if(!fire.spot){p.pose='idle';walk(f,player,dt,2.8,2)}
      return;
    }
    change('aim');fire.mark=point(player);
  }
  face();p.pose='aim';p.actionT=Math.min(1,fire.age/.65);
  p.aimPitch=Math.atan2(vehicle?-.24:-.08,Math.max(1,d));
  const tell=(fire.shots===0?1.3:.78)+(key%6)*.10;
  if(fire.age<tell)return;
  if(!fireLine(p,player,vehicle)){change('move',newMark(false));return}
  const nextShot=fire.shots+1;
  const opening=nextShot===1?[side,-side].map(direction=>offset(fire.mark,heading(p,player)+direction*Math.PI/2,1.2)):[];
  const end=[...opening,fire.mark].find(mark=>fireLine(p,mark,vehicle));
  if(!end){change('move',newMark(false));return}
  fire.shots++;
  // The opening shot misses; later shots hit only inside the committed mark.
  const hit=fire.shots>1&&gap(player,fire.mark)<(vehicle?1.65:.82);
  const damage=hit?(vehicle?3:4)+Math.max(0,stars-2):0;
  p.pose='fire';p.actionT=0;
  shoot?.(p,damage,end);change('fire');
}

// A short section of the outgoing round is visible while it crosses the scene.
// Two intersecting tapered faces keep the streak legible from different angles.
export function visitPoliceRound(p,heightAt,triangle){
  const dx=p.endX-p.x,dz=p.endZ-p.z,len=Math.hypot(dx,dz)||1;
  const y=heightAt(p.x,p.z)+p.y,dy=heightAt(p.endX,p.endZ)+p.endY-y;
  const front=Math.min(1,Math.max(.16,1-p.life/.15+.16)),back=Math.max(0,front-Math.min(.40,4/len));
  const at=t=>[p.x+t*dx,y+t*dy,p.z+t*dz];
  const tip=at(front),tail=at(back),w=.025,rx=-dz/len*w,rz=dx/len*w;
  const a=[tail[0]+rx,tail[1],tail[2]+rz],b=[tail[0]-rx,tail[1],tail[2]-rz];
  const c=[tail[0],tail[1]+w,tail[2]],d=[tail[0],tail[1]-w,tail[2]];
  triangle(tip,a,b,'#ffcc81',4);triangle(tip,b,a,'#ffcc81',4);
  triangle(tip,c,d,'#fff2c8',4);triangle(tip,d,c,'#fff2c8',4);
}
