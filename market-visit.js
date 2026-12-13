import {handsFree,shopLoad} from './shopping.js';
import {turnInPlace} from './locomotion.js';
import {clearLeg} from './venue-routes.js';
import {cookbook,catalog} from './kitchen.js';
import {speechKey} from './neighborhood-script.js';
import {marketVoices,branches} from './market-lines.js';
import recordings from './market-takes.js';

const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const clamp=(v,a)=>Math.max(-a,Math.min(v,a));
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);

export function marketTake(role,key){
  const {name,lines}=marketVoices[role];
  const text=lines[key],bank=recordings['market-'+role];
  const take=bank.takes[speechKey(text)];
  return {role,key,name,text,take,clip:take?bank.clip:null,lead:0,caption:name+' · '+text};
}

// Integrate a smooth stop and restart. Pausing a shopper should never
// advance them to the other end of the aisle when the conversation ends.
const interruptions=new WeakMap();
const braking=.34,turning=.85;
function lostTime(t){
  if(t<=0)return 0;
  if(t>=braking)return t-.5*braking;
  const u=t/braking;
  return braking*u**3*(1-.5*u);
}
function pauseBuyer(actor,guest,start,duration){
  let stop=interruptions.get(actor);
  if(stop&&start<stop.end){stop.end=Math.max(stop.end,start+duration);return}
  const base=stop?.base||actor.route;
  const lost=stop?start-baseTime(stop,start):0;
  const begin=base(start-lost+.5*braking);
  const yaw=clamp(turn(heading(begin,guest)-begin.a),1.51);
  stop={base,guest,start,end:start+duration,lost,yaw};
  interruptions.set(actor,stop);
  actor.route=t=>{
    const at=base(baseTime(stop,t)),after=t-stop.end;
    if(t<start||after>turning+braking)return at;
    const inTurn=(t-start-braking)/turning,outTurn=after/turning;
    const facing=ease(inTurn)-ease(outTurn);
    const weight=ease((t-start)/braking)-ease((after-turning)/braking);
    at.a+=yaw*facing;
    at.speed*=1-weight;
    const state=at.activity;
    state.gaitBlend*=1-weight;
    if(weight===1){
      state.footwork=inTurn<1?turnInPlace(at.walk,yaw,inTurn):
        outTurn>0?turnInPlace(at.walk,-yaw,outTurn):null;
    }
    const attention=ease((t-start)/.43)-ease((after+.12)/.58);
    const gaze=state.eyeContact;
    gaze.yaw+=attention*(clamp(turn(heading(at,guest)-at.a),.89)-gaze.yaw);
    gaze.pitch+=attention*(.043-gaze.pitch);
    gaze.distance+=attention*(Math.max(.5,range(guest,at))-gaze.distance);
    state.shopList.read*=1-attention;
    return at;
  };
}
function baseTime(stop,t){
  return t-stop.lost-lostTime(t-stop.start)+lostTime(t-stop.end-turning);
}

function tillKey(store,kitchen,day,receipt,visits){
  const grove=store==='palmmarket';
  if(receipt){
    const has=group=>receipt.rows.some(r=>r.product.section===group);
    if(receipt.count>=10)return 'heavy';
    if(receipt.rows.some(r=>r.product.id==='eggs'))return 'fragile';
    if(grove&&has('fruit'))return 'fruit';
    if(!grove&&receipt.rows.some(r=>['snapper','shrimp'].includes(r.product.id)))return 'fish';
    return 'paid';
  }
  const {list,orders}=kitchen.data;
  const {count}=kitchen.basket(store);
  if(count>=14)return 'full';
  if(list&&count&&!kitchen.missing(list,store).length)return 'complete';
  if(count)return 'queued';
  if(Object.keys(orders[store].sold).length)return 'again';
  if(visits)return 'empty';
  return day<.22||day>.8?'night':day<.47?'welcome':'hello';
}

function deliKey(store,kitchen,visits){
  const {list,orders}=kitchen.data;
  const needed=kitchen.missing(list,store).find(k=>catalog[k].section==='deli');
  if(needed)return kitchen.display(store,needed).left?needed:'sold';
  const picked=Object.keys(orders[store].items).find(k=>catalog[k].section==='deli');
  return picked||(visits?'premium':'hello');
}

