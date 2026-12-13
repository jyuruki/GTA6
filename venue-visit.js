import {progressKeys,openProgressStorage} from './save-slots.js';
import {campusPlacement,campusPassage} from './world-campus.js';
import {campusWalk} from './walkable-world.js';
import {measurePassage} from './campus-passage.js';
import {geometry,atlas,stateFor,nearest,roomStyle} from './interior.js';
import {createMarketVisit} from './market-visit.js';
import {basketFloor,turnClear} from './basket-path.js';
import {restoreWalkPosition,routeToNode} from './venue-routes.js';
import {loadCampus} from './venue-campus.js';
import {viaSection,walkingPace,joggingPace} from './campus-network.js';
import {planMarkup,bindCampusPlan} from './campus-plan.js';
const layoutVersion=2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Floor-plan previews use the same walls, stops and passages without allocating a second wing of textures.
const planAtlas=(width,height)=>({width,height,getContext:()=>null});

// Passage starts were stored in absolute world coordinates. Only replay them
// against the survey that created them; older layouts can still restore a
// clear room-local position or a public gate in the visitor's original hall.
export function restoreVenuePosition(venue,place,scene,walk,saved){
  const finitePoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
  const locate=local=>walk.where(place.toWorld(local),place);
  if(saved?.section===place.id){
    const current=saved.layoutVersion===layoutVersion;
    if(current&&saved.connector&&finitePoint(saved)){
      const at=locate(saved),link=at?.link;
      if(link&&((link.a===place.id&&link.b===saved.connector.to)||(link.b===place.id&&link.a===saved.connector.to)))return at;
    }
    const pass=current&&saved.passage;
    if(pass&&Number.isFinite(pass.s)&&pass.s>=0&&Number.isFinite(pass.heading)){
      const gate=scene.gates?.find(g=>g.to===pass.to),back=campusPlacement(venue,pass.to)?.gates.get(place.id);
      if(gate&&back){
        const door=place.toWorld(gate),start=pass.start??door;
        // The previous interaction could begin up to 2.12m from its gate.
        if(finitePoint(start)&&Number.isFinite(start.y)&&dist(start,door)<=2.2&&Math.abs(start.y-door.y)<.1){
          const route=measurePassage([start,...campusPassage(venue,place.id,gate,pass.to,back)]);
          if(pass.s<=route.length+.001){
            const at=walk.where({...route.at(pass.s),a:pass.heading},place);
            if(at)return at;
          }
        }
      }
    }
    const local=restoreWalkPosition(scene,saved);
    if(local){const at=locate({...local,a:Number.isFinite(saved.a)?saved.a:0});if(at)return at}
  }
  for(const start of [scene.spawn,...(scene.gates||[])]){
    if(finitePoint(start)){const at=locate(start);if(at?.place===place)return at}
  }
  return null;
}

