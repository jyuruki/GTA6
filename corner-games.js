import {cornerTints,ribbons} from './corner-script.js';
import {terrierStride} from './terrier-motion.js';
export const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
export function spot(site,t=0,r=0){
  return {x:site.x+site.dx*t-site.dz*r,z:site.z+site.dz*t+site.dx*r};
}
export const home=d=>spot(d.site,0,.76);
const across=(d,p)=>(p.z-d.site.z)*d.site.dx-(p.x-d.site.x)*d.site.dz;
const along=(d,p)=>(p.x-d.site.x)*d.site.dx+(p.z-d.site.z)*d.site.dz;
export const station=(d,i)=>spot(d.site,4.4+i*5.3,.32);
export const relayGates=[4.1,9.4,15.8,9.4,4.1,.8];
export const cakeGates=[11.8,7.8,3.8];
export const drumAt=d=>spot(d.site,1.34,-.38);
export const playerAt=d=>spot(d.site,1.02,-.38);
export const hoopAt=d=>spot(d.site,10.1,-.38);
export const benchAt=d=>spot(d.site,15.54,.14);
export function printAt(d,i){
  const phase=d.run*1.9+i*2.6;
  return {...spot(d.site,4.1+5.4*i+Math.sin(phase*.65)*.79,Math.sin(phase)*.48),
    y:.055+.32*Math.max(0,Math.sin(phase+.63))**2,lean:.045+.27*Math.max(0,Math.sin(phase)),
    a:phase*.56};
}
const lampKey=d=>[0,1,2].map(i=>(d.seed%3+i*(d.seed%2?1:2))%3);
export const colorAt=(d,i)=>(i+Math.floor(d.seed/10))%3;
const ask=(d,m,sec=2)=>{d.note=m;d.noteTo=d.run+sec};
function progress(d,io){
  io.sound('checkpoint');io.save();
}
function done(d,io,perfect,score=''){
  d.mode='return';d.perfect=!!perfect;d.score=score;
  d.note=null;progress(d,io);
}
export function startCorner(d){
  Object.assign(d,{mode:'live',run:0,step:0,miss:0,marks:[],score:'',perfect:false});
  if(d.id==='pebble'){
    d.dog={...spot(d.site,13.3,-.46),a:heading(spot(d.site,13),home(d)),gait:0,phase:0};
    d.trust=0;d.far=0;
  }else if(d.id==='drums'){
    d.hits=0;d.slot=-1;d.streak=0;d.best=0;
  }else if(d.id==='icing'){
    d.tilt=0;d.damage=0;
  }else if(d.id==='toss'){
    d.hits=0;d.points=0;d.bags=[];
  }
}
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
function moveDog(d,p,dt,io){
  const dog=d.dog,delta=gap(dog,p);
  let move=0;
  if(!d.step){
    if(delta<1.95&&Math.abs(p.speed)<.4){
      d.trust=clamp(d.trust+dt/1.59);
      // Meet the outstretched hand, leaving room to kneel even when the
      // player walks right up to the dog before stopping.
      const dx=delta>.001?(dog.x-p.x)/delta:d.site.dx;
      const dz=delta>.001?(dog.z-p.z)/delta:d.site.dz;
      const change=clamp(1.03-delta,-1.27*dt,1.27*dt);
      const near={x:dog.x+dx*change,z:dog.z+dz*change};
      if(Math.abs(across(d,near))<1.32&&io.clear(near)){move=Math.abs(change);Object.assign(dog,near)}
    }
    else d.trust=clamp(d.trust-dt*(delta<3?.09:.55));
    if(d.trust>=1){d.step=1;d.metAt=d.run;ask(d,'Pebble trusts you. Walk back to Nina.',3);io.sound('corner-bark');io.save()}
  }else{
    if(delta>4.3){d.miss=1;d.far+=dt}
    if(delta<5.4&&delta>1){
      const speed=clamp((delta-.94)*3.2,.2,3.44);
      const step=Math.min(speed*dt,delta-1);
      // Follow the player's projection onto the clear strip. Never chase
      // across a lane or through a car when the player leaves the sidewalk.
      const q=spot(d.site,clamp(along(d,p),0,16.8),clamp(across(d,p),-.8,.8));
      const length=gap(dog,q);
      if(length>.6){
        const u=Math.min(1,step/length);
        const next={x:dog.x+(q.x-dog.x)*u,z:dog.z+(q.z-dog.z)*u};
        if(io.clear(next)){move=gap(dog,next);Object.assign(dog,next)}
      }
    }
    if(gap(dog,home(d))<3.05&&gap(p,home(d))<2.45)done(d,io,!d.miss,'Pebble is safe');
  }
  if(delta<5.4)dog.a+=turn(heading(dog,p)-dog.a)*Math.min(1,dt*8);
  dog.phase=(dog.phase+move/terrierStride)%1;
  dog.gait=d.mode==='return'?0:dog.gait+(clamp(move/(dt*1.2))-dog.gait)*(1-Math.exp(-17*dt));
}
const period=.89;
export function drumPhase(d){return (d.run-(d.start||0))/period}
const beatIndex=d=>Math.round(drumPhase(d));
export function tossPower(d){return .5-.5*Math.cos(d.run*2.37)}
function aim(d){return [.58,.7,.49][d.step]||.58}
export function bagFlight(d){
  const b=d.throw;if(!b)return null;
  const t=clamp((d.run-b.at-.16)/.92),u=1-t;
  const floor=b.on?.24-.164*b.offset:.042;
  // The wrist carries the bag through the windup. Once free, it drops
  // under gravity and stops on the sloping deck or passes into the hole.
  const y=b.y*u+floor*t+4.15*u*t-(b.ring?clamp((t-.955)/.045)*(floor-.046):0);
  return {x:u*b.from.x+t*b.to.x,y,z:u*b.from.z+t*b.to.z,a:b.a+6.28*t,lean:t*6.28};
}
export function relayOpponent(d){
  if(!Number.isFinite(d.start))return 0;
  const m=clamp((d.run-d.start)*4.62,0,30);
  return m<15?m+.8:30.8-m;
}
export function tickCorner(d,p,dt,io){
  d.run+=dt;
  if(d.id==='pebble')moveDog(d,p,dt,io);
  if(d.id==='drums'&&Number.isFinite(d.start)){
    const beat=drumPhase(d);
    if(Math.floor(beat)!==d.tick){
      d.tick=Math.floor(beat);io.sound('corner-click');
    }
    if(beat>d.step+.28){
      d.streak=0;d.step++;d.miss++;ask(d,'Listen for the next beat.',.57);
    }
    if(d.hits>=6)done(d,io,d.best>=6&&d.miss===0,'6 beats · best streak '+d.best);
  }
  if(d.id==='relay'&&Number.isFinite(d.start)){
    const q=spot(d.site,relayGates[d.step],-.33);
    if(gap(q,p)<1.36){
      d.step++;
      if(d.step===relayGates.length){
        d.seconds=d.run-d.start;
        done(d,io,d.seconds<30/4.62,d.seconds.toFixed(2)+' seconds');
      }else progress(d,io);
    }
  }
  if(d.id==='icing'&&d.holding){
    const speed=Math.abs(p.speed||0);
    d.tilt=clamp(d.tilt+(speed>3.6?.88:speed>2.7?.24:-.7)*dt);
    if(d.tilt>=1){d.tilt=.54;d.damage++;ask(d,'The icing slipped. Slow down.',1.8)}
    const i=d.step;
    if(i<cakeGates.length&&gap(spot(d.site,cakeGates[i],i%2?.79:-.79),p)<.87){
      d.step++;progress(d,io);
    }
    if(d.step===3&&gap(p,home(d))<=2.05){d.holding=false;done(d,io,!d.damage,d.damage?'Delivered':'Perfect icing')}
  }
  if(d.id==='toss'&&d.throw&&d.run-d.throw.at>=1.08){
    const b=d.throw;d.throw=null;
    if(b.on)d.hits++;
    d.points+=b.ring?3:b.on?1:0;
    if(!b.ring){
      let y=b.on?.24-.164*b.offset:.042;
      for(const other of d.bags)if(gap(b.to,other)<.15)y=Math.max(y,other.y+.073);
      d.bags.push({x:b.to.x,z:b.to.z,y,a:b.a,tag:cornerTints[d.step]});
    }
    ask(d,b.ring?'In the hole · 3 points':b.on?'On the board · 1 point':'Just wide',1);
    io.sound(b.on?'corner-land':'corner-miss');
    if(++d.step===3)done(d,io,d.hits===3,d.points+' points · '+d.hits+'/3 landed');
    else io.save();
  }
}

