import {portraitDetail} from './portrait-library.js';
import {rigidTag} from './actor-light.js';
import {animateFace} from './facial-motion.js';
import {expression,shapeMouth} from './expressions.js';
import {attachPhone,phoneFit} from './handset.js';
import {recline} from './beach-rest.js';
import {swimPose} from './swim-motion.js';
import {swimmerHeight} from './swimming.js';
import {handFrames,animateHands} from './hand-motion.js';
import {order,parents,jointIndex,skinPoint,skinChild,blendBody} from './actor-skin.js';
import {fitStride,stridePose} from './locomotion.js';
import {carSteps} from './door-steps.js';
import {fitDriver} from './driving-pose.js';
import {drawingOutfit} from './clothes.js';
import {castKey,appendCast,limb,portraitPanel,shoePattern} from './studio-actor.js';
import {applyVehicleRagdoll} from './vehicle-ragdoll.js';
import {fitResident,residentIdentity,residentStyle} from './resident-style.js';
import {appearanceVariant} from './human-appearance.js';
import {combatChannelCount,combatPoseNames,combatRotations} from './human-combat-motion.js';
import {suitcaseMesh,passMesh} from './hotel-luggage.js';
// One lightweight rig supplies both renderers. Meshes are built once per outfit,
// pose and detail level; walking, gestures and neck turns are animated at draw time.
const TAU=2*Math.PI, geometry=new Map();
const armedPoses=new Set(['aim','fire','reload','driveFire','carryArms']);
const actionPoses=new Set(['attend','drive','ride','pull','eject','down','rise','board','unboard','punch','block','hit','restrain','surrender',...armedPoses,...combatPoseNames]);
const fists=new Set(['punch','jab','cross','hook','bodyshot','uppercut','frontkick','stomp','stampLeft','heelDrop','block']);
const poseOf=p=>p.carryParcel&&!p.swimming&&(!p.pose||p.pose==='walk'||p.pose==='idle'||p.pose==='watch')?'carry':p.pose||'idle';
const fearPoses=new Set(['cower','startled','panicRun']);
// Listeners relax their arms unless an insert prop needs the raised hand.
function meshPose(p){
  if(p.pose==='drive'&&(p.rim||p.carrier))return p.rim?.road?'roadGrip':'driverGrip';
  if(p.cinemaProp&&p.pose==='watch')return 'talk';
  if(p.acting&&p.pose==='talk'&&!p.cinemaProp)return 'idle';
  if(armedPoses.has(p.pose))return 'armed';
  if(fists.has(p.pose))return 'fists';
  if(fearPoses.has(p.pose)||actionPoses.has(p.pose))return 'idle';
  // The walk, standing and seated ride use the same rest mesh. Only the
  // joint matrices change. Switching between them need not upload a body.
  const pose=poseOf(p);
  if(p.shopList)return 'phone';
  return pose==='walk'||pose==='watch'||pose==='counter'?'idle':pose;
}
const add=(a,b)=>a.map((n,i)=>n+b[i]);
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(n=>n/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function actorKey(p,detail=true){
  return meshKey(p,detail===true?portraitDetail(p,detail,false):detail);
}
function meshKey(p,detail){
  const identity=castKey(p.lead)?p.lead+'/'+drawingOutfit(p.outfit).id:residentIdentity(p);
  return [identity,p.scale||1,meshPose(p)+(p.ternTicket?'/pass':''),armedPoses.has(p.pose)?p.weapon||'sidearm':'',p.headDestroyed?'headless':'',detail==='mid'?2:detail?1:0].join('/');
}
// The sun can request a pose before the colour pass chooses a portrait.
// Both fitted lead meshes have identical joints and soles. A walking
// silhouette should never require decoding the close-up hair and face.
const walkingRigs=new WeakMap();
export function supportMesh(p,walking){
  if(!walking)return actorGeometry(p,false);
  const detailed=geometry.get(meshKey(p,true));
  if(detailed)return detailed;
  if(castKey(p.lead))return actorGeometry(p,'mid');
  if(meshPose(p)!=='idle')return actorGeometry(p,true);
  // The distant pedestrian already has the high rig's 27 pivots, but
  // its simplified shoes would shift the ankle at toe-off. Fit only
  // the high soles to this build, leaving the visible mesh untouched.
  const rig=actorGeometry(p,false);
  let step=walkingRigs.get(rig);
  if(!step){
    const {body,build}=residentStyle(p);
    const soles=shoePattern(body).map(point=>{
      const v=point.slice();
      fitResident(v,v[3],0,build);
      if(p.scale&&p.scale!==1)for(let j=0;j<3;j++)v[j]*=p.scale;
      return v;
    });
    step={...rig,soles};
    walkingRigs.set(rig,step);
  }
  return step;
}
export function actorGeometry(p,detail=true,retain=true){
  if(detail===true)detail=portraitDetail(p,detail);
  const key=meshKey(p,detail);
  // Reuse the current cast. Limit retained poses as visits to new districts
  // introduce different outfits and extras.
  const hit=geometry.get(key);
  if(hit){geometry.delete(key);geometry.set(key,hit);return hit}
  const vertices=[],faces=[],lookup=new Map();
  function face(points,color,bone=0){
    const ids=points.map(pt=>{const k=pt.join(',')+':'+bone;
      if(lookup.has(k))return lookup.get(k);
      const i=vertices.length;vertices.push([...pt,bone]);lookup.set(k,i);return i;});
    faces.push({ids,color,bone});
  }
  function loft(rings,color,bone,cap=true){
    if(!detail&&rings.length>4)rings=[rings[0],rings[Math.floor(rings.length*.4)],rings[rings.length-2],rings.at(-1)];

    for(let i=0;i<rings.length-1;i++)for(let j=0;j<rings[i].length;j++){
      const n=(j+1)%rings[i].length;
      face([rings[i][j],rings[i+1][j],rings[i+1][n],rings[i][n]],color,bone);
    }
    if(cap){face(rings[0],color,bone);face(rings.at(-1).slice().reverse(),color,bone)}
  }
  function box(x,y,z,w,h,d,c,bone=0){
    const ring=y=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
    loft([ring(y-h/2),ring(y+h/2)],c,bone);
  }
  function tube(a,b,r1,r2,col,bone,n=detail?6:4){
    const dir=unit(b.map((v,i)=>v-a[i]));
    const side=unit(cross(dir,Math.abs(dir[2])>.91?[1,0,0]:[0,0,1])),up=cross(side,dir);
    const ring=(p,r)=>Array.from({length:n},(_,i)=>{const angle=TAU*i/n;return p.map((v,k)=>v+r*(side[k]*Math.cos(angle)+up[k]*Math.sin(angle)))});
    loft([ring(a,r1),ring(b,r2)],col,bone,detail);
  }
  const seed=parseInt((p.color||'#9c7875').slice(1),16)||0;
  const studio=castKey(p.lead),costume=studio?null:residentStyle(p);
  const slim=studio?studio==='Mara':costume.slim;
  const chest=slim?.204*.96:.227*1.08;
  const pose=meshPose(p),seated=pose==='sit'||pose==='helm',lean=pose==='line'||pose==='fish';
  const base=seated?-.34:0,depth=lean?-.11:0;
  const shoulderY=1.45+base,shoulderZ=depth,hipY=.88+base;
  const pivots={0:[0,hipY,0],33:[0,hipY+.08,0]},hands={};
  for(const s of [-1,1]){
    const hip=s<0?10:11,shin=s<0?14:15,foot=s<0?34:35;
    const X=s*.105,kz=seated?-.35:-.020,az=seated?-.36:.015,ky=seated?.45:.49;
    pivots[hip]=[X,hipY,0];pivots[shin]=[s*.116,ky,kz];pivots[foot]=[s*.123,.122,az];
  }
  const headStart=1.518+base,headZ=depth-.024;
  pivots[32]=[0,headStart,headZ+.012];
  pivots[37]=[0,headStart+.143,headZ-.111];
  pivots[38]=[0,headStart+.091,headZ-.018];
  for(const s of [-1,1]){
    const bone=s<0?12:13,fore=s<0?16:17,shoulder=[s*chest*.86,shoulderY-.036,shoulderZ+.003];
    const fit=slim?0:.025;
    let elbow=[s*(.246+fit),shoulderY-.292,shoulderZ+.013],hand=[s*(.235+fit),shoulderY-.534,shoulderZ-.032];
    if(pose==='talk'){
      if(s>0){elbow=[.30,shoulderY-.215,depth-.057];hand=[.23,shoulderY-.17,depth-.284]}
    }else if(pose==='percussion'){
      elbow=[s*.241,shoulderY-.286,-.06];hand=[s*.096,shoulderY-.469,-.353];
    }else if(pose==='cake'){
      elbow=[s*.246,shoulderY-.231,-.08];hand=[s*.161,shoulderY-.225,-.39];
    }else if(pose==='underhand'&&s>0){
      elbow=[.284,shoulderY-.275,-.035];hand=[.226,shoulderY-.509,-.165];
    }else if(pose==='dance'){
      elbow=[s*.36,shoulderY-.12,depth-.05];hand=[s*.43,shoulderY+(s>0?.18:-.02),depth-.18];
    }else if(pose==='wave'&&s>0){
      elbow=[.366,shoulderY+.074,depth-.04];hand=[.378,shoulderY+.341,depth-.088];
    }else if(pose==='luggage'&&s>0){
      elbow=[.286,shoulderY-.254,.102];hand=[.332,shoulderY-.532,.166];
    }else if(pose==='handlebags'||pose==='carry'||pose==='helm'||pose==='line'||pose==='fish'){
      elbow=[s*.279,shoulderY-.232,depth-.058];hand=[s*(pose==='fish'?.091:.177),shoulderY-.231,depth-.344];
    }else if(seated){elbow=[s*.246,shoulderY-.259,depth+.016];hand=[s*.161,shoulderY-.365,depth-.245]}
    pivots[bone]=shoulder;pivots[fore]=elbow;hands[s<0?'left':'right']=hand;
    if(s>0&&pose==='armed'){
      const [x,y,z]=hand,weapon=p.weapon||'sidearm',gun=36;
      // Weapon geometry uses its own frame; both palms follow its grip sockets.
      if(weapon==='launcher'){
        // The tube rests above the trigger hand and extends behind the shoulder.
        tube([x,y+.43,z-.19],[x,y-.48,z-.19],.071,.071,'#59654f',gun,8);
        tube([x,y-.46,z-.19],[x,y-.65,z-.19],.104,.038,'#434948',gun,8);
        tube([x,y-.04,z-.19],[x,y-.14,z-.19],.079,.079,'#bdad77',gun,8);
        tube([x,y+.37,z-.19],[x,y+.46,z-.19],.086,.096,'#343c38',gun,8);
        box(x,y+.005,z-.061,.048,.10,.17,'#343c38',gun);
        box(x-.065,y-.09,z-.25,.026,.055,.065,'#3d4741',gun);
        if(detail)box(x,y+.20,z-.116,.11,.18,.038,'#706b4e',gun);
      }else if(['moreland','carbine','marksman','compact'].includes(weapon)){
        const length={moreland:.53,carbine:.59,marksman:.73,compact:.29}[weapon];
        const accent=weapon==='moreland'?'#975d3b':weapon==='marksman'?'#a08d6a':'#4c605d';
        box(x,y-.11,z-.057,.061,.28,.10,'#3a4144',gun);
        tube([x,y-.19,z-.077],[x,y-length,z-.077],.033,.027,'#4b5353',gun);
        box(x,y+.13,z-.04,.067,.19,.10,accent,gun);
        box(x,y-.18,z+.012,.046,.075,.084,'#343b3d',gun);
        if(weapon==='marksman')tube([x,y-.03,z-.15],[x,y-.22,z-.15],.026,.031,'#455051',gun);
      }else{
        const revolver=weapon==='revolver',long=weapon==='mediator';
        box(x,y-(long?.12:.091),z-.037,.047,long?.23:.166,.052,revolver?'#85817a':'#303b40',gun);
        box(x,y-.050,z-.006,.042,.046,.089,revolver?'#794e36':'#383a38',gun);
        if(revolver)tube([x,y-.055,z-.036],[x,y-.11,z-.036],.048,.048,'#737777',gun);
        if(detail)box(x,y-.139,z-.064,.023,.036,.011,'#748084',gun);
      }
    }
    if(s<0&&pose==='fish'){tube(hand,add(hand,[.12,.94,-1.36]),.018,.007,'#75513a',fore);tube(add(hand,[.12,.94,-1.36]),add(hand,[.11,-.17,-1.64]),.004,.004,'#c3cfb9',fore,3)}
  }
  if(pose==='carryCase'){
    box(.24,shoulderY-.69,-.04,.18,.26,.36,'#4b665c',17);
    box(.24,shoulderY-.56,-.04,.07,.04,.18,'#343f3e',17);
    box(.336,shoulderY-.69,-.04,.012,.045,.14,'#e2e8de',17);
    box(.337,shoulderY-.69,-.04,.013,.14,.045,'#e2e8de',17);
  }
  if(pose==='carry'){box(0,shoulderY-.356,depth-.345,.43,.219,.33,'#aa805b');for(const s of [-1,1])box(s*.13,shoulderY-.24,depth-.35,.03,.014,.33,'#e4b877')}
  if(pose==='line')for(let j=0;j<(detail?3:1);j++){
    const points=Array.from({length:9},(_,i)=>[.143+.074*Math.cos(TAU*i/9),shoulderY-.245-.098*(1+Math.sin(TAU*i/9)),depth-.358-j*.012]);
    points.forEach((v,i)=>tube(v,points[(i+1)%points.length],.009,.009,'#d5bb86',0,3));
  }
  const occlusion=[];
  const ear=appendCast({p,key:studio,costume,detail,pose,base,depth,pivots,hands,vertices,faces,occlusion});
  if(costume){
    const fit=(v,bone)=>fitResident(v,bone,base,costume.build);
    const elbow=pivots[17].slice();
    const rightHand=id=>id>=40&&id<=46&&!(id%2);
    for(const id in pivots)if(!rightHand(id)||pose!=='talk')fit(pivots[id],Number(id));
    // The insert prop has a fixed mark. Refit the forearm from the new
    // elbow to that mark instead of stretching the letter or the camera.
    const reach=pose==='talk'?limb(elbow,hands.right,pivots[17],hands.right):null;
    if(reach)for(const id of [40,42,44,46])pivots[id]=reach(pivots[id]);
    for(let i=0;i<vertices.length;i++){
      const v=vertices[i];
      if(reach&&v[4]<-32&&skinChild(v[4])===17){
        // Blend the right elbow as well when a speaking character holds
        // a prop. In this pose the forearm ends at a fixed camera mark.
        const q=reach(v),t=((-16-v[4])&127)/128;
        fit(v,v[3]);
        for(let k=0;k<3;k++)v[k]+=(q[k]-v[k])*t;
      }else if(reach&&(v[3]===17||rightHand(v[3])))vertices[i]=[...reach(v),...v.slice(3)];
      else fit(v,v[3]);
    }
    fit(hands.left,16);
    if(!reach)fit(hands.right,17);
  }
  if(pose==='readPass'||p.ternTicket)for(const f of passMesh(detail===true))face(f.points,f.color,36);
  if(pose==='luggage'){
    // Keep a rigid shell in its local frame, independent of body shape.
    for(const f of suitcaseMesh(seed%2?'#718e8d':'#aa7456',true,detail===true))
      face(f.points,f.color,36);
  }
  const soles=vertices.filter(v=>(v[3]===34||v[3]===35)&&v[1]<.041);
  if(p.scale&&p.scale!==1){
    for(const point of [...vertices,...Object.values(pivots)])for(let j=0;j<3;j++)point[j]*=p.scale;
  }
  // Grip sockets are part of the mesh so scaled actors retain their reach.
  const weapon=p.weapon||'sidearm',right=hands.right;pivots[36]=right.slice();
  if(p.scale&&p.scale!==1)for(let i=0;i<3;i++)pivots[36][i]*=p.scale;
  const socket=weapon==='launcher'?[-.025,-.025,-.112]:['moreland','carbine','marksman'].includes(weapon)?[-.015,-.10,-.025]:weapon==='compact'?[-.018,-.055,-.015]:[-.035,.025,.015];
  const support=right.map((v,i)=>v+socket[i]);
  if(p.scale&&p.scale!==1)for(const pt of [...Object.values(hands),support])for(let i=0;i<3;i++)pt[i]*=p.scale;
  const stature=(costume?.build[0]||0)*(p.scale||1);
  // The street pattern has a slightly deeper seat. A pre-fitted chair
  // also stretches the thigh along the actor's vertical scale.
  const contactDepth=(studio?.1165:.11895)-(slim?.002:0)+
    (costume?.build[0]||0)*(pose==='sit'?.084:.003)+.021*((costume?.build[1]||1)-1);
  const frames=handFrames(pivots);
  const phoneGrip=pose==='phone'?phoneFit({pivots},p.scale):null;
  if(phoneGrip)attachPhone({vertices,faces,pivots,handFrames:frames,occlusion,phoneGrip},detail,p.scale);
  const result={vertices,faces,panel:detail?portraitPanel(costume):0,phoneGrip,ear,contactDepth,roadGrip:pose==='roadGrip',closedHand:pose==='fists',handFrames:frames,skinned:pose==='phone'||vertices.some(v=>v[4]<-32),headZ,pivots,soles,key,hands,support,stature,occlusion:occlusion.length?Uint8Array.from(occlusion):null};
  if(!retain)return result;
  if(geometry.size>=128)geometry.delete(geometry.keys().next().value);
  geometry.set(key,result);
  return result;
}
// The software renderer, indoor scenes and WebGL use the same small palette of
// joint transforms. Fitted fabrics can follow two adjacent joints while
// shoes and insert props stay rigidly attached to their own sockets.
export const actorMaterial=(bone,finish=0)=>rigidTag(jointIndex[bone],finish);
const motions=new WeakMap();
const clamp=n=>Math.max(0,Math.min(1,n));
function ramp(t,a,b){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
function joint(m,bone,parent,p,x,y,z,dx=0,dy=0,dz=0){
  const off=jointIndex[bone]*16,par=jointIndex[parent]*16;
  const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
  const a=cz*cy,b=sz*cy,c=sy,d=-cz*sy*sx-sz*cx,e=-sz*sy*sx+cz*cx,f=cy*sx;
  const g=-cz*sy*cx+sz*sx,h=-sz*sy*cx-cz*sx,i=cy*cx;
  const tx=p[0]*(1-a)-p[1]*d-p[2]*g+dx,ty=p[1]*(1-e)-p[0]*b-p[2]*h+dy,tz=p[2]*(1-i)-p[0]*c-p[1]*f+dz;
  if(parent===null){
    m[off]=a;m[off+1]=b;m[off+2]=c;m[off+4]=d;m[off+5]=e;m[off+6]=f;
    m[off+8]=g;m[off+9]=h;m[off+10]=i;m[off+12]=tx;m[off+13]=ty;m[off+14]=tz;
  }else for(let k=0;k<3;k++){
    const l=m[par+k],v=m[par+4+k],w=m[par+8+k];
    m[off+k]=l*a+v*b+w*c;m[off+4+k]=l*d+v*e+w*f;m[off+8+k]=l*g+v*h+w*i;
    m[off+12+k]=l*tx+v*ty+w*tz+m[par+12+k];
  }
  m[off+15]=1;
}
export function actorElevation(p,time){
  if(p.swimming)return swimmerHeight(p,time);
  return Number.isFinite(p.y)?p.y:0;
}
export function actorMovement(p,time,mesh=actorGeometry(p,false),surface=null){
  if(Number.isFinite(p.sportClock))time=p.sportClock;
  let state=motions.get(p);
  if(!state){
    const matrices=new Float32Array(order.length*16);
    state={matrices,body:matrices.subarray(0,16*16)};
    motions.set(p,state);
  }
  state.planted=false;
  let pose=p.shopList?'idle':poseOf(p),t=clamp(p.actionT||0);
  if(p.fallen>0&&!actionPoses.has(pose)){
    if(!state.lastFallen||p.fallen>state.lastFallen)state.fallStart=p.fallen;
    const elapsed=state.fallStart-p.fallen;
    pose=p.fallen<.9?'rise':elapsed<.47?'stumble':'down';
    t=pose==='rise'?1-p.fallen/.9:clamp(elapsed/.47);
  }
  state.lastFallen=Math.max(0,p.fallen||0);
  const m=state.matrices,j=mesh.pivots;
  if(p.recliner)return finishImpactPose(p,mesh,recline(p,mesh,state,time,joint),time);
  const authored=combatPoseNames.has(pose)&&pose!=='collapse';
  const clip=authored?combatRotations(pose,t,state.clip||(state.clip=new Float32Array(combatChannelCount))):null;
  if(clip){
    for(let i=0;i<13;i++){
      // Mirror the shooting arm and the take-off leg after a crossover.
      const mirror=pose==='layup'&&p.hand===-1,sign=mirror?-1:1;
      const bone=order[i],base=3*(mirror&&i>=3?i+(i%2===1?1:-1):i);
      // Parent indices follow the pelvis, spine, head, legs, arms hierarchy.
      const look=bone===32?p.eyeContact:null;
      const bend=p.delivery?.torso[i];
      joint(m,bone,parents[i],j[bone],(bend?bend[0]:clip[base])+.71*(look?.pitch||0),
        (bend?bend[1]:sign*clip[base+1])+.74*(look?.yaw||0),bend?bend[2]:sign*clip[base+2],
        i===0?clip[39]:0,i===0?clip[40]:0,i===0?clip[41]:0);
    }
    if(pose==='drive'&&(p.rim||p.carrier))fitDriver(p,mesh,state,articulatePoint,segmentMatrix);
    joint(m,36,33,j[36],0,0,0);
    // A shadow caster may have a simpler outsole. Use the bowler's
    // fitted shoes in every pass so the grip follows one trajectory.
    if(p.delivery)fitStride(p,actorGeometry(p,true),state,p.delivery.stride,jointIndex);
    else plantFeet(mesh,m,.014);
    state.lastFallen=Math.max(0,p.fallen||0);
    return finishImpactPose(p,mesh,state,time);
  }
  // Stable identity offsets keep breathing and glances continuous across map cells.
  const profile=appearanceVariant(p),offset=profile*1.57;
  const ready=pose==='defend'||pose==='dribble';
  const stepping=ready&&p.walk===0||!!p.walk||p.walk===0&&Math.abs(p.speed)>.01;
  const phase=stepping?p.walk:time*2.15+offset,beat=Math.sin(phase);
  const glance=.72*Math.sin(time*.81+offset)+.28*Math.sin(time*1.91+offset);
  const exit=pose==='unboard',ride=pose==='ride',carShot=pose==='driveFire',drive=pose==='drive'||carShot,board=pose==='board',pull=pose==='pull',eject=pose==='eject',rising=pose==='rise',down=pose==='down',collapse=pose==='collapse';
  const fall=collapse?ramp(t,.08,.78):eject?ramp(t,.17,.85):pose==='stumble'?ramp(t,0,1):down?1:rising?1-ramp(t,.13,.94):0;
  const seatLean=drive&&p.rim?.road ? .071 : .12-.049*(p.doorSeat?.rim?p.doorSeat.weight:0);
  const seated=ride?clamp(p.sitProgress??1):drive?1:exit?1-ramp(t,.13,.92):board?ramp(t,.10,.93):eject?1-ramp(t,.05,.68):0;
  const reach=pull?ramp(t,0,.28)*(1-ramp(t,.70,1)):0;
  const tug=pull?ramp(t,.29,.62)*(1-ramp(t,.62,1)):0;
  const fear=pose==='cower'?t:0,startle=pose==='startled'?t:0,panic=pose==='panicRun';
  const crouch=pose==='attend'?.95*t:fear?.95*fear:rising?Math.sin(Math.PI*t):exit?.53*Math.sin(Math.PI*t):board?Math.sin(Math.PI*t)*.65:0;
  const impact=collapse?Math.sin(Math.PI*ramp(t,.70,1))*.042:eject?Math.sin(Math.PI*ramp(t,.66,1))*.075:0;
  const melee=pose==='punch',guard=pose==='block'||pose==='restrain',hit=pose==='hit';
  const aiming=pose==='aim'||pose==='fire',carrying=pose==='carryArms',reload=pose==='reload';
  const seatTurn=carShot?Math.max(-1.20,Math.min(1.20,p.aimYaw||0)):0;
  const aimPitch=(aiming||carShot)&&Number.isFinite(p.aimPitch)?Math.max(-Math.PI/2,Math.min(Math.PI/2,p.aimPitch)):0;
  const jab=melee?ramp(t,.16,.38)*(1-ramp(t,.40,.89)):0,windup=melee?Math.sin(Math.PI*ramp(t,0,.22)):0;
  const recoil=pose==='fire'||carShot?Math.sin(Math.PI*ramp(t,0,.67)):0;
  const flinch=hit?Math.sin(Math.PI*ramp(t,0,.95)):0;
  const load=reload?Math.sin(Math.PI*t):0,weight=melee||guard||aiming||reload?.085:0;
  const exitStep=exit?Math.sin(Math.PI*t):0,doorSide=p.doorSide||-1;
  const walking=stepping&&(!actionPoses.has(pose)||aiming||carrying||melee||guard||reload)&&pose!=='sit'&&pose!=='helm';
  const swim=p.swimming&&(!p.swim||p.swim.afloat>=1)?1:0;
  const braced=armedPoses.has(pose)&&pose!=='driveFire';
  const launcher=p.weapon==='launcher',longGun=launcher||['moreland','carbine','marksman','compact'].includes(p.weapon);
  const steps=walking&&!swim&&!p.treads&&!braced&&!guard&&!melee&&!p.dogPat&&pose!=='dance'&&pose!=='cower'?
    stridePose(p,state,surface):null;
  const run=steps?steps.jog*steps.strength*(.63+.37*steps.run):walking&&!swim?clamp(((Math.abs(p.speed)||2)-(p.lead?5.6:1.8))/(p.lead?2.4:1.2)):0;
  const gait=steps?steps.strength*(.72+.22*steps.jog+.14*steps.run):walking&&!swim?(p.gaitBlend??1)*Math.min(1.38,Math.max(.72,Math.abs(p.speed||2)*.42))*(pose==='carry'?.64:aiming||guard?.55:1):0;
  // With a low seat the knees rise and the shins extend towards the
  // pedals. Counter-rotate the ankle to keep the sole on the cabin floor.
  const lowSeat=Number.isFinite(p.y)&&p.sitProgress==null?seated*clamp((.359-(p.doorSeat?.height??p.y))/.441):0;
  // Set the pelvis on the seat. A long-legged rider keeps the knee a
  // little higher to keep both shoes above the footwell in a tall cabin.
  const height=mesh.stature||0;
  const seatFit=seated*(-.55*height+.17*Math.max(0,height))-(pose==='sit'||pose==='helm'?.408*height:0);
  const dance=pose==='dance'?1:0,breath=Math.sin(time*1.83+offset);
  const relaxed=(1-seated)*(1-fall)*(1-crouch)*(1-swim)*(1-reach)*(1-clamp(gait))*(braced||guard||melee||hit||dance||fear||startle?0:1);
  const upright=relaxed*(pose==='sit'||pose==='helm'?0:1);
  const stance=profile===0?-.8:profile===1?.56:profile===2?.84:-.43;
  const settle=relaxed*Math.sin(time*.93+offset)+upright*stance*.63;
  const sway=steps? .018*steps.twist:gait*(braced?.014:.026)*beat+dance*.105*beat;
  const twist=steps?(.087+.057*steps.jog)*steps.twist:.032*gait*(braced?.18:1)*beat;
  const shift=steps?steps.weight:.019*gait*Math.cos(phase);
  const rise=steps?steps.rise:-.017*gait*(1+Math.cos(phase*2));
  const acting=p.acting;
  const accent=pose==='talk'&&!acting?Math.max(0,Math.sin(phase*1.27))**3:0;
  const listening=pose==='watch'&&!acting?Math.max(0,Math.sin(time*2.6+offset))**4:0;
  const step=dance*Math.sin(phase*1.45);
  const counter=steps?-twist*(1.72+.19*steps.jog):-.075*gait*(braced?.18:1)*beat;
  // Fold the thigh and shin equally so the shoes stay under the hips
  // while the lead leans in to greet Pebble. Plant the soles after posing.
  const pet=clamp(p.dogPat||0),fold=1.14*pet,leanIn=.75*pet;
  // On a bench, the hips drop as the thighs rotate around stationary
  // knees. A linear drop would push the shoes through the cabin floor.
  const settling=ride&&p.sitProgress!=null;
  // Longer legs require less extension below the knee at the same seat height.
  // The open launch has thicker cushions than the city bus. Open the
  // knee angle for the measured rise while keeping both soles planted.
  const legFold=settling?1.366+height*.786-(p.lead?.055:0)-(p.cushionRise||0)*2.28:1.49;
  const descent=settling?(1-Math.cos(seated*legFold))/(1-Math.cos(legFold)):seated;
  const lean=settling?.226*seated:pose==='sit'?.157:ride||exit&&p.passenger?.081*seated:0;
  const typing=pose==='counter',working=typing?1-clamp(p.actionT||0):0;
  const joy=clamp(p.ovation||0),loss=clamp(-p.ovation||0);
  const crouched=ready&&steps?(1-clamp(gait))*(pose==='defend'?1:.79):0;
  const doorBend=exit?(p.doorContact?.lean||0)+(p.doorSeat?.duck||0):0;
  const tip=doorBend+lean+.178*crouched+.169*loss-.143*joy+(typing?.065+.063*working:0)+(settling?.21*Math.sin(seated*Math.PI):0);
  const rootPitch=-leanIn+fall*1.49-run*.13-seated*.025-crouch*.41+.21*startle-reach*.24+tug*.40+.26*flinch-.13*jab-.06*weight+.09*aimPitch;
  joint(m,0,null,j[0],rootPitch,twist+.13*windup-.27*jab,fall*.105+sway+.019*settle+.15*flinch-.13*exitStep*doorSide,
    shift+.016*settle+.063*step,-.071*crouched-.079*step*step-.371*descent+seatFit-.68*fall-.22*crouch-.045*reach-weight+rise+.003*relaxed*breath+impact,0);
  joint(m,33,0,j[33],-tip-(acting?.lean||0)+.008*breath-.041*accent+seatLean*seated-.09*run-.11*reach+.17*tug+.11*recoil-.14*jab+.20*flinch+.16*aimPitch,.50*seatTurn+counter+.105*dance*Math.sin(phase*.65)+.22*tug+.30*windup-.45*jab+.17*exitStep*doorSide,-sway*.55-.034*settle+.09*flinch);
  const focus=p.eyeContact;
  const gaze=pose==='readPass'?.03*glance:typing?-.183*working+.034*glance+.68*(focus?.yaw||0):focus ? .7*focus.yaw+.052*glance : (pose==='watch'?.30:pose==='talk'?.23:.13-.058*seated)*glance;
  joint(m,32,33,j[32],doorBend*.59+(acting?.nod||0)-(pose==='readPass'?.38+.052*breath:0)-working*(.272+.074*Math.sin(time*1.471+offset))+(focus?.pitch||0)*.78+.62*lean+.139*crouched+.021*breath+.13*(steps?run:0)-.087*listening+.04*accent+.08*fall-.06*tug+((pose==='talk'&&!acting||pose==='line')?.047*Math.sin(time*2.3):0)+.09*recoil-.15*load-.09*flinch+.40*aimPitch,
    .25*seatTurn+(steps?-.69*(twist+counter):0)+gaze*(aiming||melee?.12:1)-.11*tug+.19*jab+exitStep*doorSide*.23+(board?-.25*Math.sin(t*Math.PI):0),(acting?.tilt||0)+.023*glance-.07*fall+.012*settle);
  for(let side=0;side<2;side++){
    const sign=side===0?-1:1,cycle=phase+side*Math.PI;
    const lateral=aiming?Math.sin(p.strideAngle||0):0;
    // Heel strike at pi/2, stance on the falling half-cycle, then toe-off.
    const stride=gait*Math.sin(cycle)*(aiming?Math.cos(p.strideAngle||0):1);
    const brace=Math.sin(Math.PI*fall);
    if(!steps){
      const lift=Math.max(0,Math.cos(cycle+.28)),swing=gait*lift*lift;
      const contact=gait*Math.max(0,-Math.cos(cycle));
      const bounce=dance*(.11+.27*Math.max(0,sign*step));
      const thigh=fold+leanIn+.63*lowSeat+bounce+(.47+.10*run)*stride+.32*swing+.07*contact+.05*gait+legFold*seated+.48*crouch+.37*fall+(down?.027*breath:0)+.67*weight+(melee?(side?.13:-.17)*jab:0)+exitStep*(sign===doorSide?.33:-.20);
      const knee=-2*fold+.60*lowSeat-1.8*bounce-(.76+.43*run)*swing-.14*contact-.10*gait-(legFold+.14)*seated-.99*crouch-fall*(side?.40:.63)-1.13*weight-exitStep*(sign===doorSide?.17:.42);
      joint(m,10+side,0,j[10+side],thigh,0,.42*lateral*gait*Math.sin(cycle)+sign*(.025*gait+fall*(side?.17:.28)+.04*seated+.26*exitStep*(sign===doorSide?1:.4)));
      joint(m,14+side,10+side,j[14+side],knee,0,0);
      joint(m,34+side,14+side,j[34+side],fold-1.16*lowSeat+.8*bounce-(.39+.09*run)*stride+.31*swing+.07*contact+.05*gait+.12*seated,0,0);
    }
    let upper=steps?0:-stride*(.46+.24*run),elbow=.035+(steps?0:run*.74)+.28*Math.max(0,-stride),spread=.012*sign;
    upper+=.042*gait*Math.cos(cycle)-.094*relaxed+.025*relaxed*Math.sin(time*1.83+offset+side);
    elbow+=.15*relaxed+.08*gait*Math.max(0,-Math.sin(cycle-.38));
    spread+=sign*(.032*relaxed+.021*gait);
    if(steps){
      // Recover the wrist before the elbow at a run. The arm is already
      // coming back as the opposite heel touches down.
      const jog=steps.jog,pace=steps.run,swing=Math.sin(cycle+.17+jog*.12);
      upper+=steps.strength*(-.048-.246*jog+.061*Math.cos(cycle));
      upper-=gait*swing*(.405+.25*jog+.157*pace);
      elbow+=steps.strength*(.129+1.062*jog+.128*pace+.17*jog*Math.cos(cycle-.24)-.117*swing*jog);
      spread+=sign*steps.strength*(.024+.033*jog-.018*swing);
    }
    // A small asymmetry keeps the two arms from mirroring in a queue.
    // Let the gait and seat weights take over continuously during movement.
    if(upright){
      const resting=upright*(pose==='talk'||pose==='watch'||pose==='idle'||board||exit||rising||collapse?1:0);
      const easy=sign*stance>0?1:0;
      upper+=resting*(.098*easy-.036+.04*Math.sin(.79*time+offset+side));
      elbow+=resting*(easy?.24:.045)*(.86+.14*breath);
      spread+=resting*(.028*sign*easy+.033*stance);
    }
    if(pose==='talk'&&!acting){
      upper+=side?.12*beat+.15*accent:-.06*beat;
      elbow+=side?.16*(1+Math.sin(time*1.95))-.19*accent:.13*accent;
      spread+=side?.18*accent:-.07*accent;
    }
    if(pose==='luggage'&&side){
      upper=.021-.041*stride;
      elbow=.017+.019*stride;
      spread=.143+.008*beat;
    }
    if(pose==='readPass'){upper=.09;elbow=.35;spread=sign*.16}
    if(pose==='sit'){upper+=.07*Math.sin(time*.92+side);elbow+=.09*Math.sin(time*.83+side*.4)}
    if(pose==='percussion'){
      const pulse=.5-.5*Math.cos((p.beat||0)+side*Math.PI);
      const strike=p.drumHand?p.drumHand===sign?.095+.8*clamp(p.sinceHit*3.55):.63+.085*pulse:pulse;
      upper=-.064+.18*strike;elbow=-.093+.65*strike*strike;spread=-sign*.016;
    }
    if(pose==='cake'){upper=.035+.012*beat;elbow=.07+.01*breath;spread=sign*.028}
    if(pose==='underhand'&&side){
      const release=clamp(p.throwT||0);
      upper=-.22+1.58*Math.sin(Math.PI*release);elbow=.13+.29*Math.sin(Math.PI*release);
    }
    if(pose==='carry'){upper*=.15;elbow=.055+.045*Math.cos(phase*2)}
    if(pose==='wave'&&side){spread+=.23*Math.sin(time*4.8);elbow+=.17*Math.sin(time*4.8-.65);}
    if(dance){upper+=.28*Math.sin(cycle);spread+=sign*.21*Math.sin(phase*1.13);elbow+=.27*(1+Math.cos(cycle*.64));}
    if(pose==='line'||pose==='handlebags'||pose==='fish')elbow+=.13*(1+Math.sin(time*(pose==='fish'?.74:1.47)+side*.65));
    const wheel=Math.max(-1,Math.min(1,p.steer||0));
    upper+=seated*(.90+sign*.19*wheel)+reach*(1.18-sign*.12)-tug*.76+fall*(side?.06:-.08)+.85*brace+crouch*.36;
    elbow+=seated*.62+reach*.18+tug*1.04+fall*(side?.12:.27)+.54*brace+.35*crouch;
    spread+=sign*(reach*.06+fall*(side?.78:.61)+.24*crouch);
    if(ride||exit&&p.passenger){upper-=.64*seated;elbow-=.35*seated}
    if(exit){
      upper+=exitStep*(sign===doorSide?.38:-.25);
      spread+=exitStep*sign*(sign===doorSide?.311:.166);
    }
    let inward=pose==='luggage'&&side?-.019:0;
    const mark=acting?.arms[side];
    if(mark){
      const weight=mark.power*(1-.48*gait);
      upper+=mark.reach*weight;
      spread+=sign*mark.spread*weight;
      elbow+=mark.bend*weight;
      inward=-sign*mark.cross*weight;
    }
    if(melee||guard||hit){
      upper+=side?.72:.82;elbow+=side?1.42:1.27;spread+=sign*(.15+.26*flinch);
      if(side){upper+=.92*jab-.46*windup;elbow-=1.31*jab+.12*windup;inward=-.30*jab}
      else{elbow+=.24*jab;upper-=.16*jab}
      if(pose==='restrain'){upper+=.48;elbow-=.9;inward=sign*.22}
    }
    if(carrying){
      // Carrying locks the upper body around the weapon; the legs still stride.
      upper=side?(launcher?.30:longGun?.44:.52):.74;
      elbow=side?(launcher?1.26:longGun?.94:.89):.68;
      inward=side?(launcher?-.10:-.28):.42;spread=sign*.025;
    }
    if(aiming||reload){
      // Separate lower-body locomotion from the stable aim layer. Launchers
      // stay against the shoulder; rifles use a tucked firing elbow.
      upper=(side?(launcher?.43:longGun?.73:1.31):1.08)+.77*aimPitch;
      elbow=side?(launcher?1.13:longGun?.85:.325):.615;
      inward=side?(launcher?-.10:longGun?-.20:-.31):.48;spread=sign*.025;
      upper+=recoil*.15-load*(side?.23:.68);elbow+=recoil*.09+load*(side?.72:1.12);
      spread+=sign*(.024+.13*load);
    }
    if(carShot&&side){upper=1.37+.72*aimPitch+.13*recoil;elbow=.24+.12*recoil;inward=.32*seatTurn-.14;spread=.045}
    if(pose==='receiveCare'){upper+=side?.44:.67;elbow+=side?1.72:1.23;inward=sign*(side?.62:.42);spread+=sign*.08}
    if(pose==='attend'){upper+=.85+.10*Math.sin(time*2);elbow+=.70+.12*Math.cos(time*2.4+side);inward=sign*.26}
    if(fear||startle){
      const flinch=fear||startle;
      upper+=flinch*(fear?1.78:1.24);elbow+=flinch*(fear?1.36:1.58);
      spread+=sign*flinch*(fear?.25:.44);inward+=sign*.34*flinch;
    }
    if(joy){
      const rise=ramp(joy,side?0:.173,1),wave=Math.sin(time*7.24+side*.79);
      upper+=rise*(.21+.073*wave-.24*seated);
      spread+=sign*(2.393+.131*wave)*rise;
      elbow+=rise*(.21+.126*Math.sin(time*7.24-.56+side));
    }
    if(loss){
      const shrug=Math.sin(Math.PI*loss);
      upper-=(.15*shrug+.08)*loss;
      spread+=sign*(.54*shrug+.083*loss);
      elbow+=.89*shrug;
    }
    if(pose==='dribble'){
      const onBall=p.basket?ramp(sign*p.basket.mark[0],-.191,.191):Number(side===(p.hand===-1?0:1));
      const high=t*t;
      upper=(1-onBall)*(.68-.18*stride)+onBall*(.21+.35*high);
      elbow=.79+onBall*(.89*high-.67);
      spread=sign*(.29-onBall*(.075+.045*high));
      inward=sign*(.19-.24*onBall);
    }else if(pose==='defend'){
      const reach=sign*(.106+.087*Math.sin(time*3.615));
      upper=.489+.05*stride+reach;spread=sign*(.896+reach);inward=-.12*sign;elbow=.31-reach;
    }
    if(panic){elbow+=.59;spread+=sign*.13;upper-=.26*stride;}
    if(pet){
      upper=upper*(1-pet)+pet*(side?1.27+.025*breath:.89);
      elbow=elbow*(1-pet)+pet*(side?.17+.06*breath:.26);
      spread=-sign*pet*(side?.24:.08);
    }
    if(pose==='surrender'){
      const up=ramp(t,0,1);
      // Elbows open to the side and bent forearms rise beside the head.
      spread+=sign*(1.31+.022*breath)*up;upper+=(.33+.026*glance)*up;
      elbow+=1.57*up;inward=sign*.83*up;
    }
    joint(m,12+side,33,j[12+side],upper,inward,spread);
    joint(m,16+side,12+side,j[16+side],elbow,sign*.16*seated,0);
  }
  if(pose==='drive'&&(p.rim||p.carrier))fitDriver(p,mesh,state,articulatePoint,segmentMatrix);
  joint(m,36,33,j[36],0,0,0);
  if((braced||carShot)&&!p.swimming)constrainWeaponRig(mesh,m,p,{load,recoil,aimPitch,carShot,seatTurn,carrying,longGun,launcher});
  // Plant the supporting shoe as the opposite knee lifts, including during
  // a kneel or recovery. The vehicle sets the seated footwell height itself.
  state.planted=!!steps;
  if(steps){
    fitStride(p,mesh,state,steps,jointIndex);
  }else if(settling){
    plantFeet(mesh,m,.014-(p.y||0));
  }else if(pet||dance||(walking&&!swim)||reach>1e-5||fall>1e-5||crouch>1e-5||weight||flinch){
    plantFeet(mesh,m,walking?.024:.014,1-ramp(seated,0,.98));
  }
  if(p.swimming)swimPose(p,mesh,state,time,joint,segmentMatrix,articulatePoint);
  if(exit&&p.doorSeat){
    const [a,b,c]=p.doorSeat.axes;
    for(let i=0;i<m.length;i+=4){
      const x=m[i],y=m[i+1],z=m[i+2];
      for(let k=0;k<3;k++)m[i+k]=a[k]*x+b[k]*y+c[k]*z;
    }
  }
  if(exit&&p.doorStep)carSteps(p,mesh,state,jointIndex);
  if(p.treads?.weight)fitSteps(p,mesh,state);
  return finishImpactPose(p,mesh,state,time);
}
// Solve the support arm against the actual moving weapon socket. Both renderers
// receive these same matrices. No per-frame geometry or extra draw call is needed.
function constrainWeaponRig(mesh,m,p,{load,recoil,aimPitch,carShot,seatTurn,carrying,longGun,launcher}){
  const scale=p.scale||1,rest=mesh.hands.right;
  // One independently aimed weapon frame drives both grip sockets. This keeps
  // the barrel stable and allows each elbow to bend naturally around the grip.
  const x=(launcher?.17:longGun?.10:.075)*scale;
  const y=((launcher?1.225:longGun?1.27:carrying?1.18:1.35)+(longGun?.10:.25)*Math.sin(aimPitch)-load*.055)*scale;
  const z=((launcher?-.18:longGun?-.255:carrying?-.285:-.39)*Math.cos(aimPitch*.8)+recoil*.043)*scale;
  const pitch=(carrying?(launcher?1.57:1.20):Math.PI/2)+aimPitch*.75+recoil*.045-load*.28;
  joint(m,36,33,rest,pitch,carShot?seatTurn*.48:0,launcher?0:-.025,x-rest[0],y-rest[1],z-rest[2]);
  const transform=(point,bone)=>{
    const off=jointIndex[bone]*16;
    return point.map((_,i)=>m[off+i]*point[0]+m[off+4+i]*point[1]+m[off+8+i]*point[2]+m[off+12+i]);
  };
  for(const side of carShot?[1]:[0,1]){
    const sign=side?1:-1,bone=12+side,fore=16+side;
    const shoulder=transform(mesh.pivots[bone],33);
    const socket=transform(side?rest:mesh.support,36);
    const magazine=load&&!side?load:0;
    const goal=socket.map((v,i)=>v+magazine*scale*(i===1?-.12:i===2?.06:-.025));
    const bindShoulder=mesh.pivots[bone],bindElbow=mesh.pivots[fore],bindHand=mesh.hands[side?'right':'left'];
    const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
    const upper=length(bindShoulder,bindElbow),lower=length(bindElbow,bindHand);
    const delta=goal.map((v,i)=>v-shoulder[i]),actual=Math.hypot(...delta),axis=unit(delta);
    const distance=Math.min(upper+lower-.001,Math.max(Math.abs(upper-lower)+.001,actual));
    const hand=shoulder.map((v,i)=>v+axis[i]*distance);
    const along=(upper*upper-lower*lower+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,upper*upper-along*along));
    const elbowHint=transform([bindShoulder[0]+sign*.20*scale,bindShoulder[1]-.35*scale,bindShoulder[2]+.04*scale],33);
    const hint=elbowHint.map((v,i)=>v-shoulder[i]),projection=hint.reduce((n,v,i)=>n+v*axis[i],0);
    let bend=unit(hint.map((v,i)=>v-axis[i]*projection));
    if(Math.hypot(...bend)<.01)bend=unit(cross(axis,[0,0,1]));
    const elbow=shoulder.map((v,i)=>v+axis[i]*along+bend[i]*height);
    segmentMatrix(m,bone,bindShoulder,bindElbow,shoulder,elbow);
    segmentMatrix(m,fore,bindElbow,bindHand,elbow,hand);
  }
}
function segmentMatrix(m,bone,a,b,targetA,targetB){
  const from=unit(b.map((v,i)=>v-a[i])),to=unit(targetB.map((v,i)=>v-targetA[i]));
  const v=cross(from,to),c=Math.max(-1,Math.min(1,from.reduce((n,x,i)=>n+x*to[i],0)));
  // These arm directions never oppose exactly, but retain a safe 180° case.
  const k=c>-.99999?1/(1+c):0,off=jointIndex[bone]*16;
  const fallback=c<=-.99999?unit(cross(from,Math.abs(from[0])<.9?[1,0,0]:[0,1,0])):null;
  const rotate=p=>{const q=cross(v,p),r=cross(v,q);return p.map((x,i)=>fallback?-x+2*fallback[i]*p.reduce((n,y,j)=>n+y*fallback[j],0):x+q[i]+r[i]*k);};
  const columns=[[1,0,0],[0,1,0],[0,0,1]].map(rotate),rotated=rotate(a);
  m.fill(0,off,off+16);
  for(let i=0;i<3;i++){for(let j=0;j<3;j++)m[off+j*4+i]=columns[j][i];m[off+12+i]=targetA[i]-rotated[i];}
  m[off+15]=1;
}
function finishImpactPose(p,mesh,state,time){
  const mix=p.bodyBlend;
  if(mix){
    const source=actorMovement(mix.from,time,mesh);
    const floor=soleHeight(mesh,source.matrices)*(1-mix.t)+soleHeight(mesh,state.matrices)*mix.t;
    blendBody(source.matrices,state.matrices,mesh.pivots,mix.t);
    plantFeet(mesh,state.matrices,floor);
  }
  const r=p.duel?.rig;
  if(r)applyVehicleRagdoll(state.matrices,mesh,r,p.pose==='rise'?1-ramp(p.actionT,0,.75):1);
  const offset=appearanceVariant(p)*.87;
  state.expression=expression(p,mesh,state);
  animateFace(p,mesh,state.matrices,time,offset,joint);
  animateHands(p,mesh,state,time,offset);
  return state;
}
// Solve both legs against authored footholds. Lower the common pelvis
// only as far as the longer reach requires. Both bone lengths and the
// stance foot remain fixed as the other shoe crosses a step.
function fitSteps(p,mesh,state){
  const {feet,weight}=p.treads,m=state.matrices,j=mesh.pivots;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const legs=[];
  let limit=Infinity;
  for(let side=0;side<2;side++){
    const hip=j[10+side],knee=j[14+side],ankle=j[34+side];
    const root=articulatePoint([...hip,0],state);
    const foot=articulatePoint([...ankle,34+side],state);
    let sole=Infinity;
    for(const pt of mesh.soles)if(pt[3]===34+side)sole=Math.min(sole,pt[1]);
    const [level,z]=feet[side];
    const goal=[ankle[0],level-p.groundY+ankle[1]-sole+.015,z];
    for(let i=0;i<3;i++)goal[i]=foot[i]+weight*(goal[i]-foot[i]);
    const a=dist(hip,knee),b=dist(knee,ankle);
    const span2=(goal[0]-root[0])**2+(goal[2]-root[2])**2;
    const reach=Math.sqrt(Math.max(.001,(a+b-.009)**2-span2));
    const pelvis=p.treads.support-p.groundY+ankle[1]-sole+a+b;
    limit=Math.min(limit,goal[1]-root[1]+reach,pelvis-root[1]);
    legs.push({hip,knee,ankle,root,goal,a,b});
  }
  const dy=limit*weight;
  for(let i=13;i<m.length;i+=16)m[i]+=dy;
  for(const [side,{hip,knee,ankle,root,goal,a,b}] of legs.entries()){
    root[1]+=dy;
    const n=dist(goal,root),axis=goal.map((v,i)=>(v-root[i])/n);
    const forward=unit([axis[0]*axis[2],axis[1]*axis[2],axis[2]**2-1]);
    const along=(a*a-b*b+n*n)/(2*n),bend=Math.sqrt(Math.max(0,a*a-along*along));
    const pivot=root.map((v,i)=>v+axis[i]*along+forward[i]*bend);
    segmentMatrix(m,10+side,hip,knee,root,pivot);
    segmentMatrix(m,14+side,knee,ankle,pivot,goal);
    joint(m,34+side,null,ankle,0,0,0,goal[0]-ankle[0],goal[1]-ankle[1],goal[2]-ankle[2]);
  }
}

function soleHeight(mesh,m){
  let floor=Infinity;
  for(const [x,y,z,bone] of mesh.soles){
    const k=jointIndex[bone]*16;
    floor=Math.min(floor,m[k+1]*x+m[k+5]*y+m[k+9]*z+m[k+13]);
  }
  return floor;
}
function plantFeet(mesh,m,height,weight=1){
  const correction=(height-soleHeight(mesh,m))*weight;
  for(let i=13;i<m.length;i+=16)m[i]+=correction;
}
export function articulatePoint(v,m){
  if(m.expression&&(v[3]===32||v[3]===38))v=shapeMouth(v,m.expression);
  if(v[4]<-32)return skinPoint(v,m.matrices);
  const j=jointIndex[v[3]]*16,a=m.matrices,x=v[0],y=v[1],z=v[2];
  return [a[j]*x+a[j+4]*y+a[j+8]*z+a[j+12],
    a[j+1]*x+a[j+5]*y+a[j+9]*z+a[j+13],a[j+2]*x+a[j+6]*y+a[j+10]*z+a[j+14]];
}
