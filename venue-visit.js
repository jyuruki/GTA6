import {geometry,atlas,stateFor,move,nearest,renderer,roomStyle} from './interior.js';
import {openFloor,routeToNode} from './venue-routes.js';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wildlife=type=>type==='zoo'||type==='aquarium';

export async function openVenue(venue,game,onExit,audio,resume=null){
  const library=wildlife(venue.type)?await import('./wildlife-venues.js'):await import('./civic-venues.js');
  const build=library.buildWildlifeVenue||library.buildCivicVenue;
  const scene=build(venue.type,geometry(false),atlas,venue);
  scene.venueScene=true;scene.viewDistance??=54;
  const p=stateFor(scene),held=new Set(),root=document.createElement('section');
  if(resume?.id===venue.id&&Number.isFinite(resume.x)&&Number.isFinite(resume.z)&&openFloor(scene,resume.x,resume.z)){
    p.x=resume.x;p.z=resume.z;if(Number.isFinite(resume.a))p.a=wrap(resume.a);
    if(Number.isFinite(resume.pitch))p.pitch=Math.max(-.78,Math.min(.78,resume.pitch));
  }
  const saveRoom=()=>{try{localStorage.setItem('ld-public-room',JSON.stringify({id:venue.id,x:p.x,z:p.z,a:p.a,pitch:p.pitch}))}catch{}};
  root.className='ld-room publicVenue';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',venue.name);
  root.innerHTML='<style>'+roomStyle+'</style><canvas class="venueWorld" aria-label="First-person venue"></canvas><div class="room-top"><div class="room-title"><small></small><b></b><span></span></div><div class="venueTools"><button class="room-exit floorOpen">Floor plan</button><button class="room-exit outside">Exit</button></div></div><div class="room-pad" aria-label="Walk" role="application"><i></i></div><div class="room-hint">Move with the pad · Drag to look</div><button class="room-use" hidden></button><p class="room-msg" role="status" hidden></p><section class="floorSheet" hidden><header><div><small></small><h2>Floor plan</h2></div><button class="floorClose">Back</button></header><div class="floorBody"><canvas class="floorMap" aria-label="Venue floor plan"></canvas><div class="floorList"></div></div><footer><span class="floorCaption"></span><button class="walkTo" disabled>Walk there</button></footer></section>';
  const el=s=>root.querySelector(s),canvas=el('.venueWorld'),subtitle=el('.room-title span'),pad=el('.room-pad'),knob=el('.room-pad i'),use=el('.room-use'),msg=el('.room-msg'),plan=el('.floorSheet'),list=el('.floorList'),map=el('.floorMap'),walk=el('.walkTo'),caption=el('.floorCaption');
  el('.room-title small').textContent=venue.area;el('.room-title b').textContent=venue.name;el('.floorSheet small').textContent=venue.name;
  const paint=renderer(canvas,scene);
  let alive=true,id,stamp=0,simTime=0,drawAt=0,msgUntil=0,padId=null,look=null,joyX=0,joyY=0,target=null,trail=null,next=0,chosen=null,preview=null,near=null,arcade=null,loadingArcade=false,nextSound=1.4,soundIndex=0;
  const visited=n=>game.city.record.stops.includes(venue.id+'/'+n.label);
  function notice(s,seconds=6){msg.hidden=false;msg.textContent=s;msgUntil=performance.now()+seconds*1000}
  function clear(){held.clear();joyX=joyY=0;look=null;padId=null;knob.style.transform=''}
  function cancelWalk(){trail=null;scene.marker=null;target=null}
  function close(){
    if(!alive)return;alive=false;cancelAnimationFrame(id);arcade?.();clear();
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);
    window.removeEventListener('blur',clear);window.removeEventListener('resize',planPaint);
    window.removeEventListener('pagehide',saveRoom);document.removeEventListener('visibilitychange',onHide);
    try{localStorage.removeItem('ld-public-room')}catch{}
    root.remove();onExit();
  }
  function planPaint(){
    if(plan.hidden)return;
    const rect=map.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;
    const dpi=Math.min(2,devicePixelRatio||1);map.width=Math.round(w*dpi);map.height=Math.round(h*dpi);
    const c=map.getContext('2d');c.scale(dpi,dpi);const [l,r,n,s]=scene.bounds,k=Math.min((w-24)/(r-l),(h-24)/(s-n));
    const px=x=>(w-(r-l)*k)/2+(x-l)*k,pz=z=>(h-(s-n)*k)/2+(z-n)*k;
    c.fillStyle='#172f36';c.fillRect(0,0,w,h);c.fillStyle='#bfd0bf';c.fillRect(px(l),pz(n),(r-l)*k,(s-n)*k);
    c.fillStyle='#618475';for(const o of scene.obstacles)c.fillRect(px(o.l),pz(o.n),Math.max(1,(o.r-o.l)*k),Math.max(1,(o.s-o.n)*k));
    if(preview?.length){c.lineWidth=3;c.strokeStyle='#f9b842';c.beginPath();c.moveTo(px(p.x),pz(p.z));for(const v of preview)c.lineTo(px(v.x),pz(v.z));c.stroke()}
    for(const node of scene.nodes){
      c.beginPath();c.fillStyle=node===chosen?'#ffb957':visited(node)?'#557364':'#f9f1d6';c.strokeStyle='#263f3f';c.lineWidth=1.5;c.arc(px(node.x),pz(node.z),node===chosen?5.5:3.8,0,Math.PI*2);c.fill();c.stroke();
    }
    c.save();c.translate(px(p.x),pz(p.z));c.rotate(p.a);c.fillStyle='#153f77';c.strokeStyle='#fff';c.lineWidth=1.6;c.beginPath();c.moveTo(0,-7);c.lineTo(4.8,4.8);c.lineTo(0,2.5);c.lineTo(-4.8,4.8);c.closePath();c.fill();c.stroke();c.restore();
    map.onclick=e=>{const box=map.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;const best=scene.nodes.reduce((a,b)=>Math.hypot(px(b.x)-x,pz(b.z)-y)<Math.hypot(px(a.x)-x,pz(a.z)-y)?b:a);select(best)};
  }
  function select(n){
    chosen=n;preview=routeToNode(scene,p,n);walk.disabled=preview===null;
    for(const b of list.children)b.setAttribute('aria-pressed',String(scene.nodes[Number(b.dataset.index)]===n));
    caption.textContent=preview===null?'This approach is blocked.':(n.zone||n.label)+' · '+Math.ceil(preview.reduce((d,v,i)=>d+dist(i?preview[i-1]:p,v),0))+' m';
    planPaint();
  }
  function openPlan(){
    clear();cancelWalk();msg.hidden=true;plan.hidden=false;chosen=null;preview=null;list.replaceChildren();caption.textContent='Choose a stop on the floor plan.';walk.disabled=true;
    scene.nodes.forEach((node,i)=>{const b=document.createElement('button');b.textContent=(visited(node)?'✓ ':'')+(node.zone?node.zone+' · ':'')+node.label;b.dataset.index=i;b.onclick=()=>select(node);list.append(b)});
    planPaint();
  }
  el('.floorOpen').onclick=openPlan;el('.floorClose').onclick=()=>{plan.hidden=true;root.focus({preventScroll:true})};el('.outside').onclick=close;
  walk.onclick=()=>{if(preview===null||!chosen)return;plan.hidden=true;target=chosen;scene.marker=chosen;trail=preview;next=0;root.focus({preventScroll:true})};
  async function interact(){
    if(!alive||!plan.hidden||arcade||loadingArcade)return;
    const n=near;if(!n)return;
    game.city.stop(venue.id,n.label);cancelWalk();
    if(n.action==='arcade'){
      clear();loadingArcade=true;
      try{
        const {openMallArcade}=await import('./mall-arcade.js');if(!alive)return;
        arcade=openMallArcade(root,score=>{arcade=null;stamp=0;clear();if(Number.isFinite(score)){const best=game.city.arcade(score);notice('Arcade score '+score+'/5 · Personal best '+best+'/5.')}root.focus({preventScroll:true})});
      }catch{notice('The cabinet could not start. Try it again.')}finally{loadingArcade=false}
      return;
    }
    if(n.focus){p.a=Math.atan2(n.focus.x-p.x,p.z-n.focus.z);if(Number.isFinite(n.focus.y))p.pitch=Math.max(-.45,Math.min(.5,Math.atan2(n.focus.y-1.59,Math.max(1,dist(p,n.focus)))))}
    scene.present?.(n,simTime);
    audio?.venueSound?.(venue.type,'use');
    const reply=n.action?game.city.use(n.action,venue):'';
    notice(reply||n.message||n.label,7);use.blur();
  }
  use.onclick=interact;
  function key(e){
    if(!alive||arcade||loadingArcade||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if(k==='tab')return;
    if((k==='enter'||k===' ')&&document.activeElement?.tagName==='BUTTON')return;
    e.stopImmediatePropagation();e.preventDefault();if(e.type==='keyup'){held.delete(k);return}if(e.repeat)return;
    if(k==='escape'){if(!plan.hidden){plan.hidden=true;return}close();return}
    if(k==='m'){if(plan.hidden)openPlan();else plan.hidden=true;return}if(!plan.hidden)return;
    if(k==='e'||k===' '){interact();return}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k)){cancelWalk();held.add(k)}
  }
  function padMove(e){if(e.pointerId!==padId)return;const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.37),y=(r.top+r.height/2-e.clientY)/(r.height*.37),m=Math.max(1,Math.hypot(x,y));joyX=x/m;joyY=y/m;knob.style.transform='translate('+joyX*23+'px,'+(-joyY*23)+'px)'}
  pad.onpointerdown=e=>{if(padId!==null)return;e.preventDefault();cancelWalk();padId=e.pointerId;pad.setPointerCapture(e.pointerId);padMove(e)};pad.onpointermove=padMove;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===padId){padId=null;joyX=joyY=0;knob.style.transform=''}};
  canvas.onpointerdown=e=>{if(look)return;cancelWalk();e.preventDefault();look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(look?.id!==e.pointerId)return;p.a-=.006*(e.clientX-look.x);p.pitch=Math.max(-.78,Math.min(.78,p.pitch+(e.clientY-look.y)*.0046));look.x=e.clientX;look.y=e.clientY};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(look?.id===e.pointerId)look=null};
  let lastLabel='',noProgress=0;
  function frame(now){
    if(!alive)return;const dt=stamp?Math.min(.12,(now-stamp)/1000):0;stamp=now;
    if(plan.hidden&&!document.hidden&&!arcade&&!loadingArcade){
      simTime+=dt;if(simTime>nextSound){audio?.venueSound?.(venue.type,soundIndex++);nextSound=simTime+3.8+Math.random()*2.6}let dx=0,dz=0;
      if(trail&&target){
        const q=trail[next];
        if(!q||dist(p,target)<.72){
          const face=target.focus||target;if(dist(p,face)>.08)p.a=Math.atan2(face.x-p.x,p.z-face.z);
          cancelWalk();noProgress=0;
        }else{
          const d=dist(p,q),step=Math.min(d,dt*6.8);
          if(d<.16)next++;else{dx=(q.x-p.x)*step/d;dz=(q.z-p.z)*step/d;p.a+=wrap(Math.atan2(dx,-dz)-p.a)*Math.min(1,dt*7)}
        }
      }else{
        const f=joyY+Number(held.has('w')||held.has('arrowup'))-Number(held.has('s')||held.has('arrowdown')),s=joyX+Number(held.has('d'))-Number(held.has('a')),v=dt*(held.has('shift')?6:4.6)/Math.max(1,Math.hypot(f,s));
        p.a+=(Number(held.has('arrowright'))-Number(held.has('arrowleft')))*dt*1.75;
        dx=(Math.sin(p.a)*f+Math.cos(p.a)*s)*v;dz=(-Math.cos(p.a)*f+Math.sin(p.a)*s)*v;
      }
      const x=p.x,z=p.z;const sub=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.17));for(let i=0;i<sub;i++)move(scene,p,dx/sub,dz/sub);
      p.walking=Math.hypot(x-p.x,z-p.z)>.002;if(p.walking)p.step+=dt*8;
      if(trail&&Math.hypot(dx,dz)>.02){noProgress=p.walking?0:noProgress+dt;if(noProgress>1){cancelWalk();notice('Path obstructed. Choose another approach.');noProgress=0}}
      near=nearest(scene,p);const price=near?.action?game.city.price(near.action,venue):0;
      const label=near?(near.label+(price?' · $'+price:'')):'';
      if(label!==lastLabel){lastLabel=label;use.hidden=!near;use.textContent=label}
      subtitle.textContent=target?'Walking to '+(target.zone||target.label):near?(near.zone||near.label):venue.area+' · $'+Math.floor(game.cash);
      if(now>msgUntil)msg.hidden=true;if(simTime>7)el('.room-hint').hidden=true;
      if(now-drawAt>=31){paint(p,simTime,false);drawAt=now}
    }
    id=requestAnimationFrame(frame);
  }
  function onHide(){clear();if(document.hidden)saveRoom()}
  window.addEventListener('pagehide',saveRoom);document.addEventListener('visibilitychange',onHide);
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',clear);window.addEventListener('resize',planPaint);
  document.getElementById('app').append(root);root.tabIndex=-1;root.focus({preventScroll:true});game.city.visit(venue.id);saveRoom();id=requestAnimationFrame(frame);
  return close;
}
