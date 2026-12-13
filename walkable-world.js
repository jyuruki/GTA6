import {geometry,atlas,buildLegacyScene} from './interior.js';
import {legacyPlacement} from './legacy-sites.js';
import {loadCampus} from './venue-campus.js';
import {openFloor} from './venue-routes.js';
import {attendVisitor} from './desk-work.js';
import {roomSightLimit} from './room-sight.js';

const legacyKinds=['hotel','marina','apartment','club'];
const lift=.14;

export function worldSection(scene,place){
  const base=place.toWorld({x:0,z:0});
  return {scene,place,x:base.x,y:base.y+lift,z:base.z,c:Math.cos(base.a),s:Math.sin(base.a),lastAnimation:-Infinity};
}
function distanceToSection(place,world){
  const p=place.toLocal(world),[l,r,n,s]=place.bounds;
  return Math.hypot(Math.max(0,l-p.x,p.x-r),Math.max(0,n-p.z,p.z-s));
}
// Room art is streamed at its surveyed street address. The controller and both
// street renderers share precisely the same scene, actor rigs and furnishings.
export function createWalkableWorld(world){
  const sites=(world.venues||[]).map(kind=>({kind,places:kind.footprints}));
  for(const kind of legacyKinds){
    const place=legacyPlacement(world,kind);
    if(place){const {x,z}=place.entryLocal;place.bounds=[x-15,x+15,z-25,z+1];sites.push({kind,places:[place]})}
  }
  world.indoorPeopleAt=(time,player)=>{
    const result=[];
    for(const site of sites){
      if(!site.loaded)continue;
      for(const {scene,place} of site.loaded.sections.values()){
        if(!scene.liveActors?.length||distanceToSection(place,player)>55)continue;
        const venue=site.kind.id||site.kind,section=place.id||'entry';
        for(const actor of scene.liveActors){
          const at=actor.route?.(time)||actor,pose=place.toWorld({x:at.x,z:at.z,a:at.a??actor.a,y:actor.y});
          if(Math.hypot(player.x-pose.x,player.z-pose.z)>65)continue;
          result.push({id:venue+'/'+section+'/'+actor.id,company:actor.company,role:actor.role,color:actor.color,
            pose:at.pose||actor.pose,actionT:at.actionT,officer:actor.officer,indoorSite:venue,
            groundY:pose.y+lift-(actor.y||0),roomSection:section,scale:actor.scale,
            x:pose.x,z:pose.z,y:pose.y+lift-(world.heightAt?.(pose.x,pose.z)||0),a:pose.a,
            walk:at.walk||0,speed:at.speed??(at.walk?1.25:0),...at.activity});
          if(actor.pose==='counter'||actor.role==='cashier'||actor.role==='deli')attendVisitor(result.at(-1),player);
        }
      }
    }
    return result;
  };
  world.streamedRoom=record=>sites.find(s=>(s.kind.id||s.kind)===record?.id)?.loaded?.sections.get(record.section||'entry');
  world.roomRayFraction=(a,b)=>{
    let t=1;
    for(const site of sites)if(site.loaded)for(const room of site.loaded.sections.values())
      t=Math.min(t,roomSightLimit(room,a,b,a.y,b.y,true));
    return t;
  };
  world.roomLineClear=(a,b,head,body)=>{
    for(const site of sites){
      if(!site.loaded)continue;
      for(const room of site.loaded.sections.values())if(roomSightLimit(room,a,b,head,body)<1)return false;
    }
    return true;
  };
  world.clipRoomCamera=(player,height,eye)=>{
    let keep=1;
    for(const site of sites){
      if(!site.loaded)continue;
      for(const room of site.loaded.sections.values())keep=Math.min(keep,roomSightLimit(room,player,eye,height,eye.y,true));
    }
    if(keep>=1)return;
    const dx=eye.x-player.x,dy=eye.y-height,dz=eye.z-player.z;
    keep=Math.max(.025,keep-.26/(Math.hypot(dx,dy,dz)||1));
    eye.x=player.x+dx*keep;eye.z=player.z+dz*keep;eye.y=height+dy*keep;
  };
  world.roomWalkable=(q,actor)=>{
    for(const site of sites){
      if(!site.loaded)continue;
      for(const {place,scene} of site.loaded.sections.values()){
        const p=place.toLocal(q),[l,r,n,s]=scene.bounds;
        if(p.x>=l&&p.x<=r&&p.z>=n&&p.z<=s&&!openFloor(scene,p.x,p.z))return false;
      }
    }
    // Street and indoor residents use the same doors and low obstacles.
    // The street collision system independently handles exterior walls.
    return true;
  };
  function load(site,game){
    if(site.job)return site.job;
    site.job=(async()=>{
      const campus=typeof site.kind==='object'?await loadCampus(site.kind):null;
      const sections=new Map();
      function section(id){
        const current=sections.get(id),returning=site.kind==='marina'&&game.marinaPhase===5;
        if(current&&current.returning===returning)return current;
        const place=campus?site.kind.sectionsById.get(id):site.places[0];
        const scene=campus?campus.sections.find(s=>s.id===id).build(geometry(false,true),atlas,site.kind):
          buildLegacyScene(site.kind,{live:true,day:game.day,phase:site.kind==='hotel'?game.valetPhase:game.marinaPhase});
        if(!campus)place.bounds=scene.bounds;
        const result=worldSection(scene,place);result.returning=returning;result.site=site.kind;
        sections.set(id,result);return result;
      }
      return site.loaded={campus,sections,section};
    })();
    site.job.catch(error=>{site.job=null;site.retryAt=performance.now()+8000;console.warn('Could not stream a walkable building',error)});
    return site.job;
  }
  return {
    async open(kind,game){
      const site=sites.find(s=>s.kind===kind);
      if(!site)throw new Error('Unknown building');
      return load(site,game);
    },
    visible(game,time){
      const result=[];
      for(const site of sites){
        const p=game.player;
        // A campus can extend hundreds of metres beyond its front door. Stream
        // against its real floorplates so the far zoo wing never vanishes inside.
        const distances=site.places.map(place=>distanceToSection(place,p));
        if(Math.min(...distances)>220){
          site.loaded=site.job=null;continue;
        }
        for(const [index,place] of site.places.entries()){
          const d=distances[index],id=place.id||'entry';
          const cached=site.loaded?.sections.get(id);
          const radius=site.kind.type==='zoo'?95:site.kind.type==='aquarium'?65:31;
          // Retain art beyond the activation boundary; repeated movement around
          // a doorway cannot churn its meshes and texture atlases every frame.
          if(d>170){site.loaded?.sections.delete(id);continue;}
          if(d>radius+(cached?28:0))continue;
          if(!site.loaded){if(!(performance.now()<site.retryAt))load(site,game);continue}
          if(time<place.artRetryAt)continue;
          try{
            const section=site.loaded.section(place.id||'entry');
            if(time-section.lastAnimation>=1/(d>15?8:20)){
              section.scene.animate?.(time,place.toLocal(p),game);section.lastAnimation=time;
            }
            result.push(section);
          }catch(error){
            place.artRetryAt=time+8;console.warn('Could not prepare nearby room art',error);
          }
        }
      }
      return result;
    }
  };
}

