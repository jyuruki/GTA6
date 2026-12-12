import gallery from './studio-exhibits.js';
import field from './studio-field.js';
import {animalTriangles} from './wilderness-fauna.js';
import {faunaRig,poseFauna} from './wilderness-fauna-rig.js';
import {exhibitJoint} from './exhibit-motion.js';

const half=Math.PI/2;
let close=null,loading;
const cached=new WeakMap();
export function loadExhibitPortraits(){
  if(!loading)loading=import('./studio-exhibits-close.js').then(m=>(close=m.default)).catch(()=>null);
  return loading;
}
const swimmers=new Set(['shark','hammerhead','ray','reef','sardine','turtle','eel','penguin','otter']);
const bound=(n,limit)=>Math.max(-limit,Math.min(limit,n));

// Separate the shoal's route from each animal's own stroke. Root orientation
// follows the tangent, including when the keeper draws the group to the glass.
export function exhibitAnimalMotion(kind,site,t){
  const phase=site.phase||0,school=site.schoolPhase!==undefined,course=school?site.schoolPhase:phase;
  const rate=(site.speed||.16)*(school?1:.96+.10*Math.sin(phase+1.4));
  const pulse=.16*Math.sin(t*.62+course),u=t*rate+course+pulse;
  const du=rate+.0992*Math.cos(t*.62+course),rx=site.rx||0,rz=site.rz||0;
  const pause=site.watchKeeper?(site.attention||0):0,gate=1-pause;
  const x=site.x+gate*rx*Math.sin(u),z=site.z+gate*rz*Math.cos(u);
  const change=site.watchKeeper?site.attentionRate||0:0;
  const vx=rx*(Math.cos(u)*du*gate-change*Math.sin(u))+(site.cueVX||0);
  const vz=rz*(-Math.sin(u)*du*gate-change*Math.cos(u))+(site.cueVZ||0);
  const speed=Math.hypot(vx,vz),swimming=(site.bob||0)>0&&swimmers.has(kind);
  const depthRate=kind==='penguin'?.63:.41,depth=t*depthRate+phase;
  const y=(site.y||0)+(site.bob||0)*Math.sin(depth);
  const base=site.yaw??half;
  let yaw=rx&&rz?Math.atan2(vx,vz):base+.08*Math.sin(u);
  if((!rx&&!rz||site.watchKeeper)&&Number.isFinite(site.cueYaw)){
    const difference=site.cueYaw-yaw;
    yaw+=Math.atan2(Math.sin(difference),Math.cos(difference))*(site.attention||0);
  }
  const turn=rx&&rz?rx*rz*du/(rx*rx*Math.cos(u)**2+rz*rz*Math.sin(u)**2):0;
  const pitch=swimming?bound(-Math.atan2((site.bob||0)*depthRate*Math.cos(depth),Math.max(.20,speed)),.27)+(kind==='penguin'?1.02:0):0;
  const bank=swimming?bound(turn*.41,.34)+.043*Math.sin(t*.83+phase):0;
  const stride=Math.max(site.watchKeeper?0:.06,Math.min(1.15,speed/((site.strideLength||.60)*(site.scale||1))));
  const beat=t*(.91+.12*Math.sin(phase*1.71))+phase+.17*Math.sin(t*.75+phase);
  return {x,y,z,yaw,pitch,bank,stride,beat};
}

export function keeperApproach(elapsed,index,duration){
  const t=elapsed-index*.085;
  if(t<0||t>=duration||!Number.isFinite(t))return {amount:0,velocity:0};
  const ending=t>duration-3.25,rate=ending?-1/3.25:1/(2+index*.045);
  const k=Math.min(1,ending?(duration-t)/3.25:t*rate);
  return {amount:k*k*(3-2*k),velocity:6*k*(1-k)*rate};
}

