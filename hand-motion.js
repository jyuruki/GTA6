// The hand and two rows of knuckles follow a local frame. Measure it in
// the fitted mesh so a talking or seated actor can use the same gesture.
import {gripSocket,steeringTarget} from './driving-pose.js';
import {phoneCos,phoneSin} from './handset.js';
import {basketGrip,basketSocket} from './shopping.js';
import {reader} from './desk-work.js';
import {caseGrip} from './hotel-luggage.js';
import {jointIndex,turnPalm} from './actor-skin.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const mix=(a,b,t)=>add(a,sub(b,a),t);
const length=v=>Math.hypot(...v);
const unit=v=>{const n=length(v)||1;return [v[0]/n,v[1]/n,v[2]/n]};
const reject=(v,axis)=>add(v,axis,-dot(v,axis));
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const axisX=[1,0,0];

export function handFrames(joints){
  return [0,1].map(i=>{
    const p=joints[39+i],k=joints[41+i],f=joints[43+i],thumb=joints[45+i];
    const y=unit(sub(k,f));
    // These two rays point to opposite sides of the wrist centre. Their
    // weighted sum lies on the plane of the middle finger and thumb.
    const z=unit(reject(add(sub(p,thumb),sub(p,k),1.5),y));
    const x=cross(y,z);
    return {x,y,z};
  });
}

function vector(m,bone,v){
  const i=jointIndex[bone]*16,x=v[0],y=v[1],z=v[2];
  return [m[i]*x+m[i+4]*y+m[i+8]*z,
          m[i+1]*x+m[i+5]*y+m[i+9]*z,
          m[i+2]*x+m[i+6]*y+m[i+10]*z];
}
function point(m,bone,v){
  const i=jointIndex[bone]*16,u=vector(m,bone,v);
  u[0]+=m[i+12];u[1]+=m[i+13];u[2]+=m[i+14];
  return u;
}

function orient(m,bone,source,dest,p,q){
  // Convert a pair of orthonormal bases to a rigid joint matrix.
  const i=jointIndex[bone]*16;
  for(let r=0;r<3;r++){
    for(let c=0;c<3;c++){
      m[i+4*c+r]=dest.x[r]*source.x[c]+dest.y[r]*source.y[c]+dest.z[r]*source.z[c];
    }
    m[i+12+r]=q[r]-m[i+r]*p[0]-m[i+4+r]*p[1]-m[i+8+r]*p[2];
  }
  m[i+3]=m[i+7]=m[i+11]=0;m[i+15]=1;
}

function hinge(m,bone,parent,origin,axis,angle){
  const src=jointIndex[parent]*16,dst=jointIndex[bone]*16;
  if(!angle){m.copyWithin(dst,src,src+16);return}
  const x=axis[0],y=axis[1],z=axis[2],c=Math.cos(angle),s=Math.sin(angle),k=1-c;
  for(let r=0;r<3;r++){
    const a=m[src+r],b=m[src+4+r],d=m[src+8+r];
    const u=a*(c+k*x*x)+b*(k*x*y+s*z)+d*(k*x*z-s*y);
    const v=a*(k*x*y-s*z)+b*(c+k*y*y)+d*(k*y*z+s*x);
    const w=a*(k*x*z+s*y)+b*(k*y*z-s*x)+d*(c+k*z*z);
    m[dst+r]=u;m[dst+r+4]=v;m[dst+r+8]=w;
    m[dst+r+12]=m[src+r+12]+(a-u)*origin[0]+(b-v)*origin[1]+(d-w)*origin[2];
  }
  m[dst+3]=m[dst+7]=m[dst+11]=0;m[dst+15]=1;
}

function segment(m,bone,from,to,lo,hi,up,roll){
  const y0=unit(sub(from,to)),x0=unit(reject(axisX,y0));
  const y=unit(sub(lo,hi)),x=unit(reject(mix(vector(m,bone,x0),up,roll),y));
  orient(m,bone,{x:x0,y:y0,z:cross(x0,y0)},{x,y,z:cross(x,y)},from,lo);
}

