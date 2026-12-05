import {horizontalLook} from './look-controls.js';
import {geometry,atlas,stateFor,move,nearest,renderer,roomStyle} from './interior.js';
import {openFloor,routeToNode} from './venue-routes.js';
import {loadCampus} from './venue-campus.js';
import {viaSection,walkingPace,joggingPace} from './campus-network.js';
import {planMarkup,bindCampusPlan} from './campus-plan.js';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Floor-plan previews use the same walls, stops and passages without allocating a second wing of textures.
const planAtlas=(width,height)=>({width,height,getContext:()=>null});
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}

export async function openVenue(venue,game,onExit,audio,resume=null){
  const campus=await loadCampus(venue),byId=new Map(campus.sections.map(s=>[s.id,s]));
  const held=new Set(),root=document.createElement('section'),tourKey='ld-campus-tour-'+venue.id;
  const savedTour=read(tourKey),validTour=savedTour&&Number.isInteger(savedTour.i)&&savedTour.i>=0&&savedTour.i<=campus.sections.length;
  let tour=validTour?{i:savedTour.i,j:Number.isFinite(savedTour.j)?Math.max(0,Math.floor(savedTour.j)):0,metres:Number.isFinite(savedTour.metres)?Math.max(0,savedTour.metres):0,started:true,done:!!savedTour.done,active:false}:{i:0,j:0,metres:0,started:false,active:false,done:false};
  root.className='ld-room publicVenue';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',venue.name);
  root.innerHTML='<style>'+roomStyle+'</style><canvas class="venueWorld" aria-label="First-person venue"></canvas><div class="room-top"><div class="room-title"><small></small><b></b><span></span></div><div class="venueTools"><button class="room-exit floorOpen">Floor plan</button><button class="room-exit outside">Exit</button></div></div><div class="room-pad" aria-label="Walk" role="application"><i></i></div><button class="pace" aria-pressed="false">Jog</button><div class="room-hint">Move with the pad · Drag to look</div><button class="room-use" hidden></button><p class="room-msg" role="status" hidden></p>'+planMarkup;
  const el=s=>root.querySelector(s),canvas=el('.venueWorld'),subtitle=el('.room-title span'),pad=el('.room-pad'),knob=el('.room-pad i'),use=el('.room-use'),msg=el('.room-msg'),pace=el('.pace');
  el('.room-title b').textContent=venue.name;
  let alive=true,frameId,stamp=0,simTime=0,drawAt=0,saveAt=0,msgUntil=0,padId=null,look=null,joyX=0,joyY=0,trail=null,next=0,target=null,near=null,arcade=null,loadingArcade=false,nextSound=1.4,soundIndex=0;
  let section,scene,p,paint,trip=null,arrivedGate=null,jog=false,noProgress=0,pending=false;
  const current=()=>({scene,section,player:p});
  const stopKey=(id,n)=>id==='entry'?n.label:id+'/'+(n.zone||'')+'/'+n.label;
  const visited=(id,n)=>!n.to&&game.city.record.stops.includes(venue.id+'/'+stopKey(id,n));
  function save(){
    if(!alive||!p)return;
    write('ld-public-room',{id:venue.id,section:section.id,x:p.x,z:p.z,a:p.a,pitch:p.pitch});
    if(tour.started)write(tourKey,{i:tour.i,j:tour.j,metres:tour.metres,done:tour.done});
  }
  function notice(s,seconds=5){msg.hidden=false;msg.textContent=s;msgUntil=performance.now()+seconds*1000}
  function clear(){held.clear();joyX=joyY=0;look=null;padId=null;knob.style.transform=''}
  function dropTrail(){trail=target=null;next=noProgress=0;if(scene)scene.marker=null}
  function takeOver(){dropTrail();trip=null;tour.active=false;pending=false}
  function enter(id,from,snapshot){
    const dest=byId.get(id);
    if(!dest)return false;
    const nextScene=dest.build(geometry(false),atlas,venue);
    const gates=nextScene.gates||[],landing=gates.find(g=>g.to===from);
    nextScene.venueScene=true;nextScene.viewDistance??=65;
    const nextPlayer=stateFor(nextScene);
    if(landing)Object.assign(nextPlayer,{x:landing.x,z:landing.z,a:landing.a||0});
    if(snapshot&&Number.isFinite(snapshot.x)&&Number.isFinite(snapshot.z)&&openFloor(nextScene,snapshot.x,snapshot.z)){
      nextPlayer.x=snapshot.x;nextPlayer.z=snapshot.z;
      if(Number.isFinite(snapshot.a))nextPlayer.a=wrap(snapshot.a);
      if(Number.isFinite(snapshot.pitch))nextPlayer.pitch=Math.max(-.78,Math.min(.78,snapshot.pitch));
    }
    const draw=renderer(canvas,nextScene);
    dropTrail();clear();section=dest;scene=nextScene;p=nextPlayer;paint=draw;simTime=0;stamp=0;drawAt=0;saveAt=performance.now()+8000;nextSound=2;near=null;use.hidden=true;use.textContent='';arrivedGate=gates.find(g=>dist(g,p)<2.8)||null;
    el('.room-title small').textContent=campus.sections.length>1?section.name+' · '+section.level:venue.area;
    root.dataset.section=section.id;save();return true;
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
      const from=section.id;enter(n.to,from);
      if(kind==='gate')trip=null;
      pending=!!trip||tour.active;return;
    }
    const face=n.focus||n;if(dist(p,face)>.08)p.a=Math.atan2(face.x-p.x,p.z-face.z);
    if(kind==='tour'){tour.j++;save();pending=true}else trip=null;
  }
  const plan=bindCampusPlan(root,{campus,venue,current,visited,preview,tour:()=>tour,pauseWalk(){clear();msg.hidden=true},resumeWalk(){},
    jump(id){takeOver();enter(id,section.id);notice(section.name)},
    navigate(id,n=null){takeOver();trip={id,n};guide()},
    toggleTour(){
      const was=tour.active;takeOver();
      if(was){save();notice('Walking tour paused. Resume it from the floor plan.');return}
      if(tour.done)tour={i:0,j:0,metres:0,done:false};
      tour.active=tour.started=true;guide();save();
    }
  });
  function close(){
    if(!alive)return;save();alive=false;cancelAnimationFrame(frameId);arcade?.();clear();plan.destroy();
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',clear);window.removeEventListener('resize',plan.paint);
    window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onHide);
    try{localStorage.removeItem('ld-public-room')}catch{}root.remove();onExit();
  }
  el('.floorOpen').onclick=plan.open;el('.outside').onclick=close;
  pace.onclick=()=>{jog=!jog;pace.setAttribute('aria-pressed',String(jog));pace.textContent=jog?'Walk':'Jog'};
  async function interact(){
    if(!alive||plan.visible||arcade||loadingArcade||!near)return;
    const n=near;takeOver();
    if(n.to){enter(n.to,section.id);return}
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
    if(!alive||arcade||loadingArcade||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();
    if(k==='tab'||(plan.visible&&document.activeElement?.tagName==='SELECT'&&k!=='escape'&&k!=='m'))return;
    if((k==='enter'||k===' ')&&document.activeElement?.tagName==='BUTTON')return;
    e.stopImmediatePropagation();e.preventDefault();if(e.type==='keyup'){held.delete(k);return}if(e.repeat)return;
    if(k==='escape'){if(plan.visible){plan.close();return}close();return}
    if(k==='m'){if(plan.visible)plan.close();else plan.open();return}if(plan.visible)return;
    if(k==='e'||k===' '){interact();return}
    if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){takeOver();held.add(k)}
  }
  function padMove(e){if(e.pointerId!==padId)return;const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.37),y=(r.top+r.height/2-e.clientY)/(r.height*.37),m=Math.max(1,Math.hypot(x,y));joyX=x/m;joyY=y/m;knob.style.transform='translate('+joyX*23+'px,'+(-joyY*23)+'px)'}
  pad.onpointerdown=e=>{if(padId!==null)return;e.preventDefault();takeOver();padId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e)};pad.onpointermove=padMove;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===padId){padId=null;joyX=joyY=0;knob.style.transform=''}};
  canvas.onpointerdown=e=>{if(look)return;takeOver();e.preventDefault();look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(look?.id!==e.pointerId)return;p.a+=horizontalLook(e.clientX-look.x,.006);p.pitch=Math.max(-.78,Math.min(.78,p.pitch+(e.clientY-look.y)*.0046));look.x=e.clientX;look.y=e.clientY};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null};
  function frame(now){
    if(!alive)return;const dt=stamp?Math.max(0,Math.min(.12,(now-stamp)/1000)):0;stamp=now;
    if(!plan.visible&&!document.hidden&&!arcade&&!loadingArcade){
      if(pending)guide();
      simTime+=dt;if(simTime>nextSound){audio?.venueSound?.(venue.type,soundIndex++);nextSound=simTime+3.8+Math.random()*2.6}
      const speed=jog||held.has('shift')?joggingPace:walkingPace;
      let dx=0,dz=0;
      if(trail&&target){
        const q=trail[next];
        if(!q)finishLeg();
        else{
          const d=dist(p,q),m=Math.min(d,dt*speed);
          if(d<.025)next++;
          else{dx=(q.x-p.x)*m/d;dz=(q.z-p.z)*m/d;p.a+=wrap(Math.atan2(dx,-dz)-p.a)*Math.min(1,dt*7)}
        }
      }else{
        const f=joyY+Number(held.has('w')||held.has('arrowup'))-Number(held.has('s')||held.has('arrowdown')),s=joyX+Number(held.has('d'))-Number(held.has('a')),v=dt*speed/Math.max(1,Math.hypot(f,s));
        p.a+=(Number(held.has('arrowright'))-Number(held.has('arrowleft')))*dt*1.75;
        dx=(Math.sin(p.a)*f+Math.cos(p.a)*s)*v;dz=(-Math.cos(p.a)*f+Math.sin(p.a)*s)*v;
      }
      const start={x:p.x,z:p.z},sub=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14));for(let i=0;i<sub;i++)move(scene,p,dx/sub,dz/sub);
      const moved=dist(p,start);p.walking=moved>.001;if(p.walking){p.step+=moved*5.3;if(tour.active)tour.metres+=moved}
      if(trail&&Math.hypot(dx,dz)>.01){noProgress=p.walking?0:noProgress+dt;if(noProgress>1){takeOver();notice('Path obstructed. Choose another approach.')}}
      const service=nearest(scene,p),gates=scene.gates||[];
      if(arrivedGate&&dist(arrivedGate,p)>3)arrivedGate=null;
      const gate=gates.reduce((best,g)=>dist(g,p)<2.12&&(!best||dist(g,p)<dist(best,p))?g:best,null);
      near=gate&&(!service||dist(p,gate)<dist(p,service))?gate:service;
      if(gate&&gate!==arrivedGate&&!trail&&!trip&&!tour.active&&p.walking&&dist(gate,p)<.86){enter(gate.to,section.id);near=null}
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
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',onHide);
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',clear);window.addEventListener('resize',plan.paint);
  document.getElementById('app').append(root);root.tabIndex=-1;root.focus({preventScroll:true});game.city.visit(venue.id);frameId=requestAnimationFrame(frame);
  return close;
}
