import {eyeContact,eyeHeight} from './facial-motion.js';

export function neighborScene(root,onChoice){
  const group=root.querySelector('#neighborChoices');
  let last=null;
  function refresh(sc){
    if(sc===last)return;
    last=sc;
    root.classList.toggle('street-chat',!!sc);
    group.replaceChildren();
    const choices=sc?.choices||[];
    group.hidden=!choices.length;
    root.querySelector('#next').hidden=!!choices.length;
    for(const [index,[id,text]] of choices.entries()){
      const b=document.createElement('button');
      b.type='button';b.dataset.reply=id;
      b.setAttribute('aria-keyshortcuts',String(index+1));
      const key=document.createElement('kbd');
      key.textContent=String(index+1);key.setAttribute('aria-hidden','true');
      b.append(key,document.createTextNode(text));b.onclick=()=>onChoice(id);
      group.append(b);
    }
  }
  function key(e,k){
    const options=[...group.children];
    if(!last||!options.length)return false;
    const selected=options.indexOf(document.activeElement);
    if(['arrowdown','arrowright','arrowleft','arrowup'].includes(k)){
      const d=k==='arrowdown'||k==='arrowright'?1:-1;
      options[selected<0?d>0?0:options.length-1:(selected+d+options.length)%options.length].focus();
    }else if(/^[1-4]$/.test(k))options[Number(k)-1]?.click();
    else if(['enter',' ','e'].includes(k)){
      if(selected>=0)options[selected].click();
      else if(document.activeElement?.id==='skipScene')document.activeElement.click();
      else options[0].focus();
    }else return false;
    e.preventDefault();return true;
  }
  return {refresh,key};
}

function note(row,text,style=''){
  const p=document.createElement('p');
  p.className='neighbor-note '+style;p.textContent=text;row.append(p);
}
export function neighborJournal(game,{page,button,finishPage,back,close,guide}){
  const n=game.neighbors;
  function show(){
    const locals=n.contacts,f=n.favor;
    const row=page('Neighbors',locals.length+(locals.length===1?' contact':' contacts')+'   ·   '+n.completed+(n.completed===1?' favor':' favors')+' completed',back);
    row.closest('#menu').dataset.page='neighbors';
    if(f){
      note(row,(f.done?'Ready to report':'Current favor')+'   /   '+f.name+'   ·   $'+f.pay,'neighbor-label');
      note(row,f.text+(f.progress?'   '+f.progress:''));
      if(!f.done&&f.kind!=='hello')button(row,'Get directions',()=>guide(f.kind));
      const phone=button(row,(f.done?'Report back to ':'Call ')+f.name,()=>dial(f.id));
      phone.disabled=!n.canCall;
      button(row,'Cancel favor',()=>cancel(f));
    }
    if(!locals.length)note(row,'Walk up to someone on the sidewalk and choose Talk or press T. Ask about their day, offer advice or take on a favor. You can call them here later.');
    else{
      if(!n.canCall)note(row,'To place a call, finish your current activity and stand outside on foot.');
      note(row,'Contacts   /   Recent first','neighbor-label');
      for(const r of locals){
        const b=button(row,r.name+'  ·  '+r.job,()=>details(r));
        if(r.news)b.append('   •   New story');
        else if(r.trust===3)b.append('   •   Friend');
      }
    }
    finishPage(row,back);
  }
  function dial(id){if(n.call(id))close()}
  function details(r){
    const row=page(r.name,r.job+'   ·   '+['','Acquaintance','Neighbor','Friend'][r.trust],show);
    row.closest('#menu').dataset.page='neighbors';
    note(row,'Last seen in '+r.place+'   ·   '+r.talks+(r.talks===1?' visit':' visits'));
    if(r.choice){
      note(row,'Your advice','neighbor-label');note(row,r.choice);
      if(r.update)note(row,'“'+r.update+'”');
      else note(row,r.news?'Call to find out what happened.':'Give them some time to try it.');
    }
    if(r.helped)note(row,'Favor completed','neighbor-label');
    const call=button(row,'Call '+r.name,()=>dial(r.id));call.disabled=!n.canCall;
    if(!n.canCall)note(row,'Call from outside, on foot, between activities.');
    finishPage(row,show);
  }
  function cancel(f){
    const row=page('Cancel favor?',f.name,show);
    row.closest('#menu').dataset.page='neighbors';
    note(row,'Canceling clears progress on this favor. You can offer to help again later.');
    button(row,'Keep the favor',show);
    button(row,'Cancel this favor',()=>{n.cancel(f.id);show()});
    finishPage(row,show);
  }
  show();
}

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const yaw=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);