function poseAt(kind,site,t,scale,sea){
  const {x,y,z,yaw,pitch,bank,stride,beat}=exhibitAnimalMotion(kind,site,t);
  return {species:kind,x,y,z,a:yaw,pitch,roll:bank,scale,stride,poseTime:beat,attention:site.attention||0,
    surfaceMaterial:sea?-32:-1,water:sea};
}
// A translated swim loop can momentarily cancel its own tangent. Limit
// steering through that point without delaying a new scene or a time jump.
// Keep the history on the individual, never on the species or shared rig.
function track(kind,site,scale,sea){
  let previous,at=-Infinity;
  const rate=sea?2.28:['elephant','rhino','giraffe'].includes(kind)?1.50:1.96;
  return t=>{
    const a=poseAt(kind,site,t,scale,sea),dt=t-at;
    if(previous&&dt>0&&dt<.42){
      const delta=a.a-previous.a;
      const turn=bound(Math.atan2(Math.sin(delta),Math.cos(delta)),dt*rate);
      a.a=previous.a+turn;
      a.pitch=previous.pitch+bound(a.pitch-previous.pitch,dt*.86);
      a.roll=previous.roll+bound(a.roll-previous.roll,dt*1.23);
      if(site.watchKeeper)a.stride=Math.max(a.stride,Math.abs(turn)*.173/dt);
    }
    previous=a;at=t;
    return a;
  };
}
function renderAnimal(animal,lod,emit,smooth,shadow){
  const id=animal.species;
  const source=lod==='portrait'?close?.[id+'Focus']||gallery[id]:gallery[id+(lod===1?'Far':'')];
  if(!cached.has(source))cached.set(source,faunaRig(source,exhibitJoint));
  const rig=cached.get(source);
  const count=poseFauna(rig,animal,0,emit,smooth);
  if(shadow)shadow(animal,rig);
  return count;
}

export function placeAnimal(g,kind,site){
  const source=gallery[kind],scale=site.scale||1;
  const {gait,bounds:[lo,hi]}=source.meta;
  const sea=site.tank||gait==='swimmer'||gait==='benthic';
  const follow=track(kind,site,scale,sea);
  if(g.liveActors){
    // Reuse the outdoor moving triangle batch. Keeping changing vertices out
    // of the static room buffer also lets us skip whole exhibits behind us.
    const size=scale*Math.max(...hi.map((v,i)=>v-lo[i]));
    const animal={kind,scale,size,site,gait,renderAnimal,
      height:sea?0:scale*(hi[1]+lo[1])*.5,
      radius:Math.max(.22,scale*(hi[2]-lo[2])*.45),
      pose:time=>time===animal.time?{...animal.current}:poseAt(kind,site,time,scale,sea)};
    (g.exhibitAnimals??=[]).push(animal);
    return (t,eye)=>{
      if(eye&&(site.x-eye.x)**2+(site.z-eye.z)**2>55**2)return;
      animal.current=follow(t);animal.time=t;
      if(!loading&&eye&&(site.x-eye.x)**2+(site.z-eye.z)**2<29**2)loadExhibitPortraits();
    };
  }

  return previewRig(g,faunaRig(source,exhibitJoint),site,follow);
}

function previewRig(g,rig,site,pose){
  // Entrance previews and offline maps use independent mutable vertices.
  // Retain the same face references between updates for each animal.
  const faces=[];
  function update(t,eye){
    if(eye&&Math.hypot(eye.x-site.x,eye.z-site.z)>43)return;
    poseFauna(rig,pose(t),0,null);
    for(const f of faces){
      const [p,q,r]=f.pts;
      for(let j=0;j<3;j++)f.ctr[j]=(p[j]+q[j]+r[j])/3;
    }
  }
  update(0);
  for(const [a,b,c,col] of rig.tris){
    g.face([rig.points[a],rig.points[b],rig.points[c]],col);
    faces.push(g.faces.at(-1));
  }
  return update;
}

// Reuse the field collection in the flight garden. Each path has its own
// tangent and phase. These wings used to deform a room-sized vertex buffer.
export function placeButterfly(g,f,index){
  const species=index%2?'monarch':'zebraLongwing';
  const pose=t=>{
    const azimuth=t*.51+index*2.19,vertical=t*.45+index*.91;
    const [x,y,z]=f.p(2.7*Math.sin(azimuth),1.5+.75*Math.sin(t*.51+index),3*Math.cos(vertical));
    const vx=1.377*Math.cos(azimuth),vz=-1.35*Math.sin(vertical);
    return {x,y,z,species,scale:1.65,poseTime:t,phase:index*.38,behavior:'fly',airborne:true,
      pitch:.19*Math.cos(t*.51+index),roll:.26*Math.sin(vertical),a:Math.atan2(vx*f.fz+vz*f.fx,-vx*f.fx+vz*f.fz)};
  };
  if(!g.liveActors)return previewRig(g,faunaRig(field[species]),f.o,pose);
  const display={kind:species,gait:'perch',site:f.o,pose,size:.209,radius:.113,height:0,
    renderAnimal:(a,lod,emit,smooth)=>animalTriangles(a,0,lod==='portrait'?0:lod,emit,smooth)};
  (g.exhibitAnimals??=[]).push(display);
  return t=>{display.time=t;};
}
