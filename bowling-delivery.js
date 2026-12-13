// The foul line is z=0 in delivery space. The eyes and shoes face -Z.
// The player follows the slide foot. The trail foot then sweeps behind it.
const sat=x=>Math.min(1,Math.max(0,x));
function smooth(t,a=0,b=1){const u=sat((t-a)/(b-a));return u*u*(3-2*u)}
function spline(keys,t){
  let i=1;
  while(i<keys.length-1&&keys[i][0]<t)i++;
  const l=keys[Math.max(i-2,0)],a=keys[i-1],b=keys[i],r=keys[Math.min(i+1,keys.length-1)];
  const span=b[0]-a[0],f=sat((t-a[0])/span),e=f*f*(3-2*f);
  const out=[];
  for(let k=1;k<a.length;k++){
    const m=a===l?0:(b[k]-l[k])/(b[0]-l[0]);
    const n=b===r?0:(r[k]-a[k])/(r[0]-a[0]);
    out.push(a[k]+(b[k]-a[k])*e+span*f*(1-f)*((1-f)*m-f*n));
  }
  return out;
}

export const deliveryTime=1.24;
const carry=[
  // time, lane distance, lateral shift, squat depth, chest pitch, arm swing, grip tilt
  [0,2.731,0,.025,.093,1.013,.958],
  [.14,2.647,-.039,.049,.127,.819,.776],
  [.24,2.464,.004,.036,.157,.658,.567],
  [.4,2.145,.035,.062,.233,.038,.047],
  [.53,1.846,-.012,.048,.319,-.897,-.851],
  [.661,1.498,.031,.095,.489,-1.371,-1.294],
  [.749,1.238,.059,.182,.674,-1.223,-1.274],
  [.865,.889,.02,.31,.899,-.798,-.889],
  [.941,.674,.004,.373,.994,-.432,-.544],
  [1,.56,0,.393,1.008,.071,-.392],
  [1.105,.517,-.025,.367,.883,1.457,.54],
  [1.224,.519,-.039,.323,.723,2.447,1.995],
  [1.44,.578,-.046,.26,.593,2.286,2.289]
];
function foot(right,t,lateral,base){
  const intervals=right?[[.008,.253,.121,2.797,.081,2.336],[.458,.711,.081,2.336,.099,1.296]]:
    [[.221,.493,-.116,2.701,-.096,1.79],[.658,.879,-.096,1.79,.003,.69]];
  const [a,b,x0,z0,x1,z1]=intervals[t<intervals[1][0]?0:1];
  const u=sat((t-a)/(b-a)),v=smooth(u),s=Math.sin(Math.PI*u);
  let x=x0+(x1-x0)*v,z=z0+(z1-z0)*v;
  let yaw=(right?1:-1)*.067,pitch=-.259*Math.sin(u*2*Math.PI)*s;
  let lift=.065*s*s;
  if(right){
    const w=smooth(t,.803,1.146);
    x-=.429*w;z-=.277*w;
    lift+=.121*smooth(t,.795,.99)-.064*smooth(t,.995,1.38);
    pitch-=.623*smooth(t,.802,.998);
    yaw+=.606*w;
    // Recover the trail foot behind the planted slide shoe before
    // shifting the body upright. Keep its path clear of the left heel.
    const returnStep=smooth(t,1.369,2.047);
    x+=.517*returnStep;z-=.209*returnStep;
    lift+=.066*Math.sin(Math.PI*returnStep)-.057*returnStep;
    pitch+=.623*returnStep;
    yaw-=.532*returnStep;
  }else{
    z-=.379*smooth(t,.863,1.043);
    yaw-=.076*smooth(t,.749,.907);
  }
  return {side:x-lateral,z:z-base-.015,ox:0,oz:0,oa:0,yaw,pitch,lift,contact:true,cycle:.14};
}

export function delivery(t,power=.68,hook=0,reaction=0){
  const [base,lateral,depth,tip,pendulum,tilt]=spline(carry,t);
  const finish=smooth(t,.53,1),push=smooth(t,.028,.318);
  const lean=finish*(1-.29*smooth(t,1,1.42));
  const turn=.147*Math.sin(Math.PI*smooth(t,.211,.911));
  const stride={strength:1,contact:.6,center:-depth-.029*finish,direction:0,
    feet:[foot(false,t,lateral,base),foot(true,t,lateral,base)]};
  // A bowler turns the shoulder out of the swing plane on the way back.
  // Counter-rotate the head to keep the eyes over the lane.
  const torso=[[-tip*.41,-.32*turn,-.073*lean],[-tip*.59,turn,-.182*lean],
    [.806*tip-.045,-.66*turn,.137*lean]];
  const settle=smooth(t,1.403,2.291),breath=Math.sin((t-2.369)*5.24);
  if(settle>0){
    const win=Math.max(0,reaction),miss=Math.max(0,-reaction);
    const ease=(i,from,to)=>{torso[i]=from.map((v,j)=>v+(to[j]-v)*settle)};
    // Match the authored finish at the binding frame. The spare arm
    // lowers first. A late fist pump follows the confirmed mark.
    ease(0,torso[0],[-.049+.031*win,.051,-.026]);
    ease(1,torso[1],[-.071-.119*miss+.012*breath+.124*win,.024+.197*win,-.042+.074*win]);
    ease(2,torso[2],[.112-.173*miss-.039*win,-.083+.063*breath-.581*win,.017]);
    ease(9,[.63,.24,-1.19],[.071+.013*breath+.126*win,.092,-.171-.157*win]);
    ease(10,[2.26,-.21,-.18],[.183-.019*breath+.757*win,-.12-.087*win,.236+.369*win]);
    ease(11,[.14,0,0],[.221+.173*win,0,0]);
    ease(12,[.32,0,0],[.296+1.489*win,.016,.023]);
    stride.center+=settle*(.239+.012*breath+.025*win-.083*miss);
  }
  const speed=5+power*4.5;
  const extension=smooth(t,.787,.901)*(1-smooth(t,1.012,1.123));
  // Match the free-rolling velocity at contact. This cubic also passes
  // through the downswing 150 ms before the ball touches the lane.
  const dt=(1-t)*deliveryTime,u=dt/.15;
  const back=dt-.15;
  const across=back>0?.76+4.05*back+6.2*back*back:
    .76*smooth(u)+.15*u*(1-u)*(speed*(1-u)-4.05*u);
  const along=dt<0?dt*(speed+dt*24):across;
  const release=[.342-lateral,.132+dt*dt*(dt>0?9.1:33),along-base];
  const yaw=-.177-.344*(1-push)-.242*hook*finish;
  const shift=.116*settle;
  for(const foot of stride.feet)foot.side-=shift;
  return {t,x:-.342+lateral+shift,z:base,stride,torso,pendulum,tilt,yaw,speed,extension,release,
    fist:Math.max(0,reaction)};
}