// Point the fingers along the thigh and the palm into the denim. The
// passenger sits higher on rail and bus benches than in a sports coupe.
export function lapFrame(mesh,m,side,scale=1){
  const j=mesh.pivots,s=side*2-1;
  const hip=point(m,10+side,j[10+side]),knee=point(m,14+side,j[14+side]);
  const forward=unit(sub(knee,hip)),normal=unit([0,-forward[2],forward[1]]);
  const y=unit(add(add([0,0,0],forward,-1),add([s*.184,0,0],normal,-.030)));
  const x=unit(reject([normal[0]*s,normal[1]*s,normal[2]*s],y));
  const z=cross(x,y);
  const center=add(add(mix(hip,knee,.642+s*.024),normal,mesh.contactDepth*scale),axisX,s*.018*scale);
  const wrist=add(add(add(center,x,-.004*s*scale),y,.056*scale),z,.007*scale);
  return {x,y,z,wrist,center,normal};
}

function reachHand(mesh,m,side,t,scale,target=lapFrame(mesh,m,side,scale),room=.185,forward=.123){
  const s=side*2-1,j=mesh.pivots,hand=39+side,fore=16+side,arm=12+side;
  const base=mesh.handFrames[side];
  const shoulder=point(m,33,j[arm]),elbow=point(m,arm,j[fore]),wrist=point(m,fore,j[hand]);
  const guide=add(mix(wrist,target.wrist,t),target.arc||[s*.058,.066,-.022],scale*Math.sin(t*Math.PI));
  const a=length(sub(j[arm],j[fore])),b=length(sub(j[fore],j[hand]));
  const aim=sub(guide,shoulder),axis=unit(aim);
  const distance=Math.min(a+b-.00004,Math.max(Math.abs(a-b)+.00004,length(aim)));
  const along=(a*a-b*b+distance*distance)/(2*distance);
  const pole=mix(sub(elbow,shoulder),[s*room,-.372,forward],t);
  const bend=unit(reject(pole,axis)),height=Math.sqrt(Math.max(0,a*a-along*along));
  const hinge=add(add(shoulder,axis,along),bend,height),end=add(shoulder,axis,distance);
  const from=target.fromHand?hand:fore;
  const initialX=vector(m,from,base.x),initialY=vector(m,from,base.y);
  let x,y;
  if(target.arc){
    [x,y]=turnPalm(initialX,initialY,cross(initialX,initialY),target.x,target.y,cross(target.x,target.y),t);
  }else{
    y=unit(mix(initialY,target.y,t));
    x=unit(reject(mix(initialX,target.x,t),y));
  }
  // Share pronation across the radius and wrist. Let both elbows leave
  // the torso as the hands travel over the outside of the knees.
  segment(m,arm,j[arm],j[fore],shoulder,hinge,axisX,0);
  segment(m,fore,j[fore],j[hand],hinge,end,target.x,.72*t);
  orient(m,hand,base,{x,y,z:cross(x,y)},j[hand],end);
}

// Align the curled fingers with the long axis of the door pull. The
// haunch and the cabin trim are at different heights on every body.
function doorHand(mesh,m,side,grip,rest,wheel){
  const {normal,up,point,weight}=grip,s=2*side-1;
  const lean=.363;
  const x=normal.map((v,k)=>s*(v*Math.cos(lean)-up[k]*Math.sin(lean)));
  const y=up.map((v,k)=>v*Math.cos(lean)+normal[k]*Math.sin(lean));
  const z=cross(x,y),base=mesh.handFrames[side];
  const delta=sub(mesh.pivots[39+side],gripSocket(mesh,s));
  const wrist=add(add(add(point,x,dot(delta,base.x)),y,dot(delta,base.y)),z,dot(delta,base.z));
  reachHand(mesh,m,side,weight,1,{x,y,wrist,fromHand:rest>0||wheel>0,arc:grip.inside?[-s*.059,.003,.039]:[s*.021,.097,.172]},grip.inside?-.051:.092,.165);
  return (wheel?.992*wheel:rest?.014:.17)*(1-weight)+weight*1.003;
}

// The cook grips a point along each handle. Measure the target from the
// middle of the curled fingers and share the turn with the forearm.
function kitchenHand(mesh,m,side,handle){
  const {x,y,z,point:goal,curl}=handle,s=2*side-1;
  const base=mesh.handFrames[side];
  const offset=sub(mesh.pivots[39+side],gripSocket(mesh,s));
  const wrist=add(add(add(goal,x,dot(offset,base.x)),y,dot(offset,base.y)),z,dot(offset,base.z));
  reachHand(mesh,m,side,1,1,{x,y,wrist},.174,.104);
  return curl;
}

