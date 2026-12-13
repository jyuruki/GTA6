import {eyeContact} from './facial-motion.js';
import {directPerformance} from './dialogue-performance.js';
import {createOptics,name,powers} from './keeper.js';
import {title,pearl,answers} from './keeper-lines.js';
import {speechKey} from './neighborhood-script.js';
import takes from './keeper-takes.js';
import {displayName} from './crew-names.js';

export function lineTake(person,text){
  const actor=person===name?'pearl':person.toLowerCase();
  const bank=takes['keeper-'+actor];
  const take=bank?.takes[speechKey(text)];
  return take?{clip:bank.clip,take}:null;
}

// Actions on the last line commit the book. Leaving a conversation
// early never consumes the option to sign the sleeve.
export function exchange(game){
  const book=game.keeper,lead=displayName(game.protagonist);
  const part=(ids,buttons)=>ids.map((id,i)=>{
    const player=id.startsWith('+'),speaker=player?lead:name;
    return {speaker,text:player?answers[lead][id.slice(1)]:pearl[id],buttons:i===ids.length-1?buttons:null};
  });
  const ready=book.count===book.marks.length;
  if(book.complete)return part(['hello','+after','after'],[['Ask about the light','lamp'],['Ask about the ferry','boat'],['Goodbye','leave']]);
  if(ready)return part([...(book.met?[]:['found']),'+report','finish'],
    [['Sign the sleeve','hand'],['Leave it blank','keep']]);
  if(book.met){
    const seen=['home','ward','palm'].filter((_,i)=>book.has(book.marks[i]));
    return part(['wait',...seen.slice(-1)],[
      ['Directions to the glass','climb'],['Ask about the ferry','boat'],['Back to the search','leave']
    ]);
  }
  if(book.count)return part(['found','favor'],[['Ask about the record','ask'],['Keep looking','start']]);
  const arrival=game.weather?.rain>.23?'rain':game.day<.28||game.day>.76?'late':'intro';
  return part([arrival,'+hello','name'],[['Ask about the tune','ask'],['Maybe later','leave']]);
}

