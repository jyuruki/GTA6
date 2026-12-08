// Particles are in the actor's horizontal coordinate frame, at terrain-relative heights.
// The car supplies an impulse. Limbs then follow from gravity, joint constraints and contact.
const HIP_L=0,HIP_R=1,SHOULDER_L=2,SHOULDER_R=3,NECK=4,HEAD=5;
const radii=[.14,.14,.15,.15,.105,.12,.065,.065,.058,.058,.080,.080,.095,.095,.052,.052];
const invMass=[.42,.42,.45,.45,.70,.6,1,1,1.25,1.25,.72,.72,1,1,1.25,1.25];
const bones=[10,11,12,13,32,32,16,17,16,17,14,15,34,35,34,35];
const pins=[[0,1],[2,3],[0,2],[1,3],[0,3],[1,2],[2,4],[3,4],[0,4],[1,4],[4,5],[2,5],[3,5],
  [2,6],[3,7],[6,8],[7,9],[0,10],[1,11],[10,12],[11,13],[12,14],[13,15]];
// Passive limits give relaxed elbows, knees and hips some freedom without folding through the torso.
const limits=[[2,8,.20,.54],[3,9,.20,.54],[0,12,.38,.85],[1,13,.38,.85],
 [0,6,.32,.82],[1,7,.32,.82],[10,11,.13,.65],[12,13,.15,1.06],
 [10,14,.32,.51],[11,15,.32,.51],[0,5,.76,.99],[1,5,.76,.99],
 [2,10,.70,1.05],[3,11,.70,1.05],[2,12,.79,1.52],[3,13,.79,1.52],[5,14,1.10,1.96],[5,15,1.10,1.96]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mid=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
function unit(v){const n=Math.hypot(...v)||1;return v.map(x=>x/n)}
export function impactBindPoints(mesh,scale=1){
  const j=mesh.pivots,offset=(bone,x,y,z)=>[j[bone][0]+x*scale,j[bone][1]+y*scale,j[bone][2]+z*scale];
  return [j[10],j[11],j[12],j[13],j[32],offset(32,0,.22,0),j[16],j[17],
    offset(16,.011,-.242,-.045),offset(17,-.011,-.242,-.045),j[14],j[15],j[34],j[35],offset(34,0,-.057,-.145),offset(35,0,-.057,-.145)];
}
export function startVehicleRagdoll(p,speed,heading,side=0){
  const scale=p.scale||1,angle=heading-(p.a||0),hit=[Math.sin(angle),0,-Math.cos(angle)];
  const v=Math.min(28,Math.abs(speed)),sideKick=Math.max(-1,Math.min(1,side))*.9;
  const h=Math.min(3.3,Math.max(.4,(v-2)*.135));
  const r={scale,age:0,rested:false,heading:p.a||0,recoverAt:1.65+v*.025,points:[],velocities:[]};
  const j={10:[-.105,.88,0],11:[.105,.88,0],12:[-.194,1.414,.003],13:[.194,1.414,.003],
    32:[0,1.515,0],16:[-.246,1.158,.013],17:[.246,1.158,.013],14:[-.116,.49,-.02],15:[.116,.49,-.02],34:[-.123,.122,.015],35:[.123,.122,.015]};
  if(scale!==1)for(const a of Object.values(j))for(let k=0;k<3;k++)a[k]*=scale;
  const bind=impactBindPoints({pivots:j},scale);
  const stride=p.walk?Math.sin(p.walk)*.09*scale:0;
  r.points=bind.map((b,i)=>[b[0],b[1],b[2]+(i>=10?(i%2?1:-1)*stride*(i>=12?1:.48):0)]);
  r.velocities=r.points.map(([x,y],i)=>{
    const height=y/scale;
    // The bumper and hood catch the hips and knees before the shoulders and feet.
    const shove=.19+.48*Math.exp(-Math.pow((height-.72)/.47,2));
    const sway=sideKick+(i>=6?(i%2?1:-1)*.42:0);
    return [v*shove*hit[0]-sway*hit[2],h*(.68+.42*Math.max(0,1-height))+sway*x,v*shove*hit[2]+sway*hit[0]];
  });
  r.lengths=pins.map(([a,b])=>Math.hypot(...sub(bind[a],bind[b])));
  return r;
}
export function restoreVehicleRagdoll(source){
  if(!source||!['age','scale','heading','recoverAt'].every(k=>Number.isFinite(source[k]))||
    source.scale<=0||source.scale>3||source.age<0||source.recoverAt<.3||source.recoverAt>5)return;
  const vectors=a=>Array.isArray(a)&&a.length===bones.length&&a.every(p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<85));
  if(!vectors(source.points)||!vectors(source.velocities)||!Array.isArray(source.lengths)||source.lengths.length!==pins.length||
    !source.lengths.every(n=>Number.isFinite(n)&&n>0&&n<4))return;
  return {...source,points:source.points.map(p=>p.slice()),velocities:source.velocities.map(v=>v.slice()),lengths:source.lengths.slice()};
}
function constrain(points,a,b,lo,hi){
  const p=points[a],q=points[b],x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],d=Math.hypot(x,y,z)||.0001;
  if(d>=lo&&d<=hi)return;
  const k=(d-Math.max(lo,Math.min(d,hi)))/(d*(invMass[a]+invMass[b])),ka=k*invMass[a],kb=k*invMass[b];
  p[0]+=ka*x;p[1]+=ka*y;p[2]+=ka*z;q[0]-=kb*x;q[1]-=kb*y;q[2]-=kb*z;
}
export function advanceVehicleRagdoll(person,r,dt,heightAt,blocked){
  r.age+=dt;if(r.rested)return;
  const points=r.points,vel=r.velocities,old=points.map(p=>p.slice());
  const co=Math.cos(r.heading),si=Math.sin(r.heading),base=heightAt(person.x,person.z);
  for(let i=0;i<points.length;i++){
    const p=points[i],v=vel[i];v[1]-=dt*12;
    for(let k=0;k<3;k++)p[k]+=v[k]*dt;
  }
  const floors=points.map(([x,y,z],i)=>heightAt(person.x+co*x-si*z,person.z+si*x+co*z)-base+radii[i]*r.scale);
  for(let it=0;it<6;it++){
    for(let i=0;i<pins.length;i++){const [a,b]=pins[i];constrain(points,a,b,r.lengths[i],r.lengths[i])}
    for(const [a,b,lo,hi] of limits)constrain(points,a,b,lo*r.scale,hi*r.scale);
    for(let i=0;i<points.length;i++)points[i][1]=Math.max(points[i][1],floors[i]);
  }
  let maxSpeed=0,contacts=0;
  for(let i=0;i<points.length;i++){
    const p=points[i],before=old[i],v=vel[i],touch=p[1]<=floors[i]+.004*r.scale;
    if(touch)contacts++;
    const damping=Math.exp(-dt*(touch?9:.32));
    if(blocked){
      const wx=person.x+co*p[0]-si*p[2],wz=person.z+si*p[0]+co*p[2];
      if(blocked({x:wx,z:wz},radii[i]*r.scale,base+p[1])){p[0]=before[0];p[2]=before[2]}
    }
    for(let k=0;k<3;k++)v[k]=Math.max(-34,Math.min(34,(p[k]-before[k])/dt*damping));
    maxSpeed=Math.max(maxSpeed,Math.hypot(...v));
  }
  // Rebase to the actual pelvis so targeting, blood, camera and saves follow the body.
  const x=(points[0][0]+points[1][0])*.5,z=(points[0][2]+points[1][2])*.5;
  person.x+=co*x-si*z;person.z+=si*x+co*z;person.a=r.heading;
  const rise=heightAt(person.x,person.z)-base;
  for(const p of points){p[0]-=x;p[1]-=rise;p[2]-=z}
  if(r.age>1.1&&contacts>=3&&maxSpeed<.23||r.age>3.2){
    r.rested=true;
    for(const v of vel)v.fill(0);
  }
}
const ranges=[[0,0,1],[33,0,1],[32,NECK,HEAD],[10,HIP_L,10],[11,HIP_R,11],[14,10,12],[15,11,13],
  [34,12,14],[35,13,15],[12,SHOULDER_L,6],[13,SHOULDER_R,7],[16,6,8],[17,7,9]];