// A visit has its own quiet periods. The pantry and current recipe live
// in the existing save. No audio clock or transient actor enters that save.
export function createMarketVisit(store,scene,game,notice){
  const names=branches[store],kitchen=game.city.kitchen;
  const staff=scene.liveActors||[];
  const speaker=actor=>store+'/entry/'+actor.id;
  const tag=actor=>names[staff.indexOf(actor)];
  const visitors=staff.filter(a=>a.route);
  const counters=staff.filter(a=>a.role==='cashier'||a.role==='deli');
  const visits=new Map(),near=new Set();
  let playing,choice,buyer,guest,quiet=0,receipt;
  const time=()=>game.time;
  let nearby,lastWalk=time(),previous=lastWalk,attention=0;
  function ready(actor){
    const id=speaker(actor);
    nearby??=game.streetActors?.()||[];
    const person=nearby.find(p=>p.id===id);
    return !game.streetActors||person&&!person.duel&&!person.returning&&!person.incapacitated;
  }
  function say(actor,key){
    const cue=marketTake(tag(actor),key);
    cue.speaker=speaker(actor);
    cue.at=time();cue.end=cue.at+(cue.take?.[1]||3.7)+.58;
    playing={actor,cue,distance:0};
    quiet=cue.end+2;
    return cue;
  }
  function update(p){
    guest=p;nearby=null;
    const now=time(),dt=Math.max(0,Math.min(.25,now-previous));
    previous=now;
    if(p.walking||playing||!kitchen.data.list)lastWalk=now;
    const glance=(now-lastWalk)%13;
    const target=glance>.51&&glance<3.63?1:0;
    attention=Math.max(0,Math.min(1,attention+(target?dt/.85:-dt/.61)));
    if(playing){
      const {actor,cue}=playing;
      playing.distance=range(p,actor.route?.(now)||actor);
      if(now>=cue.end||playing.distance>6.3||!ready(actor))playing=null;
    }
    // Keep the offer for as long as the player stands reading it, even
    // after the shopper resumes browsing. No race with a final touch.
    if(choice&&(range(choice,p)>1.63||!ready(choice.actor)))choice=null;
    buyer=null;
    let best=2.51;
    for(const actor of visitors){
      const end=interruptions.get(actor)?.end;
      if(playing?.actor===actor||now>=end&&now<end+turning+braking)continue;
      const at=actor.route(now),d=range(at,p);
      if(d>best||d>.86&&Math.cos(heading(p,at)-p.a)<-.14||!clearLeg(scene,p,at)||!ready(actor))continue;
      best=d;buyer=actor;
    }
    for(const actor of counters){
      const till=actor.role==='cashier',d=range(actor,p);
      const paid=till&&receipt;
      if(d>4.4){near.delete(actor);if(till)receipt=null;continue}
      if(!paid&&(near.has(actor)||p.z<actor.z+1||d>3.13||now<quiet))continue;
      if(!ready(actor))continue;
      const n=visits.get(actor)||0;
      const key=till?tillKey(store,kitchen,game.day,paid,n):deliKey(store,kitchen,n);
      say(actor,key);
      visits.set(actor,n+1);near.add(actor);
      if(paid)receipt=null;
    }
  }
  function talk(){
    nearby=null;
    if(choice){
      const id=choice.recipe;
      kitchen.track(id);
      notice('Shopping list · '+cookbook[id].name);
      choice=null;
      return;
    }
    if(!buyer||playing?.actor===buyer||!ready(buyer))return;
    const {recipe}=marketVoices[tag(buyer)];
    const current=kitchen.data.list===recipe,complete=!kitchen.missing(recipe,store).length;
    const cue=say(buyer,complete?'ready':current?'hint':'idea');
    cue.conversation=true;
    const until=cue.end+3.4;
    pauseBuyer(buyer,guest,time(),until-time());
    if(!current)choice={actor:buyer,recipe,x:guest.x,z:guest.z};
  }
  return {
    update,talk,paid(bill){receipt=bill},
    outfit(person){
      if(!handsFree(person))return;
      person.shopBag=shopLoad(person,store,kitchen.data.orders[store].items);
      if(!kitchen.data.list||person.pose==='phone')return;
      const read=ease(attention);
      person.shopList={read};
      person.eyeContact={yaw:.38*read,pitch:-.71*read,distance:2-1.52*read};
    },
    get label(){
      if(choice)return 'Track · '+cookbook[choice.recipe].name;
      return buyer?'Ask '+marketVoices[tag(buyer)].name:null;
    },
    get call(){
      if(!playing)return null;
      const {cue,distance}=playing;
      return {cue,distance,age:time()-cue.at};
    }
  };
}