function talk(game,shell,ui){
  const book=game.keeper,lead=displayName(game.protagonist);
  let lines=exchange(game),at=0,current,selected=0,began=0,scene;
  const person=book.actor(),door=book.door;
  const stage={x:door.x+.48,z:door.z+1.467};
  const toward=Math.atan2(stage.x-door.x,door.z-stage.z);
  const levels=[door,stage].map(p=>ui.height(p.x,p.z));
  shell.className='keeperTalk';
  shell.innerHTML=`<section class="keeperBubble">
    <div class="keeperHeading"><span></span><small>Lantern Key</small></div>
    <p aria-live="polite"></p><div class="keeperReplies"></div>
    </section><button class="keeperLeave" aria-label="Leave conversation">×</button>`;
  const one=s=>shell.querySelector(s);
  one('.keeperLeave').onclick=ui.close;
  function respond(id){
    if(id==='leave'){ui.close();return}
    if(id==='more'){at++;show();return}
    at=0;
    const say=key=>({speaker:name,text:pearl[key]});
    const reply=key=>({speaker:lead,text:answers[lead][key]});
    if(id==='ask'){
      lines=[reply('ask'),say('record'),{...say('favor'),buttons:[['Take the bearings','start'],['Maybe later','leave']]}];
    }else if(id==='start'){
      if(!book.meet()){ui.close();return}
      lines=[reply('offer'),say('start')];
    }else if(id==='hand'||id==='keep'){
      if(!book.meet()||!book.finish(id)){ui.close();return}
      lines=[reply(id),say(id),{...say('gift'),reward:true}];
    }else lines=[say(id)];
    show();
  }
  function show(){
    current=lines[at];selected=0;
    began=performance.now();
    const script=current.speaker===lead?answers[lead]:pearl;
    const line=Object.keys(script).find(id=>script[id]===current.text);
    scene={...current,title,index:at,direction:{beat:'porch',line}};
    ui.play(current.speaker,current.text);
    one('.keeperHeading span').textContent=current.speaker;
    one('.keeperHeading small').textContent=current.reward?'+$75   /   Record unlocked':title;
    one('p').textContent=current.text;
    const choices=current.buttons||[[at+1===lines.length?'Goodbye':'Continue',at+1===lines.length?'leave':'more']];
    const replies=one('.keeperReplies');replies.replaceChildren();
    for(const [label,id] of choices){
      const b=document.createElement('button');
      b.textContent=label;b.onclick=()=>respond(id);replies.append(b);
    }
    setFocus(0);
  }
  function setFocus(step){
    const buttons=one('.keeperReplies').children;
    selected=(selected+buttons.length+step)%buttons.length;
    for(const [i,b] of Array.from(buttons).entries())b.classList.toggle('replyCurrent',i===selected);
    if(step)buttons[selected].focus({preventScroll:true});
  }
  function choose(){
    const replies=one('.keeperReplies');
    if(replies.contains(document.activeElement))document.activeElement.click();
    else replies.children[selected].click();
  }
  function key(k){
    if(['arrowright','arrowdown','d','s'].includes(k))setFocus(1);
    if(['arrowleft','arrowup','a','w'].includes(k))setFocus(-1);
    if([' ','e','enter'].includes(k))choose();
  }
  function pad(input){
    if(input.pressed('east')||input.pressed('menu'))return ui.close();
    if(input.pressed('south'))return choose();
    if(input.pressed('down')||input.pressed('right'))setFocus(1);
    if(input.pressed('up')||input.pressed('left'))setFocus(-1);
  }
  function camera(){
    // The player stands on the outside of the path. Shoot past each
    // shoulder and hold screen direction across both close-ups.
    const visitor=current.speaker===lead,small=innerWidth<innerHeight;
    const from=visitor?door:stage,to=visitor?stage:door;
    const x=from.x-1.085,z=from.z+(visitor?.019:.155);
    return {x,z,y:levels[visitor?0:1]+1.589,
      tx:to.x+(small?.014:visitor?.31:-.247),tz:to.z+(visitor?-.059:.013),
      ty:levels[visitor?1:0]+(visitor?1.361:1.302),fov:small?59:43};
  }
  function dress(frame){
    const mouth=ui.audio.voiceShape,timing=ui.audio.voiceClock;
    const duration=timing?.duration||lineTake(current.speaker,current.text)?.take[1]||4;
    const seconds=timing?.seconds??(performance.now()-began)*.001;
    const pair=[];
    frame.people=frame.people.filter(p=>p.id!==person.id&&!p.lead);
    for(const [i,speaker] of [name,lead].entries()){
      const speaking=current.speaker===speaker;
      const actor=i?{...stage,a:toward+Math.PI,lead:game.protagonist,outfit:game.outfit(game.protagonist)}:
        {...person,a:toward};
      Object.assign(actor,{y:levels[i]-ui.floor(actor.x,actor.z),pose:speaking?'talk':'watch',speaking,walk:0,speed:0});
      if(speaking&&mouth)Object.assign(actor,{lips:mouth.open,lipRound:mouth.round,emphasis:mouth.stress});
      pair.push(actor);
    }
    for(const [i,actor] of pair.entries()){
      actor.eyeContact=eyeContact(actor,pair[1-i],p=>ui.height(p.x,p.z));
      directPerformance(actor,scene,seconds,duration);
      frame.people.push(actor);
    }
  }
  show();
  return {key,pad,camera,dress};
}

function reticle(){
  const ticks=Array.from({length:120},(_,i)=>{
    const major=i%10===0,mid=i%5===0;
    const end=major?449:mid?461:467;
    return `<path transform="rotate(${i*3})" stroke-width="${major?3:1.4}" d="M0 475V${end}"/>`;
  }).join('');
  return `<svg class="brassGlass" viewBox="-500 -500 1000 1000" aria-hidden="true">
    <g stroke="currentColor" fill="none">
      <circle r="490" stroke-width="2.4"/><circle r="481" opacity=".52"/>
      ${ticks}
      <path d="M-166 0H-23M23 0H166M0-126V-23M0 23V126" stroke-width="1.8"/>
      <circle r="19" stroke-width="1.8"/><circle r="2" stroke-width="5"/>
      <path d="M-132 -8V8M-99 -7V7M-66 -8V8M132 -8V8M99 -7V7M66 -8V8M-7 -82H7M-7 -52H7M-7 82H7M-7 52H7" stroke-width="1.85"/>
    </g></svg>`;
}

