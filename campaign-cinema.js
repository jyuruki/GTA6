// All shot positions, including the remote end of a phone call, are locations
// in the running world. The director only edits the frame passed to the renderer.
import {eyeContact,eyeHeight} from './facial-motion.js';
import {stridePhase} from './locomotion.js';
import {actorMovement,articulatePoint} from './actor-model.js';
import {isExposureSet} from './exposure-scenery.js';
import {openFloor} from './venue-routes.js';
import {storyContactActor} from './story-contacts.js';

const leads=['Lucia','Jason'];
const wardrobe={
  Lucia:'#b1574c',Jason:'#b5b99e',Rafe:'#879252','Sol':'#773397',Cleo:'#c86c38',
  Host:'#bd9147',Dockhand:'#7e664d',Glassmaker:'#ac6860',Alma:'#bd9147',Inez:'#428e89',Rosa:'#ac6860',
  'Captain Ward':'#476a86',Nell:'#765d85',June:'#426e88'
};
const actions={
  'Spare Keys':{outro:'key'},
  'Dead Air':{outro:'recorder'},
  'Last Light':{outro:'camera'},
  'The Last Broadcast':{intro:'recorder',meeting:'recorder',outro:'recorder'},
  'Borrowed Time':{intro:'tape',meeting:'tape',outro:'tape'},
  'The Morning Edition':{intro:'paper',meeting:'paper',outro:'paper'},
  'The Bent Corner':{intro:'print',outro:'print'},
  'House Lights':{intro:'paper',outro:'paper'},
  'The Last Picture Show':{intro:'reel',meeting:'reel',outro:'reel'},
  'Carbon Copy':{intro:'paper',outro:'letter'},
  'The Floating Palace':{intro:'paper',meeting:'letter',outro:'letter'},
  'Return Address':{intro:'letter',outro:'letter'},
  'Paper Transfer':{intro:'ticket',meeting:'ticket',outro:'tin'},
  'One Pot':{intro:'paper',meeting:'bowl',outro:'reel'},
  'The Work Print':{intro:'reel',meeting:'print',outro:'reel'},
  'Room Tone':{intro:'recorder',meeting:'recorder',outro:'tape'},
  'House Call':{intro:'key',outro:'ticket'},
  'The Seventeenth Chair':{intro:'ticket',meeting:'reel'},
  'Next Thursday':{intro:'recorder',meeting:'ticket',outro:'key'}
};
const facing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x)};
const blend=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});

export function lineDuration(scene,voiceDuration=0){
  const words=scene.text.trim().split(/\s+/).length;
  if(voiceDuration>0){
    // Keep a reading floor for captions without a long dead beat after
    // a quick exchange. Late audio starts extend this in the game loop.
    return Math.max(2.8,Math.min(12,.55+words/3.55),voiceDuration+(scene.index===1?.63:.42));
  }
  return Math.max(3.3,Math.min(12,.85+words/2.55))+(scene.index===1?.8:.35);
}

function actorsInShot(names){
  if(names.length===1)return [[0,0]];
  return names.length===2?[[-.84,.02],[.84,-.16]]:[[-1.02,.09],[.89,.29],[.00,-1.00],[1.63,-.76]];
}
function local(set,x,z){
  return {x:set.origin.x-set.nz*x+set.nx*z,z:set.origin.z+set.nx*x+set.nz*z};
}
function circleInBox(p,b,r){
  const x=p.x-b.x,z=p.z-b.z;
  if(b.r)return x*x+z*z<(r+b.r)**2;
  const a=b.a||0,c=Math.cos(a),s=Math.sin(a);
  return Math.hypot(Math.max(0,Math.abs(x*c+z*s)-b.w/2),Math.max(0,Math.abs(z*c-x*s)-b.d/2))<r;
}
function clipEye(focus,eye,clip,world){
  clip?.(focus,focus.y,eye);
  world.clipRoomCamera?.(focus,focus.y,eye);
  return eye;
}

