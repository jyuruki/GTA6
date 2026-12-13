// Gait timing is in metres, not animation frames. The same pose sampler
// drives real-time play, character close-ups and the Blender walk library.
const pi=Math.PI,tau=pi*2;
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const mix=(a,b,t)=>a+(b-a)*t;
function ease(x,a=0,b=1){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function turn(a){return a-tau*Math.floor(a/tau+.5)}
function curve(a,b,t,v=0,w=0){
  return a+(b-a)*t*t*(3-2*t)+t*(1-t)*(v*(1-t)-w*t);
}
export function stepLength(speed){
  const v=clamp(Math.abs(speed),0,8.5),u=Math.min(v,2.2);
  return .26+u*(.33-.037*u)+.21*(v-u);
}
export function stridePhase(phase,distance,speed){
  const r=(phase+pi*distance/stepLength(speed))%tau;
  return r===0?tau:r;
}

// Turn around the midpoint between the ankles. The shoe on the turning
// side steps first, then the other catches up. A planted toe keeps its
// world orientation while the pelvis travels through the turn.
export function turnInPlace(phase,angle,t){
  const turn=ease(t);
  const feet=[-1,1].map(sign=>{
    const u=ease(2*t-(sign*angle>0?0:1));
    const yaw=(u-turn)*angle;
    const lift=.046*Math.sin(Math.PI*u);
    return {turn:yaw,lift,yaw,pitch:0,strength:1,contact:lift<1e-6,
      cycle:lift<1e-6?.1:.8,side:0,z:0,oa:0,ox:0,oz:0};
  });
  return {phase,feet,contact:.6,center:0,direction:0,twist:-angle*.12*Math.sin(Math.PI*t),
    weight:-Math.sign(angle)*.026*Math.sin(t*tau),strength:0,rise:0,jog:0,run:0};
}

function cycle(out,phase,speed,strength){
  const v=clamp(Math.abs(speed),0,8.5);
  const jog=ease(v,2.18,3.68),run=ease(v,3.25,8);
  const span=2*stepLength(v);
  const transition=ease(v,1.62,2.42)*(1-ease(v,2.75,3.68));
  const contact=.602-.045*ease(v,.7,2.28)-.18*jog-.163*run
    -.011*transition-.019*jog*(1-ease(v,4.7,6.2));
  const foot=phase/tau-.25;
  const t=foot-Math.floor(foot);
  const stance=t%.5;
  out.speed=v;out.phase=phase;out.strength=strength;
  out.jog=jog;out.run=run;out.span=span;out.contact=contact;
  // Two peaks through double support at a walk, through flight at a run.
  const walkY=-.041-.026*Math.cos(4*pi*(stance-.025));
  const runY=-.092-.043*Math.cos(4*pi*(stance-contact*.5))-.005*run;
  out.rise=(mix(walkY,runY,jog)-.027*transition)*strength;
  out.weight=-Math.cos(tau*(t-.5*contact))*(.032-.016*jog)*strength;
  out.twist=Math.cos(tau*(t-.011+jog*.058))*strength;
  for(let i=0;i<2;i++){
    const q=out.feet[i],side=i?1:-1;
    const u=(t+i*.5)%1;
    const length=contact*span,land=-length*(.455-.099*jog+.005*run);
    const leave=length+land;
    const heel=.204-.132*jog-.054*run;
    const toe=.66+.162*jog+.115*run;
    let z,lift=0,pitch;
    q.contact=u<=contact;
    if(q.contact){
      const k=u/contact;
      // First roll the forefoot down onto the floor. Later the heel
      // peels up, leaving the ball of the foot fixed through push-off.
      z=land+u*span;
      pitch=heel*(1-ease(k,0,.185)) - toe*ease(k,.647-.112*jog,1);
    }else{
      const s=(u-contact)/(1-contact),velocity=(1-contact)*span;
      // Recover the heel, pass the support leg, then unfold the shin.
      // Endpoint derivatives match the speed of the supporting foot.
      const behind=leave+.043+.031*jog+.062*run;
      const ahead=land-.037-.034*jog-.046*run;
      if(s<.205)z=curve(leave,behind,s/.205,velocity*.205);
      else if(s<.827)z=curve(behind,ahead,(s-.205)/.622);
      else z=curve(ahead,land,(s-.827)/.173,0,velocity*.173);
      const peak=.064+.19*jog+.124*run,pass=.046+.134*jog+.058*run;
      const late=.047+.057*jog+.025*run;
      if(s<.293)lift=curve(0,peak,s/.293);
      else if(s<.594)lift=curve(peak,pass,(s-.293)/.301,0,-.09*jog);
      else if(s<.818)lift=curve(pass,late,(s-.594)/.224,-.067*jog);
      else lift=curve(late,0,(s-.818)/.182);
      const fold=.71+.356*jog+.155*run;
      pitch=s<.186?curve(-toe,-fold,s/.186):
        s<.811?curve(-fold,heel+.065,(s-.186)/.625):
        curve(heel+.065,heel,(s-.811)/.189);
    }
    q.cycle=u;q.z=z;q.lift=lift;q.pitch=pitch;
    q.side=side*(.09-.027*jog-.012*run);
    q.yaw=side*(.089-.039*jog);
    q.ox=q.oz=q.oa=0;
  }
  return out;
}
const newCycle=()=>({feet:[{},{}]});
const tracks=new WeakMap();
export function resetStride(p){tracks.delete(p)}

// Side steps need a wider base, a shorter flight and less heel roll than
// a forward run. Turn the toes slightly into the shuffle without flipping
// the shoes as the travel angle passes behind the player.
function courtStride(sample,track,moving,dt){
  const w=track.shuffle||0,angle=sample.direction,sa=Math.sin(angle);
  const [left,right]=sample.feet;
  sample.rise-=w*.082*sample.strength;
  sample.weight*=1-.52*w;
  sample.twist*=1-.49*w;
  if(moving)track.free=null;
  else track.free??=left.lift>right.lift?0:1;
  for(let i=0;i<2;i++){
    const foot=sample.feet[i];
    foot.z*=1-.39*w;
    foot.pitch*=1-.62*w;
    foot.lift*=1-.54*w;
    foot.side=(i?1:-1)*(.108+.197*w);
    foot.yaw=(i?1:-1)*.096+.201*sa-clamp(angle*.66,-.51,.51);
    // Collect the raised foot first. The other foot can leave the
    // floor once its partner has come down to support the body's weight.
    const target=moving?sample.strength:i===track.free?ease(track.blend,.5,1):ease(track.blend,0,.5);
    const previous=foot.strength??0;
    foot.strength=previous+clamp(target-previous,-dt*11,dt*11);
    foot.recovery=.059*Math.sin(Math.PI*foot.strength);
  }
  const gap=right.side-left.side-sa*(right.z-left.z);
  const space=Math.max(0,.193-gap)*.5;
  left.side-=space;right.side+=space;
}
// The player and their companion have stable identities. Record the
// contact point in street coordinates once per footfall, so it stays
// there even if the body turns. Never put renderer data in a saved game.
export function trackStride(p,dt,distance,heading,ground,court=false,onPlant=null){
  if(!(dt>0))return;
  const moving=distance>dt*.04;
  let track=tracks.get(p);
  if(!track){
    track={phase:0,speed:0,blend:0,heading:p.a,pins:[{},{}],sample:newCycle()};
    tracks.set(p,track);
  }
  const previous=track.phase;
  const speed=moving?Math.min(8.5,distance/dt):0;
  if(moving){
    if(!track.blend)track.speed=speed;
    else track.speed=mix(track.speed,speed,1-Math.exp(-dt*24));
    track.heading=heading;
    if(court){
      const side=ease(1-Math.cos(heading-p.a),.018,.254);
      track.shuffle=mix(track.shuffle??side,side,1-Math.exp(-dt*24));
    }
    track.phase=stridePhase(track.phase,distance/(1-.39*(track.shuffle||0)),track.speed);
  }
  track.blend=clamp(track.blend+(moving?10:court?-3.4:-6.2)*dt);
  p.gaitBlend=ease(track.blend);
  p.speed=speed;
  p.walk=track.blend?track.phase:0;
  if(!track.blend){
    track.pins[0].live=track.pins[1].live=false;
    if(court)for(const q of track.sample.feet)q.strength=0;
    return;
  }
  const sample=cycle(track.sample,track.phase,track.speed,p.gaitBlend);
  const c=Math.cos(p.a),s=Math.sin(p.a);
  const angle=turn(track.heading-p.a);
  const ca=Math.cos(angle),sa=Math.sin(angle);
  sample.ground=ground;sample.direction=angle;
  if(court)courtStride(sample,track,moving,dt);
  let slope=0;sample.center=0;
  if(ground){
    const dx=.32*Math.sin(track.heading),dz=-.32*Math.cos(track.heading);
    const back=ground(p.x-dx,p.z-dz),ahead=ground(p.x+dx,p.z+dz),height=ground(p.x,p.z);
    slope=clamp((back-ahead)/.64,-.54,.54);
    // Smooth a single riser over the stride without a one-frame camera
    // jump. Predict the change on a slope to avoid lag on a long climb.
    const average=(back+2*height+ahead)*.25;
    const previous=track.center??average;
    track.center=mix(previous-slope*distance,average,1-Math.exp(-dt*18));
    sample.center=clamp(track.center-height,-.114,.114)*p.gaitBlend;
  }else if(p.swimming)track.center=undefined;
  track.slope=mix(track.slope??slope,slope,1-Math.exp(-dt*13));
  const bias=clamp(.51*track.slope,-.216,.216);
  sample.rise-=(.04+.053*sample.jog)*Math.abs(track.slope)*p.gaitBlend;
  for(let side=0;side<2;side++){
    const pin=track.pins[side],foot=sample.feet[side];
    foot.z+=bias;
    if(!moving||p.gaitBlend<.96){
      // Retain the most recent contact correction while easing to rest.
      // Discarding it above 99% strength used to pop a planted ankle by
      // up to the entire reach allowance on the first stationary tick.
      if(pin.live){
        foot.ox=pin.ox;foot.oz=pin.oz;foot.oa=pin.oa;
      }
      continue;
    }
    if(!foot.contact){
      // Preserve the last contact correction as the ankle leaves the
      // ground, then let the swing follow the new direction of travel.
      if(pin.live){
        const t=1-ease((foot.cycle-sample.contact)/(1-sample.contact),0,.38);
        foot.ox=pin.ox*t;foot.oz=pin.oz*t;foot.oa=pin.oa*t;
        pin.swing=t;
      }
      continue;
    }
    const x=foot.side-sa*foot.z,z=.015+ca*foot.z;
    const tx=p.x+x*c-z*s,tz=p.z+x*s+z*c;
    const yaw=p.a+foot.yaw+clamp(angle*.66,-.51,.51);
    if(!pin.live||pin.phase>foot.cycle||pin.swing!=null){
      const t=pin.live?pin.swing||0:0;
      pin.x=t?tx+t*(pin.ox*c-pin.oz*s):tx;
      pin.z=t?tz+t*(pin.ox*s+pin.oz*c):tz;
      pin.a=t?yaw+pin.oa*t:yaw;pin.live=true;pin.swing=null;
    }
    // A sudden reversal may put the old plant outside the reachable
    // area. Keep the closest feasible point rather than starting over.
    const dx=tx-pin.x,dz=tz-pin.z,excess=1-.296/(Math.hypot(dx,dz)||.001);
    if(excess>0){pin.x+=dx*excess;pin.z+=dz*excess}
    const spin=turn(pin.a-yaw);
    pin.a=yaw+clamp(spin,-1.2,1.2);
    pin.phase=foot.cycle;
    foot.ox=pin.ox=(pin.x-tx)*c+(pin.z-tz)*s;
    foot.oz=pin.oz=-(pin.x-tx)*s+(pin.z-tz)*c;
    foot.oa=pin.oa=pin.a-yaw;
    // A real heel strike crosses phase zero on this foot. Releasing
    // the stick and reacquiring a stationary pin is not a new step.
    if(onPlant&&speed>.32&&foot.cycle<(track.phase-previous+tau)%tau/tau)
      onPlant(side,pin.x,pin.z,speed);
  }

}
// Basketball frames are disposable render descriptions. Keep the actual
// planted contacts on a stable runner and freeze them for pose changes.
export function strideSnapshot(runner,freeze=false){
  const sample=tracks.get(runner)?.sample;
  if(!sample||!runner.walk)return null;
  return freeze?{...sample,feet:sample.feet.map(foot=>({...foot}))}:sample;
}
export function stridePose(p,state,surface=null){
  const sample=p.footwork||tracks.get(p)?.sample;
  if(sample&&p.walk===sample.phase&&p.walk!==0)return sample;
  const result=cycle(state.stride??(state.stride=newCycle()),p.walk,p.speed||1.55,p.gaitBlend??1);
  result.direction=p.strideAngle||0;
  result.ground=p.seatFloor==null&&p.groundY==null&&!p.y?surface:null;
  result.center=0;
  return result;
}

// At heel strike and toe-off the ankle follows an arc around the lowest
// point of the shoe. Integrate the actual contact radius just once for
// each foot shape. Changing the outsole need not change the animation.
const shapes=new WeakMap();
function shoe(mesh,side){
  let pair=shapes.get(mesh);
  if(!pair)shapes.set(mesh,pair=[]);
  if(pair[side])return pair[side];
  const pivot=mesh.pivots[34+side];
  const sole=mesh.soles.filter(p=>p[3]===34+side)
    .map(p=>[p[0]-pivot[0],p[1]-pivot[1],p[2]-pivot[2]]);
  const arc=new Float32Array(257);
  const radius=(a)=>{
    let y=-Infinity;
    const c=Math.cos(a),s=Math.sin(a);
    for(const q of sole)y=Math.max(y,q[2]*s-q[1]*c);
    return y;
  };
  for(const sign of [-1,1]){
    let prev=radius(0);
    for(let i=1;i<=128;i++){
      const j=128+sign*i,r=radius(sign*i/96);
      arc[j]=arc[j-sign]+sign*(r+prev)/192;prev=r;
    }
  }
  return pair[side]={arc,sole};
}

function readFloor(leg,ground,p,c,s,x,z,y,yaw){
  // Estimate the pitch and bank first, then fit the actual outsole.
  const u=c*x-s*z+p.x,v=s*x+c*z+p.z;
  const f=Math.cos(yaw),g=Math.sin(yaw);
  const co=c*f-s*g,si=s*f+c*g;
  const at=(a,b)=>ground(u+b*co-a*si,v+b*si+a*co)-y;
  const slope=clamp((at(.108,0)-at(-.185,0))/.293,-.58,.58);
  const bank=clamp((at(0,.061)-at(0,-.061))/.122,-.42,.42);
  leg.gx=bank*f-slope*g;
  leg.gz=bank*g+slope*f;
  leg.floor=clamp(at(0,0),-.32,.32);
}

function orientShoe(m,k,yaw,pitch,gx,gz){
  // A tangent frame tied to the ground, independent of body rotation.
  // In it the foot can roll from heel to toe without creeping up a hill.
  const nx=-gx,ny=1,nz=-gz,n=1/Math.hypot(nx,ny,nz);
  const bx=-Math.sin(yaw),bz=Math.cos(yaw),by=gx*bx+gz*bz;
  const b=1/Math.hypot(bx,by,bz),sn=Math.sin(pitch),cs=Math.cos(pitch);
  m[k]=(ny*bz-nz*by)*n*b;m[k+1]=(nz*bx-nx*bz)*n*b;m[k+2]=(nx*by-ny*bx)*n*b;
  m[k+4]=nx*n*cs+bx*b*sn;m[k+5]=ny*n*cs+by*b*sn;m[k+6]=nz*n*cs+bz*b*sn;
  m[k+8]=bx*b*cs-nx*n*sn;m[k+9]=by*b*cs-ny*n*sn;m[k+10]=bz*b*cs-nz*n*sn;
  m[k+15]=1;
}

function markFoot(m,k,target,sole,sweep,leg,pitch,x,z,lift){
  let radius=-Infinity;
  const cs=Math.cos(pitch),sn=Math.sin(pitch);
  for(const v of sole)radius=Math.max(radius,v[2]*sn-v[1]*cs);
  // Rotate the integrated contact arc from the sole into ground space.
  const h=radius*cs+sweep*sn,d=sweep*cs-radius*sn;
  target[0]=x+m[k+4]*h+m[k+8]*d;
  target[1]=.024+leg.floor+lift+m[k+5]*h+m[k+9]*d;
  target[2]=z+m[k+6]*h+m[k+10]*d;

}

// Rotate a rest segment onto the two solved endpoints without stretching
// it or allocating a matrix per bone. The legs use positive shin lengths
// and the bend direction is the forward axis projected off the leg.
function align(m,k,a,b,o,e,len){
  const ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len,uz=(b[2]-a[2])/len;
  const vx=(e[0]-o[0])/len,vy=(e[1]-o[1])/len,vz=(e[2]-o[2])/len;
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  const t=1/Math.max(.00001,1+ux*vx+uy*vy+uz*vz);
  m[k]=1-t*(y*y+z*z);m[k+1]=z+t*x*y;m[k+2]=-y+t*x*z;
  m[k+4]=-z+t*x*y;m[k+5]=1-t*(x*x+z*z);m[k+6]=x+t*y*z;
  m[k+8]=y+t*x*z;m[k+9]=-x+t*y*z;m[k+10]=1-t*(x*x+y*y);
  for(let j=0;j<3;j++)m[k+j+12]=o[j]-m[k+j]*a[0]-m[k+j+4]*a[1]-m[k+j+8]*a[2];
  m[k+15]=1;
}
const legState=()=>({hip:[0,0,0],knee:[0,0,0],ankle:[0,0,0]});
const span=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

export function fitStride(p,mesh,state,stride,index){
  const m=state.matrices,rest=mesh.pivots;
  const legs=state.legs??(state.legs=[legState(),legState()]);
  const {ground,direction,strength:w}=stride;
  const c=Math.cos(p.a||0),s=Math.sin(p.a||0);
  const ca=Math.cos(direction),sa=Math.sin(direction);
  const base=ground?ground(p.x,p.z):0,scale=p.scale||1;
  let ceiling=Infinity;
  for(let side=0;side<2;side++){
    const leg=legs[side],q=stride.feet[side],weight=q.strength??w;
    const hip=rest[10+side],knee=rest[14+side],foot=rest[34+side];
    const {arc,sole}=shoe(mesh,side);
    const here=leg.hip,target=leg.ankle;
    for(let j=0;j<3;j++)here[j]=m[j]*hip[0]+m[j+4]*hip[1]+m[j+8]*hip[2]+m[j+12];
    let x=q.side*scale-sa*q.z+q.ox,z=foot[2]+ca*q.z+q.oz;
    if(q.turn!=null){
      x=foot[0]*Math.cos(q.turn)-foot[2]*Math.sin(q.turn);
      z=foot[0]*Math.sin(q.turn)+foot[2]*Math.cos(q.turn);
    }
    let yaw=q.yaw+clamp(direction*.66,-.51,.51)+q.oa;
    x=mix(foot[0],x,weight);z=mix(foot[2],z,weight);yaw*=weight;
    const pitch=q.pitch*weight,k=128+96*pitch,i=Math.floor(k);
    const sweep=mix(arc[i],arc[i+1],k-i);
    leg.floor=leg.gx=leg.gz=0;
    if(ground)readFloor(leg,ground,p,c,s,x,z,base,yaw);
    const h=index[34+side]*16;
    orientShoe(m,h,yaw,pitch,leg.gx,leg.gz);
    markFoot(m,h,target,sole,sweep,leg,pitch,x,z,(q.lift*weight+(q.recovery||0))*scale);
    const a=leg.a=span(hip,knee),b=leg.b=span(knee,foot);
    // Keep a small flex on the weight-bearing knee and leave room for
    // an abrupt change of direction on shortened or scaled legs.
    const limit=a+b-.004*scale;
    let r=Math.hypot(target[0]-here[0],target[2]-here[2]);
    if(r>limit*.92){
      const f=limit*.92/r;
      target[0]=mix(here[0],target[0],f);
      target[2]=mix(here[2],target[2],f);
      r*=f;
    }
    if(ground){
      let floor=-Infinity;
      for(const v of sole){
        const vx=target[0]+m[h]*v[0]+m[h+4]*v[1]+m[h+8]*v[2];
        const vz=target[2]+m[h+2]*v[0]+m[h+6]*v[1]+m[h+10]*v[2];
        const y=m[h+1]*v[0]+m[h+5]*v[1]+m[h+9]*v[2];
        floor=Math.max(floor,ground(p.x+vx*c-vz*s,p.z+vx*s+vz*c)-base-y);
      }
      target[1]=.024+q.lift*w*scale+clamp(floor,-.25,.57);
    }
    const range=Math.sqrt(limit*limit-r*r);
    // Fold the free leg up before extension limits would cause a second
    // dip in the pelvis. The loaded leg alone sets the support height.
    const u=(q.cycle-stride.contact)/(1-stride.contact);
    const free=q.contact?ease(q.cycle/stride.contact,.68,.973):1-ease(u,.85,1);
    if(free&&q.turn==null&&!q.fixedLift){
      const gap=here[1]+stride.center-range-target[1];
      const trail=gap+.011;
      const fold=trail<=-.020?0:trail>=.020?trail:(trail+.020)**2/.080;
      target[1]+=mix(Math.max(0,gap),fold,ease(u,0,.066))*free*(p.shopList?weight:1);
    }
    ceiling=Math.min(ceiling,target[1]-here[1]+range);
    for(let j=0;j<3;j++)m[h+12+j]=target[j]-m[h+j]*foot[0]-m[h+4+j]*foot[1]-m[h+8+j]*foot[2];
  }
  const dy=Math.min(ceiling,stride.center);
  for(let i=13;i<m.length;i+=16)m[i]+=dy;
  for(let side=0;side<2;side++){
    const {hip:o,knee:bend,ankle:e,a,b}=legs[side];
    m[index[34+side]*16+13]-=dy;
    o[1]+=dy;
    const r=span(e,o),lx=(e[0]-o[0])/r,ly=(e[1]-o[1])/r,lz=(e[2]-o[2])/r;
    const along=(r*r+a*a-b*b)/(2*r),normal=Math.sqrt(Math.max(0,a*a-along*along));
    const pole=stride.feet[side].bend;
    const outward=pole?pole[0]:side?.053:-.053,up=pole?pole[1]:0,forward=pole?pole[2]:-1;
    const dot=lx*outward+ly*up+lz*forward;
    const nx=outward-lx*dot,ny=up-ly*dot,nz=forward-lz*dot;
    const t=normal/Math.hypot(nx,ny,nz);
    bend[0]=o[0]+along*lx+t*nx;bend[1]=o[1]+along*ly+t*ny;bend[2]=o[2]+along*lz+t*nz;
    align(m,index[10+side]*16,rest[10+side],rest[14+side],o,bend,a);
    align(m,index[14+side]*16,rest[14+side],rest[34+side],bend,e,b);
  }
}
