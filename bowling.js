import {foul,headPin,laneY} from './bowling-alley.js';
import {freshPins,aimLine,scoreSheet,throwBall} from './bowling-physics.js';
import {sportBasis,heldBowlingBall} from './sport-art.js';
import {delivery,deliveryTime} from './bowling-delivery.js';
import {leagueSeats} from './lane-crowd.js';
import {pinsetter,sweptPin,pinMask,cycleTime,returnBall} from './lane-cycle.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const wave=t=>1-Math.abs(1-(t%2));
const signed=v=>(v>0?'+':'')+v;
export function createBowling(site,mode,io){
  const {world,camera,angle}=sportBasis(site);
  const color=io.dye||0;
  const dyes=[color,color===2?0:2];
  let pins=freshPins(),rackStart=pins.map(p=>({...p})),phase='aim',round=null,index=0,age=0,clock=0;
  let start=0,aim=0,hook=0,power=.8,feedback='',result=null;
  const players=[{name:'You',rolls:[],score:scoreSheet([])}];
  if(mode==='versus')players.push({name:'Sam',rolls:[],score:scoreSheet([])});
  const player=()=>players[index];
  const charging=()=>phase==='charge';
  const canAim=()=>!index&&(phase==='aim'||charging());
  const meter=()=>wave(age/.94);

  function begin(){
    phase='windup';age=0;
    feedback=power>.91?'Fast release':power<.28?'Soft release':'Rolling';
  }
  function press(key){
    if(!canAim())return;
    if(key==='primary'&&!charging()){phase='charge';age=0}
    if(key==='left'||key==='right')start=clamp(start+(key==='left'?-.04:.04),-.4,.4);
    if(key==='reset')start=aim=hook=0;
  }
  function release(key){
    if(key==='primary'&&charging()){
      power=age<.09?.68:meter();begin();
    }
  }
  function settle(n){
    const p=player(),old=p.score,was=old.frame;
    p.rolls.push(n);p.score=scoreSheet(p.rolls);
    const frame=p.score.frames[was-1],mark=frame.symbols.at(-1);
    feedback=mark==='X'?'Strike!':mark==='/'?'Spare!':round.ball.gutter&&!n?'Gutter ball':n+' pin'+(n===1?'':'s')+' down';
    io.sound(mark==='X'||mark==='/'?'collect':'checkpoint');
    phase='review';age=0;
    if(players.every(p=>p.score.complete)){
      const score=players[0].score.total,opponent=players[1]?.score.total;
      const label=opponent==null?score===300?'Perfect game':'Game complete':opponent===score?'Tie game':opponent<score?'You win':'Sam wins';
      const all=players[0].score.frames.flatMap(f=>f.symbols);
      result={score,opponent,label,strikes:all.filter(n=>n==='X').length,spares:all.filter(n=>n==='/').length};
      io.finish(result);
    }
  }
  function changingRack(){
    const {complete,delivery,standing}=player().score;
    return complete||standing===10&&(delivery===1||pins.every(p=>p.down));
  }
  function next(){
    const p=player(),score=p.score,reset=score.standing===10||score.complete;
    if(result){phase='final';return}
    // A bonus roll in the tenth belongs to the same person even after a strike.
    if((score.delivery===1||score.complete)&&players.length===2&&!players[1-index].score.complete)index=1-index;
    pins=reset?freshPins():pins.filter(p=>!p.down);
    rackStart=pins.map(p=>({...p}));
    phase='aim';age=0;round=null;feedback='';
    aim=hook=start=0;
  }
  function cpu(){
    const n=player().rolls.length,j=n*41.18+player().score.frame;
    const target=pins.length===10?.064:pins.reduce((a,b)=>a.z<b.z?a:b).x;
    start=-.17;power=.75+Math.sin(j)*.18;hook=-.31;
    const d=headPin-foul;
    aim=Math.atan((target-aimLine(start,0,hook,power,d)+Math.sin(j*3.4)*.104)/d);
    begin();
  }
  function update(dt,input={}){
    if(phase==='final')return;
    age+=dt;clock+=dt;
    if(phase==='review'){
      for(const [at,cue] of [[.088,'setter'],[.653,'sweep'],[1.203,'lift'],[1.55,'return'],[1.807,'spot']]){
        if(age-dt<at&&age>=at)io.sound(cue);
      }
      if(age>=cycleTime)next();
      return;
    }
    if(canAim()){
      aim=clamp(aim+(input.moveX||0)*dt*.026,-.055,.055);
      hook=clamp(hook+(input.moveY||0)*dt*.81,-1,1);
    }else if(phase==='aim'&&index){
      if(age>=1.12)cpu();
    }else if(phase==='windup'&&age>=deliveryTime-1e-9){
      phase='roll';age=Math.max(0,age-deliveryTime);
      round=throwBall(pins,{start,aim,hook,power},io.sound);
      round.release=delivery(1,power,hook);
      round.update(age);io.sound('roll');
    }else if(phase==='roll'){
      const n=round.update(dt);
      if(n!==null)settle(n);
    }
  }
  function view(aspect){
    const actor=io.athlete(index),items=[],guides=[];
    const t=phase==='windup'?age/deliveryTime:round?
      1+(round.age+(phase==='review'||phase==='final'?age:0))/deliveryTime:0;
    const dye=dyes[index];
    const review=phase==='review'||phase==='final';
    const cycle=review?pinsetter(age,changingRack()):null;
    const mark=review&&(round.result===10||!pins.some(p=>!p.down));
    const reaction=review?(mark?1:round.result===0?-.86:.14)*
      ease((age-.063)/.293)*(1-ease((age-.841)/.757)):0;
    const motion=delivery(t,power,hook,reaction),c=Math.cos(aim),s=Math.sin(aim);
    const x=start+c*motion.x-s*motion.z,z0=foul-s*motion.x-c*motion.z;
    const distance=headPin-z0;
    const eyeContact={
      yaw:Math.atan2(-x,distance)-aim-.318*Math.max(0,reaction),
      pitch:Math.atan2(-1.391,distance)-.079*(1-ease(clock/.635))+.107*reaction,distance
    };
    Object.assign(actor,world(x,0,z0),{a:angle(aim),pose:'bowl',actionT:clamp(t*.75,0,1),
      eyeContact,emphasis:.88*reaction-.257,lips:.269*Math.max(0,reaction),
      delivery:motion,sportClock:clock,y:laneY-.023,groundY:site.baseY+laneY});
    if(!round){
      const held=heldBowlingBall(actor,clock,site.baseY);
      items.push({...held,name:'HouseBall',dye,a:angle(aim+motion.yaw),spin:motion.tilt});
      if(canAim())for(let i=1;i<=24;i++){
        const d=i*.76,x=aimLine(start,aim,hook,charging()?meter():.74,d);
        if(Math.abs(x)>.54)break;
        guides.push({...world(x,laneY+.021,foul+d),r:i===24?.079:i%4===0?.053:.028,
          color:i===24?'#fff9ed':'#b2fff1',sight:true});
      }
    }else if(!round.ball.done){
      const p=round.ball,{tilt,yaw}=round.release;
      const run=ease(round.age/.285);
      items.push({...world(p.x,laneY+.109-(p.gutter?.059:0),p.z),name:'HouseBall',dye,blur:ease(round.age/.09)*Math.min(1,p.vz/7),
        a:angle(aim+yaw*(1-run)+hook*.216*run),spin:tilt-p.spin,lean:run*hook*.428});
    }
    const active=cycle?.loaded?freshPins():pins;
    for(const source of active){
      const p=cycle?.loaded?{...source,lift:cycle.height}:sweptPin(source,cycle);
      if(!p)continue;
      const low=p.down&&Math.abs(p.x)>.571?.091:0;
      const h=laneY+.056*Math.sin(p.tilt)-low+(p.lift||0);
      items.push({...world(p.x,h,p.z),id:p.id,name:'Pin',a:angle(p.angle),spin:-p.tilt});
    }
    const returned=review&&returnBall(age);
    if(returned&&site.house){
      const part=site.house.returns.find(p=>p.row===(index?-1:1));
      items.push({name:'HouseBall',dye,returned:true,a:part.a,spin:returned.spin,
        x:part.x-part.s*returned.z,y:part.y+returned.y,z:part.z+part.c*returned.z});
    }
    // Follow the ball down the lane, clear the return machine, and ease into
    // a close-up of the deck as the last pins fall.
    const z=round?Math.min(round.ball.z,headPin+.11):foul;
    const f=ease((z-foul)/5),close=ease((z-5)/4);
    const portrait=ease((1.16-aspect)/.63);
    const steps=ease(t*.934);
    const eyeZ=z-5.07-1.61*(1-steps)+close*2.4;
    const eyeX=(.996-.62*portrait+start*.64)*(1-f)+.19*f;
    const eyeY=2.377+.574*steps-(1.107+.574*steps)*f-.29*close;
    const cheer=mark&&age>.245;
    const cam=cheer?camera([x-1.103+.347*ease((age-.245)/1.75),1.303,z0+2.321],
      [x,1.197,z0],49+8*portrait):
      camera([eyeX,eyeY,eyeZ],[start*.52*(1-f),.396,Math.min(headPin+.36,z+3.96)],58+15*portrait);
    const mask=pinMask(active);
    const boards=players.map((p,i)=>({
      frame:p.score.frame,total:p.score.total,standing:i===index?
        active.filter(p=>!p.down).length:p.score.standing
    }));
    const actors=[actor];
    const focus=!round?items[0]:world(round.ball.x,laneY+.109,z);
    leagueSeats(site,actors,players.length===2?io.athlete(1-index):null,focus,clock,
      review?age:0,round?.result||0,index);
    return {actors,items,guides,cam,lane:{id:site.id,cycle,boards,mask,dyes}};
  }
  function hud(){
    const p=player(),score=p.score;
    const dial=charging()?meter():0;
    const hint=result?result.label:index?'Sam is bowling':charging()?'Release to roll':phase==='aim'?'Aim left or right. Move up or down for hook.':feedback;
    return {kind:'bowling',score:players.map(p=>p.score.total),index,players,phase,age,title:p.name+'  ·  Frame '+score.frame+'  /  10',
      hint,power:dial,band:[.68,.91],active:charging(),done:phase==='final',result,
      pins:pins.filter(p=>!p.down).map(p=>p.id),
      detail:'Angle '+signed(+(aim*180/Math.PI).toFixed(1))+'°  ·  Hook '+signed(Math.round(hook*100))+'%  ·  Step '+signed(Math.round(start*100))+' cm',
      controls:{primary:charging()?'Release':'Bowl',left:'Step left',right:'Step right',reset:'Center'},canAim:canAim()};
  }
  function snapshot(){
    const review=phase==='review',score=player().score;
    const change=review&&(score.delivery===1||score.complete)&&players.length===2&&!players[1-index].score.complete;
    const standing=review?(score.standing===10||score.complete?freshPins():pins.filter(p=>!p.down)):rackStart;
    return {rolls:players.map(p=>[...p.rolls]),index:change?1-index:index,pins:standing.map(({id,x,z})=>({id,x,z}))};
  }
  function restore(cp){
    if(!Array.isArray(cp?.rolls)||cp.rolls.length!==players.length||!cp.rolls.every(r=>Array.isArray(r)&&r.length<=21))return;
    if(![0,1].includes(cp.index)||cp.index>=players.length||!Array.isArray(cp.pins))return;
    const next=cp.rolls.map(rolls=>scoreSheet(rolls));
    if(next[cp.index].complete||cp.pins.length!==next[cp.index].standing||new Set(cp.pins.map(p=>p?.id)).size!==cp.pins.length)return;
    if(!cp.pins.every(p=>Number.isInteger(p?.id)&&p.id>0&&p.id<=10&&Number.isFinite(p.x)&&Math.abs(p.x)<.6&&Number.isFinite(p.z)&&Math.abs(p.z-headPin)<1.24))return;
    index=cp.index;
    players.forEach((p,i)=>{p.rolls=[...cp.rolls[i]];p.score=next[i]});
    const all=freshPins();
    pins=cp.pins.map(({id,x,z})=>({...all[id-1],x,z}));
    rackStart=pins.map(p=>({...p}));
  }
  try{restore(io.checkpoint)}catch(error){if(!(error instanceof RangeError))throw error}
  return {kind:'bowling',mode,site,update,press,release,view,hud,snapshot,get phase(){return phase},get result(){return result}};
}