function chooseSet(world,game,names,remote,clip){
  const player=game.player,car=remote?null:game.vehicle;
  const anchor=remote||player,room=!remote&&game.interior&&world.streamedRoom?.(game.interior);
  const floor=p=>room?(player.worldY??room.y):((world.walkHeightAt||world.heightAt)?.(p.x,p.z)||0);
  const solids=room?[]:[...(world.blocks||[]),...(world.solids||[])].filter(b=>
    distance(b,anchor)<14+(b.r||Math.hypot(b.w,b.d)*.5));
  const parked=(game.cars||[]).filter(c=>distance(c,anchor)<11).map(c=>({...c,w:2.08,d:c.style==='van'?5.1:4.7}));
  function clear(p){
    if(room){
      const q=room.place.toLocal(p);
      return openFloor(room.scene,q.x,q.z);
    }
    return world.ground?.(p.x,p.z)!=='water'&&
      !solids.some(b=>circleInBox(p,b,.29))&&!parked.some(c=>circleInBox(p,c,.33));
  }
  const positions=actorsInShot(names),base=car?.a??anchor.a??0;
  let best,bestScore=-Infinity;
  // Work from the outside of the parked car inward. At a counter or pier the
  // same trial finds a clear eyeline and keeps each performer on a usable floor.
  for(const offset of [0,Math.PI,Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4]){
    const a=base+offset,nx=Math.cos(a),nz=Math.sin(a);
    for(const space of (car?[2.16,3.1]:[0,1.05])){
      const origin={x:anchor.x+nx*space,z:anchor.z+nz*space};
      const set={origin,nx,nz,floor},spots=positions.slice(0,names.length).map(([x,z])=>local(set,x,z));
      const goal={...origin,y:floor(origin)+1.32};
      const dest=local(set,1.32,room?3.5:6.7),eye=clipEye(goal,{...dest,y:floor(dest)+(room?1.65:2.4)},clip,world);
      let score=30*spots.filter(clear).length+Math.min(1,distance(eye,goal)/distance(dest,goal))*5;
      score-=Math.abs(offset)*.048+space*.025;
      if(!clear(dest))score-=1.6;
      if(score>bestScore){bestScore=score;best={...set,spots,room,car}}
    }
  }
  const cast=names.map((name,i)=>{
    const p=best.spots[i],at=best.floor(p),color=wardrobe[name]||'#987e70';
    const contactName=name==='Host'?'Alma':name==='Glassmaker'?'Rosa':name;
    const identity=leads.includes(name)?{lead:name,color}:storyContactActor({...p,name:contactName,color,a:0});
    return {...identity,...p,cinemaName:name,y:at-(world.heightAt?.(p.x,p.z)||0),walk:0};
  });
  const entrance={x:cast[0].x+best.nz*.67,z:cast[0].z-best.nx*.67};
  return {...best,cast,entrance:clear(entrance)?entrance:null};
}

// The two steps into the scene finish at .474 s and 1.096 s. Resolve the
// sole targets from absolute marks so the live scene can skip frames
// or start on the reply without accumulating any slide.
function arrivalSteps(a,set,index,t){
  const moving=index===0,mark=set.spots[index];
  const step=(lo,hi)=>ease((t-lo)/(hi-lo));
  const right=step(.0,.474),left=step(.543,1.096);
  const first=Math.sin(Math.PI*right),last=Math.sin(Math.PI*left);
  const sway=moving?first-last:0,strength=moving?.566*(first+last):0;
  const c=Math.cos(a.a),s=Math.sin(a.a);
  const phase=.038+(right+left)*Math.PI;
  const feet=[-1,1].map(sign=>{
    const u=sign>0?right:left;
    const lift=moving?.072*Math.sin(Math.PI*u):0;
    const start=sign>0?-.746:-.554,end=sign>0?-.121:.099;
    const along=moving?mix(start,end,u):sign*.052;
    const x=mark.x-along*set.nz-a.x,z=mark.z+along*set.nx-a.z;
    return {side:sign*.119,z:0,ox:c*x+s*z,oz:c*z-s*x,oa:0,
      yaw:sign*.104,pitch:-1.935*lift*Math.sin(2*Math.PI*u),
      contact:lift<.000001,lift,fixedLift:true,cycle:.6+.4*u,strength:1};
  });
  a.walk=phase;
  a.footwork={phase,feet,strength,weight:-.033*sway,twist:.61*sway,rise:-.014*strength,
    jog:0,run:0,center:0,direction:0,contact:.6};
}

function handAt(actor,time){
  const [x,y,z]=articulatePoint([.23,1.26,-.35,17],actorMovement(actor,time));
  const c=Math.cos(actor.a),s=Math.sin(actor.a);
  return {x:actor.x+c*x-s*z,z:actor.z+s*x+c*z,y};
}