export function cornerGoal(d,p){
  if(d.mode==='return')return {target:home(d),text:(d.score?d.score+' · ':'')+'Go back to '+d.spec.name.split(' ')[0]+'.',action:'Finish',range:2.55};
  switch(d.id){
    case 'pebble':{
      const near=gap(d.dog,p);
      if(!d.step)return {target:d.dog,text:near<1.95?'Stand still. Let Pebble sniff your hand.':'Approach the little dog in the red collar.',meter:d.trust};
      return {target:near>4.3?d.dog:home(d),text:near>4.3?'Wait for Pebble. Go back if he stops.':'Walk back to Nina. Keep Pebble close.'};
    }
    case 'prints':{
      const i=[0,1,2].filter(n=>!d.marks.includes(n)).sort((a,b)=>gap(p,printAt(d,a))-gap(p,printAt(d,b)))[0];
      return {target:printAt(d,i),index:i,text:'Recover the windblown photographs · '+d.marks.length+' / 3',action:'Pick up print',range:2.1};
    }
    case 'drums':{
      const playing=Number.isFinite(d.start);
      const beat=playing?drumPhase(d):0;
      return {target:playerAt(d),action:playing?'Tap drum':'Start beat',range:1.68,text:playing?
        'Tap in the center · '+d.hits+' / 6 · Streak '+d.streak:'Step up to the lower drum and start the count.',
        meter:playing?beat+.5-Math.floor(beat+.5):undefined,mark:.5,zone:beatWindow(d)};
    }
    case 'lights':case 'baggage':{
      const lights=d.id==='lights',key=lampKey(d);
      const index=[0,1,2].sort((a,b)=>gap(station(d,a),p)-gap(station(d,b),p))[0];
      const label=ribbons[colorAt(d,index)];
      const target=lights?key[d.step]:d.seed%3;
      return {target:station(d,index),index,range:1.9,
        action:(lights?'Light ':'Check ')+label,
        text:lights?key.map((k,i)=>(i<d.step?'✓ ':'')+ribbons[k]).join(' → '):'Claim slip · Find the '+ribbons[target].toLowerCase()+' ribbon.',
        color:cornerTints[target]};
    }
    case 'relay':{
      if(!Number.isFinite(d.start))return {target:playerAt(d),text:'Stand by the first flag. Start when ready.',action:'Start race',range:1.55};
      return {target:spot(d.site,relayGates[d.step],-.33),
        text:(d.step<3?'Out':'Back')+' · Gate '+(d.step+1)+' / 6 · '+(d.run-d.start).toFixed(1)+' s'};
    }
    case 'icing':{
      if(!d.holding)return {target:benchAt(d),text:'Walk over to the bakery cart.',action:'Carry cake',range:2.05};
      return {target:d.step===3?home(d):spot(d.site,cakeGates[d.step],d.step%2?.79:-.79),
        meter:d.tilt,text:'Walk through the marked gaps · '+d.step+' / 3 · '+(d.tilt>.72?'Stop to steady the plate':'Keep the tray level')};
    }
    case 'toss':return {target:playerAt(d),action:d.throw?null:'Toss bag',range:1.65,
      text:'Toss at the gold mark · Bag '+(d.step+1)+' / 3 · '+d.points+' pts',meter:tossPower(d),mark:aim(d),zone:.089};
  }
}
function beatWindow(d){return Math.min(.26,.157+.014*d.miss)}
export function useCorner(d,p,goal,io){
  if(!goal?.action||gap(p,goal.target)>goal.range)return false;
  switch(d.id){
    case 'prints':
      d.marks.push(goal.index);
      if(d.marks.length===3)done(d,io,d.run<=27,'All three prints saved');
      else progress(d,io);
      break;
    case 'drums':{
      if(!Number.isFinite(d.start)){
        d.start=d.run+period;d.tick=-1;io.sound('corner-click');io.save();break;
      }
      const beat=drumPhase(d),index=beatIndex(d);
      if(index<0||d.slot===index||index<d.step)break;
      d.slot=index;d.struck=d.run;
      if(Math.abs(beat-index)<=beatWindow(d)){
        d.hits++;d.streak++;d.step=index+1;d.best=Math.max(d.best,d.streak);
        io.sound('corner-deep');ask(d,'On the beat!',.5);io.save();
      }else{
        d.streak=0;d.miss++;io.sound('corner-rim');ask(d,'Wait for the center.',.53);
      }
      break;
    }
    case 'lights':{
      const k=colorAt(d,goal.index),need=lampKey(d)[d.step];
      if(k===need){
        d.marks.push(goal.index);io.sound('corner-note-'+k);
        if(++d.step===3)done(d,io,!d.miss,'All lamps lit');else io.save();
      }else{
        d.miss++;ask(d,'Next note · '+ribbons[need],2);io.sound('corner-rim');
      }
      break;
    }
    case 'baggage':
      if(colorAt(d,goal.index)===d.seed%3){d.marks=[goal.index];done(d,io,!d.miss,'Right case')}
      else{d.miss++;ask(d,'Wrong guest. Try another ribbon.',1.6);io.sound('corner-rim')}
      break;
    case 'relay':
      d.start=d.run;p.a=heading(p,spot(d.site,15));io.sound('corner-click');io.save();break;
    case 'icing':
      d.holding=true;ask(d,'Walk slowly. Stop to steady the plate.',2);progress(d,io);break;
    case 'toss':{
      const error=tossPower(d)-aim(d),ring=Math.abs(error)<.017;
      const on=Math.abs(error)<=goal.zone;
      const offset=ring?-.32:-.32-error*(error>0?.29:.93)/goal.zone;
      const from=spot({...d.site,x:p.x,z:p.z},.45,.24);
      const end=spot(d.site,10.1-offset,-.38+(ring?0:(d.step-1)*.117));
      d.throw={from,to:end,at:d.run,offset,y:1.24,a:heading(from,end),ring,on};
      p.a=heading(d.site,spot(d.site,1));io.sound('corner-rim');io.save();break;
    }
  }
  return true;
}