function rotated(basis,v){return v.map((_,i)=>basis[0][i]*v[0]+basis[1][i]*v[1]+basis[2][i]*v[2])}
function rotationQuaternion(c){
  const x=c[0],y=c[1],z=c[2],trace=x[0]+y[1]+z[2];
  if(trace>0){const k=2*Math.sqrt(trace+1);return [(y[2]-z[1])/k,(z[0]-x[2])/k,(x[1]-y[0])/k,k/4]}
  if(x[0]>y[1]&&x[0]>z[2]){const k=2*Math.sqrt(1+x[0]-y[1]-z[2]);return [k/4,(x[1]+y[0])/k,(x[2]+z[0])/k,(y[2]-z[1])/k]}
  if(y[1]>z[2]){const k=2*Math.sqrt(1+y[1]-x[0]-z[2]);return [(x[1]+y[0])/k,k/4,(y[2]+z[1])/k,(z[0]-x[2])/k]}
  const k=2*Math.sqrt(1+z[2]-x[0]-y[1]);return [(x[2]+z[0])/k,(y[2]+z[1])/k,k/4,(x[1]-y[0])/k];
}
function mixRotation(a,b,t){
  const q=rotationQuaternion(a),r=rotationQuaternion(b),sign=q.reduce((v,x,k)=>v+x*r[k],0)<0?-1:1;
  const blended=q.map((x,k)=>(1-t)*x+t*sign*r[k]),length=Math.hypot(...blended)||1;
  const [x,y,z,w]=blended.map(k=>k/length);
  return [[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],
    [2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]];
}
// Fit the shared skinning palette to the particles. The torso supplies the limb twist axis.
export function applyVehicleRagdoll(m,mesh,r,weight){
  if(weight<=0)return;
  const bind=mesh.impactBind||(mesh.impactBind=impactBindPoints(mesh,r.scale)),p=r.points;
  const hip=mid(p[0],p[1]),chest=mid(p[2],p[3]),up=unit(sub(chest,hip)),right=unit(sub(p[3],p[2])),back=unit(cross(right,up));
  const basis=[unit(cross(up,back)),up,back];
  for(let i=0;i<ranges.length;i++){
    const [,a,b]=ranges[i],trunk=i<2,B=trunk?mid(bind[0],bind[1]):bind[a],P=trunk?hip:p[a];
    let columns=basis;
    if(!trunk){
      const start=unit(rotated(basis,sub(bind[b],B))),end=unit(sub(p[b],P));
      const axis=cross(start,end),cos=Math.max(-1,Math.min(1,dot(start,end)));
      if(cos<-.998){const n=unit(cross(start,Math.abs(start[0])<.8?[1,0,0]:[0,1,0]));columns=basis.map(v=>v.map((x,k)=>2*n[k]*dot(n,v)-x))}
      else columns=basis.map(v=>{const u=cross(axis,v),w=cross(axis,u);return v.map((x,k)=>x+u[k]+w[k]/(1+cos))});
    }
    const off=i*16;
    let anchor=P;
    if(weight<1){
      const authored=[0,4,8].map(k=>[m[off+k],m[off+k+1],m[off+k+2]]);
      const old=rotated(authored,B).map((v,k)=>v+m[off+12+k]);
      anchor=old.map((x,k)=>x+(P[k]-x)*weight);
      // Blend at the joint and interpolate proper rotations. Interpolating matrix
      // elements can collapse a limb to zero width halfway through a half-turn.
      columns=mixRotation(authored,columns,weight);
    }
    const shift=sub(anchor,rotated(columns,B));
    for(let j=0;j<3;j++){
      for(let k=0;k<3;k++)m[off+4*j+k]=columns[j][k];
      m[off+12+j]=shift[j];
    }
  }
  if(weight<1){
    const probes=mesh.impactProbes||(mesh.impactProbes=groundProbes(mesh));
    let lowest=Infinity;
    for(const [x,y,z,i] of probes)lowest=Math.min(lowest,m[i+1]*x+m[i+5]*y+m[i+9]*z+m[i+13]);
    if(lowest<.012)for(let i=13;i<m.length;i+=16)m[i]+=.012-lowest;
  }
}
function groundProbes(mesh){
  const probes=[];
  // Keep the outer skin of each bone represented even when the actor lands face-down.
  for(const [i,[bone]] of ranges.entries()){
    const candidates=mesh.vertices.filter(v=>v[3]===bone);
    if(!candidates.length)continue;
    const extremal=new Set();
    for(const axis of [[1,0,0],[0,1,0],[0,0,1],[1,1,1],[-1,1,1],[1,-1,1],[1,1,-1]]){
      let highest=candidates[0],lowest=highest;
      for(const v of candidates){if(dot(v,axis)>dot(highest,axis))highest=v;if(dot(v,axis)<dot(lowest,axis))lowest=v}
      extremal.add(highest);extremal.add(lowest);
    }
    for(const v of extremal)probes.push([v[0],v[1],v[2],i*16]);
  }
  return probes;
}
export function tickImpactFall(p,dt,heightAt,blocked){
  const r=p.duel.rig;
  if(!r.rested||!p.incapacitated)advanceVehicleRagdoll(p,r,dt,heightAt,blocked);
  const recovering=!p.incapacitated&&r.age>=r.recoverAt;
  if(recovering&&!r.aligned){
    // Start the get-up facing along the fallen spine so the hips do not swivel in place.
    const shoulder=mid(r.points[2],r.points[3]),angle=Math.atan2(-shoulder[0],shoulder[2]);
    const co=Math.cos(angle),si=Math.sin(angle);
    for(const body of [r.points,r.velocities])for(const v of body){
      const x=v[0],z=v[2];v[0]=co*x+si*z;v[2]=-si*x+co*z;
    }
    r.heading+=angle;r.aligned=true;
  }
  p.a=r.heading;
  p.pose=recovering?'rise':r.rested?'down':'collapse';
  p.actionT=recovering?Math.min(1,(r.age-r.recoverAt)/1.2):1;
  p.speed=p.walk=0;
  return recovering&&p.actionT>=1;
}