// Rosa signs off in front of the customer's actual window. The two
// leads are behind the camera. Stage the glassmaker on the apron and
// leave the shop entrance open to passers-by after the cut.
function revealSunrise(frame,pane,world,time){
  const set={origin:pane,nx:Math.sin(pane.a),nz:-Math.cos(pane.a)};
  const pos=local(set,1.265,.717);
  const floor=world.walkHeightAt?.(pos.x,pos.z)??world.heightAt?.(pos.x,pos.z)??0;
  const y=floor-(world.heightAt?.(pos.x,pos.z)||0);
  const portrait=typeof innerWidth==='number'&&innerHeight>innerWidth;
  const dolly=frame.reducedMotion?0:ease(time/2.61);
  const viewer=local(set,-1.128,3.661),a=facing(pos,viewer)+.094;
  const rosa={...storyContactActor({...pos,a,name:'Rosa',color:wardrobe.Rosa}),
    ...pos,y,a,cinemaName:'Rosa',pose:'talk',walk:0,eyeContact:{yaw:-.094,pitch:.021,distance:3.8}};
  const insert=time>=2.62;
  let focus,eye,ty,fov;
  if(!insert){
    focus=local(set,portrait?1.116:.905,.62);
    eye=local(set,.181+dolly*.151,2.592-.159*dolly);
    ty=floor+eyeHeight(rosa)-(portrait?.21:.117);
    fov=portrait?42:29;
  }else{
    const shift=frame.reducedMotion?0:ease((time-2.62)/2.6);
    focus=local(set,portrait?.241:-.047,0);
    // Fit the entire brass border above the subtitle safe area.
    const aspect=typeof innerHeight==='number'?innerWidth/innerHeight:16/9;
    const reach=portrait?Math.max(4.54,2.941/aspect):5.364;
    eye=local(set,(portrait?.047:-.884)+.651*shift,reach+.407*(1-shift));
    ty=pane.y+(portrait?.828:.646);
    fov=portrait?61:40;
  }
  frame.cam={...eye,y:floor+1.611,tx:focus.x,ty,tz:focus.z,fov,optics:fov<32};
  frame.people=frame.people.filter(p=>!leads.includes(p.lead)&&distance(p,pane)>5.75).concat(rosa);
  frame.cars=frame.cars.filter(v=>distance(v,pane)>6.8);
  frame.target=null;frame.items=[];frame.sunriseWindow=pane;
  return true;
}

