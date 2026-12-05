import {campusPlacement,campusPassage} from './world-campus.js';
import {attachRoomView} from './room-street.js';
import {measurePassage,passageScene} from './campus-passage.js';
import {verticalLook,horizontalLook} from './look-controls.js';
import {geometry,atlas,stateFor,move,nearest,renderer,roomStyle} from './interior.js';
import {restoreWalkPosition,routeToNode} from './venue-routes.js';
import {loadCampus} from './venue-campus.js';
import {viaSection,walkingPace,joggingPace} from './campus-network.js';
import {planMarkup,bindCampusPlan} from './campus-plan.js';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Floor-plan previews use the same walls, stops and passages without allocating a second wing of textures.
const planAtlas=(width,height)=>({width,height,getContext:()=>null});
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}

export async function openVenue(venue,game,onExit,audio,resume=null,bridge=null){
  const campus=await loadCampus(venue),byId=new Map(campus.sections.map(s=>[s.id,s]));
  const held=new Set(),root=document.createElement('section'),tourKey='ld-campus-tour-'+venue.id;
  const savedTour=read(tourKey),validTour=savedTour&&Number.isInteger(savedTour.i)&&savedTour.i>=0&&savedTour.i<=campus.sections.length;
  let tour=validTour?{i:savedTour.i,j:Number.isFinite(savedTour.j)?Math.max(0,Math.floor(savedTour.j)):0,metres:Number.isFinite(savedTour.metres)?Math.max(0,savedTour.metres):0,started:true,done:!!savedTour.done,active:false}:{i:0,j:0,metres:0,started:false,active:false,done:false};
  root.className='ld-room publicVenue';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',venue.name);
  root.innerHTML='<style>'+roomStyle+'</style><canvas class="venueWorld" aria-label="First-person venue"></canvas><div class="room-top"><div class="room-title"><small></small><b></b><span></span></div><div class="venueTools"><button class="room-exit floorOpen">Floor plan</button><button class="room-exit outside">Exit</button></div></div><div class="room-pad" aria-label="Walk" role="application"><i></i></div><button class="pace" aria-pressed="false">Jog</button><div class="room-hint">Move with the pad · Drag to look</div><button class="room-use" hidden></button><p class="room-msg" role="status" hidden></p>'+planMarkup;
  const el=s=>root.querySelector(s),canvas=el('.venueWorld'),subtitle=el('.room-title span'),pad=el('.room-pad'),knob=el('.room-pad i'),use=el('.room-use'),msg=el('.room-msg'),pace=el('.pace');
  el('.room-title b').textContent=venue.name;
  let alive=true,frameId,stamp=0,simTime=0,drawAt=0,saveAt=0,msgUntil=0,padId=null,look=null,joyX=0,joyY=0,trail=null,next=0,target=null,near=null,arcade=null,loadingArcade=false,nextSound=1.4,soundIndex=0;
  let placement,passage=null,section,scene,p,paint,trip=null,arrivedGate=null,jog=false,noProgress=0,pending=false;
  const current=()=>({scene,section,player:p});
  const stopKey=(id,n)=>id==='entry'?n.label:id+'/'+(n.zone||'')+'/'+n.label;
  const visited=(id,n)=>!n.to&&game.city.record.stops.includes(venue.id+'/'+stopKey(id,n));
  function sync(persist=false){
    if(!p||!placement)return;
    const record={id:venue.id,section:section.id,floor:placement.floor,x:p.x,z:p.z,a:p.a,pitch:p.pitch};
    const pose=passage?{...passage.walk.at(passage.s),a:passage.heading}:placement.toWorld(p);
    if(passage){record.passage={to:passage.to,s:passage.s,start:passage.start,heading:passage.heading};record.floor=null}
    if(bridge){if(persist)bridge.enter(pose,record);else bridge.sync(pose,record)}
    if(persist)write('ld-public-room',record);
  }
  function save(){
    if(!alive||!p)return;
    sync(true);
    if(tour.started)write(tourKey,{i:tour.i,j:tour.j,metres:tour.metres,done:tour.done});
  }
  function notice(s,seconds=5){msg.hidden=false;msg.textContent=s;msgUntil=performance.now()+seconds*1000}
  function clear(){held.clear();joyX=joyY=0;look=null;padId=null;knob.style.transform=''}
  function dropTrail(){trail=target=null;next=noProgress=0;if(scene)scene.marker=null}
  function takeOver(){bridge?.arrival?.input.clear();dropTrail();trip=null;tour.active=false;pending=false;if(passage)passage.auto=0}
  function backdrop(toWorld){
    return (player,{fov,eye})=>{
      const q=toWorld(player),y=q.y+eye;
      return bridge?.view({x:q.x,y,z:q.z,tx:q.x+10*Math.sin(q.a),ty:y+10*Math.tan(player.pitch||0),tz:q.z-10*Math.cos(q.a),fov});
    };
  }
  function enter(id,from,snapshot,worldHeading){
    const dest=byId.get(id);
    if(!dest)return false;
    const nextScene=dest.build(geometry(false),atlas,venue);
    const gates=nextScene.gates||[],landing=gates.find(g=>g.to===from);
    nextScene.venueScene=true;nextScene.viewDistance??=65;
    placement=campusPlacement(venue,id);
    if(venue.type==='zoo'&&bridge)nextScene.worldBackdrop=backdrop(placement.toWorld);
    if(id==='entry'&&bridge)attachRoomView(nextScene,venue.entryLocal,placement.toWorld,venue.threshold,bridge);
    const nextPlayer=stateFor(nextScene);
    if(id==='entry'&&!from&&!snapshot){
      const feet=placement.toLocal({...game.player,y:venue.threshold.y});
      Object.assign(nextPlayer,venue.entryLocal);
      const halfWidth=venue.entryLocal.width/2-.12;
      nextPlayer.x=venue.entryLocal.x+Math.max(-halfWidth,Math.min(halfWidth,feet.x-venue.entryLocal.x));
      nextPlayer.z=Math.min(venue.entryLocal.z,Math.max(venue.entryLocal.z-.35,feet.z));nextPlayer.a=bridge?.arrival?wrap(bridge.arrival.a-placement.a):feet.a;
      if(bridge?.arrival)nextPlayer.pitch=Math.max(-.78,Math.min(.78,bridge.arrival.pitch));
    }
    if(landing)bridge?.arrival?.input.clear();
    if(landing)Object.assign(nextPlayer,{x:landing.x,z:landing.z,a:landing.a||0});
    const restored=restoreWalkPosition(nextScene,snapshot);
    if(restored){
      nextPlayer.x=restored.x;nextPlayer.z=restored.z;
      if(Number.isFinite(snapshot.a))nextPlayer.a=wrap(snapshot.a);
      if(Number.isFinite(snapshot.pitch))nextPlayer.pitch=Math.max(-.78,Math.min(.78,snapshot.pitch));
    }
    if(Number.isFinite(worldHeading))nextPlayer.a=placement.toLocal({...placement.origin,a:worldHeading}).a;
    const draw=renderer(canvas,nextScene);
    dropTrail();clear();section=dest;scene=nextScene;p=nextPlayer;paint=draw;simTime=0;stamp=0;drawAt=0;saveAt=performance.now()+8000;nextSound=2;near=null;use.hidden=true;use.textContent='';arrivedGate=gates.find(g=>dist(g,p)<2.8)||null;
    el('.room-title small').textContent=campus.sections.length>1?section.name+' · '+placement.levelName:venue.area;
    root.dataset.section=section.id;save();return true;
  }
  function startPassage(gate,restored=null,auto=1){
    const back=campusPlacement(venue,gate.to)?.gates.get(section.id)||preview(gate.to).gates?.find(q=>q.to===section.id);
    if(!back){notice('This passage is closed.');return}
    const start=restored?.start||placement.toWorld(p);
    const points=campusPassage(venue,section.id,gate,gate.to,back);
    const walk=measurePassage([start,...points]);
    const heading=restored?.heading??placement.toWorld(p).a;
    if(walk.length<.05){const from=section.id;enter(gate.to,from,null,heading);pending=!!trip||tour.active;return}
    const g=geometry(false),pass=passageScene(g,walk,venue.type,atlas),lift=geometry(false);
    lift.floor(0,0,3.5,3.5,0,'#7a8383');lift.wall(0,1.6,-1.72,3.5,3.2,.12,'#8b9b9b');
    lift.wall(0,1.6,1.72,3.5,3.2,.12,'#8b9b9b');lift.wall(-1.72,1.6,0,.12,3.2,3.5,'#789190');lift.wall(1.72,1.6,0,.12,3.2,3.5,'#789190');
    for(const side of [-1,1]){
      lift.box(side*.40,1.34,-1.62,.78,2.68,.08,side===1?'#718786':'#899a99');
      lift.box(side*.86,1.42,-1.59,.09,2.84,.11,'#405858');
      lift.box(side*1.62,.95,.02,.10,.08,2.88,'#ced7c8');
    }
    lift.box(0,2.73,-1.60,1.85,.14,.10,'#405858');
    lift.box(1.12,1.29,-1.58,.20,.50,.08,'#374e51');
    lift.box(1.12,1.36,-1.52,.086,.086,.035,'#ffda85',{emit:true});
    const board=atlas(464,92,(c,w,h)=>{
      c.fillStyle='#20383a';c.fillRect(0,0,w,h);c.fillStyle='#efdeb0';c.font='600 31px system-ui';c.textAlign='center';c.textBaseline='middle';
      c.fillText(byId.get(gate.to).name,w/2,h/2,w-18);
    });
    lift.plaque(0,2.97,-1.61,1.56,.30,board);
    lift.floor(0,0,3.5,3.5,3.18,'#d4d9ca');
    const liftPaint=renderer(canvas,{...lift,venueScene:true,sky:'interior'});
    if(venue.type==='zoo'){
      const base=walk.points[0];
      pass.worldBackdrop=backdrop(q=>({x:q.x+base.x,z:q.z+base.z,y:base.y+(q.floorY||0),a:q.a}));
    }
    passage={to:gate.to,from:section.id,start,walk,s:Math.max(0,Math.min(walk.length,restored?.s||0)),auto,heading,paint:renderer(canvas,pass),liftPaint};
    const step=walk.at(passage.s);if(!restored&&step.span?.a!=null&&auto)passage.heading=step.a;
    dropTrail();clear();root.dataset.passage=gate.to;el('.floorOpen').textContent='World map';
    el('.outside').textContent='Walk to exit';el('.room-title small').textContent=section.name+' → '+byId.get(gate.to).name;use.hidden=false;use.textContent='Turn back';sync(true);
  }
  function travelPassage(dt,now){
    const pass=passage,at=pass.walk.at(pass.s),span=at.span;
    const f=joyY+Number(held.has('w')||held.has('arrowup'))-Number(held.has('s')||held.has('arrowdown'));
    const strafe=joyX+Number(held.has('d'))-Number(held.has('a'));
    pass.heading+=dt*1.75*(Number(held.has('arrowright'))-Number(held.has('arrowleft')));
    const lift=span&&span.horizontal<.05,axis=span?.a??pass.heading;
    const input=lift?f:f*Math.cos(axis-pass.heading)+strafe*Math.sin(axis-pass.heading);
    const direction=Math.max(-1,Math.min(1,pass.auto||input));
    const speed=lift?2.6:jog||held.has('shift')?joggingPace:walkingPace;
    const before=pass.s;pass.s=Math.max(0,Math.min(pass.walk.length,pass.s+direction*speed*dt));
    if(!look&&pass.auto&&!lift){const a=axis+(direction<0?Math.PI:0);pass.heading+=wrap(a-pass.heading)*Math.min(1,dt*4)}
    const delta=pass.s-before;if(tour.active)tour.metres+=Math.abs(delta);
    if(direction>0&&pass.s>=pass.walk.length-.00001||direction<0&&pass.s<=.00001){
      const forward=direction>0;passage=null;delete root.dataset.passage;el('.floorOpen').textContent='Floor plan';
      if(forward)enter(pass.to,pass.from,null,pass.heading);
      else{
        const local=placement.toLocal({...pass.start,a:pass.heading});
        enter(pass.from,null,{...local,pitch:p.pitch},pass.heading);
        arrivedGate=scene.gates?.find(g=>g.to===pass.to)||null;
      }
      pending=!!trip||tour.active;return;
    }
    const pos=pass.walk.at(pass.s),base=pass.walk.points[0];sync();
    subtitle.textContent=lift?'Lift · '+Math.round(pos.y)+' m elevation':'Passage · '+Math.round(pass.auto<0?pass.s:pass.walk.length-pass.s)+' m';
    if(now-drawAt>=31){
      const face={x:pos.x-base.x,z:pos.z-base.z,a:pass.heading,pitch:p.pitch,step:pass.s*4,walking:!!delta,floorY:pos.y-base.y};
      if(lift)pass.liftPaint({...face,x:0,z:0,floorY:0},simTime,false);else pass.paint(face,simTime,false);drawAt=now;
    }
    if(now>saveAt){save();saveAt=now+8000}
  }
  function preview(id){
    if(section.id===id)return scene;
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
    let ok=false;
    if(to!==section.id){
      const via=viaSection(campus,section.id,to);
      ok=setTarget(scene.gates?.find(g=>g.to===via),'cross');
    }else if(trip?.exit){
      ok=setTarget({...venue.entryLocal,label:'Street entrance'},'outside');
    }else if(tour.active){
      const points=scene.tour||[];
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
      startPassage(n);return;
    }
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
    if(section.id==='entry'&&!passage&&dist(p,venue.entryLocal)<.32){close();return}
    takeOver();trip={id:'entry',exit:true};
    if(passage){passage.auto=-1;return}
    guide();notice('Following signs to the street. Use the walking pad to take over.');
  }
  function close(){
    if(!alive)return;save();alive=false;cancelAnimationFrame(frameId);arcade?.();clear();plan.destroy();
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',clear);window.removeEventListener('resize',plan.paint);
    window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onHide);
    try{localStorage.removeItem('ld-public-room')}catch{}
    // Retain the lateral position and heading at the exit. The exterior and
    // interior share the threshold; no trip back to the parked car is implied.
    const at=placement.toWorld({...p,z:venue.entryLocal.z});
    bridge?.leave(at);root.remove();onExit();
  }
  el('.floorOpen').onclick=()=>passage?bridge?.map():plan.open();el('.outside').onclick=walkOutside;
  pace.onclick=()=>{jog=!jog;pace.setAttribute('aria-pressed',String(jog));pace.textContent=jog?'Walk':'Jog'};
  async function interact(){
    if(passage){passage.auto=passage.auto<0?1:-1;trip=null;tour.active=false;return}
    if(!alive||plan.visible||arcade||loadingArcade||!near)return;
    const n=near;takeOver();
    if(n.to){startPassage(n);return}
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
    scene.present?.(n,simTime);audio?.venueSound?.(venue.type,'use');
    notice((n.action?game.city.use(n.action,venue):'')||n.message||n.label,7);use.blur();
  }
  use.onclick=interact;
  function key(e){
    if(!alive||root.hidden||arcade||loadingArcade||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();
    if(k==='tab'||(plan.visible&&document.activeElement?.tagName==='SELECT'&&k!=='escape'&&k!=='m'))return;
    if((k==='enter'||k===' ')&&document.activeElement?.tagName==='BUTTON')return;
    e.stopImmediatePropagation();e.preventDefault();if(e.type==='keyup'){held.delete(k);return}if(e.repeat)return;
    if(k==='escape'){if(plan.visible){plan.close();return}walkOutside();return}
    if(k==='m'){if(passage)bridge?.map();else if(plan.visible)plan.close();else plan.open();return}if(plan.visible)return;
    if(k==='e'||k===' '){interact();return}
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){takeOver();held.add(k)}
  }
  function padMove(e){if(e.pointerId!==padId)return;const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.37),y=(r.top+r.height/2-e.clientY)/(r.height*.37),m=Math.max(1,Math.hypot(x,y));joyX=x/m;joyY=y/m;knob.style.transform='translate('+joyX*23+'px,'+(-joyY*23)+'px)'}
  pad.onpointerdown=e=>{if(padId!==null)return;e.preventDefault();takeOver();padId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e)};pad.onpointermove=padMove;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===padId){padId=null;joyX=joyY=0;knob.style.transform=''}};
  canvas.onpointerdown=e=>{if(look)return;if(!passage)takeOver();e.preventDefault();look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(look?.id!==e.pointerId)return;if(passage)passage.heading+=horizontalLook(e.clientX-look.x,.006);else p.a+=horizontalLook(e.clientX-look.x,.006);p.pitch=Math.max(-.78,Math.min(.78,p.pitch+verticalLook(e.clientY-look.y,.0046)));look.x=e.clientX;look.y=e.clientY};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null};
  function frame(now){
    if(!alive)return;const dt=stamp?Math.max(0,Math.min(.12,(now-stamp)/1000)):0;stamp=now;
    if(!root.hidden&&!plan.visible&&!document.hidden&&!arcade&&!loadingArcade){
      if(passage){simTime+=dt;travelPassage(dt,now);frameId=requestAnimationFrame(frame);return}
      if(pending)guide();
      simTime+=dt;if(simTime>nextSound){audio?.venueSound?.(venue.type,soundIndex++);nextSound=simTime+3.8+Math.random()*2.6}
      const arrival=bridge?.arrival?.input.read();
      const speed=jog||held.has('shift')||arrival?.run?joggingPace:walkingPace;
      let dx=0,dz=0;
      if(trail&&target){
        const q=trail[next];
        if(!q){finishLeg();if(!alive)return;if(passage){frameId=requestAnimationFrame(frame);return}}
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
      const start={x:p.x,z:p.z},sub=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14));for(let i=0;i<sub;i++)move(scene,p,dx/sub,dz/sub);
      if(section.id==='entry'&&!trail&&dz>0&&Math.abs(p.x-venue.entryLocal.x)<(venue.entryLocal.width||2.1)*.47&&p.z>=venue.entryLocal.z-.085){bridge?.captureExit?.(held,padId,pad,joyX,joyY);close();return}
      sync();const outdoorButton=el('.outside'),byDoor=section.id==='entry'&&dist(p,venue.entryLocal)<.32;
      outdoorButton.textContent=byDoor?'Exit':'Walk to exit';
      const moved=dist(p,start);p.walking=moved>.001;if(p.walking){p.step+=moved*5.3;if(tour.active)tour.metres+=moved}
      if(trail&&Math.hypot(dx,dz)>.01){noProgress=p.walking?0:noProgress+dt;if(noProgress>1){takeOver();notice('Path obstructed. Choose another approach.')}}
      const service=nearest(scene,p),gates=scene.gates||[];
      if(arrivedGate&&dist(arrivedGate,p)>3)arrivedGate=null;
      const gate=gates.reduce((best,g)=>dist(g,p)<2.12&&(!best||dist(g,p)<dist(best,p))?g:best,null);
      near=gate&&(!service||dist(p,gate)<dist(p,service))?gate:service;
      if(gate&&gate!==arrivedGate&&!trail&&!trip&&!tour.active&&p.walking&&dist(gate,p)<.86){startPassage(gate);near=null;frameId=requestAnimationFrame(frame);return}
      const price=near?.action?game.city.price(near.action,venue):0;
      const label=near?(near.to?'Enter '+byId.get(near.to).name:near.label+(price?' · $'+price:'')):'';
      if(use.textContent!==label){use.hidden=!near;use.textContent=label}
      const n=target?.node;
      const status=n?(tour.active?'Tour · ':'Walking to ')+(n.to?byId.get(n.to).name:n.name||n.zone||n.label||section.name):near?(near.zone||near.label||byId.get(near.to)?.name):'$'+Math.floor(game.cash)+' · '+(campus.sections.length>1?'Explore on foot':venue.area);
      if(subtitle.textContent!==status)subtitle.textContent=status;
      if(now>msgUntil)msg.hidden=true;if(simTime>7)el('.room-hint').hidden=true;
      if(now-drawAt>=31){paint(p,simTime,false);drawAt=now}
      if(now>saveAt){save();saveAt=now+8000}
    }
    frameId=requestAnimationFrame(frame);
  }
  function onHide(){clear();if(document.hidden)save()}
  const remembered=resume?.id===venue.id?resume:null;
  enter(byId.has(remembered?.section)?remembered.section:campus.sections[0].id,null,remembered);
  if(remembered?.passage){
    const gate=scene.gates?.find(g=>g.to===remembered.passage.to);
    if(gate)startPassage(gate,remembered.passage,0);
  }
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',onHide);
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',clear);window.addEventListener('resize',plan.paint);
  document.getElementById('app').append(root);root.tabIndex=-1;root.focus({preventScroll:true});game.city.visit(venue.id);frameId=requestAnimationFrame(frame);
  return close;
}