export async function openVenue(venue,game,onExit,audio,resume=null,bridge=null){
  const storage=openProgressStorage();
  function read(key){try{return JSON.parse(storage.getItem(key))}catch{return null}}
  function write(key,value){try{storage.setItem(key,JSON.stringify(value))}catch{}}
  const campus=bridge?.building.campus||await loadCampus(venue),byId=new Map(campus.sections.map(s=>[s.id,s]));
  const root=document.createElement('section'),tourKey=progressKeys.tour(venue.id);
  const savedTour=read(tourKey),validTour=savedTour?.layoutVersion===layoutVersion&&Number.isInteger(savedTour.i)&&savedTour.i>=0&&savedTour.i<=campus.sections.length;
  let tour=validTour?{i:savedTour.i,j:Number.isFinite(savedTour.j)?Math.max(0,Math.floor(savedTour.j)):0,metres:Number.isFinite(savedTour.metres)?Math.max(0,savedTour.metres):0,started:true,done:!!savedTour.done,active:false}:{i:0,j:0,metres:0,started:false,active:false,done:false};
  root.className='ld-room publicVenue world-visit';root.dataset.venue=venue.id;root.hidden=true;
  root.setAttribute('aria-label',venue.name);
  root.innerHTML='<style>'+roomStyle+'</style>'+planMarkup;
  let alive=true,simTime=0,saveAt=8,trail=null,next=0,target=null,near=null,arcade=null,loadingArcade=false,nextSound=1.4,soundIndex=0;
  let placement,connector=null,section,scene,p,trip=null,noProgress=0,pending=false;
  const current=()=>({scene,section,player:p});
  const stopKey=(id,n)=>id==='entry'?n.label:id+'/'+(n.zone||'')+'/'+n.label;
  const visited=(id,n)=>!n.to&&game.city.record.stops.includes(venue.id+'/'+stopKey(id,n));
  function sync(persist=false){
    if(!p||!placement)return;
    const record={id:venue.id,layoutVersion,section:section.id,floor:placement.floor,x:p.x,z:p.z,a:p.a,pitch:p.pitch};
    const pose=placement.toWorld(p);
    record.step=p.step;record.walking=p.walking;record.speed=p.speed||0;record.facing=placement.a+(p.facing??p.a);
    if(connector)record.connector={to:connector.a===section.id?connector.b:connector.a};
    if(bridge){if(persist)bridge.enter(pose,record);else bridge.sync(pose,record)}
    if(persist)write(progressKeys.publicRoom,record);
  }
  function save(){
    if(!alive||!p)return;
    sync(true);
    if(tour.started)write(tourKey,{layoutVersion,i:tour.i,j:tour.j,metres:tour.metres,done:tour.done});
  }
  const notice=bridge.notice;
  function dropTrail(){trail=target=null;next=noProgress=0;if(scene)scene.marker=null}
  function takeOver(){dropTrail();trip=null;tour.active=false;pending=false}
  const scenes=new Map();
  function buildSection(id){
    if(!scenes.has(id)){
      const room=bridge?.building.section(id).scene||byId.get(id).build(geometry(false,false,true),atlas,venue);
      scenes.set(id,room);
    }
    return scenes.get(id);
  }
  let loaded;
  function shoppingFloor(){
    if(venue.type!=='grocery')return;
    const items=game.city.kitchen.data.orders[venue.id]?.items;
    loaded=items&&Object.keys(items).length?basketFloor(scene):null;
    if(p&&loaded){
      const {x,z}=turnClear(loaded,p);p.x=x;p.z=z;
    }
  }
  const walk=campusWalk(venue,id=>loaded||buildSection(id));
  function showSection(place){
    section=byId.get(place.id);placement=place;scene=buildSection(place.id);
    root.dataset.section=place.id;near=null;
  }
  function begin(snapshot){
    showSection(campusPlacement(venue,byId.has(snapshot?.section)?snapshot.section:campus.sections[0].id));
    let at;
    shoppingFloor();
    if(snapshot){
      if(loaded&&Number.isFinite(snapshot.x)&&Number.isFinite(snapshot.z))snapshot=turnClear(loaded,snapshot);
      at=restoreVenuePosition(venue,placement,scene,walk,snapshot);
    }
    else{
      const feet={...game.player,a:bridge?.arrival?.a??game.player.a};
      at=walk.where(feet,placement);
    }
    if(!at){
      showSection(venue.footprints[0]);
      at={place:placement,local:venue.entryLocal};
    }
    if(at.place!==placement)showSection(at.place);
    p=stateFor(scene);
    Object.assign(p,{x:at.local.x,z:at.local.z,a:Number.isFinite(at.local.a)?at.local.a:0,
      pitch:Number.isFinite(snapshot?.pitch)?snapshot.pitch:bridge?.arrival?.pitch||0,
      step:Number.isFinite(snapshot?.step)?snapshot.step:0});
    if(Number.isFinite(snapshot?.facing))p.facing=snapshot.facing-placement.a;
    connector=at.link||null;
    save();
  }
  function cross(gate){
    const dest=campusPlacement(venue,gate.to),back=dest?.gates.get(section.id);
    if(!back)return;
    const q=placement.toLocal(dest.toWorld(back));
    target={kind:'connector',node:gate};trail=[{x:q.x,z:q.z}];next=noProgress=0;
  }
  function preview(id){
    if(scenes.has(id))return scenes.get(id);
    const other=byId.get(id).build(geometry(false),planAtlas,venue);
    const {bounds,obstacles,nodes,gates,walkPaths}=other;return {bounds,obstacles,nodes,gates,walkPaths};
  }
  function setTarget(n,kind){
    if(!n)return false;
    shoppingFloor();
    const path=routeToNode(loaded||scene,p,loaded?turnClear(loaded,n):n);
    if(path===null)return false;
    target={node:n,kind};scene.marker={...n,y:n.y??1.25};trail=path;next=0;noProgress=0;return true;
  }
  function guide(){
    pending=false;
    if(tour.active&&tour.i>=campus.sections.length){tour.done=true;tour.active=false;save();notice('Full walking tour complete.',8);return}
    const to=tour.active?campus.sections[tour.i].id:trip?.id;
    if(!to)return;
    if(connector){
      const other=section.id===connector.a?connector.b:connector.a;
      if(viaSection(campus,section.id,to)===other){cross({to:other});return}
      target={kind:'connector',node:{label:section.name}};trail=[placement.gates.get(other)];next=noProgress=0;return;
    }
    let ok=false;
    if(to!==section.id){
      const via=viaSection(campus,section.id,to);
      ok=setTarget(scene.gates?.find(g=>g.to===via),'cross');
    }else if(trip?.exit){
      ok=setTarget({...venue.entryLocal,label:'Street entrance'},'outside');
    }else if(tour.active){
      const points=scene.tour||scene.nodes;
      if(tour.j>=points.length){tour.i++;tour.j=0;save();pending=true;return}
      ok=setTarget(points[tour.j],'tour');
    }else if(trip.n){
      const goal=trip.n,n=goal.to?scene.gates?.find(v=>v.to===goal.to):scene.nodes.find(v=>v.x===goal.x&&v.z===goal.z&&v.label===goal.label);
      ok=setTarget(n,n?.to?'gate':'stop');
    }else{trip=null;return}
    if(!ok){takeOver();notice('The route is unavailable from here. Choose another passage on the floor plan.')}
  }
  function finishLeg(){
    const {node:n,kind}=target;dropTrail();
    if(kind==='gate'||kind==='cross'){
      if(kind==='gate')trip=null;
      cross(n);return;
    }
    if(kind==='connector'){pending=!!trip||tour.active;return}
    if(kind==='outside'){close();return}
    const face=n.focus||n;if(dist(p,face)>.08){p.a=Math.atan2(face.x-p.x,p.z-face.z);bridge.look(placement.a+p.a,p.pitch)}
    if(kind==='tour'){tour.j++;save();pending=true}else trip=null;
  }
  const plan=bindCampusPlan(root,{campus,venue,current,visited,preview,tour:()=>tour,pauseWalk(){root.hidden=false;bridge.openPanel('floorplan')},resumeWalk(){},onClose(){root.hidden=true;bridge.closePanel()},
    worldMap(){plan.close();bridge.map()},
    navigate(id,n=null){takeOver();trip={id,n};guide()},
    toggleTour(){
      const was=tour.active;takeOver();
      if(was){save();notice('Walking tour paused. Resume it from the floor plan.');return}
      if(tour.done)tour={i:0,j:0,metres:0,done:false};
      tour.active=tour.started=true;guide();save();
    }
  });
  function flightGuide(id,action){
    if(!alive||venue.type!=='airport'||!byId.has(id))return;
    const n=preview(id).nodes.find(v=>v.action===action);
    if(!n)return;
    takeOver();trip={id,n};guide();
  }
  function walkOutside(){
    if(section.id==='entry'&&!connector&&dist(p,venue.entryLocal)<.025){close();return}
    takeOver();trip={id:'entry',exit:true};
    guide();notice('Following signs to the street. Use the walking pad to take over.');
  }
  function close(detaching=false,persist=true){
    if(!alive)return;if(persist)save();alive=false;arcade?.();plan.destroy();
    window.removeEventListener('resize',plan.paint);
    window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onHide);
    try{storage.removeItem(progressKeys.publicRoom)}catch{}
    // Retain the lateral position and heading at the exit. The exterior and
    // interior share the threshold; no trip back to the parked car is implied.
    const at=placement.toWorld(p);scene.marker=null;
    root.remove();if(!detaching){bridge?.leave(at);onExit()}
  }
  async function interact(){
    if(!alive||plan.visible||arcade||loadingArcade||!near)return;
    const n=near;takeOver();
    if(n.to){cross(n);return}
    game.city.stop(venue.id,stopKey(section.id,n));
    if(n.department&&bridge.openMarket){
      const walkToDepartment=id=>{
        const next=scene.nodes.find(v=>v.department===id);
        if(!next)return;
        takeOver();trip={id:section.id,n:next};guide();
      };
      bridge.openMarket(venue,n,walkToDepartment);return;
    }
    // Select the reply before the service advances the boarding pass.
    if(venue.type==='airport')game.airline?.address(n,scene);
    if(venue.type==='airport'&&bridge.openFlights&&
       ['airport-checkin','airport-bag','airport-screen','airport-gate-B8','airport-board'].includes(n.action)){
      const message=n.action==='airport-board'?'':game.city.use(n.action,venue);
      bridge.openFlights(message);return;
    }
    if(n.action==='gun-counter'){bridge.openGunCounter();return}
    if(n.action==='arcade'){
      loadingArcade=true;root.hidden=false;bridge.openPanel('arcade');
      try{
        const {openMallArcade}=await import('./mall-arcade.js');if(!alive)return;
        arcade=openMallArcade(root,score=>{arcade=null;root.hidden=true;bridge.closePanel();if(Number.isFinite(score)){const best=game.city.arcade(score);notice('Arcade score '+score+'/5 · Personal best '+best+'/5.')}bridge.focus()});
      }catch{root.hidden=true;bridge.closePanel();notice('The cabinet could not start. Try it again.')}finally{loadingArcade=false}
      return;
    }
    if(n.focus){p.a=Math.atan2(n.focus.x-p.x,p.z-n.focus.z);if(Number.isFinite(n.focus.y))p.pitch=Math.max(-.45,Math.min(.5,Math.atan2(n.focus.y-1.59,Math.max(1,dist(p,n.focus)))))}
    if(n.focus)bridge.look(placement.a+p.a,p.pitch);
    scene.present?.(n,bridge?.time()??simTime);audio?.venueSound?.(venue.type,'use');
    notice((n.action?game.city.use(n.action,venue):'')||n.message||n.label,7);
  }
  function update(dt,input){
      if(!alive||plan.visible||arcade||loadingArcade)return;
      const live=placement.toLocal(bridge.body());p.x=live.x;p.z=live.z;
      shoppingFloor();
      const manual=Math.hypot(input.moveX,input.moveY)>.05;
      if(manual&&(trail||pending||tour.active||trip))takeOver();
      p.a=wrap(input.viewAngle-placement.a);p.pitch=input.pitch;
      if(pending)guide();
      simTime+=dt;if(simTime>nextSound){audio?.venueSound?.(venue.type,soundIndex++);nextSound=simTime+3.8+Math.random()*2.6}
      const speed=trail?(input.sprint?joggingPace:walkingPace):(input.sprint?8:input.stroll?1.52:5.7);
      let dx=0,dz=0;
      if(trail&&target){
        const q=trail[next];
        if(!q){finishLeg();if(!alive)return;}
        else{
          const d=dist(p,q),m=Math.min(d,dt*speed);
          if(d<.025)next++;
          else{dx=(q.x-p.x)*m/d;dz=(q.z-p.z)*m/d;p.a+=wrap(Math.atan2(dx,-dz)-p.a)*Math.min(1,dt*7);bridge.look(placement.a+p.a,p.pitch)}
        }
      }else{
        const f=input.moveY,s=input.moveX,v=dt*speed/Math.max(1,Math.hypot(f,s));
        dx=(Math.sin(p.a)*f+Math.cos(p.a)*s)*v;dz=(-Math.cos(p.a)*f+Math.sin(p.a)*s)*v;
      }
      // Guided routes follow a measured ground speed. Manual movement is relative to the floor.
      const floor=trail?null:scene.floorMotion?.(p.x,p.z);
      const start=placement.toWorld(p),step=walk.advance(placement,p,dx+(floor?.x||0)*dt,dz+(floor?.z||0)*dt);
      if(step.place!==placement){
        if(target?.kind==='connector')dropTrail();
        showSection(step.place);pending=!!trip||tour.active;
      }
      p.x=step.local.x;p.z=step.local.z;connector=step.link||null;
      if(connector)root.dataset.passage=connector.a===section.id?connector.b:connector.a;
      else delete root.dataset.passage;
      const feet=placement.toWorld(p),moved=dist(feet,start);
      const walked=floor&&moved>.001?Math.hypot(dx,dz):moved;
      p.walking=walked>.001;p.speed=p.walking&&dt?walked/dt:0;
      if(p.walking){
        p.step+=walked*1.55;p.facing=floor?Math.atan2(dx,-dz):Math.atan2(feet.x-start.x,start.z-feet.z)-placement.a;
        if(tour.active)tour.metres+=moved;
      }
      if(section.id==='entry'&&!trail&&dz>0&&Math.abs(p.x-venue.entryLocal.x)<(venue.entryLocal.width||2.1)*.47&&p.z+dz>=venue.entryLocal.z-.001){
        p.z=venue.entryLocal.z;
        close();return
      }
      sync();
      if(trail&&Math.hypot(dx,dz)>.01){noProgress=p.walking?0:noProgress+dt;if(noProgress>1){takeOver();notice('Path obstructed. Choose another approach.')}}
      const service=nearest(scene,p),gates=scene.gates||[];
      const gate=gates.reduce((best,g)=>dist(g,p)<2.12&&(!best||dist(g,p)<dist(best,p))?g:best,null);
      near=gate&&(!service||dist(p,gate)<dist(p,service))?gate:service;
      market?.update(p);
      if(simTime>=saveAt){save();saveAt=simTime+8}
  }
  function actionLabel(){
    if(!near)return '';
    if(near.to)return 'Walk to '+byId.get(near.to).name;
    if(near.department)return near.department==='register'?'Check out · $'+game.city.kitchen.basket(venue.id).total:near.label;
    const price=near.action?game.city.price(near.action,venue):0;
    return near.label+(price?' · $'+price:'');
  }
  const remembered=resume?.id===venue.id?resume:null;
  begin(remembered);
  const market=venue.type==='grocery'?createMarketVisit(venue.id,scene,game,notice):null;
  function onHide(){if(document.hidden)save()}
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',onHide);
  window.addEventListener('resize',plan.paint);
  document.getElementById('app').append(root);game.city.visit(venue.id);
  return {update,interact,flightGuide,walkOutside,openPlan:plan.open,interrupt:takeOver,detach:(persist=true)=>close(true,persist),
    get alternate(){return market?.label},useAlternate(){takeOver();market?.talk()},
    get call(){return market?.call},paid(bill){market?.paid(bill)},shopper(person){market?.outfit(person)},
    get action(){return actionLabel()},get description(){return target?.node?.label||section.name},
    closePanel(){if(plan.visible)plan.close();if(arcade)arcade();root.hidden=true}};
}