// Build a pair of reverse angles at the actual point of contact. Both
// angles stay on the same side of the line of sight. Try the opposite
// curb if the camera boom would run into scenery or a parked car.
export function stageNeighbor(frame,sc,s,world,clock,clip,aspect){
  const lead=frame.people.find(p=>p.lead===s.protagonist)||{...s.player,lead:s.protagonist};
  const local=!sc.call&&frame.people.find(p=>p.id===sc.actorId);
  const hero={...lead,walk:0,speed:0,pose:sc.call?'phone':sc.lead?'talk':'watch'};
  const other=local&&{...local,walk:0,speed:0,pose:sc.lead?'watch':'talk'};
  hero.speaking=sc.lead;
  if(other){
    if(gap(hero,other)<.62){
      const a=gap(hero,other)<.03?hero.a:yaw(hero,other);
      other.x=hero.x+.74*Math.sin(a);other.z=hero.z-.74*Math.cos(a);
    }
    hero.a=yaw(hero,other);other.a=yaw(other,hero);other.speaking=!sc.lead;
    const floor=p=>world.heightAt?.(p.x,p.z)||0;
    hero.eyeContact=eyeContact(hero,other,floor);
    other.eyeContact=eyeContact(other,hero,floor);
  }
  const actor=!other||sc.lead?hero:other;
  const ground=world.heightAt?.(actor.x,actor.z)||0;
  const focus=ground+eyeHeight(actor);
  const narrow=aspect<.84,short=aspect>1.68;
  const distance=(narrow?1.76:1.64)-(frame.reducedMotion?0:.064*Math.min(1,clock/6));
  const side=actor===hero?1:-1;
  let best=null,score=-Infinity;
  const others=frame.people.filter(p=>p!==local&&p!==lead);
  for(const angle of [.52,-.52,.86,-.86,1.22,-1.22,0]){
    const a=actor.a+side*angle,sin=Math.sin(a),cos=Math.cos(a);
    const eye={x:actor.x+sin*distance,z:actor.z-cos*distance,y:focus+.035};
    clip?.(actor,focus,eye);
    const d=gap(actor,eye);
    let rank=d-Math.abs(angle)*.16;
    if(frame.cars.some(v=>!v.hidden&&gap(eye,v)<1.42&&gap(actor,v)>1.15))rank-=1.8;
    const listener=actor===hero?other:hero;
    if(listener&&gap(eye,listener)<.58)rank-=2;
    if(others.some(p=>gap(eye,p)<.5))rank-=1;
    if(rank>score){
      const leadRoom=narrow?0:short?.11:Math.sign(angle)*side*.125;
      const fov=(narrow?48:40)+Math.min(22,Math.max(0,1.35-d)*24);
      best={...eye,tx:actor.x+cos*leadRoom,tz:actor.z+sin*leadRoom,ty:focus-d*(narrow?.211:short?.151:.125),fov};
      score=rank;
    }
    if(rank>distance-.1)break;
  }
  frame.people=others.filter(p=>gap(p,best)>.54);
  frame.people.push(hero);
  if(other)frame.people.push(other);
  frame.cam=best;frame.target=null;frame.items=[];
}
