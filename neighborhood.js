import {neighborStories,neighborVoice,smallTalk,crewTalk} from './neighborhood-script.js';
import {working,residentSnapshot} from './street-life.js';
import {residentStyle} from './resident-style.js';
import {castKey} from './studio-actor.js';

const contactsLimit=40;
const favors={
  cook:['Finish a recipe in your kitchen.',45],
  groceries:['Buy fresh groceries at either market.',22],
  basket:['Finish one pickup game, singles or doubles.',75],
  bowl:['Play ten frames at Palm Lanes.',85],
  flight:['Complete a Coast Air flight.',95],
  transit:['Ride a bus or train to another stop.',35],
  hike:['Finish a marked hiking trail at the lookout.',110],
  hello:['Talk to two other residents.',18]
};
const int=(n,max=1e8)=>Number.isSafeInteger(n)&&n>=0?Math.min(max,n):0;
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=100;
const hasAdvice=r=>r.answer===0||r.answer===1;
const jobName=r=>neighborStories[r.job].job;
const trust=r=>1+Number(hasAdvice(r))+Number(r.helped);
const point=p=>({x:p.x,z:p.z});

// Track real achievements since acceptance. A previous win, an abandoned
// match, opening a shop, or loading the same save cannot satisfy a request.
function proof(s,key){
  switch(key){
    case 'basket':return s.sports.record.games;
    case 'bowl':return s.sports.record.bowlingGames;
    case 'cook':return s.city.record.food.cooked;
    case 'groceries':return s.city.record.food.spent;
    case 'flight':return s.airline.flights;
    case 'transit':return s.transit.trips;
    case 'hike':return Object.values(s.hiking.snapshot()).reduce((sum,logs)=>
      sum+Object.values(logs).reduce((n,r)=>n+r.visits,0),0);
    default:return 0;
  }
}
function request(s,world,r){
  const key=neighborStories[r.job].favor;
  const present={
    cook:world.venues?.some(v=>v.type==='grocery'),
    flight:!!world.airports?.keys,transit:s.transit.table.services.length>0,
    hike:s.hiking.trails.length>0,basket:s.sports.venues.some(v=>v.kind==='basketball'),
    bowl:s.sports.venues.some(v=>v.kind==='bowling')
  };
  return (key==='groceries'?present.cook:present[key])?key:'hello';
}

