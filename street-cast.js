import {stridePhase} from './locomotion.js';
// Authored pedestrians are described by time-based functions. Keep one actor
// per person so aiming, collision, animation and rendering see the same body.
import {hotelGuests} from './beach-frontage.js';
import {saveReaction,loadReaction} from './street-life.js';
import {createWorldLifecycle} from './world-lifecycle.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createStreetCast(world,player,courier,clock,marinaBusy,valetPhase,clear,servicePeople){
  const records=new Map(),changed=new Set();
  const lifecycle=createWorldLifecycle({distance:300,grace:90});
  let cast=[],last=-10,previous={x:Infinity,z:Infinity};
  function nearby(){
    const now=clock();
    if(now-last<.040&&distance(previous,player)<1)return cast;
    last=now;previous={x:player.x,z:player.z};
    let current=courier.actors(player,now);
    if(servicePeople)current=current.concat(servicePeople());
    if(world.indoorPeopleAt)current=current.concat(world.indoorPeopleAt(now,player));
    if(world.venuePeopleAt)current=current.concat(world.venuePeopleAt(now,player));
    if(world.keyLento&&distance(world.keyLento.office,player)<210)current=current.concat(world.keyLento.peopleAt(now,marinaBusy()));
    if(world.oceanHotel)current=current.concat(world.oceanHotel.peopleAt(now,valetPhase(),player));
    if(world.hotelFrontages?.length&&Math.abs(player.z-world.spawn.z)<680&&Math.abs(player.x-world.spawn.x)<270)
      current=current.concat(hotelGuests(world.hotelFrontages,player,now));
    const seen=new Set();cast=[];
    for(const raw of current){
      const id=raw.id;if(!id||seen.has(id))continue;
      seen.add(id);let p=records.get(id);
      if(!p){p={...raw,health:100};records.set(id,p)}
      if(raw.indoorSite){p.indoorSite=raw.indoorSite;p.roomSection=raw.roomSection;p.scale=raw.scale;p.y=raw.y}
      if(!p.duel&&!p.returning)Object.assign(p,raw);
      else if(p.duel?.phase==='flee'||p.duel?.phase==='care'||p.duel?.phase==='jostle'||p.returning)p.returnGoal={x:raw.x,z:raw.z};
      cast.push(p);
    }
    for(const [id,p] of records){
      if(seen.has(id))continue;
      if(distance(p,player)<145&&(p.duel||p.returning))cast.push(p);
      else if(!changed.has(p)&&!p.duel)records.delete(id);
    }
    return cast;
  }
  function tick(dt,combat){
    for(const p of changed){
      if(distance(p,player)>225)continue;
      if(p.duel){
        const returning=p.duel.phase==='flee'||p.duel.phase==='care'||p.duel.phase==='jostle';
        if(combat.tickActor(p,dt))continue;
        if(returning)p.returning=true;
      }
      if(!p.returning){if(p.health===100)changed.delete(p);continue}
      const q=p.returnGoal;if(!q){p.returning=false;continue}
      const gap=distance(p,q);
      if(gap<.12){p.returning=false;delete p.returnGoal;continue}
      const a=Math.atan2(q.x-p.x,p.z-q.z),step=Math.min(gap,dt*1.45);
      p.walk=0;p.speed=0;p.pose='watch';
      for(const offset of [0,.6,-.6,1.23,-1.23]){
        const turn=a+offset,next={x:p.x+Math.sin(turn)*step,z:p.z-Math.cos(turn)*step};
        if(!clear(next,p))continue;
        p.x=next.x;p.z=next.z;p.a=turn;p.pose='idle';p.walk=stridePhase(p.returnStride||0,step,1.45);p.returnStride=p.walk;p.speed=1.45;break;
      }
    }
  }
  function engage(p){
    if(records.get(p.id)!==p)return;
    if(p.shopList){
      delete p.shopList;delete p.shopBag;delete p.eyeContact;
      delete p.gaitBlend;delete p.footwork;
    }
    changed.add(p);
  }
  function snapshot(){
    return [...changed].filter(p=>p.health<100||p.duel||p.returning)
      .sort((a,b)=>distance(a,player)-distance(b,player)).slice(0,128).map(p=>({
        id:p.id,indoorSite:p.indoorSite,roomSection:p.roomSection,y:p.y,scale:p.scale,x:p.x,z:p.z,a:p.a,pose:p.pose,actionT:p.actionT,role:p.role,color:p.color,officer:p.officer,
        health:p.health,incapacitated:p.health===0,blood:p.blood,name:p.name,returning:p.returning,returnGoal:p.returnGoal,
        reaction:saveReaction(p.duel,clock())
      }));
  }
  function restore(data){
    changed.clear();records.clear();lifecycle.reset();last=-10;cast=[];
    for(const r of Array.isArray(data)?data.slice(0,128):[]){
      if(!r||typeof r.id!=='string'||![r.x,r.z,r.health].every(Number.isFinite))continue;
      const p={...r,duel:loadReaction(r.reaction,clock())};delete p.reaction;
      p.health=Math.max(0,Math.min(100,p.health));p.incapacitated=p.health===0;
      if(p.incapacitated&&!p.duel)p.duel={phase:'fall',start:clock()-1,end:0};
      changed.add(p);records.set(p.id,p);
    }
  }
  function prune(offscreen){
    for(const [id,p] of records)if(lifecycle.retire(p,player,clock(),offscreen)){
      changed.delete(p);records.delete(id);
    }
  }
  return {nearby,tick,engage,snapshot,restore,prune,unavailable:id=>{const p=records.get(id);return !!(p?.duel||p?.incapacitated||p?.returning)}};
}