export function createCampaignCinema(world,clip){
  let last=null;
  function stage(frame,scene,game,elapsed){
    const direction=scene?.direction;
    if(!direction){last=null;return false}
    const episode=direction.episode||scene.title,beat=direction.beat||'meeting';
    if(episode==='Sugar Glass'&&beat==='outro'&&game.sunriseWindow)
      return revealSunrise(frame,game.sunriseWindow,world,elapsed);
    const phone=episode==='Night Freight'&&beat==='intro';
    const caller=phone&&scene.speaker==='Rafe';
    const destination=caller?'beach':direction.cutaway;
    const remote=typeof destination==='string'?world.places.find(p=>p.id===destination):destination;
    const names=caller?['Rafe']:Array.from(new Set([...(direction.cast||[scene.speaker]),...leads]))
      .filter(name=>!phone||name!=='Rafe').slice(0,4);
    const here=remote||game.player;
    const key=[episode,beat,direction.place,here.x,here.z,names.join(),game.interior?.id].join('|');
    if(!last||last.key!==key||last.game!==game){
      last={game,key,set:chooseSet(world,game,names,remote,clip)};
    }
    const set=last.set,cast=set.cast;
    const arrival=beat==='intro'&&scene.index===1&&!remote&&set.entrance&&!frame.reducedMotion;
    const marked=(episode==='Last Light'||episode==='Sugar Glass')&&beat==='intro'&&cast.length===2;
    const u=arrival?Math.min(1,Math.max(0,elapsed/1.38)):1;
    const approach=marked?1-(1-u)**1.59:ease(u);
    const arrivalActor=cast[0],mark=set.spots[0];
    Object.assign(arrivalActor,blend(set.entrance||mark,mark,approach));
    arrivalActor.y=set.floor(arrivalActor)-(world.heightAt?.(arrivalActor.x,arrivalActor.z)||0);
    const entry=approach<1?distance(set.entrance,mark):0;
    arrivalActor.speed=entry/1.38;
    arrivalActor.walk=approach<1?stridePhase(.01,approach*entry,arrivalActor.speed):0;
    arrivalActor.gaitBlend=approach<1?Math.sin(Math.PI*approach):0;
    const speaker=cast.find(a=>a.cinemaName===scene.speaker)||cast[0];
    const others=cast.filter(a=>a!==speaker);
    const listener=others.find(a=>a.lead===game.protagonist)||others[0];
    const prop=actions[episode]?.[beat];
    // Keep the object with the same actor when the other person answers.
    const holder=prop&&(cast.find(a=>!a.lead)||cast.find(a=>a.lead==='Lucia')||speaker);
    for(const a of cast){
      const to=a===speaker?listener:speaker;
      const i=marked?cast.indexOf(a):-1,here=marked?set.spots[i]:a;
      a.a=marked?facing(here,set.spots[1-i]):to?facing(a,to):facing(a,local(set,-.60,2.7));
      // Cheat eyelines a little toward the common camera side.
      const cameraYaw=facing(here,local(set,0,3.3));
      a.a+=Math.atan2(Math.sin(cameraYaw-a.a),Math.cos(cameraYaw-a.a))*.21;
      a.pose=phone&&(caller||a===speaker)?'phone':a===speaker?'talk':'watch';
      if(marked)arrivalSteps(a,set,i,arrival?elapsed:1.38);
      if(to&&a.pose!=='phone')a.eyeContact=eyeContact(a,to,set.floor);
      a.cinemaProp=a===holder?prop:null;
    }
    frame.people=frame.people.filter(p=>!leads.includes(p.lead)&&
      !cast.some(a=>distance(p,a)<.95)&&
      !(p.contact&&distance(p,set.origin)<7)&&
      !(p.role==='performer'&&cast.some(a=>a.cinemaName==='Sol')&&distance(p,set.origin)<6))
      .concat(cast);
    // Removing occupancy from a render-only copy prevents a second lead from
    // appearing through the window while the same person stands at the curb.
    if(set.car)frame.cars=frame.cars.map(c=>c===set.car?{...c,driver:null,occupied:false,
      inactiveLead:null,waitingDriver:false,boarding:null}:c);
    frame.target=null;
    frame.items=(frame.items||[]).filter(isExposureSet);
    const first=scene.index===1;
    const wide=first&&!set.room&&!caller&&elapsed<(beat==='intro'?1.52:1.05);
    const insert=holder&&first&&!wide&&elapsed<(set.room?1.45:2.85);
    const portrait=typeof innerWidth==='number'&&innerWidth<innerHeight;
    const dolly=frame.reducedMotion?0:ease(elapsed/4.5);
    let focus,eye,height,aimHeight,fov;
    if(wide){
      focus=blend(set.origin,listener||speaker,.13);
      const distanceBack=set.car?7.4:6.5;
      eye=local(set,2.25-.65*dolly,distanceBack-.50*dolly);
      height=2.48;aimHeight=.95;fov=portrait?62:49;
    }else if(insert){
      const hand=handAt(holder,frame.time);
      focus=hand;aimHeight=hand.y;
      const co=Math.cos(holder.a),si=Math.sin(holder.a);
      eye={x:hand.x+si*.62+co*.13,z:hand.z-co*.62+si*.13};
      height=hand.y+.13;fov=43;
    }else{
      // Camera and reverse both stay on this side of the line of action.
      // A little of the listener's shoulder locates the answer in the scene.
      const group=first&&scene.count>1&&others.length>0&&beat==='intro'&&!phone&&elapsed<2.45;
      const sign=(speaker.x-set.origin.x)*-set.nz+(speaker.z-set.origin.z)*set.nx>0?1:-1;
      if(group){
        focus=blend(speaker,listener,.46);
        const reach=(portrait?4.30:2.85)-.11*dolly;
        eye={x:focus.x+set.nx*reach+set.nz*sign*.71,z:focus.z+set.nz*reach-set.nx*sign*.71};
        height=1.51;aimHeight=1.26;fov=portrait?52:42;
      }else{
        const shoulder=listener&&others.length===1&&!phone&&!set.room;
        focus=blend(speaker,listener||speaker,portrait?.037:shoulder?.133:.067);
        const reach=(shoulder?1.09:1.47)-.085*dolly;
        const across=sign*(shoulder?1.69:.947);
        eye={x:focus.x+set.nx*reach+set.nz*across,z:focus.z+set.nz*reach-set.nx*across};
        const level=eyeHeight(speaker);
        height=level+.028;aimHeight=level-(portrait?.157:.104);
        fov=shoulder?(portrait?38:28):portrait?45:37;
      }
    }
    const target={...focus,y:set.floor(focus)+aimHeight};
    const cam=clipEye(target,{...eye,y:set.floor(eye)+height},clip,world);
    // A wall can shorten the camera arm. Open the lens to preserve the
    // visible height of the person after clipping in a narrow location.
    const ratio=distance(eye,target)/Math.max(.1,distance(cam,target));
    if(ratio>1.005&&!wide&&!insert)fov=Math.min(76,Math.atan(Math.tan(fov*Math.PI/360)*ratio)*360/Math.PI);
    frame.cam={...cam,tx:target.x,ty:target.y,tz:target.z,fov,optics:fov<32};
    if(!wide){
      const dx=target.x-cam.x,dz=target.z-cam.z,len=Math.hypot(dx,dz)||1;
      // Keep a passing extra from covering a face or hand on the reverse.
      frame.people=frame.people.filter(p=>{
        if(p.cinemaName)return true;
        const rx=p.x-cam.x,rz=p.z-cam.z,along=(rx*dx+rz*dz)/len;
        return along<0||along>len+.5||Math.abs(rx*dz-rz*dx)/len>.67;
      });
    }
    return true;
  }
  return {stage,duration:lineDuration};
}