// The walker's working axes stay parallel across the campus. On a boundary
// only the coordinates used to look up fixtures and labels change.
export function campusWalk(venue,sectionFor){
  function insideLink(world,link){
    const [a,b]=link.points,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    const x=world.x-a.x,z=world.z-a.z,along=(x*dx+z*dz)/len;
    return along>=-.03&&along<=len+.03&&Math.abs(x*dz-z*dx)<1.55*len;
  }
  function where(world,place){
    const candidates=[place,...venue.footprints.filter(p=>p!==place)];
    for(const next of candidates){
      if(distanceToSection(next,world)>1e-7)continue;
      const local=next.toLocal(world);
      let scene;
      try{scene=sectionFor(next.id)}catch{return null}
      if(openFloor(scene,local.x,local.z))return {place:next,local};
      return null;
    }
    const link=venue.links.find(l=>insideLink(world,l));
    return link?{place,local:place.toLocal(world),link}:null;
  }
  function advance(place,p,dx,dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
    let x=p.x,z=p.z;
    for(let i=0;i<steps;i++){
      const u=x+dx/steps,v=z+dz/steps;
      if(where(place.toWorld({x:u,z}),place))x=u;
      if(where(place.toWorld({x,z:v}),place))z=v;
    }
    const result=where(place.toWorld({x,z}),place);
    return result||{place,local:{x:p.x,z:p.z}};
  }
  return {where,advance};
}