function glass(game,shell,ui){
  const book=game.keeper,lens=createOptics(book);
  let drag=null,note=false;
  const held=new Set(),one=s=>shell.querySelector(s);
  shell.className='glassView';
  shell.innerHTML=`<div class="scopeWindow" aria-label="Look through the lighthouse telescope">
    ${reticle()}<div class="glassGuide"></div>
    <div class="glassScale"><span></span> • <strong></strong></div>
    </div>
    <div class="scopeHeader"><div class="scopeHead"><small>Lantern Key</small>
      <span>Keeper’s book</span></div><button class="keeperLeave" aria-label="Leave telescope">×</button></div>
    <nav class="glassMarks" aria-label="Bearings"></nav>
    <section class="glassCard">
      <div class="glassCopy" aria-live="polite">
        <small></small><strong></strong><p></p>
      </div>
      <div class="glassButtons">
        <button class="glassAim" aria-label="Center bearing">Center</button>
        <button class="glassMark">Log bearing</button>
      </div>
    </section>
    <div class="glassZoom">
      <button aria-label="Zoom in">+</button><output></output><button aria-label="Zoom out">−</button>
    </div>
    <div class="glassPan">Drag to pan<span> · 1–3 Select · C Center · + / − Zoom · E Log</span></div>`;
  const tab=one('.glassMarks'),aim=one('.glassAim'),log=one('.glassMark');
  const guide=one('.glassGuide'),vignette=one('.scopeWindow'),zoom=one('.glassZoom');
  const buttons=book.marks.map((q,i)=>{
    const b=document.createElement('button');b.setAttribute('aria-label',q.name);
    b.innerHTML='<small></small><span></span>';b.querySelector('span').textContent=q.name;
    b.onclick=()=>select(i);tab.append(b);
    return b;
  });
  const put=(el,text)=>{if(el.textContent!==text)el.textContent=text};
  function update(){
    const {q,ready,seen,power,angle,radius,bearing,pitch}=lens.read();
    const done=book.count===buttons.length;
    const read=note&&seen;
    put(one('.glassScale span'),String(Math.round(bearing)%360).padStart(3,'0')+'°');
    put(one('.glassScale strong'),(pitch>0?'+':'')+pitch.toFixed(1)+'°');
    put(zoom.querySelector('output'),power+'×');
    zoom.firstElementChild.disabled=power===powers.at(-1);
    zoom.lastElementChild.disabled=power===powers[0];
    for(const [i,b] of buttons.entries()){
      const visited=book.has(book.marks[i]);
      b.classList.toggle('entered',visited);
      b.setAttribute('aria-pressed',String(q.index===i));
      put(b.firstChild,visited?'✓':'0'+(i+1));
    }
    shell.classList.toggle('inFocus',ready);
    const needsZoom=power<q.power;
    guide.hidden=ready||read||radius<.174;
    if(!guide.hidden){
      const length=Math.min(.323,radius*.5)*Math.min(innerWidth,innerHeight);
      guide.style.transform='rotate('+angle+'rad) translateX('+length+'px)';
    }
    const cue=read?'Pearl James  ·  '+(done?'All three found':'Bearing saved'):
      seen?'In your book':ready?'In focus':needsZoom?'Zoom to '+q.power+'×':'Center the mark';
    put(one('.glassCopy small'),cue);
    put(one('.glassCopy strong'),read?q.name:q.mark);
    put(one('.glassCopy p'),read?q.note:done&&!book.complete?'Take the three bearings to Pearl by the cottage.':q.clue);
    log.disabled=!seen&&!ready;
    put(log,!seen?'Log bearing':read?(done?'Close book':'Next place'):'Listen');
    aim.setAttribute('aria-label',read?'Replay note':'Center bearing');
    put(aim,read?'Replay':'Center');
  }
  function select(i){
    note=false;ui.audio.stopVoice();lens.select(i);update();
  }
  function center(){
    if(note)ui.play(name,lens.read().q.note);
    else lens.center();
    update();
  }
  function mark(){
    const {q,seen}=lens.read();
    if(note&&seen){
      if(book.count===buttons.length)return ui.close();
      note=false;ui.audio.stopVoice();lens.next();
    }else if(seen||lens.mark()){
      note=true;ui.play(name,q.note);
    }
    update();
  }
  function magnify(delta){
    lens.zoom(delta);update();
  }
  function nudge(x,y){
    lens.pan(x,y);update();
  }
  one('.keeperLeave').onclick=ui.close;
  aim.onclick=center;log.onclick=mark;
  zoom.firstElementChild.onclick=()=>magnify(1);
  zoom.lastElementChild.onclick=()=>magnify(-1);
  shell.onwheel=e=>{e.preventDefault();magnify(-e.deltaY)};
  vignette.onpointerdown=e=>{
    if(drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    vignette.setPointerCapture(drag.id);
  };
  vignette.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const k=2/Math.min(innerWidth,innerHeight);
    nudge((drag.x-e.clientX)*k,(e.clientY-drag.y)*k);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  vignette.onlostpointercapture=vignette.onpointerup=vignette.onpointercancel=e=>{
    if(drag?.id===e.pointerId)drag=null;
  };
  const motion={arrowleft:[-1,0],arrowright:[1,0],arrowdown:[0,-1],arrowup:[0,1],a:[-1,0],d:[1,0],w:[0,1],s:[0,-1]};
  function key(k,down=true){
    if(!down){held.delete(k);return}
    if(Object.hasOwn(motion,k)){held.add(k);nudge(...motion[k].map(n=>n*.04));return}
    if(['=','+'].includes(k))magnify(1);
    else if(['-','_'].includes(k))magnify(-1);
    else if(['e',' ','enter'].includes(k))mark();
    else if(k==='c')center();
    else if(k==='q'||k==='[')select(lens.read().q.index-1);
    else if(k===']')select(lens.read().q.index+1);
    else if(['1','2','3'].includes(k))select(+k-1);
  }
  function pad(input,dt){
    if(input.pressed('east')||input.pressed('menu'))return ui.close();
    if(input.pressed('south'))return mark();
    if(input.pressed('north'))return center();
    if(input.pressed('rb')||input.pressed('up'))magnify(1);
    if(input.pressed('lb')||input.pressed('down'))magnify(-1);
    if(input.pressed('left'))select(lens.read().q.index-1);
    if(input.pressed('right'))select(lens.read().q.index+1);
    const h=input.lookX||input.moveX,v=-input.lookY||input.moveY;
    if(h||v)nudge(h*dt*1.54,v*dt*1.54);
  }
  function camera(dt){
    for(const k of held)nudge(...motion[k].map(n=>n*dt*1.311));
    return lens.camera(innerWidth/innerHeight);
  }
  update();
  return {camera,key,pad,blur:()=>held.clear(),resize:update,dress(frame){
    frame.people=frame.people.filter(p=>!p.lead);
  }};
}

export function openKeeper(game,world,audio,close){
  const zone=game.keeper.where();
  if(!zone)return null;
  const shell=document.createElement('div');
  shell.id='keepersBook';
  shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');
  shell.setAttribute('aria-label',zone==='porch'?'Talk to Pearl':'Lighthouse telescope');
  document.getElementById('app').append(shell);
  const ui={height:world.walkHeightAt,floor:world.heightAt,audio,close,
    play(speaker,text){
      const line=lineTake(speaker,text);
      audio.stopVoice();if(line)audio.speak(line.clip,line.take);
    }
  };
  const live=zone==='gallery';
  const view=(live?glass:talk)(game,shell,ui);
  if(view.resize)window.addEventListener('resize',view.resize);
  if(view.blur)window.addEventListener('blur',view.blur);
  function dispose(){
    audio.stopVoice();
    if(view.resize)window.removeEventListener('resize',view.resize);
    if(view.blur)window.removeEventListener('blur',view.blur);
    shell.remove();
  }
  return {live,dispose,camera:view.camera,controller:view.pad,
    key(event,k,down=true){
      if(k==='Tab'||k==='tab')return;
      event.preventDefault();
      if(event.repeat)return;
      if(k==='escape'){if(down)close();return}
      if(down&&event.target?.tagName==='BUTTON'&&['enter',' '].includes(k)&&
        document.activeElement?.matches(':focus-visible')&&shell.contains(event.target)){
        event.target.click();return;
      }
      if(down||live)view.key(k,down);
    },
    dress(frame){
      frame.target=null;frame.items=[];frame.fx=[];frame.airUnits=[];
      view.dress(frame);
    }
  };
}