export function createNeighborhood(s,world,io){
  const people=new Map();
  let favor=null,session=null,cue=null,serial=0,completed=0,checkAt=0;

  function status(){
    if(!favor)return null;
    const r=people.get(favor.id),kind=favor.kind,[text,pay]=favors[kind];
    const done=kind==='hello'?favor.met.length>=2:proof(s,kind)>favor.start;
    return {id:r.id,name:r.name,kind,text,pay,done,progress:kind==='hello'?favor.met.length+' / 2':''};
  }
  function ready(r){
    return hasAdvice(r)&&(r.after||0)<=s.elapsedSeconds;
  }
  function view(r){
    const story=neighborStories[r.job];
    return {id:r.id,name:r.name,job:jobName(r),trust:trust(r),talks:r.talks,helped:r.helped,
      choice:hasAdvice(r)&&story.choices[r.answer],news:ready(r)&&!r.heard,
      update:r.heard?story.later[r.answer]:null,place:r.place,home:r.home};
  }
  function greeting(r,p){
    const hour=s.day*24;
    if(!p)return smallTalk.call;
    if(r.talks>1){
      if(s.elapsedSeconds-r.last>220)return smallTalk.return;
      if(r.talks%3===0)return smallTalk.reunion;
      if(trust(r)===3)return smallTalk.friend;
    }
    if(s.weather.rain>.35)return smallTalk.rain;
    if(hour<5||hour>=22)return smallTalk.late;
    if(hour<9)return smallTalk.early;
    if(hour<12)return smallTalk.lunch;
    if(hour<16&&s.weather.cloud<.45)return smallTalk.hot;
    if(hour>17)return smallTalk.longDay;
    return p.speed>.2?smallTalk.heading:r.talks%2?smallTalk.busy:smallTalk.busyBlock;
  }
  function close(){
    if(!session)return false;
    const {p}=session;
    session=cue=null;s.status='play';
    io.end(p);io.save();return true;
  }
  function present(who,text,choices=[],go=close){
    const {r,p}=session,lead=who==='lead',name=castKey(s.protagonist);
    cue={neighbor:true,actorId:r.id,call:!p,lead,title:(p?'On the block':'Phone call')+'  /  '+jobName(r),
      speaker:lead?name:r.name,text,index:++serial,choices,
      voiceBank:lead?'reply-'+name.toLowerCase():who==='story'?'neighbor-'+r.job+r.voice[0]:'street-'+r.voice};
    session.go=go;return true;
  }
  function reply(key,go){
    return present('lead',crewTalk[key],[],go);
  }
  function hub(who,text){
    const {r,p}=session;
    const options=[];
    if(!session.work&&p)options.push(['work','How’s work?']);
    if(!session.story)options.push(['story',hasAdvice(r)?'How did it turn out?':'What’s on your mind?']);
    if(!session.favor&&!r.helped&&(!favor||favor.id===r.id)){
      options.push([favor?'report':'offer',favor?(status().done?'Report back':'Check favor'):'Can I help?']);
    }
    if(!p&&!options.length)return present(who,text);
    options.push(['bye','Say goodbye']);
    return present(who,text,options);
  }
  function start(r,p){
    if(session)return false;
    session={r,p};s.status='scene';s.player.speed=0;io.begin(p);
    const line=greeting(r,p);
    r.last=s.elapsedSeconds;
    if(ready(r)&&!r.heard){
      session.story=true;r.heard=true;
      hub('story',neighborStories[r.job].later[r.answer]);
    }else hub('street',line);
    io.save();return true;
  }
  function talk(p){
    if(session||s.status!=='play'||!neighborStories[p?.life?.job]||!validId(p.id))return false;
    const id=p.id,job=p.life.job;
    const r=people.get(id)||{id,name:p.name,job,talks:0,helped:false,
      voice:neighborVoice(job,residentStyle(p).slim),home:point(p.life.points[0])};
    r.talks++;r.place=s.district;
    if(favor?.kind==='hello'&&id!==favor.id&&favor.met.length<2&&!favor.met.includes(id))favor.met.push(id);
    // Keep a healthy resident's actual walk and clothing for visits after
    // the rest of this street has been streamed out of memory.
    if(p.health===100)r.walker=residentSnapshot([p],s.player,s.time)[0];
    people.delete(id);people.set(id,r);
    if(people.size>contactsLimit)people.delete([...people.keys()].find(key=>key!==favor?.id));
    return start(r,p);
  }
  function call(id){
    const r=people.get(id);
    return !!r&&['play','pause'].includes(s.status)&&io.canCall()&&start(r,null);
  }
  function choose(id){
    if(s.status!=='scene'||!cue?.choices.some(([value])=>value===id))return false;
    const {r,p}=session,story=neighborStories[r.job];
    switch(id){
      case 'work':
        session.work=true;
        return reply('shift',()=>hub('story',working(p.life,s.day)?story.shift:story.break));
      case 'story':
        session.story=true;
        return reply('advice',()=>{
          if(!hasAdvice(r))return present('story',story.question,[['a',story.choices[0]],['b',story.choices[1]]]);
          return ready(r)?hub('story',story.later[r.answer]):hub('street',smallTalk.asked);
        });
      case 'a':case 'b':{
        r.answer=Number(id==='b');r.after=s.elapsedSeconds+45;r.heard=false;
        io.save();
        return present('lead',story.choices[r.answer],[],()=>hub('story',story.replies[r.answer]));
      }
      case 'offer':
        session.favor=true;
        return reply('favor',()=>{
          const local=request(s,world,r)==='hello';
          return present(local?'street':'story',local?smallTalk.hello:story.request,[['yes','I’ll do it'],['no','Maybe later']]);
        });
      case 'yes':{
        const kind=request(s,world,r);
        favor={id:r.id,kind,start:proof(s,kind),met:[]};
        io.save();io.notify('Favor added to Journal · Neighbors',3);
        return reply('accept',()=>hub('street',smallTalk.yes));
      }
      case 'no':return reply('pass',()=>hub('street',smallTalk.no));
      case 'report':{
        session.favor=true;
        const record=status();
        if(!record?.done)return reply('hello',()=>hub('street',smallTalk.waiting));
        r.helped=true;favor=null;completed++;
        s.cash+=record.pay;io.reward(record.pay);io.save();
        return reply('report',()=>record.kind==='hello'?hub('street',smallTalk.cheers):hub('story',story.thanks));
      }
      case 'bye':return reply('leave',()=>present('street',smallTalk.leave));
    }
    return false;
  }
  function next(skip=false){
    if(!session||s.status!=='scene')return false;
    if(skip)return close();
    if(cue.choices.length)return false;
    return session.go();
  }
  function cancel(id){
    if(session||!favor||id!==favor.id||!['play','pause'].includes(s.status))return false;
    favor=null;io.save();return true;
  }
  function snapshot(){
    return {contacts:[...people.values()],completed,favor};
  }
  function restore(data){
    session=cue=favor=null;people.clear();completed=int(data?.completed);checkAt=0;
    if(!Array.isArray(data?.contacts))return;
    for(const raw of data.contacts.slice(-contactsLimit)){
      if(!raw||!validId(raw.id)||!Number.isInteger(raw.job)||!neighborStories[raw.job]||
        typeof raw.name!=='string'||!raw.name||!/^[fm][0-2]$/.test(raw.voice))continue;
      const home=raw.home&&[raw.home.x,raw.home.z].every(Number.isFinite)?point(raw.home):null;
      const r={id:raw.id,job:raw.job,name:raw.name.slice(0,60),voice:raw.voice,home,
        place:String(raw.place||'').slice(0,70),helped:raw.helped===true,talks:int(raw.talks)||1,
        last:Number.isFinite(raw.last)?Math.min(s.elapsedSeconds,raw.last):0};
      if(hasAdvice(raw)){
        r.answer=raw.answer;r.heard=raw.heard===true;r.pinged=raw.pinged===true;
        r.after=Number.isFinite(raw.after)?Math.min(s.elapsedSeconds+45,raw.after):0;
      }
      if(raw.walker?.id===r.id&&raw.walker?.life?.job===r.job&&raw.walker.health===100)r.walker=raw.walker;
      people.set(r.id,r);
    }
    const f=data.favor,r=people.get(f?.id);
    if(r&&!r.helped&&(f.kind==='hello'||f.kind===neighborStories[r.job].favor)){
      const met=Array.isArray(f.met)?[...new Set(f.met.filter(id=>validId(id)&&id!==r.id))].slice(0,2):[];
      favor={id:r.id,kind:f.kind,start:int(f.start),met,pinged:f.pinged===true};
    }
  }
  function tick(){
    if(!people.size||s.time<checkAt)return;
    checkAt=s.time+2;
    if(s.status!=='play'||s.toast||!io.canCall())return;
    if(favor&&!favor.pinged&&status().done){
      favor.pinged=true;
      io.notify('Favor complete · Call '+people.get(favor.id).name+' from Journal → Neighbors',5);
      checkAt=s.time+10;return;
    }
    for(const r of people.values())if(!r.heard&&!r.pinged&&ready(r)){
      r.pinged=true;
      io.notify(r.name+' has news · Journal → Neighbors',4);
      checkAt=s.time+12;return;
    }
  }
  function remember(p){
    const r=people.get(p.id);
    if(r)r.walker=p.health===100?residentSnapshot([p],p,s.time)[0]:null;
  }
  function returning(nearby,unavailable){
    return [...people.values()].map(r=>r.walker).filter(p=>p&&!unavailable.has(p.id)&&
      !nearby.some(q=>q.id===p.id)&&Math.hypot(p.x-s.player.x,p.z-s.player.z)<190);
  }
  return {talk,call,choose,cancel,next,tick,snapshot,restore,remember,returning,
    friend:id=>people.has(id),get scene(){return cue},get active(){return !!session},
    get contacts(){return [...people.values()].reverse().map(view)},get favor(){return status()},
    get completed(){return completed},get canCall(){return !session&&io.canCall()}};
}