// The basket hangs from the long handle, which is parallel to the
// knuckles. A heavier shop shortens the arm swing. Gravity keeps the
// bottom under the grip when the shoulder rotates on a foot plant.
function carryBasket(p,mesh,m,time,offset){
  const base=mesh.handFrames[0],j=mesh.pivots;
  const speed=Math.abs(p.speed||0),stride=smooth(speed/1.28);
  const weight=p.shopBag.load.count/15,phase=p.walk||0;
  const travel=stride*Math.sin(phase-.57)*(1-.48*weight);
  const run=smooth((speed-1.88)/4.1);
  const rest=(1-stride)*Math.sin(time*1.63+offset);
  const root=point(m,33,j[12]);
  const angle=.016*rest-.077*travel;
  const z=[0,Math.sin(angle),Math.cos(angle)];
  const y=unit(reject([.135+.018*rest,1,0],z)),x=cross(y,z);
  const goal=[-.219-.254*(p.scale||1),root[1]-.422-.021*weight+.053*run+.009*rest,
    -.085+.109*travel-.014*rest];
  const socket=basketSocket(mesh,p.scale);
  const diff=sub(j[39],socket);
  const wrist=add(add(add(goal,x,dot(diff,base.x)),y,dot(diff,base.y)),z,dot(diff,base.z));
  reachHand(mesh,m,0,1,1,{x,y,wrist},.23,.273);
  const long=unit(vector(m,39,base.z));
  const vertical=unit(reject([-.014-.017*stride,1,0],long));
  orient(m,36,{x:axisX,y:[0,1,0],z:[0,0,1]},
    {x:long,y:vertical,z:cross(long,vertical)},basketGrip,point(m,39,socket));
  return .823;
}

// Rotate the same handset from the side of the leg to reading height.
// On a call the reference frame is the head. Leaning towards a speaker
// moves their hand as well as the screen resting against their ear.
function phoneHand(p,mesh,m,time,offset){
  const scale=p.scale||1,wave=Math.sin(time*1.76+offset);
  const j=mesh.pivots,view=p.shopList;
  let x,y,z,goal;
  if(view){
    const f=view.read;
    const tilt=.064+.626*f+.033*wave;
    const angle=.292+1.088*f;
    const roll=.132+1.424*f;
    const s=Math.sin(angle),c=Math.cos(angle);
    const right=[s,0,c],normal=[-c*Math.cos(tilt),Math.sin(tilt),s*Math.cos(tilt)];
    const up=cross(normal,right);
    x=normal.map(v=>-v);
    y=add(right.map(v=>v*Math.sin(roll)),up,Math.cos(roll));
    z=cross(x,y);
    const travel=Math.sin((p.walk||0)-.29)*smooth((p.speed||0)/1.12);
    const floor=point(m,33,j[13])[1];
    goal=[(.342-.189*f+.044*Math.sin(f*Math.PI))*scale,
      floor+(-.532+.381*f+.012*wave+.028*travel*travel)*scale,
      (-.113-.286*f-.129*Math.sin(f*Math.PI)-.154*travel+.011*wave)*scale];
  }else{
    const a=1.013+.023*wave;
    x=vector(m,32,axisX);
    y=vector(m,32,[0,-Math.sin(a),Math.cos(a)]);
    z=cross(x,y);
    goal=point(m,32,add(j[32],[mesh.ear,.039+.002*wave,-.055],scale));
  }
  const {phoneGrip}=mesh;
  const across=x.map((v,i)=>phoneCos*v-phoneSin*y[i]);
  y=y.map((v,i)=>phoneSin*x[i]+phoneCos*v);
  x=across;
  const wrist=add(add(add(goal,x,-scale*phoneGrip[0]),y,-scale*phoneGrip[1]),z,-scale*phoneGrip[2]);
  reachHand(mesh,m,1,1,scale,{x,y,wrist},view?.163:.119,view?.19:-.299);
  return .29;
}

