import {foul,headPin,rack} from './bowling-alley.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const scoringMark=n=>n===10?'X':n?String(n):'–';

// Keep pending bonuses unscored until the next one or two deliveries exist.
// The last frame can reset all ten pins twice and still have just three rolls.
export function scoreSheet(rolls){
  const frames=[];
  let start=0,total=0,known=true,complete=false;
  for(let i=1;i<=10;i++){
    const tenth=i===10,a=rolls[start],b=rolls[start+1];
    const strike=a===10,spare=!strike&&a+b===10;
    const count=tenth?2+Number(strike||spare):strike?1:2;
    const frame=rolls.slice(start,start+count);
    let standing=10;
    const symbols=[];
    for(const [delivery,n] of frame.entries()){
      if(!Number.isInteger(n)||n<0||n>standing)throw new RangeError('Impossible pinfall');
      // A gutter ball leaves a full rack. Hitting ten on the next ball
      // still earns a spare, including the bonus pair following a strike.
      const secondBall=delivery===1&&!strike||delivery===2&&strike&&b!==10;
      symbols.push(n===standing&&secondBall?'/':scoringMark(n));
      standing-=n;
      if(!standing)standing=10;
    }
    const needed=strike||spare?3:2;
    const done=frame.length===count;
    known=known&&rolls.length>=start+needed;
    if(known)total+=rolls.slice(start,start+needed).reduce((n,x)=>n+x,0);
    frames.push({index:i,rolls:frame,symbols,strike,spare,done,total:known?total:null});
    if(!done){
      return {frames,total,complete:false,frame:i,delivery:frame.length+1,standing};
    }
    start+=count;
    if(tenth)complete=true;
  }
  if(rolls.length>start)throw new RangeError('Extra roll after the tenth frame');
  return {frames,total,complete,frame:10,standing:0,delivery:0};
}

export function freshPins(){
  return rack().map(p=>({...p,vx:0,vz:0,angle:0,tilt:0,omega:0,down:false,mass:1.53}));
}

export function aimLine(start,aim,hook,power,d){
  const curve=Math.max(0,d-6)/12;
  return start+d*Math.tan(aim)+hook*.423*curve*curve*(8/(5+power*4.5));
}

function tip(pin,x,z,impulse){
  if(pin.ball||pin.down)return;
  const a=Math.atan2(x,z);
  const align=Math.cos(a-pin.angle);
  pin.omega=clamp(pin.omega*align+impulse*1.57,0,21);
  pin.angle=a;
}

// Rolling ball and pins share planar impulses. A tipping pin also has a
// shoulder and head contact, allowing the back rows to fall in sequence.
function resolve(p,q){
  const dx=q.x-p.x,dz=q.z-p.z;
  if(Math.abs(dx)>.83||Math.abs(dz)>.83)return 0;
  let best=0,x=0,z=0;
  const pTilt=p.ball?0:Math.sin(p.tilt),qTilt=Math.sin(q.tilt);
  const a=p.ball?0:Math.sin(p.angle)*pTilt,b=p.ball?0:Math.cos(p.angle)*pTilt;
  const c=Math.sin(q.angle)*qTilt,d=Math.cos(q.angle)*qTilt;
  for(let i=0;i<(pTilt>.68?3:1);i++)for(let j=0;j<(qTilt>.68?3:1);j++){
    const u=dx+c*(.092+j*.12)-a*(.092+i*.12);
    const v=dz+d*(.092+j*.12)-b*(.092+i*.12);
    const sum=(p.ball?.108:i?.041:.06)+(j?.041:.06),len2=u*u+v*v;
    if(len2>=sum*sum)continue;
    const length=Math.sqrt(len2)||.0001;
    if(sum-length>best){best=sum-length;x=u/length;z=v/length}
  }
  if(best<=0)return 0;
  const m=1/p.mass+1/q.mass;
  const pull=.83*(best-.0001)/m;
  p.x-=pull*x/p.mass;p.z-=pull*z/p.mass;
  q.x+=pull*x/q.mass;q.z+=pull*z/q.mass;
  const closing=(p.vx-q.vx)*x+(p.vz-q.vz)*z;
  if(closing<=0)return 0;
  const j=(p.ball?1.48:1.31)*closing/m;
  p.vx-=j*x/p.mass;p.vz-=j*z/p.mass;
  q.vx+=j*x/q.mass;q.vz+=j*z/q.mass;
  tip(p,-x,-z,j);tip(q,x,z,j);
  return j;
}

