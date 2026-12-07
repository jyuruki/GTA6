import {campusPlacement,campusPassage} from './world-campus.js';
import {campusWalk} from './walkable-world.js';
import {measurePassage} from './campus-passage.js';
import {verticalLook,horizontalLook} from './look-controls.js';
import {geometry,atlas,stateFor,nearest,roomStyle} from './interior.js';
import {restoreWalkPosition,routeToNode} from './venue-routes.js';
import {loadCampus} from './venue-campus.js';
import {viaSection,walkingPace,joggingPace} from './campus-network.js';
import {planMarkup,bindCampusPlan} from './campus-plan.js';
const layoutVersion=2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Floor-plan previews use the same walls, stops and passages without allocating a second wing of textures.
const planAtlas=(width,height)=>({width,height,getContext:()=>null});
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}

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
  const campus=bridge?.building.campus||await loadCampus(venue),byId=new Map(campus.sections.map(s=>[s.id,s]));
  const held=new Set(),root=document.createElement('section'),tourKey='ld-campus-tour-'+venue.id;
  const savedTour=read(tourKey),validTour=savedTour?.layoutVersion===layoutVersion&&Number.isInteger(savedTour.i)&&savedTour.i>=0&&savedTour.i<=campus.sections.length;
  let tour=validTour?{i:savedTour.i,j:Number.isFinite(savedTour.j)?Math.max(0,Math.floor(savedTour.j)):0,metres:Number.isFinite(savedTour.metres)?Math.max(0,savedTour.metres):0,started:true,done:!!savedTour.done,active:false}:{i:0,j:0,metres:0,started:false,active:false,done:false};
  root.className='ld-room publicVenue world-visit';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',venue.name);
  root.innerHTML='<style>'+roomStyle+'</style><div class="venueWorld look-surface" aria-label="Look around"></div><div class="room-top"><div class="room-title"><small></small><b></b><span></span></div><div class="venueTools"><button class="room-exit switch-lead">Switch</button><button class="room-exit floorOpen">Floor plan</button><button class="room-exit outside">Exit</button></div></div><div class="room-pad" aria-label="Walk" role="application"><i></i></div><button class="pace" aria-pressed="false">Jog</button><div class="room-hint">Move with the pad · Drag to look</div><button class="room-use" hidden></button><p class="room-msg" role="status" hidden></p>'+planMarkup;
  const el=s=>root.querySelector(s),canvas=el('.venueWorld'),subtitle=el('.room-title span'),pad=el('.room-pad'),knob=el('.room-pad i'),use=el('.room-use'),msg=el('.room-msg'),pace=el('.pace');
  el('.room-title b').textContent=venue.name;
  let alive=true,frameId,stamp=0,simTime=0,saveAt=0,msgUntil=0,padId=null,look=null,joyX=0,joyY=0,trail=null,next=0,target=null,near=null,arcade=null,loadingArcade=false,nextSound=1.4,soundIndex=0;
  let placement,connector=null,section,scene,p,trip=null,jog=false,noProgress=0,pending=false;
  const current=()=>({scene,section,player:p});
  const stopKey=(id,n)=>id==='entry'?n.label:id+'/'+(n.zone||'')+'/'+n.label;
  const visited=(id,n)=>!n.to&&game.city.record.stops.includes(venue.id+'/'+stopKey(id,n));
  function sync(persist=false){
    if(!p||!placement)return;
    const record={id:venue.id,layoutVersion,section:section.id,floor:placement.floor,x:p.x,z:p.z,a:p.a,pitch:p.pitch};
    const pose=placement.toWorld(p);
    record.step=p.step;record.walking=p.walking;record.facing=placement.a+(p.facing??p.a);
    if(connector)record.connector={to:connector.a===section.id?connector.b:connector.a};
    if(bridge){if(persist)bridge.enter(pose,record);else bridge.sync(pose,record)}
    if(persist)write('ld-public-room',record);
  }
  function save(){
    if(!alive||!p)return;
    sync(true);
    if(tour.started)write(tourKey,{layoutVersion,i:tour.i,j:tour.j,metres:tour.metres,done:tour.done});
  }
  function notice(s,seconds=5){msg.hidden=false;msg.textContent=s;msgUntil=performance.now()+seconds*1000}
  function clear(){held.clear();joyX=joyY=0;look=null;padId=null;knob.style.transform=''}
  function dropTrail(){trail=target=null;next=noProgress=0;if(scene)scene.marker=null}
  function takeOver(){bridge?.arrival?.input.clear();dropTrail();trip=null;tour.active=false;pending=false}
  const scenes=new Map();
  function buildSection(id){
    if(!scenes.has(id)){
      const room=bridge?.building.section(id).scene||byId.get(id).build(geometry(false),atlas,venue);
      scenes.set(id,room);
    }
    return scenes.get(id);
  }
  const walk=campusWalk(venue,buildSection);
  function showSection(place){
    section=byId.get(place.id);placement=place;scene=buildSection(place.id);
    el('.room-title small').textContent=campus.sections.length>1?section.name+' · '+place.levelName:venue.area;
    root.dataset.section=place.id;near=null;
  }
  function begin(snapshot){
    showSection(campusPlacement(venue,byId.has(snapshot?.section)?snapshot.section:campus.sections[0].id));
    let at;
    if(snapshot)at=restoreVenuePosition(venue,placement,scene,walk,snapshot);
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
    if(!n)return false;const path=routeToNode(scene,p,n);if(path===null)return false;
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
    const face=n.focus||n;if(dist(p,face)>.08)p.a=Math.atan2(face.x-p.x,p.z-face.z);
    if(kind==='tour'){tour.j++;save();pending=true}else trip=null;
  }
  const plan=bindCampusPlan(root,{campus,venue,current,visited,preview,tour:()=>tour,pauseWalk(){bridge?.arrival?.input.clear();clear();msg.hidden=true},resumeWalk(){},
    worldMap(){bridge?.map()},
    navigate(id,n=null){takeOver();trip={id,n};guide()},
    toggleTour(){
      const was=tour.active;takeOver();
      if(was){save();notice('Walking tour paused. Resume it from the floor plan.');return}
      if(tour.done)tour={i:0,j:0,metres:0,done:false};
      tour.active=tour.started=true;guide();save();
    }
  });
  function walkOutside(){
    if(section.id==='entry'&&!connector&&dist(p,venue.entryLocal)<.025){close();return}
    takeOver();trip={id:'entry',exit:true};
    guide();notice('Following signs to the street. Use the walking pad to take over.');
  }
  function close(detaching=false){
    if(!alive)return;save();alive=false;cancelAnimationFrame(frameId);arcade?.();clear();plan.destroy();
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',clear);window.removeEventListener('resize',plan.paint);
    window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onHide);
    try{localStorage.removeItem('ld-public-room')}catch{}
    // Retain the lateral position and heading at the exit. The exterior and
    // interior share the threshold; no trip back to the parked car is implied.
    const at=placement.toWorld(p);scene.marker=null;
    root.remove();if(!detaching){bridge?.leave(at);onExit()}
  }
  el('.switch-lead').onclick=()=>bridge?.switchCharacter();
  el('.floorOpen').onclick=()=>plan.open();el('.outside').onclick=walkOutside;
  pace.onclick=()=>{jog=!jog;pace.setAttribute('aria-pressed',String(jog));pace.textContent=jog?'Walk':'Jog'};
  async function interact(){
    if(!alive||plan.visible||arcade||loadingArcade||!near)return;
    const n=near;takeOver();
    if(n.to){cross(n);return}
    game.city.stop(venue.id,stopKey(section.id,n));
    if(n.action==='arcade'){
      clear();loadingArcade=true;
      try{
        const {openMallArcade}=await import('./mall-arcade.js');if(!alive)return;
        arcade=openMallArcade(root,score=>{arcade=null;stamp=0;clear();if(Number.isFinite(score)){const best=game.city.arcade(score);notice('Arcade score '+score+'/5 · Personal best '+best+'/5.')}root.focus({preventScroll:true})});
      }catch{notice('The cabinet could not start. Try it again.')}finally{loadingArcade=false}
      return;
    }
    if(n.focus){p.a=Math.atan2(n.focus.x-p.x,p.z-n.focus.z);if(Number.isFinite(n.focus.y))p.pitch=Math.max(-.45,Math.min(.5,Math.atan2(n.focus.y-1.59,Math.max(1,dist(p,n.focus)))))}
    scene.present?.(n,bridge?.time()??simTime);audio?.venueSound?.(venue.type,'use');
    notice((n.action?game.city.use(n.action,venue):'')||n.message||n.label,7);use.blur();
  }
  use.onclick=interact;
  function key(e){
    if(!alive||root.hidden||arcade||loadingArcade||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();
    if(k==='tab'||(plan.visible&&document.activeElement?.tagName==='SELECT'&&k!=='escape'&&k!=='m'))return;
    if((k==='enter'||k===' ')&&document.activeElement?.tagName==='BUTTON')return;
    e.stopImmediatePropagation();e.preventDefault();if(e.type==='keyup'){held.delete(k);return}if(e.repeat)return;
    if(k==='v'){bridge?.switchCharacter();return}
    if(k==='escape'){if(plan.visible){plan.close();return}walkOutside();return}
    if(k==='m'){if(plan.visible)plan.close();else plan.open();return}if(plan.visible)return;
    if(k==='e'||k===' '){interact();return}
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){takeOver();held.add(k)}
  }
  function padMove(e){if(e.pointerId!==padId)return;const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.37),y=(r.top+r.height/2-e.clientY)/(r.height*.37),m=Math.max(1,Math.hypot(x,y));joyX=x/m;joyY=y/m;knob.style.transform='translate('+joyX*23+'px,'+(-joyY*23)+'px)'}
  pad.onpointerdown=e=>{if(padId!==null)return;e.preventDefault();takeOver();padId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e)};pad.onpointermove=padMove;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===padId){padId=null;joyX=joyY=0;knob.style.transform=''}};
  canvas.onpointerdown=e=>{if(look)return;takeOver();e.preventDefault();look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(look?.id!==e.pointerId)return;p.a+=horizontalLook(e.clientX-look.x,.006);p.pitch=Math.max(-.78,Math.min(.78,p.pitch+verticalLook(e.clientY-look.y,.0046)));look.x=e.clientX;look.y=e.clientY};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null};
  function frame(now){
    if(!alive)return;const dt=stamp?Math.max(0,Math.min(.12,(now-stamp)/1000)):0;stamp=now;
    if(!root.hidden&&!plan.visible&&!document.hidden&&!arcade&&!loadingArcade){
      if(pending)guide();
      simTime+=dt;if(simTime>nextSound){audio?.venueSound?.(venue.type,soundIndex++);nextSound=simTime+3.8+Math.random()*2.6}
      const arrival=bridge?.arrival?.input.read();
      const speed=jog||held.has('shift')||arrival?.run?joggingPace:walkingPace;
      let dx=0,dz=0;
      if(trail&&target){
        const q=trail[next];
        if(!q){finishLeg();if(!alive)return;}
        else{
          const d=dist(p,q),m=Math.min(d,dt*speed);
          if(d<.025)next++;
          else{dx=(q.x-p.x)*m/d;dz=(q.z-p.z)*m/d;p.a+=wrap(Math.atan2(dx,-dz)-p.a)*Math.min(1,dt*7)}
        }
      }else{
        const f=(arrival?.y||0)+joyY+Number(held.has('w')||held.has('arrowup'))-Number(held.has('s')||held.has('arrowdown')),s=(arrival?.x||0)+joyX+Number(held.has('d'))-Number(held.has('a')),v=dt*speed/Math.max(1,Math.hypot(f,s));
        p.a+=(Number(held.has('arrowright'))-Number(held.has('arrowleft')))*dt*1.75;
        dx=(Math.sin(p.a)*f+Math.cos(p.a)*s)*v;dz=(-Math.cos(p.a)*f+Math.sin(p.a)*s)*v;
      }
      const start=placement.toWorld(p),step=walk.advance(placement,p,dx,dz);
      if(step.place!==placement){
        if(target?.kind==='connector')dropTrail();
        showSection(step.place);pending=!!trip||tour.active;
      }
      p.x=step.local.x;p.z=step.local.z;connector=step.link||null;
      if(connector)root.dataset.passage=connector.a===section.id?connector.b:connector.a;
      else delete root.dataset.passage;
      const feet=placement.toWorld(p),moved=dist(feet,start);
      p.walking=moved>.001;
      if(p.walking){
        p.step+=moved*5.3;p.facing=Math.atan2(feet.x-start.x,start.z-feet.z)-placement.a;
        if(tour.active)tour.metres+=moved;
      }
      if(section.id==='entry'&&!trail&&dz>0&&Math.abs(p.x-venue.entryLocal.x)<(venue.entryLocal.width||2.1)*.47&&p.z+dz>=venue.entryLocal.z-.001){
        p.z=venue.entryLocal.z;
        bridge?.captureExit?.(held,padId,pad,joyX,joyY);close();return
      }
      sync();const outdoorButton=el('.outside'),byDoor=section.id==='entry'&&dist(p,venue.entryLocal)<.32;
      outdoorButton.textContent=byDoor?'Exit':'Walk to exit';
      if(trail&&Math.hypot(dx,dz)>.01){noProgress=p.walking?0:noProgress+dt;if(noProgress>1){takeOver();notice('Path obstructed. Choose another approach.')}}
      const service=nearest(scene,p),gates=scene.gates||[];
      const gate=gates.reduce((best,g)=>dist(g,p)<2.12&&(!best||dist(g,p)<dist(best,p))?g:best,null);
      near=gate&&(!service||dist(p,gate)<dist(p,service))?gate:service;
      const price=near?.action?game.city.price(near.action,venue):0;
      const label=near?(near.to?'Enter '+byId.get(near.to).name:near.label+(price?' · $'+price:'')):'';
      if(use.textContent!==label){use.hidden=!near;use.textContent=label}
      const n=target?.node;
      const status=n?(tour.active?'Tour · ':'Walking to ')+(n.to?byId.get(n.to).name:n.name||n.zone||n.label||section.name):near?(near.zone||near.label||byId.get(near.to)?.name):'$'+Math.floor(game.cash)+' · '+(campus.sections.length>1?'Explore on foot':venue.area);
      if(subtitle.textContent!==status)subtitle.textContent=status;
      if(now>msgUntil)msg.hidden=true;if(simTime>7)el('.room-hint').hidden=true;
      if(now>saveAt){save();saveAt=now+8000}
    }
    frameId=requestAnimationFrame(frame);
  }
  function onHide(){clear();if(document.hidden)save()}
  const remembered=resume?.id===venue.id?resume:null;
  begin(remembered);
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',onHide);
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',clear);window.addEventListener('resize',plan.paint);
  document.getElementById('app').append(root);root.tabIndex=-1;root.focus({preventScroll:true});game.city.visit(venue.id);frameId=requestAnimationFrame(frame);
  return {detach:()=>close(true)};
}
