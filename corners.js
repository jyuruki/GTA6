import strips from './encounter-spots.js';
import {corners} from './corner-script.js';
import {cornerGoal,useCorner,tickCorner,startCorner,spot,gap,heading,home,relayOpponent,clamp} from './corner-games.js';
import {castKey} from './studio-actor.js';

const catalog=new Map(corners.map(d=>[d.id,d]));
const finite=(x,max,fallback=0)=>Number.isFinite(x)?clamp(x,0,max):fallback;
const integer=(x,max)=>Math.floor(finite(x,max));
const validPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const mapPoint=q=>({x:q.x,z:q.z});
const signed=(n,max)=>Number.isFinite(n)?clamp(n,-max,max):0;

function restoreTask(raw,site,spec){
  const active=raw.mode==='live'||raw.mode==='return';
  const d={site,id:spec.id,spec,mode:'offer',seed:integer(raw.seed,0xffffffff),
    seen:raw.seen===true,tracked:raw.tracked===true,age:finite(raw.age,3600)};
  if(!active)return d;
  startCorner(d);
  d.run=finite(raw.run,36000);d.miss=integer(raw.miss,100000);
  d.noteTo=finite(raw.noteTo,d.run+3);d.note=typeof raw.note==='string'?raw.note.slice(0,75):'';
  d.marks=Array.isArray(raw.marks)?[...new Set(raw.marks.filter(i=>[0,1,2].includes(i)))]:[];
  if(Number.isFinite(raw.start))d.start=finite(raw.start,d.run+1);
  if(d.id==='pebble'){
    if(validPoint(raw.dog)&&gap(raw.dog,home(d))<19)d.dog={...mapPoint(raw.dog),
      a:signed(raw.dog.a,Math.PI*8),gait:finite(raw.dog.gait,1),phase:finite(raw.dog.phase,1)};
    if(Number.isFinite(raw.metAt))d.metAt=finite(raw.metAt,d.run);
    d.trust=finite(raw.trust,1);d.step=integer(raw.step,1);
  }else if(d.id==='relay'){
    d.step=integer(raw.step,5);
    if(Number.isFinite(raw.seconds))d.seconds=finite(raw.seconds,36000);
  }else if(d.id==='drums'){
    d.slot=Number.isInteger(raw.slot)?clamp(raw.slot,-1,48000):-1;
    if(Number.isFinite(raw.struck))d.struck=finite(raw.struck,d.run);
    d.tick=Number.isInteger(raw.tick)?clamp(raw.tick,-1,48000):-1;d.hits=integer(raw.hits,6);d.step=integer(raw.step,48000);
    d.streak=integer(raw.streak,6);d.best=integer(raw.best,6);
  }else if(d.id==='baggage'||d.id==='prints'||d.id==='lights'){
    if(d.marks.length>=3&&raw.mode!=='return')return null;
    d.step=d.marks.length;
  }else if(d.id==='icing'){
    d.tilt=finite(raw.tilt,1);d.holding=raw.holding===true;
    d.step=integer(raw.step,3);d.damage=integer(raw.damage,1e6);
  }else if(d.id==='toss'){
    d.step=integer(raw.step,3);d.points=integer(raw.points,9);d.hits=integer(raw.hits,3);
    const b=raw.throw;
    if(d.step<3&&validPoint(b?.from)&&validPoint(b.to)&&gap(b.from,d.site)<3.7&&gap(b.to,d.site)<17){
      d.throw={from:mapPoint(b.from),to:mapPoint(b.to),a:signed(b.a,8),at:finite(b.at,d.run),
        offset:signed(b.offset,9),y:finite(b.y,1.6,1.24),ring:b.ring===true,on:b.on===true};
    }
    if(d.step>=3&&raw.mode!=='return')return null;
    if(Array.isArray(raw.bags))d.bags=raw.bags.slice(0,3).filter(p=>validPoint(p)&&gap(p,site)<16)
      .map(p=>({...mapPoint(p),a:signed(p.a,8),y:finite(p.y,.46),tag:/^#[0-9a-f]{6}$/i.test(p.tag)?p.tag:undefined}));
  }
  if(raw.mode==='return'){
    d.mode='return';d.score=typeof raw.score==='string'?raw.score.slice(0,65):'';d.perfect=raw.perfect===true;
  }
  return d;
}

// Optional situations never consume the player's story or job checkpoint.
// A private PRNG keeps their order stable without perturbing traffic seeds.
export function createCorners(s,world,io,locations){
  const places=new Map(world.places.map(p=>[p.id,p]));
  const sites=locations||(!world.roadside?[]:strips.filter(q=>places.has(q.id)));
  const byId=new Map(sites.map(q=>[q.id,q]));
  let d=null,scene=null,next=null,serial=0,history=[],records={},seed=(Math.random()*4294967295)>>>0;
  let cooldown=6,scan=0;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function legal(q){
    for(let n=0;n<=17;n++)for(const r of [0,.78,-.78])if(!io.clear(spot(q,n,r)))return false;
    return true;
  }
  function find(tracked=false){
    if(d||!sites.length||!io.available())return false;
    let choices=sites.map(q=>({q,distance:gap(q,s.player)}))
      .filter(({q,distance})=>(tracked||distance<=94)&&!history.slice(-2).some(v=>v.site===q.id))
      .sort((a,b)=>a.distance-b.distance);
    if(tracked&&!choices.length)choices=sites.map(q=>({q,distance:gap(q,s.player)}));
    const shortlist=[];
    for(const {q,distance} of choices){
      if(!tracked&&distance<5)continue;
      if(legal(q))shortlist.push(q);
      if(shortlist.length===(tracked?3:1))break;
    }
    if(!shortlist.length)return false;
    const site=shortlist[Math.floor(random()*shortlist.length)];
    const unseen=corners.filter(c=>!records[c.id]?.wins);
    const pool=unseen.length?unseen:corners.filter(c=>!history.slice(-3).some(h=>h.id===c.id));
    let pick=pool.filter(c=>!history.slice(-2).some(h=>h.id===c.id));
    if(!pick.length)pick=pool;
    const night=s.day<.22||s.day>.8;
    const weights=pick.map(c=>1+(c.id==='lights'&&night?3:0)+(c.id==='prints'&&s.weather.wind>.4?2:0)+
      (c.id==='baggage'&&site.id==='airport'?4:0)+(c.id==='pebble'&&s.weather.rain>.3?2:0));
    let draw=random()*weights.reduce((a,b)=>a+b,0);
    const spec=pick.find((_,i)=>(draw-=weights[i])<=0)||pick[0];
    d={spec,id:spec.id,site,tracked,mode:'offer',seed:Math.floor(random()*65535),age:0};
    io.save();return true;
  }
  function finish(){
    scene=next=null;s.status='play';
    io.resume();io.save();return true;
  }
  function clear(reason){
    if(!d)return false;
    const completed=d.mode==='paid';
    history.push({site:d.site.id,id:d.id,completed});
    history=history.slice(-8);
    d=null;cooldown=completed?68:36;
    if(reason)io.notify(reason,3);
    if(scene)return finish();
    io.resume();io.save();return true;
  }
  function say(key,go,choices=[]){
    const speaker=key==='accept',name=castKey(s.protagonist);
    scene={neighbor:true,corner:true,actorId:'corner/'+d.id,title:d.spec.title+'  /  Street encounter',
      lead:speaker,speaker:speaker?name:d.spec.name,text:d.spec[key],index:++serial,choices,
      voiceBank:'corner-'+(speaker?name.toLowerCase():d.id)};
    s.status='scene';s.player.speed=0;next=go;
    return true;
  }
  function begin(){
    startCorner(d);s.player.a=heading(d.site,spot(d.site,1));
    io.started();return finish();
  }
  function choose(id){
    if(!scene||s.status!=='scene'||!scene.choices.some(c=>c[0]===id))return false;
    if(id==='decline')return say('decline',()=>clear());
    return say('accept',()=>say('help',begin));
  }
  function advance(skip=false){
    if(!scene||s.status!=='scene')return false;
    if(!skip&&scene.choices.length)return false;
    if(skip&&scene.lead)return begin();
    return next();
  }
  function pay(){
    const r=records[d.id]||{wins:0,stars:0,earnings:0};
    const cash=d.spec.pay*(d.perfect?2:1);
    if(d.seconds&&(!r.best||d.seconds<r.best))r.best=d.seconds;
    r.stars+=Number(d.perfect);r.wins++;r.earnings+=cash;
    records[d.id]=r;d.mode='paid';s.cash+=cash;
    io.sound('reward');io.save();
    return say(d.perfect?'perfect':'done',()=>clear(d.spec.title+' · +$'+cash+(d.perfect?' · Perfect':'')));
  }
  function showing(){
    return d&&(scene||io.available())&&gap(s.player,d.site)<112;
  }
  function task(){
    if(!showing()||scene)return null;
    if(d.mode==='offer'){
      return {target:home(d),text:'Speak to '+d.spec.name+' on foot or pass by.',action:d.spec.invite,range:2.45};
    }
    return cornerGoal(d,s.player);
  }
  function label(goal=task()){
    return !s.vehicle&&goal?.action&&gap(goal.target,s.player)<goal.range&&io.line(s.player,goal.target)?goal.action:'';
  }
  function interact(){
    const goal=task();
    if(!label(goal)||s.status!=='play')return false;
    if(d.mode==='offer'){
      io.greet();s.player.a=heading(s.player,home(d));
      return say('intro',()=>clear(),[['accept','I’ll help'],['decline','Maybe later']]);
    }
    if(d.mode==='return'){io.greet();return pay()}
    return useCorner(d,s.player,goal,io);
  }
  function tick(dt){
    if(!sites.length||scene||s.status!=='play')return;
    if(!d){
      if(cooldown>0){cooldown-=dt;return}
      scan-=dt;
      if(scan<=0){scan=3.5;if(io.available())find()}
      return;
    }
    if(!io.available())return;
    const range=gap(s.player,d.site);
    if(range>112&&d.mode!=='offer')return clear('You left the encounter.');
    if(range>158&&!d.tracked)return clear();
    if(range>112)return;
    d.age+=dt;
    if(d.mode==='offer'){
      if(!d.tracked&&d.age>125&&range>29)return clear();
      if(!d.seen&&range<33&&!s.toast){
        d.seen=true;io.notify('Nearby · '+d.spec.title+' · '+d.spec.invite,4);
      }
    }else if(d.mode==='live'&&!s.vehicle)tickCorner(d,s.player,dt,io);
  }
  function actors(){
    if(!showing())return [];
    const {spec}=d,h=home(d),dist=gap(h,s.player),greet=dist>3&&dist<17&&(d.age%10)<2.9;
    const host={...h,id:'corner/'+d.id,portrait:spec.portrait,name:spec.name,role:spec.role,color:spec.color,
      pose:greet?'wave':'watch',a:dist<12?heading(h,s.player):heading(h,spot(d.site,5))};
    if(d.id==='relay'&&d.mode==='live'&&Number.isFinite(d.start)){
      const t=relayOpponent(d);
      Object.assign(host,spot(d.site,t,.69),{speed:4.62,walk:d.run*11.8,pose:'walk',
        a:heading(d.site,spot(d.site,1))+(d.run-d.start>15/4.62?Math.PI:0)});
      if(d.run-d.start>30/4.62){host.speed=host.walk=0;host.pose='watch';host.a=heading(host,s.player)}
    }
    if(d.id==='drums'&&d.mode==='live'){
      Object.assign(host,spot(d.site,2.42,.53),{a:heading(spot(d.site,2),d.site),pose:'percussion',
        beat:(d.run-(d.start||0))*Math.PI*2/.89});
    }
    return [host];
  }
  function snapshot(){
    let current=null;
    if(d&&d.mode!=='paid'){
      const {spec,site,...data}=d;
      current={...data,site:site.id};
    }
    return {seed,history,records,current,cooldown};
  }
  function restore(saved){
    d=scene=next=null;scan=0;records={};history=[];
    cooldown=finite(saved?.cooldown,68,6);
    if(!saved)return;
    if(Number.isInteger(saved.seed))seed=saved.seed>>>0;
    if(Array.isArray(saved.history))for(const h of saved.history.slice(-8)){
      if(h&&catalog.has(h.id)&&byId.has(h.site))history.push({id:h.id,site:h.site,completed:!!h.completed});
    }
    for(const c of corners){
      const r=saved.records?.[c.id];if(!r||!integer(r.wins,99999))continue;
      records[c.id]={wins:integer(r.wins,99999),stars:integer(r.stars,r.wins),earnings:integer(r.earnings,9999999),
        best:finite(r.best,36000)||undefined};
    }
    const raw=saved.current,site=byId.get(raw?.site),spec=catalog.get(raw?.id);
    if(site&&spec&&['offer','live','return'].includes(raw.mode))d=restoreTask(raw,site,spec);
  }
  return {get current(){return d},get scene(){return scene},get live(){return !!d&&d.mode!=='offer'},
    get visible(){return !!showing()},get label(){return label()},get records(){return records},
    get district(){return places.get(d?.site.id)?.name||''},get available(){return !!sites.length&&io.available()},
    get pace(){
      if(d?.mode==='live'&&showing()&&(d.holding||d.id==='pebble'&&(d.step||gap(d.dog,s.player)<4.8)))return 2.12;
      return 5.7;
    },
    get nearby(){return !!d&&gap(s.player,d.site)<32},actors,find,task,tick,interact,choose,advance,snapshot,restore,
    cancel:()=>!scene&&clear()};
}