export function throwBall(pins,{start=0,aim=0,hook=0,power=.78}={},sound=()=>{}){
  start=clamp(start,-.412,.412);aim=clamp(aim,-.055,.055);
  power=clamp(power,0,1);hook=clamp(hook,-1,1);
  const speed=5+power*4.5;
  const ball={ball:true,x:start,z:foul,vz:speed,vx:Math.tan(aim)*speed,
    mass:6.65,spin:0,gutter:0,done:false};
  let elapsed=0,finish=0,bank=0,ring=-1,scored=null,contact=false;
  function physics(dt){
    elapsed+=dt;
    let force=0;
    if(!ball.done){
      if(!contact&&!ball.gutter){
        const z=ball.z+ball.vz*dt;
        ball.vx=(aimLine(start,aim,hook,power,z-foul)-ball.x)/dt;
      }
      ball.z+=ball.vz*dt;ball.x+=ball.vx*dt;
      ball.spin+=dt*ball.vz/.108;
      ball.vz=Math.max(1.1,ball.vz-.237*dt);
      if(Math.abs(ball.x)>.546&&!ball.gutter){
        ball.gutter=Math.sign(ball.x);
        if(!contact)sound('gutter');
      }
      if(ball.gutter){
        ball.vx=0;
        ball.x+=(ball.gutter*.638-ball.x)*Math.min(1,dt*22);
      }
      if(ball.z>headPin+1.19){ball.done=true;finish=elapsed}
    }
    if(ball.z<headPin-.22)return;
    for(let i=0;i<pins.length;i++){
      const p=pins[i];
      if(!ball.done&&!ball.gutter){
        const j=resolve(ball,p);
        if(j>0){contact=true;force=Math.max(force,j)}
      }
      for(let k=i+1;k<pins.length;k++)force=Math.max(force,resolve(p,pins[k]));
    }
    if(force>.48&&elapsed-ring>.058){sound('pins');ring=elapsed}
    for(const p of pins){
      const v=Math.hypot(p.vx,p.vz);
      if(v>.0001){
        const drag=Math.max(0,1-(p.down?4.6:3.4)*dt/v);
        p.vx*=drag;p.vz*=drag;
        p.x+=p.vx*dt;p.z+=p.vz*dt;
      }
      if(Math.abs(p.x)>.558||p.z>headPin+1.10||p.z<headPin-.59){
        p.down=true;
        if(Math.abs(p.x)>.781){p.x=Math.sign(p.x)*.781;p.vx*=-.32}
        if(p.z>headPin+1.16){p.z=headPin+1.16;p.vz*=-.18}
      }
      if(p.tilt>.212)p.down=true;
      p.omega+=(p.down?43*Math.cos(Math.min(1.52,p.tilt)):p.tilt>0?-12:0)*dt;
      p.tilt+=p.omega*dt;
      if(p.tilt<0){p.tilt=0;p.omega=0}
      if(p.tilt>Math.PI*.5){
        p.tilt=Math.PI*.5;
        p.omega=p.omega>2?-p.omega*.14:0;
      }
    }
    if((ball.done&&elapsed>finish+1.27)||elapsed>6.1){
      scored=pins.filter(p=>p.down).length;
      for(const p of pins)if(!p.down){p.vx=p.vz=p.tilt=p.omega=0}
    }
  }
  return {ball,pins,get result(){return scored},get age(){return elapsed},
    update(dt){
      bank+=clamp(dt,0,.25);
      while(bank>=1/240&&scored===null){physics(1/240);bank-=1/240}
      return scored;
    }};
}