// Fit the wrist to the actual tilted rim. The knuckle line is tangent
// to the circle. Vary the roll of the palm with reach and steering,
// keeping the thumb above the four fingers at both steering limits.
function wheelHand(mesh,m,p,side,release){
  const j=mesh.pivots,arm=12+side,fore=16+side,hand=39+side;
  const s=side?1:-1,base=mesh.handFrames[side],socket=gripSocket(mesh,s);
  const shoulder=point(m,33,j[arm]),goal=steeringTarget(p,s);
  const turn=s*Math.max(-1,Math.min(1,p.steer||0));
  const angle=.416-turn*.75,c=Math.cos(angle),d=Math.sin(angle);
  const normal=unit([0,p.rim.rake,p.rim.up]);
  const tangent=[s*d,-normal[2]*c,normal[1]*c];
  const radial=cross(normal,tangent);
  const reach=unit(sub(shoulder,goal));
  const roll=.53*s*dot(reach,radial)+.002+.13*turn-.22*turn*turn;
  const y=add([0,normal[1]*Math.cos(roll),normal[2]*Math.cos(roll)],radial,s*Math.sin(roll));
  const x=cross(y,tangent);
  const offset=sub(j[hand],socket);
  const aim=add(add(add(goal,x,dot(offset,base.x)),y,dot(offset,base.y)),tangent,dot(offset,base.z));
  if(release){
    const [a,b,c]=p.axes;
    const rotate=([u,v,w])=>a.map((x,i)=>x*u+b[i]*v+c[i]*w);
    return reachHand(mesh,m,side,release,1,{x:rotate(x),y:rotate(y),wrist:rotate(aim),arc:[-s*.034,-.018,.052]},.16,.11);
  }
  const upper=length(sub(j[fore],j[arm])),lower=length(sub(j[hand],j[fore]));
  const delta=sub(aim,shoulder),axis=unit(delta);
  const span=Math.max(Math.abs(upper-lower)+.0001,Math.min(length(delta),upper+lower-.0001));
  const along=(upper*upper-lower*lower+span*span)/(2*span);
  const pole=unit(reject([s*.43,-1,.29],axis));
  const end=add(shoulder,axis,span);
  const elbow=add(add(shoulder,axis,along),pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  segment(m,arm,j[arm],j[fore],shoulder,elbow,axisX,0);
  segment(m,fore,j[fore],j[hand],elbow,end,x,.91);
  orient(m,hand,base,{x,y,z:tangent},j[hand],end);
}

const relaxed=new Set(['idle','walk','watch','wave','talk','dance','ride','sit']);
// The grip sits inside the curl of the four fingers. The rigid case tilts
// about the forward wheel axle, leaving both tyres on the terminal floor.
function pullCase(mesh,m,scale){
  const at=point(m,40,mesh.pivots[42]);
  const frame=mesh.handFrames[1];
  const grip=add(at,vector(m,40,frame.x),-.016*scale);
  const h=caseGrip[1]-.041,d=caseGrip[2]+.088;
  const cosine=(grip[1]/scale-.044)/Math.hypot(h,d);
  const theta=Math.atan2(d,h)+Math.acos(Math.max(.45,Math.min(1,cosine)));
  const co=Math.cos(theta),si=Math.sin(theta);
  const right=vector(m,40,frame.z);
  const yaw=Math.max(-.24,Math.min(.24,Math.atan2(right[2],right[0])));
  const a=Math.cos(yaw),b=Math.sin(yaw);
  const axes={x:[a,0,b],y:[b*si,co,-a*si],z:[-b*co,si,a*co]};
  orient(m,36,{x:axisX,y:[0,1,0],z:[0,0,1]},axes,caseGrip.map(v=>v*scale),grip);
}

// Hold the paper by its two short edges. The plane follows the chest
// through a stride. Solve each wrist from the first row of knuckles.
function readPass(mesh,m,side,time,offset,scale,lift){
  const j=mesh.pivots,base=mesh.handFrames[side],s=side?1:-1;
  const lap=lift!==undefined;
  const angle=lap?1.271-.861*lift+.037*Math.sin(time*1.72+offset):
    .686+.082*Math.sin(1.24*time+offset);
  const co=Math.cos(angle),si=Math.sin(angle);
  const across=lap?axisX:vector(m,33,axisX);
  const up=lap?[0,co,-si]:vector(m,33,[0,co,-si]);
  const facing=lap?[0,si,co]:vector(m,33,[0,si,co]);
  // Raise the same card from just above the thighs. The grip is relative
  // to the seat while the reader leans towards it and turns their head.
  const pose=lap?[.01*Math.sin(time+offset),.699+.029*mesh.stature+.368*lift,
    -.294-.119*lift-.018*Math.sin(lift*Math.PI)+.006*Math.cos(time*1.46+offset)]:
    point(m,33,[.014*scale*Math.sin(time*.68+offset),j[32][1]-.281*scale,
      (-.354+.014*Math.cos(time*.91+offset))*scale]);
  if(!side)orient(m,36,{x:axisX,y:[0,1,0],z:[0,0,1]},
    {x:across,y:up,z:facing},[0,0,0],pose);
  const pinch=add(add(add(pose,across,s*.101*scale),up,-.014*scale),facing,-.014*scale);
  const y=unit(add(add([0,0,0],across,s),add([0,0,0],up,-.25)));
  const x=add([0,0,0],facing,-s),z=cross(x,y);
  const delta=sub(j[39+side],j[41+side]);
  const wrist=add(add(add(pinch,x,dot(delta,base.x)),y,dot(delta,base.y)),z,dot(delta,base.z));
  reachHand(mesh,m,side,1,scale,{x,y,wrist},lap?.088:.185);
}

// Departures, boarding and retail staff use the same low-profile keyboard.
// Work in the operator's frame, looking along -Z, with palms facing down.
function typeAtDesk(p,mesh,m,side,time,offset){
  const phase=time+offset,sign=side*2-1;
  const active=1-smooth(p.actionT||0);
  const travel=phase*(1.925+side*.12)+.827*side;
  const pause=smooth((Math.cos(phase*1.467)-.61)/.34);
  const beat=phase*19.2+2.067*side+.51*Math.sin(phase*3.75);
  const strike=active*(1-pause)*Math.max(0,Math.sin(beat))**2;
  const centre=reader.agentX-reader.keyX+sign*(.081+.029*Math.cos(travel));
  const row=reader.agentZ-reader.keyZ+.016*Math.sin(2*travel)+.031*(1-active);
  const y=unit([sign*.18,.04,1]),x=unit(reject([0,sign,0],y));
  const wrist=[centre+.024*sign,reader.keyHeight+.066+.048*mesh.stature+.009*(1-active)-.009*strike,row+.122];
  reachHand(mesh,m,side,1,p.scale||1,{x,y,wrist});
  return .178+.187*strike;
}

// Locate the gripping knuckles on the sphere and solve back to the
// shoulders. Each hand can peel off the ball at a different time.
function courtGrip(p,mesh,m,side){
  const {kind,mark}=p.basket,t=p.actionT||0;
  const shot=kind==='shot',dribble=kind==='dribble'||kind==='catch',layup=p.pose==='layup';
  const s=side*2-1,dominant=p.hand===s;
  const scale=p.scale||1,base=mesh.handFrames[side],j=mesh.pivots;
  const loaded=p.basket.grip??(dribble?0:smooth(t/(shot?.226:.302)));
  const touch=dominant?smooth((mark[1]-.634)/.289):loaded;
  const fade=shot?dominant?1-smooth((t-.61)/.151):
    layup?1-smooth((t-.23)/.16):1-smooth((t-.48)/.117):
    dribble?1:1-smooth((t-.44)/.198);
  const power=touch*fade*(p.basket.weight??1);
  if(power<.0001){
    hinge(m,39+side,16+side,j[39+side],base.x,0);
    return .082;
  }
  const high=shot&&dominant?smooth((t-.329)/.203):0;
  const flick=smooth((t-.514)/.167);
  const flank=[s*.951,.07,.33];
  const pocket=shot&&dominant?mix([s*.878,.04,.462],[s*.118,-.54+flick*.219,.85+flick*.098],high):flank;
  const normal=unit(dominant?mix([s*.204,.968,.121],pocket,loaded):pocket);
  const x=normal.map(d=>s*d);
  const guide=shot&&!dominant?smooth((t-.303)/.19):0;
  const fingers=mix([-s*.086,-.042-.577*guide,1],[s*.117,-1,-.211],high);
  const y=unit(reject(fingers,normal));
  const z=cross(x,y);
  const knuckle=add(mark,normal,.119+.0315*scale);
  const delta=sub(j[39+side],j[41+side]);
  const wrist=add(add(add(knuckle,x,dot(delta,base.x)),y,dot(delta,base.y)),z,dot(delta,base.z));
  reachHand(mesh,m,side,power,scale,{x,y,wrist},.168-.108*high,.123-.368*high);
  return .082+power*(.164-.021*high);
}

// A low pendulum carries the ball. Solve the wrist in shoulder space,
// then measure the centre from the actual knuckle transform. Only the
// final part of the downswing converges to the chosen release board.
function bowlingGrip(p,mesh,state,side){
  const {t,tilt,yaw,pendulum,extension,release}=p.delivery;
  const m=state.matrices,j=mesh.pivots,b=mesh.handFrames[side],scale=p.scale||1;
  const hand=39+side,k=41+side,f=16+side;
  const weight=side?1-smooth((t-1.043)/.231):1-smooth((t-.12)/.181);
  if(weight<=0){
    hinge(m,hand,f,j[hand],b.x,0);
    return .094+(side?.747*(p.delivery.fist||0):0);
  }
  const c=Math.cos(tilt),s=Math.sin(tilt),a=Math.cos(yaw),d=Math.sin(yaw);
  const normal=side?[-d*c,-s,a*c]:unit([.92,.251,-.289]);
  const y=side?[-d*s,c,a*s]:unit(reject([-.231,.16,1],normal));
  const x=side?unit(add(normal,cross(normal,y),.071)):normal;
  const z=cross(x,y);
  const delta=sub(j[hand],j[k]);
  const pad=side?.108+.0307*scale:-.108-.0311*scale;
  const offset=add(add(add(normal.map(n=>n*pad),x,dot(b.x,delta)),y,dot(b.y,delta)),z,dot(b.z,delta));
  let wrist=add([.089,1.077+(.5*(j[13][1]-1.414)),-.369],offset);
  if(side){
    const shoulder=point(m,33,j[13]);
    const reach=length(sub(j[13],j[17]))+length(sub(j[17],j[40]))-.008;
    const width=.206+.166*smooth((t-.213)/.194)*(1-smooth((t-.61)/.27));
    const swing=unit([width,-Math.cos(pendulum),-Math.sin(pendulum)]);
    const lever=add(shoulder,swing,reach);
    wrist=mix(wrist,lever,smooth(t/.374));
    wrist=mix(wrist,add(release,offset),extension);
  }
  reachHand(mesh,m,side,weight,scale,{x,y,wrist},side?.163:.161,.307);
  if(side)state.bowlingCenter=add(point(m,hand,j[k]),normal,-pad);
  return side?.116+.157*weight:.193;
}

// Rotate around the measured elbow-to-wrist line. The hand enters
// palm down, pushes water behind the body and relaxes during recovery.
function swimHand(water,j,m,side,base){
  const {stroke,drive,scull,afloat}=water;
  const s=2*side-1,fore=16+side,hand=39+side;
  const t=(stroke/(Math.PI*2)+side*.5)%1;
  const release=smooth((t-.345)/.235)*(1-smooth((t-.682)/.197));
  const catchRoll=1.51+.074*Math.cos(2*Math.PI*t);
  const sweep=1.08-.65*Math.cos(scull-.074);
  const turn=s*afloat*(sweep*(1-drive)+catchRoll*(1-release)*drive);
  hinge(m,fore,fore,j[fore],unit(sub(j[fore],j[hand])),turn*.72);
  hinge(m,hand,fore,j[hand],base.y,turn*.28);
  const flex=.067+.083*release+.071*Math.sin(t*Math.PI*2)*drive;
  hinge(m,hand,hand,j[hand],base.z,-s*afloat*flex);
  return .207+afloat*(-.154+.133*release*drive);
}

export function animateHands(p,mesh,state,time,offset){
  const m=state.matrices,j=mesh.pivots,pose=p.pose||'idle';
  const leaving=pose==='unboard'&&p.passenger;
  const t=p.actionT||0;
  const transition=pose==='board'||pose==='collapse'?1-smooth(t/.32):
    pose==='unboard'||pose==='rise'?smooth((t-.68)/.32):0;
  const acting=p.duel?.rig||p.fallen||p.cinemaProp||p.carryParcel?0:relaxed.has(pose)?1:transition;
  const rest=pose==='ride'?smooth(((p.sitProgress??1)-.18)/.82)*(1-smooth((p.ovation||0)*1.31)):pose==='sit'?1:
    leaving?1-smooth((p.actionT||0)/.34):0;
  const run=pose==='walk'?smooth((Math.abs(p.speed||0)-1.9)/4.8):0;
  for(let side=0;side<2;side++){
    const s=2*side-1,hand=39+side,fore=16+side,base=mesh.handFrames[side];
    const phase=time*1.49+offset+side*.81,breath=Math.sin(phase);
    const mark=p.acting?.arms[side];
    const expressive=side&&(pose==='talk'&&!p.acting||pose==='wave');
    const gesture=expressive?Math.sin(time*(pose==='wave'?6.8:4.1)+offset):0;
    const pulling=pose==='luggage'&&side;
    const trug=p.shopBag&&!side,phone=side&&(p.shopList||pose==='phone');
    let keyCurl=0;
    const wheel=pose==='unboard'&&p.doorSeat?.rim?(p.doorSide===s?p.doorSeat.near:p.doorSeat.far):0;
    if(p.swim?.afloat)keyCurl=swimHand(p.swim,j,m,side,base);
    else if(pose==='readPass'||p.ternTicket){
      readPass(mesh,m,side,time,offset,p.scale||1,p.ternTicket?p.reading:undefined);keyCurl=.114;
    }
    else if(wheel||pose==='unboard'&&p.doorContact?.side===s){
      if(wheel)wheelHand(mesh,m,p.doorSeat,side,wheel);
      else if(rest)reachHand(mesh,m,side,rest,p.scale||1);
      keyCurl=p.doorContact?.side===s?doorHand(mesh,m,side,p.doorContact,rest,wheel):.992*wheel;
    }
    else if(trug)keyCurl=carryBasket(p,mesh,m,time,offset);
    else if(phone)keyCurl=phoneHand(p,mesh,m,time,offset);
    else if(p.cooking?.[side])keyCurl=kitchenHand(mesh,m,side,p.cooking[side]);
    else if(p.delivery)keyCurl=bowlingGrip(p,mesh,state,side);
    else if(p.basket)keyCurl=courtGrip(p,mesh,m,side);
    else if(pose==='counter')keyCurl=typeAtDesk(p,mesh,m,side,time,offset);
    else if(pulling){
      hinge(m,fore,fore,j[fore],unit(sub(j[fore],j[hand])),.951);
      hinge(m,hand,fore,j[hand],base.y,.62);
      pullCase(mesh,m,p.scale||1);
    }
    else if(pose==='drive'&&p.rim?.road)wheelHand(mesh,m,p,side);
    else if(rest)reachHand(mesh,m,side,rest,p.scale||1,undefined,p.flight?.095:.185);
    else{
      const angle=acting*(expressive?.18*gesture:.035*breath+.057*run);
      const turn=mark?-s*mark.roll*mark.power:0;
      if(turn){
        // Share rotation along the forearm and wrist, with the hinge axis
        // through the elbow and the wrist centre so the joint stays fixed.
        hinge(m,fore,fore,j[fore],unit(sub(j[fore],j[hand])),.76*turn);
      }
      hinge(m,hand,fore,j[hand],base.x,angle+(mark?.power||0)*.117);
      if(turn)hinge(m,hand,hand,j[hand],base.y,.24*turn);
    }
    if(p.ovation>0&&!rest)keyCurl=.184+.873*smooth(p.ovation);
    const extension=mark?mark.power*Math.min(1,.36+.63*mark.roll):0;
    const curl=keyCurl||(pulling?1.19:mesh.closedHand?1.28:rest*.014+acting*(1-rest)*(expressive?.085+.071*gesture:
      (.202+.075*breath)*(1-.91*extension)+run*(.551+.080*Math.sin(p.walk||0))));
    hinge(m,41+side,hand,j[41+side],base.z,-s*curl);
    hinge(m,43+side,41+side,j[43+side],base.z,-s*(trug?.864:phone?.735:curl*1.14));
    hinge(m,45+side,hand,j[45+side],base.y,s*(trug?1.035:phone?-.035+.065*(p.shopList?.read||0)*Math.sin(phase*3.13):p.delivery&&side?.224*(1-smooth((t-.75)/.181)):expressive&&acting?-.125+.08*gesture:curl*.34-.524*rest-.146*extension));
  }
}
