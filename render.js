import {streetShade,streetFalloff,axleShade} from './street-shade.js';
import {cedarShader,cedarVertex} from './cedar-light.js';
import {districtBuffers} from './district-buffer.js';
import {bankLight} from './bank-light.js';
import {createSwimWake,foamPatch} from './swim-wake.js';
import {refractSwimmer,wetSwimmer,drawSwimmer} from './swim-light.js';
import {strandLight,sandContacts} from './strand-light.js';
import {stoneAtlas,stoneLight,stoneShader} from './strata-light.js';
import {followProjection,movingShadow} from './motor-shadow.js';
import {motorLight,finishShader,reflectionSubject} from './motor-polish.js';
import {foundryURL} from './paving-light.js';
import {roadInk,inkVertex,inkFragment} from './road-ink.js';
import {lampPower,lampGlows,streetLighting,lampShader,lampProgram} from './lamp-grid.js';
import {visitRamp,rampKey,rampMesh} from './apron-models.js';
import {assembleHarbor,visitInstruments,visitAirSupport} from './harbor-models.js';
import {craftPose,deckMotion,isWatercraft} from './harbor-motion.js';
import {actorFloor} from './walk-surfaces.js';
import {createCastDetail} from './cast-detail.js';
import {createWaterLight,waterUniforms,waterShader} from './coastal-light.js';
import {coastField} from './coast-field.js';
import {cabinPlan,cabinKey,interiorMesh} from './tern-interior.js';
import {ternRig,ternShader} from './tern-light.js';
import {flightMesh,flightJoints} from './flight-art.js';
import {courtTextures,panels} from './court-paint.js';
import {finishes,parkLight,visitCourts,courtKey,courtMesh,netBones,lampMesh} from './court-models.js';
import {drawSportGuides,equipment} from './sport-art.js';
import {alleyLighting,installAlley} from './lane-light.js';
import {resinShader} from './lane-finish.js';
import {visitLanes,laneKey,laneMesh,laneLight,hallEnclosed} from './bowling-alley.js';
import {talusBatch,talusMesh,placeTalus} from './talus.js';
import {talusVertex,talusLight} from './talus-light.js';
import {streetMesh,streetBatch} from './avenue.js';
import {quayBatch} from './quay-batch.js';
import {visitQuays,quayMesh,waterfrontLights} from './quay-art.js';
import {packetMesh,fleetDetail,ferryMechanisms,packetWake,waterSamples} from './island-fleet.js';
import {signFaces} from './transit-signs.js';
import {coachLightShader,coachRig,coachOf,coachSurface,coachVector,upright} from './coach-light.js';
import {visitTransitGroups,transitMesh,serviceDetail} from './transit-art.js';
import {glassVersion,mountedGlass,windowDetail,RIGID_LOAD} from './glazing.js';
import {UPRIGHT,loadWheels,wheelUnit,wheelVertex,wheelDetail,wheelFragment,treadLight,wheelExposure,axleView} from './wheel-detail.js';
import {assembleMotor,steeringColumn,wheelFit} from './studio-motor.js';
import {roadSpec} from './motor-catalog.js';
import {sceneryBuffers} from './scenery-buffer.js';
import {cityWriter,indexMesh,packMesh,stabilizeShadow,streetOrder} from './mesh-buffer.js';
import {cornerMesh} from './corner-art.js';
import {visitRecreationProp} from './recreation-art.js';
import {visitExplosionParticles,explosionLights,explosionCamera} from './explosion-effects.js';
import {visitSkyTraffic} from './sky-traffic-art.js';
import {cameraRight} from './look-controls.js';
import {ferryFilm} from './matinee-screen.js';
import {windowSun} from './room-lighting.js';
import {createRoomMeshes} from './room-mesh.js';
import {visitPoliceRound} from './police-fire.js';
import {isBloodEffect,visitBloodEffect,visitActorInjuries} from './blood-effects.js';
import {dispatchBoxMesh} from './courier.js';
import {cabinDimensions,seatedActors,glassMaterial,seatedMotion,visibleFromSeat,visitDashboard} from './vehicle-cabin.js';
import {createWildlifeBatch} from './wildlife-gpu.js';
import {drawWildlife,wildlifeContacts,drawExhibits} from './wildlife-draw.js';
import {suitcaseMesh} from './hotel-luggage.js';
import {samplerMesh} from './marina-sampler.js';
import {isExposureSet,exposureMesh} from './exposure-scenery.js';
import {basketGeometry} from './shopping.js';
import {cinematicActorGeometry} from './cinematic-props.js';
import {dressSpace,portraitMap,portraitPaint,portraitAtlas,ensembleURL} from './portrait-texture.js';
import {actorJointShader,portraitLightShader,weightedTag} from './actor-light.js';
import {skinPalette,jointFloats,order as actorJoints} from './actor-skin.js';
import {actorElevation,actorGeometry,actorKey,actorMovement,actorMaterial,articulatePoint,supportMesh} from './actor-model.js';
import {signalShader} from './road-signals.js';
import {fragments} from './collision-fragments.js';
import {createGrove} from './grove-render.js';
import {enclosedShop} from './shop-visibility.js';
import {hiddenResident} from './room-visibility.js';
import {wallVisibility} from './wall-visibility.js';
import {createBuildings} from './building-render.js';
import {createSceneryStream} from './state-scenery.js';
import {createRoadPose} from './surface-pose.js';
import {deformVehiclePoint, vehicleDamageProfile, panelDepth, impactFocus} from './bodywork.js';
export {deformVehiclePoint} from './bodywork.js';
import {createSteamRenderer} from './steam.js';
import {captureRainRoofs,cloudCover,createWeatherEffects,skyFlash} from './weather-effects.js';

// Buildless WebGL renderer. Static geometry is partitioned for view and sun-frustum culling.
const TAU = Math.PI * 2;
const identity = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const colorCache = new Map();
function rgb(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'number') value = '#' + (value >>> 0).toString(16).padStart(6,'0').slice(-6);
  value = value || '#9b99a0';
  const stored=colorCache.get(value);if(stored)return stored;
  let h = value.replace('#','');
  if (h.length === 3) h = h.split('').map(n=>n+n).join('');
  const n = parseInt(h,16);
  const c = [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];
  colorCache.set(value,c);
  return c;
}
function tint(color,mul,add=0) {return rgb(color).map(c=>clamp(c*mul+add,0,1));}
function cross(a,b) {return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function sub(a,b) {return [a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function unit(a) {const n=Math.hypot(...a)||1;return a.map(v=>v/n);}
function dot(a,b) {return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function multiply(a,b) {
  const m = new Float32Array(16);
  for(let j=0;j<4;j++) for(let i=0;i<4;i++) m[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3];
  return m;
}
function lookAt(eye,target,up=[0,1,0]) {
  const back=unit(sub(eye,target)), right=unit(cross(up,back)), lift=cross(back,right);
  return new Float32Array([right[0],lift[0],back[0],0,right[1],lift[1],back[1],0,right[2],lift[2],back[2],0,-dot(right,eye),-dot(lift,eye),-dot(back,eye),1]);
}
function perspective(fov,aspect,near,far) {
  const f=1/Math.tan(fov*Math.PI/360);
  return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
}
function ortho(r,depth) {return new Float32Array([1/r,0,0,0,0,1/r,0,0,0,0,-2/depth,0,0,0,-1,1]);}

const glazing=new Set(['#507883','#4d7081','#416d81','#67678a','#487981','#537980','#687994','#517e89','#698394','#726e89','#557c91','#6a8585','#415872','#364b5d','#9dbabc','#69939c','#648496','#455666']);
const asphalt=new Set(['#4c4e54','#545767','#6a716b','#a58e74','#737985']);
const terrain=new Set(['#647d58','#7a9272','#bcad7d','#c6b782','#aab17a','#bab279','#aab582','#c3b786','#718865','#9ba784','#efcda1','#dac09b','#8ba480','#95a782','#b2aa9c','#9faaa0','#bba89b','#bcada5','#cfba9d']);
const glow=new Set(['#ffe5be','#ffe5b4','#ffe1ad','#ffc3b8','#ffbbc6','#ef8ca3','#ffe0b1','#fed3c1','#8cb9a1','#fce0a8']);
// One repeating, mipmapped material atlas supplies the same small-scale detail to both renderers.
// Coordinates cover sixteen metres. Each channel stores a different surface at the same scale.
export function createSurfaceTexture() {
  const size=128, data=new Uint8Array(size*size*4);
  function hash(x,z) {
    let n=Math.imul(x+19,374761393)+Math.imul(z+53,668265263);
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function field(x,z,count) {
    let u=x*count,v=z*count;
    const i=Math.floor(u),j=Math.floor(v);
    u-=i;v-=j;u*=u*(3-2*u);v*=v*(3-2*v);
    const a=hash(i%count,j%count),b=hash((i+1)%count,j%count);
    const c=hash(i%count,(j+1)%count),d=hash((i+1)%count,(j+1)%count);
    return a+(b-a)*u+(c-a+(a-b-c+d)*u)*v;
  }
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const u=x/size,v=z/size,j=4*(z*size+x);
    const aggregate=hash(x,z)-.5,patch=field(u,v,5)-.5,fine=field(u,v,17)-.5;
    // A few branching tar repairs, clipped to irregular stretches of each tile.
    const seam=Math.abs(v-.51-.16*Math.sin(TAU*u)-.033*Math.sin(3*TAU*u)-.018*fine);
    const repair=Math.max(0,1-seam*180)*clamp((patch+.10)*6,0,1);
    data[j]=clamp(128+aggregate*66+patch*85+fine*45-repair*108,0,255);
    const ripple=Math.sin(TAU*(v*15+u*3)+2.2*Math.sin(TAU*u)+fine*2);
    data[j+1]=clamp(128+ripple*24+patch*70+aggregate*35,0,255);
    data[j+2]=clamp(128+64*Math.sin(TAU*(u*2+v*4)+1.75*Math.sin(TAU*(u+v)))+
      30*Math.sin(TAU*(u*5-v*7)+1.5*Math.sin(TAU*u))+fine*40,0,255);
    // Gravel is independent of the three existing surface channels.
    data[j+3]=clamp(128+aggregate*126+(field(u,v,35)-.5)*97,0,255);
  }
  return {size,data};
}
export function surfaceMaterial(col,tag=0){
  if(tag===36||tag===37||tag===202)return tag;
  if(col==='#a89e84')return 5;
  if(tag===2||glazing.has(col))return 14;
  if(col==='#599989'||col==='#749990'||col==='#439da1')return 3;
  if(asphalt.has(col)||col==='#565967')return 8;
  if(col==='#efcda1'||col==='#dac09b')return 16;
  if(col==='#bcada5'||col==='#e5cdba')return 17;
  if(terrain.has(col))return 9;
  if(!tag&&glow.has(col))return 15;
  return tag;
}
// Keep short sections of both tracks so a handbrake turn follows the rear axle,
// and a boat's wake keeps spreading behind the hull after it has moved on.
export function createVehicleTrails(heightAt){
  let last=null,segments=[],time=0,packet=null;
  function update(frame){
    time=frame.time||0;
    packet=frame.ferries?.find(p=>!p.retired&&(!frame.cam||(p.x-frame.cam.x)**2+(p.z-frame.cam.z)**2<325**2));
    const v=(frame.cars||[]).find(c=>c.occupied);
    const wet=v&&(v.style==='boat'||v.style==='seaplane'&&(v.y||0)<.7);
    const strength=v&&(wet?clamp((Math.abs(v.speed||0)-2)/9,0,1):v.skid||0);
    if(!v||strength<.09){last=null;}
    else{
      const x=v.x-Math.sin(v.a)*(wet?1.7:1.35),z=v.z+Math.cos(v.a)*(wet?1.7:1.35);
      const sample={x,z,dx:Math.cos(v.a),dz:Math.sin(v.a),id:v.id,time,wet};
      const length=last?Math.hypot(x-last.x,z-last.z):0;
      if(!last||v.id!==last.id||wet!==last.wet||time<last.time||length>15)last=sample;
      else if(length>(wet?.95:.53)){
        segments.push({from:last,to:sample,wet,strength,life:wet?2.7:9.0});
        last=sample;
      }
    }
    segments=segments.filter(s=>time>=s.to.time&&time-s.to.time<s.life);
    if(segments.length>132)segments.splice(0,segments.length-132);
  }
  function visit(fn){
    packetWake(packet,fn);
    for(const s of segments){
      const age=time-s.to.time,opacity=(1-age/s.life)*s.strength*(s.wet?.66:.45);
      for(const side of [-1,1]){
        const ends=[];
        for(const p of [s.from,s.to]){
          const free=time-p.time;
          const center=side*(s.wet?.73+free*1.7:.86),half=s.wet?.10+free*.11:.082;
          for(const offset of [center-half,center+half])
            {const x=p.x+p.dx*offset,z=p.z+p.dz*offset;ends.push([x,s.wet?-.60:(heightAt?.(x,z)||0)+.080,z]);}
        }
        fn(ends[0],ends[1],ends[3],ends[2],opacity,s.wet);
      }
    }
  }
  return {update,visit};
}
// Integrate wheel travel, including reverse. Reusing the pose at the same timestamp
// keeps the shadow and color passes in agreement even when either pass is culled.
export function createWheelAnimation(){
  const vehicles=new WeakMap();
  return (v,time)=>{
    let state=vehicles.get(v);
    if(!state){
      const {half,r}=wheelFit(v.style);
      state={time,a:v.a||0,pose:[0,0,half,r+.022]};
      vehicles.set(v,state);
    }
    const dt=time-state.time;
    if(dt>0&&dt<.6){
      const speed=v.speed||0,turn=(v.a||0)-state.a;
      const rate=Math.atan2(Math.sin(turn),Math.cos(turn))/dt;
      const steer=Math.abs(speed)>1?clamp(Math.atan(rate*2.7/speed),-.5,.5):0;
      state.pose[0]=(state.pose[0]-speed*dt/(state.pose[3]-.022))%TAU;
      state.pose[1]+=(steer-state.pose[1])*Math.min(1,dt*9);
    }
    state.time=time;state.a=v.a||0;
    return state.pose;
  };
}
// Flush municipal hardware is shared by the detailed street mesh and the Canvas ground pass.
export function addStreetDetails(g,world){
  for(const r of world.roads||[]){
    if(r.roadClass==='local'&&g.roadInk)continue;
    if(!['urban','beach','port','gellhorn'].includes(r.type))continue;
    const vx=r.x2-r.x1,vz=r.z2-r.z1,length=Math.hypot(vx,vz);
    if(length<22||length>180)continue;
    const dx=vx/length,dz=vz/length,rx=-dz,rz=dx;
    const phase=Math.abs(Math.floor(r.x1*.16+r.z1*.35))%8;
    const point=(along,side,h)=>{const x=r.x1+along*dx+side*rx,z=r.z1+along*dz+side*rz;return [x,h+(world.heightAt?.(x,z)||0),z]};
    const rect=(along,side,l,w,h,c)=>g.quad(point(along-l/2,side-w/2,h),point(along-l/2,side+w/2,h),point(along+l/2,side+w/2,h),point(along+l/2,side-w/2,h),c);
    const along=length*.49+phase-4,side=r.w*.24;
    const disc=(radius,h,color)=>{
      const center=point(along,side,h);
      for(let i=0;i<12;i++){
        const a=i*TAU/12,b=(i+1)*TAU/12;
        g.tri(center,point(along+Math.sin(a)*radius,side+Math.cos(a)*radius,h),point(along+Math.sin(b)*radius,side+Math.cos(b)*radius,h),color);
      }
    };
    disc(.57,.076,'#474a50');disc(.48,.078,'#737475');
    for(let j=-2;j<=2;j++)rect(along+j*.14,side,.047,j%2===0?.54:.66,.079,'#515558');
    // Rainwater grilles sit at the gutter where they are readable at driver's-eye height.
    const curb=r.w/2-.50,drain=length*.71;
    rect(drain,curb,1.16,.42,.076,'#363e45');
    for(let k=0;k<6;k++)rect(drain-.46+k*.18,curb,.055,.40,.079,'#8b8985');
  }
}
// Build the face normal in one pass. Keep hypot and the order of the
// component differences identical for shared edges and packed lighting.
function faceNormal(a,b,c){
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
  const r=c[0]-a[0],s=c[1]-a[1],t=c[2]-a[2];
  const x=v*t-w*s,y=w*r-u*t,z=u*s-v*r,n=Math.hypot(x,y,z)||1;
  return [x/n,y/n,z/n];
}
function builder(tiled=false,scenery=false) {
  const map=new Map(),buildings=[],writer=tiled?cityWriter():null;
  let material=0,nearTile=110,oceanBatch=null;
  function triangle(a,b,c,col,tag=material,normal,cornerNormals,contact,bones,terrainInk) {
    const loX=Math.min(a[0],b[0],c[0]), hiX=Math.max(a[0],b[0],c[0]),loZ=Math.min(a[2],b[2],c[2]),hiZ=Math.max(a[2],b[2],c[2]);
    const span=Math.max(hiX-loX,hiZ-loZ);
    // Group fine street furniture separately from large terrain triangles.
    // A distant sign or drain should not pull an entire neighbourhood into
    // the shadow pass, nor should the map draw subpixel details for miles.
    const loY=Math.min(a[1],b[1],c[1]),hiY=Math.max(a[1],b[1],c[1]);
    const striped=!!col?.encode,foundry=striped&&col.local;
    const paint=tiled&&!tag&&(col==='#e8e7d9'||col==='#e4b65b'||col==='#c5aa69'||col==='#eee9cf');
    const road=striped||col==='#545767'||col==='#565967'||col==='#a89e84';
    const fine=paint||tiled&&!road&&tag!==36&&tag!==37&&span<3&&hiY-loY<3&&tag<40;
    const sand=tag===202;
    const cell=sand?24:paint?220:scenery?96:fine?80:span>1600?1600:span>180?480:road||tag===36?96:nearTile;
    const key=oceanBatch??(tiled||scenery?(sand?'bed:':foundry?'lid:':'')+cell+':'+Math.floor((loX+hiX)/(2*cell))+','+Math.floor((loZ+hiZ)/(2*cell)):'model');
    let part=map.get(key);
    if(!part){part={v:writer?writer.block():[],fine,paint,sand,foundry,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],ocean:oceanBatch!==null};map.set(key,part);}
    const min=part.min,max=part.max;
    min[0]=Math.min(min[0],loX);min[1]=Math.min(min[1],loY);min[2]=Math.min(min[2],loZ);
    max[0]=Math.max(max[0],hiX);max[1]=Math.max(max[1],hiY);max[2]=Math.max(max[2],hiZ);
    const n=normal||faceNormal(a,b,c),co=striped?null:rgb(col);
    if(tiled||scenery){
      tag=paint?27:surfaceMaterial(col,tag);
    }
    for(let corner=0;corner<3;corner++){
      const p=corner===0?a:corner===1?b:c;
      const lightNormal=cornerNormals?cornerNormals[corner]:n,k=contact?contact[corner]:1;
      const ink=striped?col.encode(p):terrainInk?terrainInk[corner]:co;
      const code=striped?ink[3]:bones?bones[corner]:tag<0&&p[4]<-32?weightedTag(p[4],tag):tag;
      if(writer)writer.vertex(part.v,p,lightNormal,ink,k,code);
      else part.v.push(p[0],p[1],p[2],lightNormal[0],lightNormal[1],lightNormal[2],ink[0]*k,ink[1]*k,ink[2]*k,code);
    }
  }
  function quad(a,b,c,d,col,tag=material){const n=faceNormal(a,b,c);triangle(a,b,c,col,tag,n);triangle(a,c,d,col,tag,n);}
  function box(x,y,z,w,h,d,col,a=0,tag=material){
    const cs=Math.cos(a),sn=Math.sin(a), p=(i,j,k)=>[x+i*w/2*cs-k*d/2*sn,y+j*h/2,z+i*w/2*sn+k*d/2*cs];
    const b0=p(-1,-1,-1),b1=p(1,-1,-1),b2=p(1,-1,1),b3=p(-1,-1,1),t0=p(-1,1,-1),t1=p(1,1,-1),t2=p(1,1,1),t3=p(-1,1,1);
    quad(b0,t0,t1,b1,col,tag);quad(b1,t1,t2,b2,col,tag);quad(b2,t2,t3,b3,col,tag);quad(b3,t3,t0,b0,col,tag);quad(t0,t3,t2,t1,col,tag);quad(b0,b1,b2,b3,col,tag);
  }
  function cyl(x,y,z,rb,rt,h,col,sides=8,tag=material){
    for(let i=0;i<sides;i++){const a=i*TAU/sides,b=(i+1)*TAU/sides;
      const p=[x+rb*Math.sin(a),y-h/2,z+rb*Math.cos(a)],q=[x+rb*Math.sin(b),y-h/2,z+rb*Math.cos(b)],r=[x+rt*Math.sin(b),y+h/2,z+rt*Math.cos(b)],s=[x+rt*Math.sin(a),y+h/2,z+rt*Math.cos(a)];
      if(rt&&rb)quad(p,q,r,s,col,tag);else if(rb)triangle(p,q,s,col,tag);else if(rt)triangle(q,r,s,col,tag);
      if(rt)triangle([x,y+h/2,z],s,r,col,tag);if(rb)triangle([x,y-h/2,z],q,p,col,tag);
    }
  }
  return {map,buildings,writer,roadInk:tiled||scenery?roadInk:null,architecture(s){buildings.push(s);},tri:triangle,terrainTri:triangle,quad,box,cyl,material(v){material=({water:3,glass:2,metal:1,light:4,default:0})[v]||0;},water(x,y,z,w,d,color='#338f9e'){
    // A state-sized world benefits from larger street chunks to keep GPU calls bounded.
    if(tiled&&Math.max(w,d)>8000)nearTile=320;
    // A single map-sized triangle crosses the near plane at a shallow angle.
    // Keep clipped vertices local so mobile depth buffers separate the shore from the sea.
    const cols=Math.ceil(w/480),rows=Math.ceil(d/480),left=x-w/2,top=z-d/2;
    for(let i=0;i<cols;i++){
      const x0=left+i*w/cols,x1=left+(i+1)*w/cols;
      for(let j=0;j<rows;j++){
        const z0=top+j*d/rows,z1=top+(j+1)*d/rows;
        // Up to 64 quads per buffer, culled together in the main view.
        oceanBatch='ocean:'+Math.floor(i/8)+','+Math.floor(j/8);
        quad([x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0],color,3);
      }
    }
    oceanBatch=null;
  }};

}

const vert=`
precision highp float;
attribute vec3 aPos,aNorm,aColor;attribute float aMat;attribute vec4 aObjectPose;
uniform mat4 uView,uSunMat;uniform mat3 uCoachTilt;uniform vec4 uModel,uAnchor;uniform float uAnimal;
uniform vec2 uBreeze,uSwim;uniform bool uStatic;uniform vec3 uOrigin;uniform float uBodyPivot;uniform mat4 uJoint[${actorJoints.length}];uniform vec3 uFlight;uniform vec2 uSlope;uniform vec4 uWheel,uMount;uniform vec4 uDoor;uniform vec4 uColumn;
varying highp vec4 vBind;varying highp vec3 vScene,vCoat;varying mediump vec3 vNorm;varying mediump float vMat;varying highp vec4 vShadow;
${portraitMap}
void main(){
 vec3 p=aPos,n=aNorm;float material=aMat;vBind=vec4(0.);
 bool seatedView=uAnchor.w< -2.5;
 vec3 local=vec3(0.);
 if(uStatic&&abs(aMat-28.)<.1){
  float air=dot(p.xz,vec2(.58,.32))+uBreeze.x;
  p.xz+=vec2(.073,.039)*sin(air)*uBreeze.y;
  p.y+=.042*sin(air*1.62+p.y)*uBreeze.y;
 }
 if(!uStatic){
  ${wheelVertex}
  if(abs(aMat-21.)<.1){
   // Rotate spokes and hands in the same tilted steering plane.
   vec2 up=uAnchor.w>0.?normalize(vec2(.142,-.225)):vec2(.934583,-.355745);
   float sn=sin(uColumn.w),cs=cos(uColumn.w);
   vec3 q=p-uColumn.xyz;
   float h=dot(q.yz,up),k=dot(n.yz,up);
   p.yz+=up*(q.x*sn+(cs-1.)*h);p.x=uColumn.x+q.x*cs-h*sn;
   n.yz+=up*(n.x*sn+(cs-1.)*k);n.x=n.x*cs-k*sn;
  }
  ${actorJointShader}
  if(aMat>19.5&&aMat<20.5){
   mat2 blade=mat2(cos(uFlight.z),sin(uFlight.z),-sin(uFlight.z),cos(uFlight.z));
   p.xy=blade*(p.xy-vec2(0.,2.16))+vec2(0.,2.16);n.xy=blade*n.xy;
  }
  if(abs(aMat-34.)<.1 || abs(aMat-39.)<.1){
   bool left=p.x<0.;float angle=left?uDoor.z:-uDoor.w;
   vec2 hinge=vec2(left?uDoor.x:-uDoor.x,uDoor.y);
   mat2 door=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
   p.xz=hinge+door*(p.xz-hinge);n.xz=door*n.xz;
  }
  // Keep seats, characters and their props in a single local space
  // through projection. World-space normals still turn into the sun.
  if(seatedView){p+=uModel.xyz;local=p;}
  if((aMat<22.5||abs(aMat-31.)<.1||(aMat>191.5&&aMat<196.5)||abs(aMat-34.)<.1||abs(aMat-38.5)<1.)&&abs(uFlight.x)+abs(uFlight.y)>.0001){
   mat2 roll=mat2(cos(uFlight.x),-sin(uFlight.x),sin(uFlight.x),cos(uFlight.x));
   mat2 pitch=mat2(cos(uFlight.y),sin(uFlight.y),-sin(uFlight.y),cos(uFlight.y));
   p.y-=uBodyPivot;p.xy=roll*p.xy;p.yz=pitch*p.yz;p.y+=uBodyPivot;n.xy=roll*n.xy;n.yz=pitch*n.yz;
  }
  if(abs(uSlope.x)+abs(uSlope.y)>.00001){
   mat2 bank=mat2(cos(uSlope.x),-sin(uSlope.x),sin(uSlope.x),cos(uSlope.x));
   mat2 rake=mat2(cos(uSlope.y),sin(uSlope.y),-sin(uSlope.y),cos(uSlope.y));
   p.xy=bank*p.xy;p.yz=rake*p.yz;n.xy=bank*n.xy;n.yz=rake*n.yz;
  }
  vec4 pose=uModel+aObjectPose;
  ${talusVertex}
  mat2 spin=mat2(cos(pose.w),sin(pose.w),-sin(pose.w),cos(pose.w));
  p.xz=spin*p.xz;n.xz=spin*n.xz;if(!seatedView)p+=pose.xyz;
  if(uAnchor.w>0.&&uAnchor.w<3.3){
   vec3 deck=vec3(0.,.326,0.);
   p=uCoachTilt*(p+deck)-deck;n=uCoachTilt*n;
  }
 }
 // uAnchor.w is zero for map vertices, negative for moving objects
 // and the car length on transit. Keep offsets small through projection
 // and interpolation. Reconstruct world space for sunlight and fog.
 if(aMat<-.5&&uDoor.x>0.)vBind=portraitUV(aPos,material,aMat,uDoor);
 vScene=p;vNorm=n;vCoat=aColor;vMat=uAnimal!=0.?uAnimal:material;
 ${inkVertex}
 ${cedarVertex}
 if(!uStatic&&aMat>191.5&&aMat<195.5)vCoat=aPos/.108+vec3(0.,0.,2.);
 if(!uStatic&&abs(aMat-197.)<.3){
   vCoat=vec3((aPos.xz+vec2(.5335,10.24))/vec2(1.067,24.18),-2.);
 }
 if(!uStatic&&abs(aMat-198.)<.3){
   vCoat=vec3((aPos.xy+vec2(6.6925,-2.356))/vec2(13.385,2.413),-2.);
 }
 if(!uStatic&&abs(aMat-35.)<.1){
   // Preserve UV precision on the two planar parts with the colour
   // interpolator. Other models leave the same varying as vertex RGB.
   vec2 uv=abs(aNorm.y)>.5?aPos.xz/vec2(19.,32.)+.5:
     (aPos.xy+vec2(8.175,-.03))/vec2(16.35,3.05);
   vCoat=vec3(uv,-1.);
 }
 vec3 relative=uAnchor.w!=0.?p+uAnchor.xyz:p-uOrigin;
 vShadow=uSunMat*vec4(uAnchor.w!=0.?relative+uOrigin:p,1.);
 gl_Position=uView*vec4(seatedView?local:relative,1.);
 ${refractSwimmer}
 // Separate layered road paint by a few depth units, independent of grade.
 if(abs(aMat-27.)<.1)gl_Position.z-=gl_Position.w*.00000048;
 // At altitude a centimetre of vertical separation can be smaller than one
 // depth value. Move the background layers back in clip space, preserving
 // actual world heights, silhouettes, the shadow map and all actor depths.
 if(uStatic&&gl_Position.w>1.){
   float bias=abs(aMat-5.)<.1?1.:0.;
   if((abs(aMat-9.)<.1||abs(aMat-16.)<.1)&&p.y<-.03)bias=2.;
   if(abs(aMat-3.)<.1&&p.y<-.5)bias=3.;
   gl_Position.z+=gl_Position.w*bias*.00000095;
 }
}`;
const depthFrag=`precision highp float;void main(){float d=gl_FragCoord.z;vec3 e=fract(d*vec3(1.,255.,65025.));e.xy-=e.yz/255.;gl_FragColor=vec4(e,1.);}`;
const lightCode=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
uniform vec4 uWeather;
vec3 horizon(){
 vec3 clear=mix(mix(vec3(.17,.208,.30),vec3(.71,.865,.93),uLight),vec3(1.,.655,.469),uDusk);
 vec3 bank=mix(vec3(.15,.19,.235),vec3(.51,.585,.61),uLight);
 return mix(clear,bank,uWeather.x*.98)+vec3(.29,.32,.34)*uWeather.w;
}
vec3 zenith(){
 vec3 clear=mix(mix(vec3(.044,.070,.131),vec3(.085,.48,.74),uLight),vec3(.22,.329,.625),uDusk);
 return mix(clear,mix(vec3(.061,.078,.108),vec3(.215,.278,.345),uLight),uWeather.x)+vec3(.24,.28,.34)*uWeather.w;
}
vec3 fogCol(vec3 ray){return horizon()+vec3(.085,.044,.014)*pow(max(0.,dot(ray,uSun)),4.)*uDusk;}`;
const shadowCode=movingShadow+`
float shadow(vec3 n,bool performer,bool ground){
 if(uShadows<.5)return 1.;vec3 q=vShadow.xyz/vShadow.w*.5+.5;
 if(q.x<.002||q.x>.998||q.y<.002||q.y>.998||q.z<.001||q.z>.999)return 1.;
 // A shadow texel spans 92/uShadowSize metres. Depth changes
 // rapidly between the four taps on faces nearly parallel to the shadow rays.
 // Match the pitch clamp used to build the atlas, including at sunset.
 vec3 shadowLight=normalize(vec3(uSun.x,max(.22,uSun.y),uSun.z));
 float incidence=abs(dot(n,shadowLight));
 float depthSlope=sqrt(max(0.,1.-incidence*incidence))/max(.02,incidence);
 float texel=1./uShadowSize;
 float bias=clamp((.11+.215*depthSlope)*texel,.000085,.004);
 // Bilinear PCF on the four visibility results. Interpolating the packed
 // RGB depths themselves would create false occluders along silhouettes.
 vec2 pixel=q.xy*uShadowSize-.5,f=fract(pixel),uv=(floor(pixel)+.5)*texel;
 vec4 taps=vec4(depthRead(uv),depthRead(uv+vec2(texel,0.)),depthRead(uv+vec2(0.,texel)),depthRead(uv+texel));
 // One sun texel spans nine centimetres at 1024. A normal-dependent
 // binary test used to cut hard bands into moving cheeks and collars.
 // Ignore the first 25 cm and ramp to full occlusion by 53 cm.
 vec4 seen;
 if(ground){
   // The illuminated normal is deliberately rounded across ridges. The
   // depth buffer contains the actual planar triangles. Reconstruct the
   // depth at each of the four sun texels using the projected plane so
   // the near edge of a steep slope never shadows its own far edge.
   vec4 reference=vec4(q.z);
   float slack=max(.55*texel,bias);
   vec2 dh=vec2(.02);
   #ifdef INK_DERIVATIVES
   vec3 plane=cross(dFdx(q)*uShadowSize,dFdy(q)*uShadowSize);
   if(abs(plane.z)>.0000001)dh=-plane.xy*(texel/plane.z);
   #else
   // Older WebGL implementations can estimate this slope from the
   // shadow map when both opposite pairs describe the same incline.
   // Exclude discontinuities, particularly around foliage and posts.
   vec2 rise=taps.yz-taps.xx,fall=taps.ww-taps.zy;
   if(length(rise-fall)<.07*texel)dh=.5*(rise+fall);
   #endif
   float reach=max(abs(dh.x),abs(dh.y));
   if(reach<.012){
     reference+=vec4(0.,dh.x,dh.y,dh.x+dh.y)-dot(dh,f);
     slack=max(.132*texel,min(.4*texel,.77*bias))+.038*reach;
   }
   seen=smoothstep(reference-1.44*slack,reference-.56*slack,taps);
 }else if(performer){
   float w=.212*texel;
   float d=q.z-w*(2.885+.07*min(1.3,depthSlope));
   seen=smoothstep(vec4(d-w),vec4(d+w),taps);
 }else seen=step(vec4(q.z-bias),taps);
 float vis=mix(mix(seen.x,seen.y,f.x),mix(seen.z,seen.w,f.x),f.y);
 vis=min(vis,movingSun(q,depthSlope,performer));
 float edge=smoothstep(0.,.055,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));return mix(1.,vis,edge);
}
float shadow(vec3 n,bool performer){return shadow(n,performer,false);}
float shadow(vec3 n){return shadow(n,false,false);}
`;
const mainFrag=`
precision highp float;
varying highp vec4 vBind;varying highp vec3 vScene,vCoat;varying mediump vec3 vNorm;varying mediump float vMat;varying highp vec4 vShadow;
${waterUniforms}
uniform vec4 uDials[2];uniform vec2 uSwim;
uniform bool uStreetShade;uniform vec4 uCourt;uniform vec2 uCourtAxis;uniform sampler2D uArtwork;vec3 vColor;
uniform vec3 uEye,uSun,uExteriorPlane;uniform vec4 uHead,uSearch[2],uBlast[2];uniform float uSignalTime;uniform float uHazards,uDispatch;uniform float uLight,uDusk,uTime,uShadowSize,uShadows,uBrake,uHeadY,uFogDensity;uniform sampler2D uDepth,uSurface,uCoast;uniform vec4 uChart;
`+lightCode+`
`+shadowCode+`
`+coachLightShader+ternShader+resinShader+alleyLighting+lampShader+portraitPaint+stoneShader+inkFragment+cedarShader+finishShader+wheelFragment+`
void main(){
 vColor=vCoat;
 if(vCoat.b<-.5)vColor=texture2D(uArtwork,vCoat.xy).rgb;
 vec3 vPos=uAnchor.w!=0.?(vScene+uAnchor.xyz)+uEye:vScene;
 #ifdef CUTAWAY
 if(dot(vec3(vPos.xz,1.),uExteriorPlane)>0.)discard;
 #endif
 vec3 n=normalize(gl_FrontFacing?vNorm:-vNorm),deltaEye=uAnchor.w!=0.?vScene+uAnchor.xyz:vPos-uEye;
 float dist=length(deltaEye);vec3 ray=deltaEye/max(.001,dist),c;
 if(abs(vMat-8.)<.1){
   if(vCoat.z>1.5)vColor=pavement(vCoat,dist);
   else if(vCoat.b>vCoat.r+.06)vColor=vec3(76.,78.,84.)/255.;
 }
 bool sidewalk=abs(vMat-17.)<.1&&vCoat.z>8.5;
 if(sidewalk)vColor=walkway(vCoat.xy,dist);
 if(vBind.z>0.&&dist<8.95)vColor=paintActor(vColor,vBind,dist);
 bool poured=vMat>191.5&&vMat<195.5;
 bool lowSlope=abs(vMat-36.)<.1&&vPos.y<8.;
 if(lowSlope)n=normalize(mix(vec3(0.,1.,0.),n,smoothstep(-.038,1.7,vPos.y)));
 vec3 geometric=n;
 ${talusLight}
 if(abs(vMat-199.)<.1)vColor=timberLight(n,dist);
 bool dock=vMat>203.5&&vMat<210.5;
 if(dock&&vMat<209.5)vColor=quayLight(n,dist);
 if(poured)vColor=shellColor(normalize(vCoat-vec3(0.,0.,2.)),dist,vMat-192.);
 bool water=vMat>2.5&&vMat<3.5;
 bool onBeach=abs(vMat-202.)<.1;
 bool bank=abs(vMat-203.)<.1;
 bool swimmingEdge=(onBeach&&vPos.y<-.197)||(bank&&vPos.y<-.456);
 vec3 wash=vec3(0.);
 if(water||swimmingEdge){
   // The shore masks carry pigment channels. Use open water's actual
   // base here as well so both surfaces meet at the same colour.
   if(swimmingEdge)vColor=vec3(67.,157.,161.)/255.;
   ${waterShader}
   wash=c;
 }
 if(!water){
   float vis=dist<95.?mix(shadow(geometric,dock||bank||(vMat<-.5&&vMat> -31.5),vMat>35.5&&vMat<37.5),1.,uWeather.x*.91):1.,diff=max(dot(n,uSun),0.)*(1.-uWeather.x*.87);
   vec3 sunColor=mix(vec3(1.0,.976,.905),vec3(1.,.785,.63),uDusk);
   vec3 ambience=mix(vec3(.66,.765,.90),vec3(.77,.68,.81),uDusk);
   float hemi=.79+.21*n.y;
   ambience=mix(ambience,vec3(.65,.722,.775),uWeather.x);
   // Broad moonlight preserves road edges and silhouettes between lamps.
   vec3 moon=vec3(.56,.66,.80)*(.74+.26*max(0.,n.y));
   vec3 bounce=vec3(.19,.118,.064)*max(0.,.45-n.y);
   vec3 skyFill=mix(moon,ambience*hemi+bounce,uLight);
   if(vMat<-.5){
     // Wrapped diffuse on skin and fabric, with a soft grazing highlight.
     float rim=pow(1.-clamp(dot(n,-ray),0.,1.),3.);
     diff=max(0.,(dot(n,uSun)+.32)/1.32)*(1.-uWeather.x*.87);
     skyFill+=vec3(.045,.029,.016)+rim*(.09+.21*uLight)*sunColor;
   }
   c=vColor*(skyFill+sunColor*diff*vis*(.12+.66*uLight))+vec3(.014,.021,.033)*(1.-uLight);
   ${strandLight}
   ${bankLight}
   ${portraitLightShader}
   if(vMat< -31.5){
     // Water-column illumination. Soft refracted bands live in tank space,
     // with a cool overhead source that stays on after sunset.
     vec2 p=(vPos.xz+vPos.y*vec2(.29,.039))*.147;
     vec2 flow=vec2(.024,-.013)*uTime;
     vec2 a=texture2D(uSurface,p+flow,.65).rg-.5;
     vec2 b=texture2D(uSurface,p*1.52-flow.yx,.65).gb-.5;
     float wave=1.-smoothstep(.012,.126,abs(a.x+b.x*.65));
     float up=clamp(.46+.54*n.y,0.,1.);
     float rim=pow(1.-clamp(dot(-ray,n),0.,1.),2.);
     float glint=pow(max(0.,dot(reflect(ray,n),vec3(.307,.931,.19))),31.);
     vec3 caustic=vec3(.109,.19,.219)*wave*up*(1.-smoothstep(10.,27.,dist));
     c=vColor*(vec3(.526,.711,.779)+up*vec3(.452,.411,.346)+caustic);
     c+=vec3(.066,.185,.232)*rim+vec3(.34,.501,.54)*glint+vec3(.006,.033,.052);
   }
   bool paint=abs(vMat-1.)<.1||abs(vMat-34.)<.1||abs(vMat-24.)<.1;
   float carFinish=paint&&uMotor.w>.5?1.-smoothstep(32.,45.,dist):0.;
   vec3 baseCoat=c;
   if(carFinish<1.&&(paint||abs(vMat-2.)<.1)){
    float fres=pow(1.-max(0.,dot(n,-ray)),3.);
    float spec=pow(max(0.,dot(reflect(ray,n),uSun)),!paint?35.:50.);
    c+=vis*spec*sunColor*(!paint?.68:.73);
    c+=fres*(!paint?.47:.12)*mix(horizon(),zenith(),max(0.,reflect(ray,n).y));
    if(!paint)c+=max(0.,reflect(ray,n).y)*vec3(.11,.15,.19);
   }
   if(paint&&carFinish<1.){
    vec3 env=reflect(ray,n);
    float band=smoothstep(-.08,.16,env.y);
    vec3 reflected=mix(vec3(.12,.10,.105),mix(horizon(),zenith(),max(0.,env.y)),band);
    float clearcoat=.115+.32*pow(1.-clamp(dot(n,-ray),0.,1.),4.);
    float strip=1.-smoothstep(.0,.16,abs(env.y-.18));
    c=mix(c,reflected,clearcoat)+(.12*band+.115*strip)*horizon();
   }
   if(carFinish>0.)c=mix(c,enamel(vColor,baseCoat,ray,n,vis,dist,sunColor,abs(vMat-24.)<.1),carFinish);
   if(vBind.z<-.5)c=wheelFinish(c,n,ray,dist,vis,sunColor);
   // Follow the exact city, lawn and shell-sand runs on the two
   // end rows. Both sides of the join then use the same lighting.
   float coverMat=vMat,blendLand=0.,fieldBias=0.;
   if(dist<130.&&(abs(vMat-9.)<.1||abs(vMat-36.)<.1)){
     vec2 stride=uTread.xz+dist*uSweep.xz;
     float width=max(.0007,dist*uTread.w);
     fieldBias=min(3.64,.47*log2(1.+dot(stride,stride)/(width*width)));
   }
   vec3 beach=c,reliefInk=vColor;
   // Match both pigment and the scale of the grass texture where
   // the survey descends into the coastal plain. Keep the original
   // scree and exposure channels for the stone pass below.
   if(lowSlope||(abs(vMat-9.)<.1&&abs(vColor.r-100./255.)<.001&&abs(vColor.g-125./255.)<.001)){
     coverMat=9.;
     vColor=vec3(113.,136.,101.)/255.;
     c=vColor*(skyFill+sunColor*diff*vis*(.12+.66*uLight))+vec3(.014,.021,.033)*(1.-uLight);
   }
   if(onBeach){
     float toEnd=min(vPos.z+116.,792.-vPos.z);
     blendLand=(1.-smoothstep(.32,17.,toEnd))*smoothstep(-.235,-.061,vPos.y);
     if(blendLand>0.){
       vec3 cuts=vPos.z<0.?vec3(119.952,202.349,275.812):vec3(86.768,111.566,212.348);
       float coord=vPos.x-5600.;
       bool shell=coord>=cuts.y&&coord<cuts.z;
       coverMat=shell?16.:9.;
       vColor=(shell?vec3(239.,205.,161.):coord<cuts.x?vec3(155.,167.,132.):vec3(113.,136.,101.))/255.;
       c=vColor*(skyFill+sunColor*diff*vis*(.12+.66*uLight))+vec3(.014,.021,.033)*(1.-uLight);
     }
   }
   if((coverMat>7.5&&coverMat<9.5)||(coverMat>15.5&&coverMat<17.5)){
    vec2 uv=vPos.xz*.0625;
    vec3 sampleA=texture2D(uSurface,uv,.45+fieldBias).rgb;
    float close=1.-smoothstep(45.,130.,dist);
    float textureVal=sampleA.r-.5;
    if(uChart.x>0.&&coverMat>8.5&&coverMat<16.5){
      // Stable metre-scale patches, plus coastal scrub seen from aircraft.
      vec3 cover=texture2D(uSurface,vPos.xz*.00241,.7).rgb-.5;
      if(dist>215.){
        vec2 uv=mat2(.802,.594,-.594,.802)*vPos.xz*.000139;
        vec3 drainage=texture2D(uSurface,uv,.42).rgb-.5;
        vec2 brush=vPos.xz*.00076+drainage.rg*.61;
        vec3 patch=texture2D(uSurface,brush,.74).rgb-.5;
        cover=mix(cover,.48*drainage+.59*patch,smoothstep(215.,1090.,dist));
      }
      float shore=texture2D(uCoast,vPos.xz*uChart.xy+uChart.zw).r;
      float distanceFade=smoothstep(70.,290.,dist);
      if(coverMat<9.5){
        float edge=smoothstep(.425,.515,shore+cover.g*.03);
        float grove=smoothstep(-.085,.12,cover.r+.58*cover.g);
        vec3 vegetation=mix(vec3(.66,.83,.74),vec3(1.03,1.08,.91),grove);
        vegetation=mix(vegetation,vec3(1.25,1.09,.89),edge*.6);
        c*=mix(vec3(1.),vegetation,.36+.59*distanceFade);
        // The old reserve overlays were surveyed in rectangular cells.
        // Blend forest, marsh and grassy margins into one canopy at height.
        float canopy=distanceFade*smoothstep(75.,365.,uEye.y);
        if(canopy>.001){
          vec3 wetland=vec3(.357,.519,.318)*(1.+.38*grove+.25*edge);
          vec3 coverLight=skyFill+sunColor*diff*vis*(.12+.66*uLight);
          float forest=1.-smoothstep(.41,.61,vColor.r);
          c=mix(c,wetland*coverLight,canopy*forest*.92);
        }
        c*=1.+cover.r*.32+cover.b*.14;
      }else{
        float damp=smoothstep(.456,.515,shore+cover.r*.021);
        c*=1.+.12*cover.r-.28*damp;
      }
    }
    if(coverMat>15.5&&coverMat<16.5)textureVal=(sampleA.g-.5)*.82;
    if(coverMat>8.5&&coverMat<9.5)textureVal=(sampleA.g-.5)*.50+(sampleA.r-.5)*.40;
    if(coverMat>16.5&&!sidewalk){
      vec2 slab=abs(fract(vPos.xz/2.7+.5)-.5)*2.7;
      float seam=(1.-smoothstep(.012,.047,min(slab.x,slab.y)))*(1.-smoothstep(8.,34.,dist));
      textureVal=textureVal*.24-seam*.46;
    }
    c*=1.+textureVal*(coverMat<8.5?.40:.42)*close;
    if(coverMat<8.5){
      // The atlas already contains tar seams. Sample at two mip-filtered
      // scales rather than evaluating high-frequency noise per road pixel.
      float grain=texture2D(uSurface,vPos.xz*.22,.85).r;
      float facing=smoothstep(.12,.58,abs(ray.y));
      c*=1.+(grain-.5)*.29*close*facing;
      // Filter the fine aggregate before it shrinks below a pixel.
      if(dist<21.){
        float focus=streetFilter(dist);
        float gravel=texture2D(uSurface,vPos.xz*1.551,.21+focus).a-.5;
        float trace=texture2D(uSurface,vPos.xz*.593,.13+focus).a-.5;
        c*=1.+(gravel*.62+trace*.25)*(1.-smoothstep(4.,21.,dist))*facing/(1.+1.166*focus);
      }
    }
    if(coverMat<8.5){
      float sheen=pow(1.-max(0.,dot(n,-ray)),5.)*.072;
      c=mix(c,horizon(),sheen*vis);
      if(uWeather.z>.01){
        vec2 p=vPos.xz;
        float patch=texture2D(uSurface,p*vec2(.018,.032)).g;
        float bed=smoothstep(.36,.63,patch*.78+sampleA.b*.22);
        float film=uWeather.z*(.24+.76*bed);
        float grazing=pow(1.-max(0.,dot(n,-ray)),2.);
        vec3 reflection=mix(horizon(),zenith(),max(0.,reflect(ray,n).y));
        c=mix(c*(1.-uWeather.z*.30),reflection,film*(.075+.53*grazing));
        float ripple=texture2D(uSurface,p*vec2(.17,.28)+vec2(uTime*.018,0.)).b;
        c+=film*(ripple-.5)*.09*close;
      }
    }
   }
   if(onBeach)c=mix(beach,c,blendLand);
   if(abs(vMat-8.)<.1&&vCoat.z>6.5&&dist<41.)
     c=ironwork(c,vCoat.xy,n,-ray,skyFill,sunColor*vis*(.12+.66*uLight)*(1.-.87*uWeather.x),dist);
   vec3 lawn=c;
   if(lowSlope)vColor=reliefInk;
   if(abs(vMat-5.)<.1){
     vec3 aggregate=texture2D(uSurface,vPos.xz*.141,.98).rgb-.5;
     float dust=texture2D(uSurface,vPos.xz*.019,.50).g-.5;
     float close=1.-smoothstep(16.,65.,dist);
     c*=vec3(.736,.743,.752)*(1.+dust*.42+close*(aggregate.r*.44+aggregate.g*.31));
     c*=1.-.25*uWeather.z;
   }
   if(vMat>35.5&&vMat<37.5){
    ${stoneLight}{
    // The same world-space grain runs across triangle and scenery tile edges.
    vec2 ground=vPos.xz+vPos.y*vec2(.31,-.16);
    // Keep fast lateral motion from stepping a full noise texel
    // between frames in a car. Footpaths retain their closer detail.
    vec3 fine=texture2D(uSurface,ground*(vMat<36.5?.153:.302),.79+fieldBias).rgb;
    vec3 patch;
    float nearGround=1.-smoothstep(24.,115.,dist);
    float grit=(fine.r-.5)*.395+(fine.g-.5)*.203;
    if(vMat<36.5){
      // Use elevation and slope at the fragment rather than colouring a
      // whole survey cell. Both texture scales share world coordinates
      // across a road bank, mountain patch and the coarse foothill mesh.
      // The green and blue channels also carry beach ripples and
      // waves. Use the non-directional grain for broad patches of
      // grass and rotate the detail so the two repeats never align.
      vec4 wideNoise=texture2D(uSurface,vPos.xz*.00238,1.45);
      vec3 wide=wideNoise.rgb;
      wide.r-=.36*(wideNoise.a-.5);
      vec2 slopeUV=mat2(.775,.632,-.632,.775)*ground*.0088;
      vec4 tuft=texture2D(uSurface,slopeUV,1.18);
      patch=tuft.rgb;patch.r-=.41*(tuft.a-.5);
      if(dist>218.){
        vec2 uv=mat2(.64,.768,-.768,.64)*vPos.xz*.000172;
        vec3 ground=texture2D(uSurface,uv,.38).rgb-.5;
        vec3 under=texture2D(uSurface,vPos.xz*.000935+ground.rg*.46,.65).rgb-.5;
        float farHill=smoothstep(218.,1180.,dist);
        wide=mix(wide,.5+ground*.57+under*.58,farHill);
        patch=mix(patch,vec3(.5)+under*.59-ground*.28,farHill);
      }
      float slope=1.-clamp(n.y,0.,1.);
      float wind=dot(n.xz,vec2(.47,-.69));
      float zone=vPos.y+37.*(wide.g-.5)+12.*(patch.r-.5);
      float grass=smoothstep(.315,.687,.57*wide.r+.43*patch.r+.217*wind);
      vec3 meadow=mix(vec3(.280,.401,.237),vec3(.505,.499,.296),grass);
      meadow*=1.-.13*smoothstep(65.,270.,zone);
      float rock=max(smoothstep(.06,.32,slope+.11*(patch.g-.5)),smoothstep(316.,540.,zone));
      float bedding=sin(vPos.y*.67+patch.g*5.+dot(vPos.xz,vec2(.102,-.058)));
      float mineral=smoothstep(.58,.94,bedding)*(.106+.18*fine.r);
      float seam=nearGround*(mineral-.06);
      vec3 stone=mix(vec3(.404,.397,.365),vec3(.696,.644,.518),clamp(wide.r+.34*wind+seam,0.,1.));
      vec3 pigment=mix(meadow,stone,rock);
      pigment*=1.+(patch.r-.5)*.315+(wide.r-.5)*.18+nearGround*(grit+seam*rock);
      c=pigment*(skyFill+sunColor*diff*vis*(.12+.66*uLight))+vec3(.014,.021,.033)*(1.-uLight);
    }else{
      patch=texture2D(uSurface,ground*.012).rgb;
      c*=1.+(patch.r-.5)*.28+grit*nearGround;
    }
    }
   }
   if(lowSlope){
     vec4 border=texture2D(uSurface,vPos.xz*.0046,1.52);
     float level=clamp(.745+1.26*(border.r-.5)-.53*(border.a-.5),.34,1.);
     c=mix(lawn,c,smoothstep(0.,8.*level,vPos.y+.038));
   }
   if(abs(vMat-32.)<.1&&dist<180.){
     vec2 q=vPos.xz*.667;
     float nearTile=1.-smoothstep(14.,65.,dist/max(.17,abs(ray.y)));
     vec2 edge=abs(fract(q+.5)-.5);
     float joint=1.-smoothstep(.005,.022,min(edge.x,edge.y));
     vec3 grit=texture2D(uSurface,vPos.xz*.38,.69).rgb-.5;
     c*=1.+nearTile*(grit.r*.27+grit.g*.15-joint*.26)+.056*(hash(floor(q))-.5)*(1.-smoothstep(44.,138.,dist));
     c*=1.-.19*uWeather.z;
   }
   if(vCoat.b<-.5&&vCoat.b> -1.5&&n.y>.95){
     // Broom-finished paint and aggregate. Screen derivatives select
     // mip levels. Both frequencies fade before a grazing view aliases.
     vec2 q=vPos.xz;
     float d=dist/max(.19,abs(ray.y));
     float micro=texture2D(uSurface,q*.598,.7).r-.5;
     float mottling=texture2D(uSurface,q*.089,.67).g-.5;
     c*=.86+.18*micro*(1.-smoothstep(4.,27.,d))+.109*mottling*(1.-smoothstep(20.,89.,d));
     c*=1.-.183*uWeather.z;
     c+=vec3(.19,.20,.22)*pow(max(0.,dot(reflect(ray,n),uSun)),13.)*uWeather.z*vis;
   }
   if(abs(vMat-27.)<.1){
     // A 15 cm stripe falls below a pixel at street level. Fade it to
     // the pavement before the far paint blocks leave the draw list.
     vec3 road=vec3(.329,.341,.404)*(skyFill+sunColor*diff*vis*(.12+.66*uLight));
     c=mix(c,road,smoothstep(135.,385.,dist));
   }
   if(abs(vMat-28.)<.1){
    float through=max(0.,dot(-n,uSun))*uLight;
    c+=vec3(.115,.165,.035)*through;
   }
   if(vMat>13.5&&vMat<14.5){
    vec3 refl=reflect(ray,n);
    // Window IDs must not flip when the camera crosses a two-sided pane.
    vec2 axisDir=normalize(vec2(vNorm.z,-vNorm.x)+vec2(.00001,0.));
    float axis=dot(vPos.xz,axisDir);
    vec2 cell=vec2(floor(axis/1.9),floor(vPos.y/3.3));
    float k=hash(cell),lit=mix(step(.70,k),.30,smoothstep(160.,480.,dist))*(1.-uLight*.88);
    float warm=mix(hash(cell+14.7),.5,smoothstep(160.,480.,dist));
    vec3 reflCol=mix(horizon(),zenith(),clamp(refl.y+.21,0.,1.));
    float viewAngle=clamp(dot(-ray,n),0.,1.);
    float blinds=smoothstep(.48,.58,fract(vPos.y/3.3)-.36*k);
    c=mix(c*.82,reflCol,.19+.36*pow(1.-viewAngle,3.))+k*.025;
    c*=1.-blinds*.115*(1.-smoothstep(80.,155.,dist));
    c=mix(c,mix(vec3(.74,.53,.34),vec3(1.,.86,.56),warm),lit*.82);
    vec2 panel=abs(fract(vec2(axis/1.9,vPos.y/3.3))-.5);
    float pane=.53+.47*(1.-smoothstep(.463,.494,max(panel.x,panel.y)));
    c+=.047*sin(axis*.69+vPos.y*.17)*clamp(refl.y+.35,0.,.68);
    c*=mix(1.,pane,1.-smoothstep(30.,90.,dist));
   }
   if(vMat>14.5&&vMat<15.5)c=mix(c,vColor*1.17,.38+.53*(1.-uLight));
   // Only static architecture receives the wall texture. On trim and
   // instruments the world-space pattern would slide as the car moved.
   if(uAnchor.w==0.&&abs(vMat)<.5&&abs(n.y)<.18&&dist<100.){
     vec2 wall=vec2(dot(vPos.xz,vec2(n.z,-n.x)),vPos.y);
     float stucco=texture2D(uSurface,wall*.22).r;
     c*=(1.+(stucco-.5)*.21*(1.-smoothstep(12.,70.,dist)));
   }
   if(vMat>18.5&&vMat<19.5)c=mix(vColor*.76,vColor*1.53,.32+.68*uBrake)+vec3(.18,.013,.005)*(1.-uLight+.5*uDusk);
   ${streetFalloff}
   if(uHead.w>.01&&dist<100.){
    vec2 d=vPos.xz-uHead.xy,dir=vec2(sin(uHead.z),-cos(uHead.z));
    float ahead=dot(d,dir),side=abs(dot(d,vec2(-dir.y,dir.x)));
    float cone=(1.-smoothstep(.85+ahead*.11,1.8+ahead*.29,side))*smoothstep(1.2,2.5,ahead)*(1.-smoothstep(13.,49.,ahead));
    c+=vColor*vec3(.72,.66,.52)*cone*uHead.w*(1.-smoothstep(1.1,3.3,vPos.y-uHeadY));
   }
   if(uDistrict.z>0.&&dist<158.&&vMat> -31.5){
     float film=0.;
     if(uWeather.z>.01&&n.y>.7&&(abs(vMat-8.)<.1||abs(vMat-27.)<.1||abs(vMat-32.)<.1)){
       float patch=texture2D(uSurface,vPos.xz*vec2(.018,.032)).g;
       float textureMask=texture2D(uSurface,vPos.xz*.19,.63).r;
       film=uWeather.z*(.32+.68*smoothstep(.30,.66,patch))*(.45+textureMask);
     }
     c+=localLights(vPos,n,ray,vColor,dist,film,paint||abs(vMat-2.)<.1?1.:0.);
   }
   if(uCourt.w>.001&&dist<144.){
     vec3 p=vPos-uCourt.xyz;
     vec2 loc=abs(vec2(dot(p.xz,uCourtAxis),dot(p.xz,vec2(-uCourtAxis.y,uCourtAxis.x))));
     float edge=(1.-smoothstep(9.4,13.6,loc.x))*(1.-smoothstep(16.,19.1,loc.y));
     edge*=smoothstep(-.12,.08,p.y)*(1.-smoothstep(4.15,7.15,p.y));
     vec2 beam=loc-vec2(5.,9.);
     float light=uCourt.w*edge*(.66+.31*max(0.,1.-dot(beam,beam)/108.));
     float fill=.73+.27*max(0.,n.y);
     c+=vec3(1.,.959,.906)*(.039+.41*vColor)*light*fill;
   }
   if(uSearch[0].w>0.||uSearch[1].w>0.)for(int i=0;i<2;i++){
     vec3 d=vPos-uSearch[i].xyz;float radius=uSearch[i].w;
     if(radius>0.&&abs(d.y)<3.5){
       float beam=max(0.,1.-dot(d.xz,d.xz)/(radius*radius));
       c+=(.14+vColor*.68)*vec3(.94,.97,1.)*beam*beam*(1.-smoothstep(2.,3.5,abs(d.y)));
     }
   }
   if(vMat>28.5&&vMat<29.5)c=mix(c,vec3(1.,.92,.73),max(1.-uLight,uWeather.y*.71));
   if(vMat>29.5&&vMat<30.5)c=mix(c,vColor*.84,.78*(1.-uLight));
   if(vMat>30.5&&vMat<31.5)c=mix(vColor*.53,vec3(1.,.68,.16),uHazards);
   if(vMat>39.5&&vMat<171.5){
     float tag=floor(vMat+.5)-40.,phase=floor(tag/3.),lamp=mod(tag,3.);
     `+signalShader+`
     c=abs(activeLamp-lamp)<.3?min(vec3(1.),vColor*1.25+.02):vec3(.065,.073,.073)+vColor*.08;
   }
   if(vMat>3.5&&vMat<4.5){c=mix(c,vColor*1.18,.76);}
   if(vMat>5.5&&vMat<6.5){c=mix(vColor*.22,vColor*1.65,uDispatch*step(.52,fract(uTime*2.85)));}
   if(vMat>6.5&&vMat<7.5){c=mix(vColor*.22,vColor*1.65,uDispatch*step(fract(uTime*2.85),.52));}
 }
 if(uAlley.w>.5&&dist<74.)c=leagueLight(c,vColor,deltaEye,n,ray,vMat,dist);
 if(poured)c=lacquer(c,n,ray,dist);
 if(abs(vMat-196.)<.3)c=mix(c,lacquer(c,n,ray,dist),.53);
 if(uDials[0].w>0.&&uAnchor.w<0.&&dist<1.6&&vMat<21.5){
   // Light from the recessed gauges and console wraps around the fingers
   // and spokes. Work from the eye, independently of the map position.
   vec3 glow=vec3(0.);
   for(int i=0;i<2;i++){
     vec3 toDial=uDials[i].xyz-deltaEye;
     float r2=dot(toDial,toDial);
     float wrap=.44+.56*max(0.,dot(n,toDial)*inversesqrt(r2+.0025));
     float spread=1.-smoothstep(.012,.315,r2);
     vec3 tint=i==0?vec3(.72,.87,1.):vec3(.48,.96,1.);
     glow+=tint*(spread*wrap*uDials[i].w);
   }
   float wheel=abs(vMat-21.)<.1?1.:0.;
   c+=glow*(.074+.265*vColor+.023*wheel)*(.25+.75*(1.-uLight));
 }
 if(uAnchor.w>0.&&vMat<37.5)c=carriageLight(c,n,ray,dist);
 if(uAnchor.w< -1.5)c=saloon(c,n,ray,dist);
 float fog=(1.-exp(-dist*uFogDensity*(1.+.56*uDusk)))*.91;
 float haze=(1.-exp(-dist*.004))*(.09+.24*uDusk)*(1.-uWeather.x);
 fog+=haze*(1.-fog);
 if(uBlast[0].w>0.||uBlast[1].w>0.)for(int i=0;i<2;i++){
   vec3 delta=uBlast[i].xyz-vPos;float reach=max(.001,uBlast[i].w*7.);
   float fall=max(0.,1.-length(delta)/reach);
   c+=vec3(1.,.43,.10)*fall*fall*min(1.8,uBlast[i].w)*(.25+.75*max(0.,dot(n,normalize(delta))))*(.4+vColor*.6);
 }
 c+=uWeather.w*vec3(.17,.195,.22)*(.42+.58*max(0.,n.y));
 c=mix(c,fogCol(ray),fog);
 float alpha=1.;
 if(vMat>24.5&&vMat<25.9){c=vec3(.105,.116,.134);alpha=fract(vMat);}
 if(vMat>25.9&&vMat<26.8){
   // Fade both sides of a wake and advect foam across the strip. Keep
   // opacity separate from the material number on mediump hardware.
   vec2 wind=vec2(.094,-.071)*uTime*uWater.z;
   float foam=texture2D(uWaves,vPos.xz*.187+wind,.38).b-.5;
   float bubbles=texture2D(uWaves,vPos.zx*.546-wind.yx,.58).r-.5;
   float edge=abs(2.*vColor.r-1.);
   alpha=vColor.g*(1.-smoothstep(.17,.98,edge+.53*foam+.41*bubbles));
   alpha*=.38+.62*smoothstep(-.28,.136,foam+bubbles);
   c=mix(vec3(.24,.442,.516),vec3(.788,.96,.935),uLight)*(.98+.22*foam);
 }
 if(vMat>37.5&&vMat<39.5){float edge=1.-abs(dot(n,ray));vec3 env=reflect(ray,n);
   c=mix(vColor*.55,mix(horizon(),zenith(),max(0.,env.y)),.28+.53*smoothstep(-.14,.16,env.y));
   alpha=.31+.43*edge*edge;
   if(uMotor.w>.5&&dist<45.){
     float amount=1.-smoothstep(32.,45.,dist);
     vec3 reflection=cityMirror(env,vScene-uMotor.xyz,dist,-.25);
     float cabin=float(uMotor.w>1.5&&length(vScene)<3.1);
     vec3 glass=vColor*vec3(.19,.258,.293);
     c=mix(c,mix(glass,reflection,.559+.341*edge),amount);
     alpha=mix(alpha,mix(.382+.458*edge*edge,.098+.135*edge*edge,cabin),amount);
   }
 }
 ${wetSwimmer}
 // Long before the blue channel clips, noon light can push the red
 // channel of a cheek through white. Compress the full colour together
 // first. Keep neutral highlights on eyes, lenses, buckles and pins.
 if(vMat<-.5&&vMat> -29.5&&dist<38.){
   float peak=max(c.r,max(c.g,c.b));
   float high=max(peak-.706,0.);
   float recovery=.758*high*high/((.528+high)*max(peak,.706));
   c*=1.-recovery*(1.-smoothstep(10.,38.,dist));
 }
 // A soft highlight shoulder retains detail on sunlit sidewalks and shirts.
 vec3 excess=max(c-.79,0.);
 c=min(c,vec3(.79))+excess/(1.+excess*4.4);
 gl_FragColor=vec4(c,alpha);
}`;
const skyVert=`attribute vec2 aScreen;varying vec2 vScreen;void main(){vScreen=aScreen;gl_Position=vec4(aScreen,1.,1.);}`;
const skyFrag=`
precision highp float;varying vec2 vScreen;
uniform vec3 uForward,uRight,uUp,uSun;uniform vec2 uLens;uniform float uTime,uLight,uDusk;
`+lightCode+`
void main(){
 vec3 ray=normalize(uForward+uRight*vScreen.x*uLens.x+uUp*vScreen.y*uLens.y);
 float h=clamp(ray.y,0.,1.),sunDot=clamp(dot(ray,uSun),-1.,1.);
 vec3 c=mix(horizon(),zenith(),pow(h,.54));
 c+=vec3(.22,.095,.044)*pow(max(sunDot,0.),5.)*(.12+uDusk);
 if(ray.y>-.045){
  vec2 p=ray.xz/(max(0.,ray.y)*.79+.105)*1.50+vec2(.65+uTime*.002,2.48);
  float vol=.54*noise(p)+.27*noise(p*2.13)+.13*noise(p*4.36)+.06*noise(p*8.43);
  float clouds=smoothstep(.47,.71,vol)*smoothstep(-.018,.084,h)*(1.-smoothstep(.66,1.,h))*.79;
  vec3 cc=mix(mix(vec3(.095,.14,.22),vec3(.96,.957,.934),uLight),mix(vec3(.80,.58,.63),vec3(1.,.84,.72),smoothstep(.49,.64,vol)),uDusk);
  float rim=smoothstep(.48,.58,vol)*(1.-smoothstep(.58,.73,vol));
  cc+=vec3(.21,.124,.064)*rim*uDusk;
  cc-=vec3(.16,.124,.061)*smoothstep(.63,.91,vol);
  c=mix(c,cc,clouds);
  float nearSun=1.-sunDot;
  float glow=exp(-nearSun*160.)*(.22+.28*uDusk);
  c+=vec3(1.,.63,.34)*glow*(1.-clouds*.72)*uLight;
  float sunDisc=1.-smoothstep(.00022,.00034,nearSun);
  c=mix(c,vec3(1.,.952,.777),sunDisc*(1.-clouds*.75)*smoothstep(.05,.35,uLight));
  vec2 st=vec2(atan(ray.x,ray.z),asin(ray.y))*320.;float star=step(.993,hash(floor(st)))*(1.-smoothstep(.08,.48,length(fract(st)-.5)));
  c+=star*(1.-uLight)*smoothstep(.0,.2,h)*.56;
  float moon=1.-smoothstep(.0001,.00021,1.-dot(ray,normalize(vec3(.35,.45,.66))));
  c+=moon*(1.-uLight)*vec3(.79,.85,.91);
 }
 if(uWeather.x>.005&&ray.y>-.06){
    // Two decks of scud move over a lower rain curtain. The horizon retains
    // a narrow lit band even when the sun and its disc disappear behind the bank.
    vec2 q=ray.xz/(max(0.,ray.y)*.72+.13)*1.46+vec2(.41+uTime*.009,2.47+uTime*.002);
    float layer=.54*noise(q)+.27*noise(q*2.14)+.13*noise(q*4.38)+.06*noise(q*8.64);
    vec2 lower=q*1.63+vec2(-uTime*.011,-.83);
    float scud=noise(lower)*.64+noise(lower*2.36)*.36;
    float altitude=smoothstep(-.025,.225,ray.y);
    vec3 bottom=mix(vec3(.028,.047,.068),vec3(.168,.219,.267),uLight);
    vec3 top=mix(vec3(.132,.168,.207),vec3(.626,.672,.678),uLight);
    vec3 deck=mix(bottom,top,smoothstep(.24,.72,layer));
    deck=mix(deck,bottom,smoothstep(.48,.76,scud)*.55);
    float gap=smoothstep(.53,.83,layer)*smoothstep(.38,.79,sunDot);
    deck+=vec3(.12,.115,.085)*gap*uLight;
    deck+=vec3(.45,.48,.52)*uWeather.w*(.4+.6*layer);
    c=mix(c,mix(horizon(),deck,altitude),uWeather.x*.99);
 }
 gl_FragColor=vec4(c,1.);
}`;

// Low-poly struts are shared by float rigging, undercarriage and delivery parachutes.
const weatherVert=`
attribute vec3 aPosition;attribute vec2 aUv;attribute vec4 aTint;attribute float aKind;
uniform mat4 uView;varying lowp vec4 vTint;varying mediump vec2 vUv;varying mediump float vKind;
void main(){vUv=aUv;vTint=aTint;vKind=aKind;gl_Position=uView*vec4(aPosition,1.);}
`;
const weatherFrag=`
precision mediump float;uniform sampler2D uArtwork;varying lowp vec4 vTint;varying mediump vec2 vUv;varying mediump float vKind;
void main(){
 float edge=max(0.,1.-dot(vUv,vUv));
 float alpha=vKind>1.5?edge*edge:vKind>.5?edge:sqrt(edge)*(.72-.25*vUv.y);
 vec3 color=vTint.rgb;
 if(vKind< -5.5){
   // One continuous patch under the chassis and the four tyres.
   // The projected axle centres are identical across the three tracks.
   vec2 p=abs(vUv);
   vec2 w=(p-vec2(.6,(vUv.y<0.?.59:.58)*.75))*vec2(4.56,7.3);
   float tyre=1.-smoothstep(.0625,1.,dot(w,w));
   vec2 d=max(p-vec2(.407,.47),0.)*vec2(1.72,1.91);
   float body=1.-smoothstep(.058,.97,length(d));
   alpha=.785*body+tyre*(1.-.785*body);
 }else if(vKind< -3.5){
   ${foamPatch}
 }else if(vKind< -2.5){
   vec2 q=abs(vUv);
   float edgeDist=max(q.x,q.y)+.125*min(q.x,q.y);
   alpha=1.-smoothstep(.36,1.,edgeDist);
 }else if(vKind< -1.5){
   float u=.5+.5*vUv.x;
   float r=vUv.y/(.106+.894*u);
   alpha=exp(-3.91*r*r)*(1.-u)*(1.-u)*smoothstep(.0,.018,u);
 }else if(vKind<-.5){
   // A narrow, broken crest surrounds a swimmer at the waterline.
   float radius=length(vUv)+.026*sin(vUv.x*19.+vUv.y*13.);
   alpha=(1.-smoothstep(.01,.08,abs(radius-.82)))*(.64+.36*sin(vUv.x*31.-vUv.y*19.));
 }else if(vKind>2.5){
   float r=length(vUv),curl=sin(vUv.x*13.+sin(vUv.y*9.))*sin(vUv.y*11.-vUv.x*3.);
   alpha=1.-smoothstep(.48,.98,r+curl*.075);
   float core=1.-smoothstep(.08,.83,r+curl*.12);
   color=mix(vec3(.88,.12,.008),vTint.rgb,core);
 }
 gl_FragColor=vec4(color,vTint.a*alpha);
}`;

function strut(g,a,b,r,col,tag=0,segments=5){
  const line=unit(sub(b,a)),side=unit(cross(line,Math.abs(line[1])>.85?[1,0,0]:[0,1,0])),other=cross(line,side);
  const at=(p,t)=>p.map((v,i)=>v+r*(side[i]*Math.cos(t)+other[i]*Math.sin(t)));
  for(let i=0;i<segments;i++){
    const u=TAU*i/segments,v=TAU*(i+1)/segments;
    g.quad(at(a,u),at(b,u),at(b,v),at(a,v),col,tag);
  }
}
function makePackage(falling){
  const g=builder();
  g.box(0,.34,0,1.26,.67,.94,'#9b6a47');
  g.box(0,.685,0,1.28,.075,.97,'#c79c67');
  for(const s of [-1,1]){g.box(s*.39,.353,0,.095,.722,.966,'#ebbf71');g.box(0,.20,s*.489,1.17,.063,.038,'#745740');}
  g.box(0,.725,0,.32,.016,.23,'#f4dfaf');
  if(falling){
    const colors=['#f0d4a6','#d76e58'],rim=[];
    for(let i=0;i<10;i++){const a=i*TAU/10;rim.push([Math.cos(a)*1.75,3.28,Math.sin(a)*1.49]);}
    for(let i=0;i<10;i++){
      const j=(i+1)%10,a=rim[i],b=rim[j],mid=p=>[p[0]*.74,3.91,p[2]*.74],col=colors[i%2];
      g.quad(a,b,mid(b),mid(a),col);g.tri(mid(a),mid(b),[0,4.18,0],col);
      if(i%2===0)strut(g,[Math.sign(a[0])*.46,.70,Math.sign(a[2])*.32],a,.018,'#ddcfb4',0,3);
    }
  }
  return g;
}

// Each end lamp fails as a unit, including the beam it casts. Broad frontal
// or rear hits reach both sockets; side damage only reaches the nearer lamp.
export function lampBroken(crush,x,z){
  if(!crush)return false;
  const zone=z<0?0:1;
  const sampleX=Math.abs(x)>.25?Math.sign(x)*.78:0;
  const end=panelDepth(crush,zone,sampleX),corner=Math.abs(x)>.25?panelDepth(crush,x<0?2:3,z<0?-.92:.92)*.53:0;
  const threshold=(x<0)===(z<0)?.26:.48;
  return Math.max(end,corner)>threshold;
}

function damageVehicleMesh(mesh,style,crush){
  const raw=mesh.map.values().next().value.v;
  const tall=style==='suv'||style==='van',sport=style==='sport'||style==='coupe';
  const half=tall?2.47:sport?2.31:2.365,w=tall?1.07:sport?1.06:1;
  const belt=sport?.85:tall?1.02:.95,roof=sport?1.40:style==='van'?2.04:tall?1.85:1.56;
  const front=tall?-1.38:-1.13,frontRoof=sport?-.40:tall?-.81:-.54;
  const rear=tall?1.96:sport?1.46:1.45,rearRoof=style==='van'?1.8:tall?1.52:sport?.46:.76;
  const roofW=w*(tall?.79:.69),lowW=w*.86;
  const surfaceFaces=[[],[],[],[]],scrapeFaces=[[],[],[],[]],deckFaces=[[],[]];
  const lengthDamage=(x,z)=>Math.max(panelDepth(crush,z<0?0:1,x)*ease(.69,half*.90,Math.abs(z)),
    panelDepth(crush,x<0?2:3,z/1.8)*ease(.46,w,Math.abs(x))*(1-.45*ease(.75,half,Math.abs(z))));

  for(let i=0;i<raw.length;i+=30){
    let mat=raw[i+9];
    if(mat===23||mat===24||mat===UPRIGHT||mat===RIGID_LOAD)continue;
    const x=(raw[i]+raw[i+10]+raw[i+20])/3,z=(raw[i+2]+raw[i+12]+raw[i+22])/3;
    const y=(raw[i+1]+raw[i+11]+raw[i+21])/3;
    const nx=Math.abs(raw[i+3]),nz=Math.abs(raw[i+5]);
    let panel=null,zoneIndex=-1;
    if(mat===2||glassMaterial(mat)){
      if(nx>.66&&Math.abs(x)<w*.9)zoneIndex=x<0?2:3;
      else if(nz>.12&&Math.abs(z)>.50&&Math.abs(x)<w*.84)zoneIndex=z<0?0:1;
      if(zoneIndex>=0)panel=surfaceFaces[zoneIndex];
    }else if(mat===1&&nx>.76&&Math.abs(x)>.84*w&&y>.4&&y<belt&&Math.abs(z)<1.2){
      zoneIndex=x<0?2:3;panel=scrapeFaces[zoneIndex];
    }else if(mat===1&&Math.abs(raw[i+4])>.63&&Math.abs(z)>1.25&&y>belt-.16&&y<belt+.16){
      panel=deckFaces[z<0?0:1];
    }
    const old=panel?[0,10,20].map(j=>[raw[i+j],raw[i+j+1],raw[i+j+2]]):null;
    const zone=lengthDamage(x,z);
    let shade=1,socket=false;
    if((mat===4||mat===19||mat===31)&&Math.abs(z)>half-.22){
      // One lamp goes first. Brake lights stay live on the undamaged side.
      socket=lampBroken(crush,x,z);
      if(socket)mat=0;
    }else if(mat===1)shade=1-Math.round(zone*6)*.028;
    for(let j=i;j<i+30;j+=10){
      const px=raw[j],py=raw[j+1],pz=raw[j+2];
      const p=deformVehiclePoint([px,py,pz],crush);
      // Pull one end of the lower fascia from its mounts after harder hits.
      if(mat===0&&Math.abs(pz)>half-.15&&py<=.511){
        const end=panelDepth(crush,pz<0?0:1,px);
        const drop=ease(.22,.94,end)*(.015+.14*ease(-.77,.77,px));
        p[1]=Math.max(.085,p[1]-drop);
        p[2]+=Math.sign(pz)*drop*.29;
      }
      raw[j]=p[0];raw[j+1]=p[1];raw[j+2]=p[2];
      if(socket){
        raw[j+6]=.11;raw[j+7]=.14;raw[j+8]=.15;raw[j+9]=mat;
      }else{
        raw[j+6]*=shade;raw[j+7]*=shade;raw[j+8]*=shade;
      }
    }
    if(panel)panel.push({old,final:[0,10,20].map(j=>[raw[i+j],raw[i+j+1],raw[i+j+2]])});
    const normal=unit(cross([raw[i+10]-raw[i],raw[i+11]-raw[i+1],raw[i+12]-raw[i+2]],
      [raw[i+20]-raw[i],raw[i+21]-raw[i+1],raw[i+22]-raw[i+2]]));
    for(let j=i;j<i+30;j+=10){raw[j+3]=normal[0];raw[j+4]=normal[1];raw[j+5]=normal[2];}
  }

  // Clip each mark to the original triangles of its panel. Barycentric
  // coordinates carry it onto the actual folded surface, including where
  // sharp creases split a formerly flat pane or door into angled facets.
  function stamp(points,faces,index,color,top=false){
    const axis=index<2?0:2,depth=top?1:index<2?2:0,sign=top||index%2?1:-1;
    const uv=p=>[p[axis],p[top?2:1]];
    const cross2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const source=points.map(uv);
    for(const f of faces){
      const tri=f.old.map(uv),area=cross2(...tri);
      if(Math.abs(area)<1e-6)continue;
      let polygon=source;
      for(let i=0;i<3&&polygon.length;i++){
        const a=tri[i],b=tri[(i+1)%3],cut=[];
        let prev=polygon[polygon.length-1],da=cross2(a,b,prev)*Math.sign(area);
        for(const point of polygon){
          const db=cross2(a,b,point)*Math.sign(area);
          if((db>=0)!==(da>=0)){
            const t=da/(da-db);cut.push([prev[0]+(point[0]-prev[0])*t,prev[1]+(point[1]-prev[1])*t]);
          }
          if(db>=0)cut.push(point);
          prev=point;da=db;
        }
        polygon=cut;
      }
      if(polygon.length<3)continue;
      const placed=polygon.map(q=>{
        const a=cross2(q,tri[1],tri[2])/area,b=cross2(q,tri[2],tri[0])/area;
        const pos=f.final[0].map((v,i)=>a*v+b*f.final[1][i]+(1-a-b)*f.final[2][i]);
        pos[depth]+=sign*.014;return pos;
      });
      for(let i=1;i<placed.length-1;i++)mesh.tri(placed[0],placed[i],placed[i+1],color);
    }
  }
  function fracture(pane,index,severity,cx,cy){
    if(severity<.17)return;
    const radius=.20+.38*severity;
    const xy=(u,v)=>pane(clamp(u,-.96,.96),clamp(v,.025,.97));
    const rays=[[-.79,-.67],[-1,.09],[-.66,.75],[-.09,1.15],[.54,.84],[1,.27],[.63,-.55],[.05,-.87]];
    const draw=(points,color)=>stamp(points,surfaceFaces[index],index,color);
    const stroke=(a,b,thickness,color)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
      const ex=-dy/len*thickness,ey=dx/len*thickness;
      draw([xy(a[0]+ex,a[1]+ey),xy(b[0]+ex*.52,b[1]+ey*.52),
        xy(b[0]-ex*.52,b[1]-ey*.52),xy(a[0]-ex,a[1]-ey)],color);
    };
    for(let i=0;i<rays.length;i++){
      const [dx,dy]=rays[i],bend=i%2?1:-1;
      const mid=[cx+radius*(dx*.43-dy*.095*bend),cy+radius*(dy*.44+dx*.09*bend)];
      const tip=[cx+radius*dx,cy+radius*dy],base=[cx,cy];
      stroke(base,mid,.021,'#d8e2df');stroke(mid,tip,.014,'#b8cbd2');
      if(severity>.50&&i%2===0)stroke(mid,[mid[0]+radius*(dx*.15-dy*.27),mid[1]+radius*(dy*.15+dx*.27)],.013,'#d3dbd7');
    }
    if(severity>.48){
      const chip=radius*(.25+.28*severity);
      const hole=rays.map(([x,y])=>xy(cx+x*chip,cy+y*chip));
      draw(hole,'#1b262c');
    }
  }
  for(const end of [0,1]){
    const lower=end===0?front:rear,upper=end===0?frontRoof:rearRoof,sign=end===0?-1:1;
    const pane=(u,t)=>[u*(lowW+(roofW-lowW)*t),
      belt+.02+(roof-belt-.02)*t+(1-Math.abs(u))*(.05+.03*t)+.014,
      lower+(upper-lower)*t+sign*.018];
    const focus=impactFocus(crush,end);
    fracture(pane,end,crush[end],clamp(focus*.72+(end===0?-.15:.15),-.74,.74),.43);
    // Flaked paint follows the real metal at the crest of a compressed fold.
    if(crush[end]>.28){
      const span=.24+.47*crush[end],center=focus*.53,sign=end===0?-1:1;
      const scratch=(points,color)=>stamp(points.map(([u,v])=>[center+u*span,0,sign*(1.64+v)]),deckFaces[end],end,color,true);
      scratch([[-1,-.14],[-.47,-.055],[-.14,-.035],[.18,.045],[.66,.12],[1,.20],[.59,.10],[.20,.021],[-.10,-.055],[-.48,-.074]],'#776e68');
      scratch([[-.78,-.093],[-.43,-.044],[-.13,-.023],[.18,.046],[-.11,-.038],[-.45,-.060]],'#c0b9aa');
      if(crush[end]>.61)scratch([[.03,-.04],[.39,.074],[.56,.064],[.84,.14],[.55,.081],[.37,.084]],'#b5b8b4');
    }
  }
  for(const index of [2,3]){
    const side=index===2?-1:1,force=crush[index];
    const sidePane=(u,t)=>{
      const head=front+(frontRoof-front)*t,tail=rear+(rearRoof-rear)*t;
      return [side*(lowW+(roofW-lowW)*t+.018),belt+.02+(roof-belt-.02)*t,
        head+(tail-head)*(u*.5+.5)];
    };
    // The cargo van's rear wall is sheet metal; its door glass is forward.
    const focus=impactFocus(crush,index);
    fracture(sidePane,index,force,style==='van'?-.61:clamp(-.22+.55*focus,-.75,.62),.49);
    if(force>.08){
      const surface=scrapeFaces[index],reach=.30+.81*force;
      const scuff=(profile,color)=>stamp(profile.map(([z,h])=>[0,belt-.12+h,.58*focus+z*reach]),surface,index,color);
      scuff([[-1,-.06],[-.61,.022],[.10,-.017],[.85,-.065],[.51,-.055],[-.23,-.036]],'#726e6b');
      scuff([[-.85,-.083],[-.26,-.046],[.12,-.047],[.93,-.084],[.15,-.058],[-.35,-.057]],'#bac1bb');
      scuff([[-.64,-.14],[-.28,-.11],[.47,-.14],[-.19,-.12]],'#a5aca7');
    }
  }
  return mesh;
}

function hasPanelDamage(crush){
  return crush&&(crush[0]>0||crush[1]>0||crush[2]>0||crush[3]>0);
}

// Blend across the intersection of a separate sleeve and the coat in
// bind space. Both sides use the same ellipsoid over the deltoid. Keep
// its highlight off the chest print, armpit and ribbed sleeve opening.
function shoulderBlend(v,pivots,k){
  const side=v[0]<0?-1:1,hinge=pivots[side<0?12:13];
  const x=side*v[0]*k,y=(v[1]-hinge[1])*k,z=(v[2]-hinge[2])*k,w=Math.abs(hinge[0])*k;
  const weight=ease(.48*w,.816*w,x)*ease(-.144,-.038,y)*(1-ease(.086,.143,Math.abs(z)));
  if(weight<=0)return false;
  const shape=unit([side*(x-.48*w)/(.52*w+.068)**2,(y+.055)/.0123,z/.0144]);
  return {weight,shape};
}

function makePerson(p,detail,mesh=cinematicActorGeometry(p,detail)) {
  const g=builder();
  g.skinned=mesh.skinned;
  if(detail)g.dress=dressSpace(p,mesh);
  // Smooth across the rings of a cheek, sleeve or calf while retaining sharp
  // seams at the jaw, cap, cuffs and pockets. Normals are uploaded once.
  const adjacent=mesh.vertices.map(()=>[]),shoulders=[];
  const normals=mesh.faces.map(f=>{
    // A quad's diagonal cross product accounts for both triangles.
    const [a,b,c,d]=f.ids.map(i=>mesh.vertices[i]);
    const normal=unit(cross(sub(c,a),sub(d||a,b)));
    for(const id of f.ids)adjacent[id].push({normal,color:f.color,finish:f.finish});
    return normal;
  });
  for(let fi=0;fi<mesh.faces.length;fi++){
    const f=mesh.faces[fi];
    if(p.wheelView&&!visibleFromSeat(f.bone))continue;
    const normal=normals[fi],points=f.ids.map(i=>mesh.vertices[i]);
    const cloth=g.dress&&!f.finish&&(f.bone===33||f.bone===12||f.bone===13);
    const corners=f.ids.map(id=>{
      const total=[0,0,0];
      for(const other of adjacent[id]){
        if(f.bone===32&&f.finish===2&&other.finish===2){
          if(dot(other.normal,normal)<-.24)continue;
        }else if(other.color!==f.color||dot(other.normal,normal)<(f.bone===32||f.bone>=39?.24:.52))continue;
        for(let k=0;k<3;k++)total[k]+=other.normal[k];
      }
      const smooth=unit(total);
      if(g.dress&&f.bone===33&&f.finish===1){
        // The throat is made of many small panels to follow the collar.
        // Give the continuous skin one curved shading frame at the seam.
        const v=mesh.vertices[id],k=g.dress[1],h=v[1]*k-g.dress[2],z=v[2]*k-g.dress[3];
        if(detail===true&&h>=1.48)return smooth;
        const upper=ease(1.449,1.542,h);
        const neck=unit([v[0]*k*(.56+.49*upper),.058*(1-upper),z-.009+.013*upper]);
        if(dot(neck,smooth)>-.3)return unit(smooth.map((n,i)=>.105*n+.895*neck[i]));
      }
      if(!cloth)return smooth;
      const blend=shoulders[id]??(shoulders[id]=shoulderBlend(mesh.vertices[id],mesh.pivots,g.dress[1]));
      if(!blend||dot(blend.shape,smooth)<-.52)return smooth;
      return unit(smooth.map((n,i)=>n+(blend.shape[i]-n)*blend.weight));
    });
    const ambient=mesh.occlusion&&f.ids.map(id=>{
      const shadow=.024*(mesh.occlusion[id]||0);
      if(g.dress&&f.bone===33&&f.finish===1){
        // The chin and the wardrobe are baked separately. Restore the
        // short contact gradient between them in the fitted neck space.
        const v=mesh.vertices[id],k=g.dress[1],h=v[1]*k-g.dress[2];
        if(detail===true)return (1-shadow)*(1-.112*(1-ease(1.471,1.506,h)));
        const chin=ease(1.448,1.547,h)*(1-ease(.031,.111,Math.abs(v[0])*k));
        return (1-shadow*.43)*(1-.218*chin);
      }
      return 1-shadow*(cloth&&shoulders[id]?1-.79*shoulders[id].weight:1);
    });
    for(let i=1;i+1<points.length;i++)
      g.tri(points[0],points[i],points[i+1],f.color,actorMaterial(f.bone,f.finish),normal,
        [corners[0],corners[i],corners[i+1]],ambient&&[ambient[0],ambient[i],ambient[i+1]]);
  }
  return g;
}
function makeMarker(col,isItem,indoor) {
  const g=builder(),k=indoor?.46:isItem?1:3.35,inner=indoor?.88:isItem?.77:.94;
  for(let i=0;i<48;i++){
    const a=TAU*i/48,b=TAU*(i+1)/48,p=(rad,h,t)=>[Math.cos(t)*rad*k,indoor?.034:h,Math.sin(t)*rad*k];
    g.quad(p(inner,.13,a),p(1,.13,a),p(1,.13,b),p(inner,.13,b),col,4);
    if(!isItem&&!indoor&&i%12<3)g.quad(p(1,.14,a),p(1,.32,a),p(1,.32,b),p(1,.14,b),col,4);
  }
  if(isItem){
    for(let i=0;i<4;i++){
      const a=i*TAU/4,b=(i+1)*TAU/4,p=[Math.cos(a)*.34,1.2,Math.sin(a)*.34],q=[Math.cos(b)*.34,1.2,Math.sin(b)*.34];
      g.tri([0,1.74,0],p,q,col,4);g.tri([0,.68,0],q,p,tint(col,.71),4);
    }
  }else{
    // Indoor destinations fit between furniture and under the ceiling.
    const tip=indoor?1.45:2.35,top=indoor?1.86:3.16,r=indoor?.22:.64;
    // Floating down-chevron remains recognizable end-on, from any approach.
    for(let i=0;i<4;i++){const a=i*TAU/4,b=(i+1)*TAU/4;g.tri([0,tip,0],[Math.cos(a)*r,top,Math.sin(a)*r],[Math.cos(b)*r,top,Math.sin(b)*r],col,4);}
  }
  return g;
}

function createProgram(gl,vs,fs){
  const stages=[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].map(([type,src])=>{
    const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  });
  const p=gl.createProgram();for(const s of stages)gl.attachShader(p,s);gl.linkProgram(p);
  for(const s of stages)gl.deleteShader(s);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const uniforms={},attributes={};
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const name=gl.getActiveUniform(p,i).name;uniforms[name]=gl.getUniformLocation(p,name);}
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){const name=gl.getActiveAttrib(p,i).name;attributes[name]=gl.getAttribLocation(p,name);}
  return {p,u:uniforms,a:attributes};
}
function clipPlanes(m){
  return [0,1,2].flatMap(i=>[1,-1].map(sign=>{
    const p=[m[3]+sign*m[i],m[7]+sign*m[i+4],m[11]+sign*m[i+8],m[15]+sign*m[i+12]],r=Math.hypot(p[0],p[1],p[2]);
    return p.map(x=>x/r);
  }));
}
function sphereVisible(planes,x,y,z,r){return planes.every(p=>p[0]*x+p[1]*y+p[2]*z+p[3]>=-r);}
function boxVisible(planes,b){return planes.every(p=>p[0]*(p[0]<0?b.min[0]:b.max[0])+p[1]*(p[1]<0?b.min[1]:b.max[1])+p[2]*(p[2]<0?b.min[2]:b.max[2])+p[3]>=0);}
function ease(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}

export function createRenderer(canvas,buildWorld){
  const pinBuffer=new Float32Array(40);
  const castDetail=createCastDetail();
  let gl;
  try{gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});}catch{}
  if(!gl)throw new Error('3D graphics unavailable');
  const stage=builder(true),nearbyRoofs=captureRainRoofs(stage),world=buildWorld(stage);addStreetDetails(stage,world);
  stage.writer.finish();
  const airport=world.venues?.find(v=>v.ramp);
  const allBuffers=[],programs=[],modelCache=new Map();
  const derivatives=gl.getExtension('OES_standard_derivatives');
  const streetFrag=(derivatives?'#extension GL_OES_standard_derivatives : enable\n#define INK_DERIVATIVES\n':'')+lampProgram(gl,mainFrag);
  const solid=createProgram(gl,vert,streetFrag),depth=createProgram(gl,vert,depthFrag),sky=createProgram(gl,skyVert,skyFrag);
  const rainfall=createProgram(gl,weatherVert,weatherFrag);
  programs.push(solid,depth,sky,rainfall);
  // Discard disables early depth rejection on many mobile GPUs. Compile
  // the cutaway shader lazily for views through a building entrance.
  let cutaway;
  function streetShader(clip){
    if(!clip)return solid;
    if(!cutaway){
      cutaway=createProgram(gl,vert,'#define CUTAWAY\n'+streetFrag);
      programs.push(cutaway);
    }
    return cutaway;
  }
  const swimWake=createSwimWake();
  const visitWeather=createWeatherEffects(world,lampBroken,vehicleDamageProfile,nearbyRoofs);
  const effectBuffer=gl.createBuffer(),effectVertices=new Float32Array(1250*6*10);
  const cornerU=[-1,1,1,-1,1,-1],cornerV=[-1,-1,1,-1,1,1];
  let effectSize=0,effectEye;
  function effect(x,y,z,ux,uy,uz,vx,vy,vz,color,alpha,kind){
    if(alpha<=.012||effectSize+60>effectVertices.length)return;
    x-=effectEye[0];y-=effectEye[1];z-=effectEye[2];
    for(let i=0;i<6;i++){
      const u=cornerU[i],v=cornerV[i],j=effectSize;
      effectVertices[j]=x+ux*u+vx*v;effectVertices[j+1]=y+uy*u+vy*v;effectVertices[j+2]=z+uz*u+vz*v;
      effectVertices[j+3]=u;effectVertices[j+4]=v;
      effectVertices[j+5]=color[0];effectVertices[j+6]=color[1];effectVertices[j+7]=color[2];
      effectVertices[j+8]=alpha;effectVertices[j+9]=kind;effectSize+=10;
    }
  }
  function coachShade(r,x,y,z,ux,uy,uz,vx,vy,vz,col,alpha,kind){
    if(!r.tilt){effect(x,y,z,ux,uy,uz,vx,vy,vz,col,alpha,kind);return}
    effect(...coachSurface(r,[x,y,z]),...coachVector(r,ux,uy,uz),...coachVector(r,vx,vy,vz),col,alpha,kind);
  }
  allBuffers.push(effectBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,effectBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,effectVertices.byteLength,gl.DYNAMIC_DRAW);
  const steam=createSteamRenderer(gl);
  function storeMesh(mesh,raw,indexed,dynamic=false){
    const packed=packMesh(raw),data=indexed?indexMesh(packed):{vertices:packed};
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.vertices,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    if(data.indices){
      mesh.elements=gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    }
  }
  function releaseModel(mesh){
    gl.deleteBuffer(mesh.buffer);
    if(mesh.elements)gl.deleteBuffer(mesh.elements);
  }
  function upload(g,indexed=false){
    const result=[];
    for(const part of g.map.values()){
      const mesh={buffer:gl.createBuffer(),packed:true,fine:part.fine,count:part.v.length/10,min:part.min,max:part.max,ocean:part.ocean};
      if(g.skinned)mesh.skinned=true;
      if(g.dress)mesh.dress=g.dress;
      if(g.sortGlass){
        const {vertices,solidCount}=glazingLast(part.v);
        mesh.solidCount=solidCount;
        storeMesh(mesh,vertices,indexed);
      }else storeMesh(mesh,part.v,indexed);
      result.push(mesh);part.v=null;
    }
    g.map.clear();return result;
  }
  const streetLamps=streetLighting(gl,world.roadside),spots=new Float32Array(8);
  // Store adjacent blocks together, with the occluding foreground first.
  // This also lets WebGL 1 merge consecutive visible ranges without extensions.
  const city=[],strand=[],castings=[];
  for(const part of stage.map.values())(part.sand?strand:part.foundry?castings:city).push(part);
  for(const part of city)part.order=streetOrder(part);
  city.sort((a,b)=>
    Number(a.ocean)-Number(b.ocean)||Number(b.paint)-Number(a.paint)||Number(b.fine)-Number(a.fine)||
    a.order-b.order);
  const multi=gl.getExtension('WEBGL_multi_draw');
  const districts=districtBuffers(gl,city,multi,bindMesh);
  // Small sand cells keep the opposite dune and breaking wave out of
  // each other's draw lists. Group neighbours for single-draw browsers.
  if(!multi)strand.sort((a,b)=>streetOrder(a)-streetOrder(b));
  const shore=strand.length?districtBuffers(gl,strand,multi,bindMesh):null;
  if(!multi)castings.sort((a,b)=>streetOrder(a)-streetOrder(b));
  const roads=castings.length?districtBuffers(gl,castings,multi,bindMesh):null;
  stage.map.clear();
  const starts=new Int32Array(Math.max(city.length,strand.length,castings.length)),counts=new Int32Array(starts.length);
  const wallView=wallVisibility(stage.buildings);
  const blocks=createBuildings(gl,stage.buildings,{createProgram,bindProgram,volumeVisible:sphereVisible,lightCode,shadowCode,depthFrag});
  const grove=world.drawSceneryTile?createGrove(gl,{createProgram,bindProgram,volumeVisible:sphereVisible,lightCode,shadowCode}):null;
  const pavement=sceneryBuffers(gl,multi,bindMesh);
  const foliage=createSceneryStream(world,(x,z,lod)=>{
    const tile=builder(false,lod===0),trees=[],street=[],rocks=[];
    tile.roadInk=roadInk;
    tile.talus=p=>rocks.push(placeTalus(p));
    tile.street=p=>street.push(p);
    if(grove)tile.plant=t=>{
      const plant=grove.place(t);
      if(plant)trees.push(plant);
      return !!plant;
    };
    world.drawSceneryTile(tile,x,z,lod);
    return {chunks:pavement.upload(tile),trees,street,rocks,buildings:tile.buildings};
  },({chunks})=>pavement.release(chunks),4);
  const roadPose=createRoadPose(world),heightAt=world.heightAt||(()=>0);
  const coachwork=motorLight(gl,world,stage.buildings,foliage,heightAt);
  const wheelPose=createWheelAnimation(),trails=createVehicleTrails(world.heightAt),trailBuffer=gl.createBuffer(),trailVertices=new Float32Array((132*2+waterSamples*4)*6*10);
  allBuffers.push(trailBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,trailBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,trailVertices.byteLength,gl.DYNAMIC_DRAW);
  const coast=gl.createTexture(),chart=world.coastMask?
    coastField(world.coastMask,world.bounds,Math.min(1024,gl.getParameter(gl.MAX_TEXTURE_SIZE))):
    {width:1,height:1,field:new Uint8Array([255]),transform:[0,0,0,0]};
  const chartUV=chart.transform;
  gl.bindTexture(gl.TEXTURE_2D,coast);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,chart.width,chart.height,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,chart.field);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  const surface=gl.createTexture(),materialTile=createSurfaceTexture();
  gl.bindTexture(gl.TEXTURE_2D,surface);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,materialTile.size,materialTile.size,0,gl.RGBA,gl.UNSIGNED_BYTE,materialTile.data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const paint=courtTextures(gl,anisotropy,finishes);
  if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(2,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const portraits=portraitAtlas(gl,anisotropy);
  let ensemble;
  const iron=stoneAtlas(gl,anisotropy,roads?foundryURL:null);
  const strata=stoneAtlas(gl,anisotropy,world.ridgeTexture);
  const cedar=stoneAtlas(gl,anisotropy,world.cedarTexture);
  const contacts=sandContacts(gl,world.watch);
  const bounce=streetShade(gl,world);
  const drift=stoneAtlas(gl,anisotropy,world.strand?.texture);
  const landscapeReady=Promise.all([strata.ready,cedar.ready,drift.ready,grove?.ready,iron.ready,loadWheels()]).then(([rocks])=>rocks);
  let previousEye,previousForward;
  // The city is permanent. Allow temporary outfits and traffic colours to
  // expire on long trips, retaining the last two seconds even at 60 Hz.
  function cached(key,fn){
    let v=modelCache.get(key);
    if(!v){v=upload(fn(),true)[0];modelCache.set(key,v)}
    v.lastFrame=frameNum;
    return v;
  }
  function retireModels(){
    if(frameNum%120!==0)return;
    paint.retire(frameNum);
    for(const [key,model] of modelCache){
      if(frameNum-model.lastFrame<120)continue;
      releaseModel(model);
      modelCache.delete(key);
    }
  }
  const fullscreen=gl.createBuffer();allBuffers.push(fullscreen);gl.bindBuffer(gl.ARRAY_BUFFER,fullscreen);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  // A local sun shadow atlas also works on WebGL 1 devices without depth-texture extensions.
  const shadowLimit=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const shadowSize=Math.min(1024,shadowLimit),tileSize=shadowLimit>=1280?256:0,shadowWidth=shadowSize+tileSize;
  const tex=gl.createTexture(),fb=gl.createFramebuffer(),rb=gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowWidth,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowWidth,shadowSize);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
  const canShadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.CULL_FACE);
  const followSun=followProjection();
  let caster=null;
  let prevA=[],sunMatrix=identity,lastShadow=-Infinity,frameNum=0,lastWall=0,avgDt=.017,scale=1,contextLost=false;
  const lose=e=>{e.preventDefault();contextLost=true;},restore=()=>{location.reload();};
  canvas.addEventListener('webglcontextlost',lose);canvas.addEventListener('webglcontextrestored',restore);
  function bindProgram(program){
    for(const i of prevA)gl.disableVertexAttribArray(i);
    prevA=Object.values(program.a);gl.useProgram(program.p);
    for(const i of prevA){
      if(i===program.a.aObjectPose)gl.vertexAttrib4f(i,0,0,0,0);
      else gl.enableVertexAttribArray(i);
    }
  }
  const rubble=talusBatch(gl,foliage,{bind:bindMesh,draw:drawMesh,
    get:(name,level)=>cached('talus:'+name+'/'+level,()=>talusMesh(builder(),name,level))
  },strata.bind);
  const avenue=streetBatch(gl,foliage,{bind:bindMesh,draw:drawMesh,
    get:(key,level)=>cached('street:'+key+'/'+level,()=>streetMesh(builder(),key,level))
  });
  const quays=quayBatch(gl,world,{bind:bindMesh,draw:drawMesh,
    get:(name,level)=>cached('quay:'+name+level,()=>quayMesh(builder(),name,level))
  });
  const waterLight=createWaterLight(gl,{createProgram,bindProgram,drawMesh});
  const roomMeshes=createRoomMeshes(gl,createProgram,bindProgram),roomWalls=wallVisibility([]);
  function matrix(u,v){if(u)gl.uniformMatrix4fv(u,false,v);}
  function bindMesh(shader,m,base=0){
    gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
    const stride=m.packed?20:40;
    if(shader.a.aPos!==undefined)gl.vertexAttribPointer(shader.a.aPos,3,gl.FLOAT,false,stride,base);
    if(shader.a.aNorm!==undefined)gl.vertexAttribPointer(shader.a.aNorm,3,m.packed?gl.BYTE:gl.FLOAT,!!m.packed,stride,base+12);
    if(shader.a.aColor!==undefined)gl.vertexAttribPointer(shader.a.aColor,3,m.packed?gl.UNSIGNED_BYTE:gl.FLOAT,!!m.packed,stride,base+(m.packed?15:24));
    if(shader.a.aMat!==undefined)gl.vertexAttribPointer(shader.a.aMat,1,m.packed?gl.SHORT:gl.FLOAT,false,stride,base+(m.packed?18:36));
  }
  function drawMesh(shader,m,first=0,count=m.count){
    bindMesh(shader,m);
    if(m.elements){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.elements);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*2);
    }else gl.drawArrays(gl.TRIANGLES,first,count);
  }
  // Pristine paint/style meshes are shared. A damaged car owns one buffer,
  // reused until the car leaves the fleet or is repaired.
  const damagedModels=new Map();
  // Keep the traffic wheels in a contiguous range after the body. One
  // indexed buffer can draw the complete shadow at every distance, or
  // just the shell when close wheels replace that range in the colour pass.
  function glazingLast(raw){
    let solid=0,body=0;
    for(let i=9;i<raw.length;i+=30){
      const m=raw[i];
      if(glassMaterial(m))continue;
      solid+=30;
      if(m!==23&&m!==24)body+=30;
    }
    const vertices=new Float32Array(raw.length);
    let front=0,back=solid,wheel=body;
    for(let i=0;i<raw.length;i+=30){
      const m=raw[i],isGlass=glassMaterial(m),isWheel=m===23||m===24;
      const start=isGlass?back:isWheel?wheel:front;
      for(let j=0;j<30;j++)vertices[start+j]=raw[i+j];
      if(isGlass)back+=30;
      else if(isWheel)wheel+=30;
      else front+=30;
    }
    return {vertices,bodyCount:body/10,solidCount:solid/10,count:raw.length/10};
  }
  const rimLevel=wheelDetail(),tread=treadLight(gl);
  function drawWheels(shader,car,fit,level,eye,y,pose,steer,active,planes,pixelAngle){
    const {w,half,r}=fit,rim=roadSpec(car).rim;
    const view=axleView(eye,car,y,pose,steer,fit);
    const exposure=active?wheelExposure(rim,car.speed||0,r):-1;
    for(const side of [-1,1])for(const z of [-half*.59,half*.58]){
      const [x,h,t,cx,cy,cz]=view(side,z);
      if(!sphereVisible(planes,cx,cy,cz,1.1*r))continue;
      // A wheel turned away from the camera shows only its tread and
      // barrel. Keep the complete silhouette at a fraction of the cost.
      const detail=level===2&&x>-.75&&Math.hypot(x,h,t)*pixelAngle<.019?2:1;
      const mesh=cached('wheel:'+rim+detail,()=>wheelUnit(builder(),rim,detail));
      gl.uniform4f(shader.u.uAxle,x,h,t,exposure);
      gl.uniform4f(shader.u.uMount,w-.076,side,z,r);
      drawMesh(shader,mesh);
    }
    gl.uniform4f(shader.u.uMount,w-.076,0,0,0);
  }
  const farVehicles=new WeakSet();
  function vehicleModel(v,range,driver){
    const loading=glassVersion(v);
    const key='v:'+loading+v.style+v.color+(v.livery||'')+'/'+(v.model||'')+(driver?'/driver':'');
    const d=vehicleDamageProfile(v);
    const damage=hasPanelDamage(d)&&!['boat','plane','seaplane'].includes(v.style);
    const spec=!isWatercraft(v.style)&&roadSpec(v);
    // Use different boundaries in each direction so traffic on the threshold
    // cannot oscillate between full and reduced geometry every frame.
    if(isWatercraft(v.style)&&!v.occupied&&range>(farVehicles.has(v)?57:69)){
      farVehicles.add(v);
      const lod=cached('harbor:'+key,()=>assembleHarbor(builder(),v.style,v.color,true));
      lod.solidCount=lod.count;lod.distant=true;
      return lod;
    }
    if(spec&&!damage&&!v.occupied&&!v.boarding&&range>(farVehicles.has(v)?45:52)){
      farVehicles.add(v);
      const lod=cached('distance:'+loading+spec.shell+(spec.equipment||'')+(spec.paint||v.color),()=>assembleMotor(builder(),spec,v.color,'far'));
      lod.solidCount=lod.count;lod.distant=true;
      return lod;
    }
    farVehicles.delete(v);
    const cache=damage?damagedModels:modelCache,id=damage?v:key;
    let entry=cache.get(id);
    if(!entry){
      entry={buffer:gl.createBuffer()};cache.set(id,entry);
    }
    entry.lastFrame=frameNum;
    if(entry.key!==key||(damage&&d.some((n,i)=>n!==entry.crush[i]))){
      const data=glazingLast(getSoftwareVehicleGeometry(v.style,v.color||'#9c6f69',damage?d:null,v.livery,v.model,driver));
      storeMesh(entry,data.vertices,!damage,damage);
      entry.packed=true;entry.count=data.count;entry.bodyCount=data.bodyCount;entry.solidCount=data.solidCount;entry.key=key;entry.crush=damage?d.slice():null;
    }
    return entry;
  }
  // Batch the world-space triangles for wildlife, impact spray and wound overlays.
  // All the blood geometry shares the same upload and draw as moving wildlife.
  const dials=new Float32Array(8);
  let movingVertices=new Float32Array(0),movingMesh=null,gpuBytes=0;
  const animalBatch=createWildlifeBatch(gl,{storeMesh,drawMesh,releaseModel,rgb});
  const contactShadows=wildlifeContacts(world.landHeightAt||heightAt,(x,y,z,u,v,a,alpha,animal)=>{
    const c=Math.cos(a),s=Math.sin(a);
    effect(x,y+.026,z,c*u,Math.tan(animal.roll||0)*u,s*u,-s*v,-Math.tan(animal.pitch||0)*v,c*v,
      [.026,.035,.064],alpha,2);
  });
  function prepareMovingGeometry(frame,eye,planes,enclosed){
    if(movingMesh)movingMesh.count=0;
    let n=0;
    function triangle(a,b,c,color,material=0,cornerNormals){
      if(n+30>movingVertices.length){
        const next=new Float32Array(Math.max(30*256,movingVertices.length*2));next.set(movingVertices);movingVertices=next;
      }
      const normal=cornerNormals?null:unit(cross(sub(b,a),sub(c,a))),tint=rgb(color);
      let corner=0;
      for(const point of [a,b,c]){
        // Subtract before reducing to float32. This buffer also contains
        // the needles and thin segments of the live dashboard instruments.
        movingVertices[n]=point[0]-eye[0];movingVertices[n+1]=point[1]-eye[1];movingVertices[n+2]=point[2]-eye[2];
        movingVertices.set(normal||cornerNormals[corner++],n+3);movingVertices.set(tint,n+6);movingVertices[n+9]=material;n+=10;
      }
    }
    if(!enclosed)world.roadProps?.drawNear(eye[0],eye[2],260,triangle);
    const visible=(x,y,z,r)=>sphereVisible(planes,x,y,z,r);
    visitAirSupport(frame.airUnits,eye,triangle,visible);
    ferryMechanisms(frame,eye,triangle);
    visitInstruments(frame,eye,triangle);
    dials.fill(0);
    if(frame.cam.driverView)visitDashboard(frame,roadPose,triangle,(cluster,digital)=>{
      for(let i=0;i<3;i++){
        dials[i]=cluster[i]-eye[i];
        dials[i+4]=digital[i]-eye[i];
      }
      dials[3]=.87;dials[7]=.61;
    });
    if(!enclosed)visitSkyTraffic(frame.sky,eye,triangle);
    drawSportGuides(frame.sport,triangle);
    for(const p of frame.items||[]){
      if(p.type!=='corner-object'||!p.moving||!sphereVisible(planes,p.x,p.floor+p.y+.36,p.z,1.42))continue;
      const range=(p.x-eye[0])**2+(p.z-eye[2])**2;
      if(range<10000)cornerMesh(p,triangle,range>121);
    }
    for(const p of frame.items||[])if(['recreation-ball','fishing-float'].includes(p.type)&&sphereVisible(planes,p.x,p.y,p.z,.3))visitRecreationProp(p,triangle);
    animalBatch.begin();triangle.submitRig=animalBatch.submit;
    drawExhibits(frame.rooms,eye,visible,triangle,false,contactShadows);
    if(frame.wildlife?.animals.length)drawWildlife(frame.wildlife,eye,visible,triangle,false,contactShadows);
    for(const p of frame.fx||[]){
      if(p.type==='police-round')visitPoliceRound(p,heightAt,triangle);
      else if(isBloodEffect(p)&&Math.hypot(p.x-eye[0],p.z-eye[2])<65&&sphereVisible(planes,p.x,heightAt(p.x,p.z)+.6,p.z,4))
        visitBloodEffect(p,heightAt,triangle);
    }
    for(const p of frame.people||[]){
      if(!p.blood?.marks?.length)continue;
      const range=Math.hypot(p.x-eye[0],p.z-eye[2]),y=actorFloor(p,heightAt,world.walkHeightAt)+actorElevation(p,frame.time||0);
      if(range>29||!sphereVisible(planes,p.x,y+.9,p.z,1.5))continue;
      const mesh=actorGeometry(p,castDetail(p,range**2+(y+.9-eye[1])**2,frame.cam)),motion=deckMotion(p,viewPose(p,frame,range*range),frame);
      const a=p.a||0,co=Math.cos(a),si=Math.sin(a);
      visitActorInjuries(p,mesh,v=>{
        const [u,h,z]=articulatePoint(v,motion);
        return [p.x+u*co-z*si,y+h,p.z+u*si+z*co];
      },triangle);
    }
    if(!n)return;
    if(!movingMesh){movingMesh={buffer:gl.createBuffer(),count:0};allBuffers.push(movingMesh.buffer)}
    gl.bindBuffer(gl.ARRAY_BUFFER,movingMesh.buffer);
    if(gpuBytes<movingVertices.byteLength){gpuBytes=movingVertices.byteLength;gl.bufferData(gl.ARRAY_BUFFER,gpuBytes,gl.DYNAMIC_DRAW)}
    gl.bufferSubData(gl.ARRAY_BUFFER,0,movingVertices.subarray(0,n));movingMesh.count=n/10;
  }
  // A person can be sampled for the shadow pass and the camera. Share
  // the exact same support pose, including any terrain probes, for both.
  const poses=new Map(),skinBuffer=new Float32Array(jointFloats);
  function viewPose(p,frame,distance2){
    let motion=poses.get(p);
    if(!motion){
      const near=distance2<22*22&&p.walk;
      const body=supportMesh(p,near);
      motion=actorMovement(p,p.flight?.time??frame.time??0,body,near?world.walkHeightAt:null);
      poses.set(p,motion);
    }
    return motion;
  }
  function positionCar(u,v,pose,f,craft){
    gl.uniform2f(u.uSlope,pose.bank,pose.pitch);
    if(!craft){
      const wheel=wheelPose(v,f.time||0);
      gl.uniform4fv(u.uWheel,wheel);
      gl.uniform4f(u.uMount,wheelFit(v.style).w-.076,0,0,0);
      gl.uniform4fv(u.uColumn,steeringColumn(roadSpec(v),wheel[1]));
    }
    gl.uniform1f(u.uBodyPivot,craft?.pivot??.47);
    gl.uniform3f(u.uFlight,craft?.bank??-(v.roll||0),craft?.pitch??(v.bodyPitch||0),craft?.spin||0);
    const door=cabinDimensions(v.style),angle=v.boarding?.doorAngle||v.officerOnFoot?.doorAngle||v.passengerOnFoot?.doorAngle||0;
    gl.uniform4f(u.uDoor,door.hingeX,door.hingeZ,angle,v.boarding?.rightDoorAngle||v.officerOnFoot?.rightDoorAngle||v.passengerOnFoot?.rightDoorAngle||0);
    return {door,angle};
  }
  function drawObjects(shader,planes,f,eye,markers,background,pass){
    const u=shader.u;
    gl.uniform2f(u.uSlope,0,0);
    gl.uniform4f(u.uModel,0,0,0,0);gl.uniform3f(u.uFlight,0,0,0);
    gl.uniform4f(u.uDoor,0,0,0,0);
    const glazing=[],riders=[];
    // Colour draws project offsets from the eye. The sun pass uses the
    // same dynamic buffer and restores the eye before its world projection.
    const dynamicOrigin=()=>{
      if(markers)gl.uniform4f(u.uAnchor,0,0,0,-1);
      else gl.uniform4f(u.uAnchor,eye[0],eye[1],eye[2],-1);
    };
    let coach=null;
    function illuminate(r){
      if(!markers&&!r?.shuttle)r=null;
      if(r===coach)return;
      if(pass?.seatView&&(coach?.tern||r?.tern)){
        matrix(u.uView,r?.tern?pass.seatView:pass.view);
        if(!r?.tern){gl.uniform3f(u.uFlight,0,0,0);gl.uniform1f(u.uBodyPivot,0)}
      }
      coach=r;
      if(!r){dynamicOrigin();return}
      if(r.shuttle)gl.uniformMatrix3fv(u.uCoachTilt,false,r.tilt||upright);
      if(!markers){gl.uniform4f(u.uAnchor,r.x,r.floor,r.z,r.length);return}
      gl.uniform4f(u.uAnchor,r.x-eye[0],r.floor-eye[1],r.z-eye[2],r.tern?(pass.seatView?-3:-2):r.length);
      if(r.tern)gl.uniform4f(u.uAisle,r.c,r.s,r.bank,r.pitch);
      else gl.uniform4f(u.uAisle,r.c,r.s,r.width,pass.pixelAngle);
    }
    function modelPose(x,y,z,a){
      if(coach)gl.uniform4f(u.uModel,x-coach.x,y-coach.floor,z-coach.z,a);
      else gl.uniform4f(u.uModel,x-eye[0],y-eye[1],z-eye[2],a);
    }
    const shade=[.026,.035,.064];
    gl.uniform2f(u.uBreeze,(f.time||0)*1.34,f.reducedMotion?0:1+Math.min(1,f.weather?.rain||0));
    gl.uniform1i(u.uStatic,1);
    if(movingMesh?.count){
      dynamicOrigin();
      drawMesh(shader,movingMesh);
      gl.uniform4f(u.uAnchor,0,0,0,0);
    }
    if(markers&&!pass.enclosed)world.shopContacts?.(eye,(x,z,w,d,a,opacity,floor,shop)=>{
      if(pass.room&&pass.room!==shop||!sphereVisible(planes,x,floor,z,w+d))return;
      const c=Math.cos(a),s=Math.sin(a);
      effect(x,floor+.019,z,w*c,0,w*s,-d*s,0,d*c,shade,opacity,-3);
    });
    const cityView=!pass.room&&!pass.enclosed;
    const ridge=markers&&cityView&&world.hiddenFrom?.(f.cam);
    const wall=markers&&cityView&&wallView(f.cam,foliage,pass.aspect);
    const hidden=!ridge?wall:!wall?ridge:
      (x,z,r,t,h,b)=>wall(x,z,r,t,h,b)||ridge(x,z,r,t,h);
    const obscured=chunk=>hidden&&hidden(chunk.min[0],chunk.min[2],chunk.max[0],chunk.max[2],chunk.max[1],chunk.min[1]);
    let visible=0,contiguous=false;
    if(cityView)for(const chunk of city){
      if(!markers&&(chunk.ocean||chunk.paint)){contiguous=false;continue}
      if(chunk.fine&&!f.cam.spyglass&&(eye[0]<chunk.min[0]-425||eye[0]>chunk.max[0]+425||
        eye[2]<chunk.min[2]-425||eye[2]>chunk.max[2]+425)){contiguous=false;continue}
      if(!boxVisible(planes,chunk))continue;
      if(obscured(chunk))continue;
      const last=visible-1;
      // On basic WebGL, letting the depth and clip tests reject a short
      // run of hidden triangles costs less than another draw. Preserve
      // explicit detail and sun-pass exclusions. Multi-draw is exact.
      const gap=contiguous?chunk.first-starts[last]-counts[last]:Infinity;
      if(gap<=(multi?0:216))counts[last]+=chunk.count+gap;
      else{
        starts[visible]=chunk.first;
        counts[visible++]=chunk.count;
      }
      contiguous=true;
    }
    if(cityView&&markers)bounce.bind(u,eye);
    districts.draw(shader,starts,counts,visible);
    // Each of the specialised charts uses the same sampler. Merge
    // visible rows first so the texture is bound only when needed.
    function visibleRuns(parts){
      let runs=0;
      for(const chunk of parts){
        if(!boxVisible(planes,chunk)||obscured(chunk))continue;
        const gap=runs?chunk.first-starts[runs-1]-counts[runs-1]:Infinity;
        if(gap<=(multi?0:288))counts[runs-1]+=gap+chunk.count;
        else{starts[runs]=chunk.first;counts[runs++]=chunk.count}
      }
      return runs;
    }
    if(cityView&&roads){
      const runs=visibleRuns(castings);
      if(runs){
        if(markers)iron.bind(u);
        roads.draw(shader,starts,counts,runs);
      }
    }
    if(cityView&&shore){
      const runs=visibleRuns(strand);
      if(runs){
        if(markers){bounce.release(u);drift.bind(u);contacts.bind(u)}
        shore.draw(shader,starts,counts,runs);
        if(markers)bounce.bind(u,eye);
      }
    }
    if(cityView&&markers)cedar.bind(u);
    if(cityView)pavement.draw(shader,foliage,chunk=>boxVisible(planes,chunk)&&!obscured(chunk));
    if(cityView&&markers){bounce.release(u);portraits.bind(u);gl.activeTexture(gl.TEXTURE0)}
    if(!pass.enclosed&&blocks.draw(foliage,planes,eye,f,pass,hidden))bindProgram(shader);
    gl.uniform1i(u.uStatic,0);
    dynamicOrigin();
    if(cityView){
      const inView=(x,y,z,r,w)=>sphereVisible(planes,x,y,z,r)&&
        (!hidden||!hidden(x-w,z-w,x+w,z+w,y+r,y-r));
      rubble.submit(shader,f,eye,inView,markers?'colour':'sun');
      avenue.submit(shader,f,eye,inView,markers?'colour':'sun');
    }
    gl.uniform4f(u.uModel,0,0,0,0);
    animalBatch.draw(shader,eye);
    const pane=f.sunriseWindow;
    if(cityView&&pane&&sphereVisible(planes,pane.x,pane.y+.984,pane.z,1.6)){
      const level=windowDetail(pane,eye);
      if(level){
        const mesh=cached('shop:glazing:'+level,()=>mountedGlass(builder(),level===1));
        modelPose(pane.x,pane.y,pane.z,pane.a);
        drawMesh(shader,mesh);
        gl.uniform4f(u.uModel,0,0,0,0);
      }
    }
    if(airport&&cityView)visitRamp(airport,eye,f,
      (x,y,z,r)=>sphereVisible(planes,x,y,z,r),false,(part,level,angle)=>{
        if(markers&&level&&part.contact){
          const [w,d]=part.contact;
          effect(part.x,part.y+.046,part.z,w*part.c,0,w*part.s,-d*part.s,0,d*part.c,shade,.58,2);
        }
        const mesh=cached('apron:'+rampKey(part,level),()=>rampMesh(builder(),part,level));
        modelPose(part.x,part.y,part.z,angle);
        drawMesh(shader,mesh);
      },pass.roomCover);
    if(cityView)visitCourts(world.recreationSites,eye,f,
      (x,y,z,r)=>sphereVisible(planes,x,y,z,r),false,(part,level,rows,display)=>{
        if(markers&&panels[part.model]){
          paint.bind(part,frameNum);
          gl.uniform1i(u.uArtwork,3);
        }
        const mesh=cached('court:'+courtKey(part,level),()=>courtMesh(builder(),part,level));
        modelPose(part.x,part.y,part.z,part.a);
        if(part.model==='Cotton12')gl.uniformMatrix4fv(u['uJoint[0]'],false,netBones(rows));
        drawMesh(shader,mesh);
        if(display)drawMesh(shader,cached('tally:'+display.code,()=>lampMesh(builder(),display)));
      },pass.roomCover);
    let covered=false;
    if(!pass.room)visitLanes(world.recreationSites,eye,f,
      (x,y,z,r)=>sphereVisible(planes,x,y,z,r),false,(part,level,display,interior)=>{
        if(markers&&covered!==interior){
          covered=interior;gl.uniform1i(u.uUnderRoof,covered?1:0);
        }
        if(markers&&panels[part.model]){
          paint.bind(part,frameNum);
          gl.uniform1i(u.uArtwork,3);
        }
        const mesh=cached('lane:'+laneKey(part,level),()=>laneMesh(builder(),part,level));
        modelPose(part.x,part.y,part.z,part.a);
        drawMesh(shader,mesh);
        if(display?.faces.length)drawMesh(shader,cached('score:'+display.code,()=>lampMesh(builder(),display)));
      },pass.roomCover,!markers,planes);
    if(covered)gl.uniform1i(u.uUnderRoof,0);
    if(f.sport){
      // Reuse one indexed pin for a whole rack. Tilt, then lean, then yaw,
      // in the same order as the fallback renderer's visitSportItems().
      gl.uniform1f(u.uBodyPivot,0);
      for(const p of f.sport.items){
        if(!sphereVisible(planes,p.x,p.y,p.z,.45))continue;
        const mesh=cached('sports:'+p.name+'|'+(p.dye||0),()=>{
          const g=builder();equipment(g,p.name,point=>point,p.dye);return g;
        });
        if(markers&&p.name==='HouseBall')gl.uniform1f(u.uSpinBlur,p.blur||0);
        modelPose(p.x,p.y,p.z,p.a||0);
        gl.uniform3f(u.uFlight,0,p.spin||0,0);
        gl.uniform2f(u.uSlope,-p.lean||0,0);
        drawMesh(shader,mesh);
      }
      if(markers)gl.uniform1f(u.uSpinBlur,0);
      gl.uniform2f(u.uSlope,0,0);gl.uniform3f(u.uFlight,0,0,0);
    }
    if(f.flight){
      const v=f.flight,inside=markers&&f.cam.cabin;
      const body=cached(inside?'flight:open':'flight:tern',()=>flightMesh(builder(),inside));
      if(inside)illuminate(ternRig(v));
      modelPose(v.x,v.y,v.z,v.a);gl.uniform1f(u.uBodyPivot,2.53);
      gl.uniformMatrix4fv(u['uJoint[0]'],false,flightJoints(v));
      gl.uniform3f(u.uFlight,v.bank,v.pitch,0);drawMesh(shader,body);
      if(inside){
        const rig=ternRig(v);
        illuminate(rig);
        for(const part of cabinPlan(f.cam)){
          const shape=cached('flight:'+cabinKey(part),()=>interiorMesh(builder(),part));
          const [x,y,z]=pass.seatView?[0,0,part.z]:rig.offset(part.z);
          gl.uniform4f(u.uModel,x,y,z,v.a);drawMesh(shader,shape);
        }
        illuminate(null);
      }
      gl.uniform3f(u.uFlight,0,0,0);gl.uniform1f(u.uBodyPivot,0);
      if(markers&&v.y<17){
        const c=Math.cos(v.a),s=Math.sin(v.a),opacity=.38*(1-v.y/17);
        effect(v.x,.084,v.z,1.7*c,0,1.7*s,-11.2*s,0,11.2*c,shade,opacity,2);
        effect(v.x,.084,v.z,10.41*c,0,10.41*s,-1.82*s,0,1.82*c,shade,opacity,2);
      }
    }
    if(cityView&&world.quays){
      illuminate(null);
      if(markers)cedar.bind(u);
      quays.submit(shader,f,eye,(x,y,z,r)=>sphereVisible(planes,x,y,z,r),markers?'colour':'sun');
    }
    if(markers)for(const p of f.departures||[]){
      if(!sphereVisible(planes,p.x,p.y,p.z,p.radius||1.23))continue;
      const m=cached('departure:'+p.key,()=>{
        const g=builder();
        signFaces(p,g.quad,g.tri);
        return g;
      });
      illuminate(coachOf(p));
      modelPose(p.x,p.y,p.z,p.a);
      drawMesh(shader,m);
    }
    if(f.ferries?.length){
      illuminate(null);
      for(const v of f.ferries){
        if(!sphereVisible(planes,v.x,2.5,v.z,9.3))continue;
        const near=fleetDetail(v,eye,false,markers?f.cam.spyglass:1),q=craftPose(v,f);
        const mesh=cached('packet:'+v.id+near,()=>packetMesh(builder(),v,near));
        modelPose(v.x,q.y,v.z,v.a);
        gl.uniform1f(u.uBodyPivot,q.pivot);gl.uniform3f(u.uFlight,q.bank,q.pitch,0);
        drawMesh(shader,mesh);
      }
      gl.uniform1f(u.uBodyPivot,0);gl.uniform3f(u.uFlight,0,0,0);
    }
    for(const v of f.transit||[]){
      if(!sphereVisible(planes,v.x,v.y+1.5,v.z,6.7))continue;
      const detail=markers&&serviceDetail(v,...eye);
      if(markers&&v.kind==='bus'&&detail){
        const c=Math.cos(v.a),s=Math.sin(v.a);
        const w=v.shuttle?1.36:1.78,d=v.shuttle?3.55:5.47;
        coachShade(v,v.x,v.y+.069,v.z,w*c,0,w*s,-d*s,0,d*c,shade,.50,2);
      }
      if(v.shuttle&&detail)gl.uniform1f(u.uBodyPivot,0);
      illuminate(detail||v.shuttle?coachRig(v):null);
      visitTransitGroups(v,detail,(name,group,dz,dx=0,motion)=>{
        const key='transit:'+name+group+(group===0&&detail==='street'?'s':'');
        const model=cached(key,()=>{
          const g=transitMesh(builder(),name,group,undefined,detail);
          g.sortGlass=!!detail;
          return g;
        });
        const c=Math.cos(v.a),s=Math.sin(v.a);
        const x=v.x+c*dx-s*dz,z=v.z+s*dx+c*dz;
        if(motion?.column)gl.uniform4fv(u.uColumn,motion.column);
        if(motion?.spin)gl.uniform3f(u.uFlight,0,motion.spin,0);
        modelPose(x,v.y+(motion?.y||0),z,v.a+(motion?.turn||0));
        drawMesh(shader,model,0,model.solidCount);
        if(motion?.spin)gl.uniform3f(u.uFlight,0,0,0);
        // A moving window and its door leaf share the same transform.
        if(markers&&model.solidCount<model.count)glazing.push({
          v:{x,z,a:v.a},cabin:coach,m:model,pose:{bank:0,pitch:0},y:v.y,
          door:{hingeX:0,hingeZ:0},angle:0,range:Math.hypot(x-eye[0],z-eye[2])
        });
      });
    }
    illuminate(null);
    let finishReady=false,wheelLight;
    for(const v of f.cars||[]){
      if(v===pass.follow)continue;
      const plane=v.style==='plane'||v.style==='seaplane', boat=v.style==='boat';
      const pose=roadPose(v),craft=plane||boat?craftPose(v,f):null;
      const y=craft?craft.y:pose.height+(v.y||0)+.012;
      if(!sphereVisible(planes,v.x,y+1,v.z,plane?6.5:3.3))continue;
      if(markers&&!plane&&!boat&&Math.abs(v.y||0)<.4&&Math.abs(v.x-eye[0])<42&&Math.abs(v.z-eye[2])<42){
        axleShade(v,pose,wheelFit(v.style),eye,effect);
      }
      const {door,angle}=positionCar(u,v,pose,f,craft);
      const range=Math.hypot(v.x-eye[0],v.z-eye[2]);
      if(markers){
        if(!finishReady&&!craft&&range<48){
          coachwork.prepare(u,eye,f.cars,f.cam.driverView);
          finishReady=true;
        }
        if(finishReady)coachwork.select(u,eye,!craft);
      }
      const m=vehicleModel(v,range,f.cam.driverView&&v.occupied);
      if(u.uDispatch)gl.uniform1f(u.uDispatch,(v.emergencyLights||(v.driver==='police'&&v.policeDuty==='response'))?1:0);
      if(markers&&range<75&&!m.distant&&!plane&&!boat)riders.push(...seatedActors(v,eye,pose,wheelPose(v,f.time||0)[1]/.52,f.simTime,f.cam.driverView));
      if(markers&&m.count>m.solidCount)glazing.push({v,m,pose,y,door,angle,range,craft});
      if(markers&&range<55&&!plane&&!boat){
        const a=v.a||0,co=Math.cos(a),si=Math.sin(a);
        const size=wheelPose(v,f.time||0),back=(eye[2]-v.z)*co-(eye[0]-v.x)*si;
        const rear=back>0,brake=rear&&(v.braking||v.brake),day=f.day??.72;
        const power=brake?.74:.45*(1-ease(-.14,.29,-Math.cos(day*TAU)));
        if(power>.01&&Math.abs(back)>size[2]){
          const dye=rear?[1,.063,.016]:[1,.86,.58],d=vehicleDamageProfile(v);
          for(const side of [-1,1]){
            if(lampBroken(d,side,rear?1:-1))continue;
            const x=side*.65,z=(rear?1:-1)*(size[2]+.15);
            const h=size[2]===2.31?.66:size[2]===2.47?.82:.74;
            effect(v.x+co*x-si*z,y+h-x*pose.bank-z*pose.pitch,v.z+si*x+co*z,
              .57*co,0,.57*si,0,.29,0,dye,power*(1-ease(38,55,range)),2);
          }
        }
      }
      if(u.uHazards)gl.uniform1f(u.uHazards,v.hazards&&Math.floor((f.simTime??f.time??0)*2.6)%2===0?1:0);
      if(u.uBrake)gl.uniform1f(u.uBrake,v.braking||v.brake?1:0);
      modelPose(v.x,y,v.z,v.a||0);
      const fit=markers&&!craft&&!m.distant&&!(f.cam.driverView&&v.occupied)&&wheelFit(v.style);
      const level=fit&&rimLevel(v,fit.r/(pass.pixelAngle*Math.max(.1,Math.hypot(range,y+fit.r-eye[1])-1.2)));
      drawMesh(shader,m,0,level?m.bodyCount:m.solidCount);
      if(level){
        wheelLight??=tread.bind(u);
        drawWheels(shader,v,fit,level,eye,y,pose,wheelPose(v,f.time||0)[1],wheelLight,planes,pass.pixelAngle);
      }
    }
    gl.uniform2f(u.uSlope,0,0);gl.uniform3f(u.uFlight,0,0,0);
    gl.uniform4f(u.uDoor,0,0,0,0);
    if(finishReady)coachwork.release(u);
    if(wheelLight){portraits.bind(u);gl.activeTexture(gl.TEXTURE0)}
    let actorAtlas=portraits;
    for(const p of [...(f.people||[]),...riders]){
      if(!markers&&(p.flight||p.swim?.afloat>.8)||f.cam.helm&&p.carrier?.pilot)continue;
      const floor=actorFloor(p,heightAt,world.walkHeightAt),py=actorElevation(p,f.time||0);
      if(!sphereVisible(planes,p.x,floor+py+.9,p.z,p.swimming?1.64:1.2))continue;
      const range2=(p.x-eye[0])**2+(p.z-eye[2])**2;
      if(range2>230*230)continue;
      const detail=markers&&castDetail(p,range2+(floor+py+.9-eye[1])**2,f.cam);
      if(hiddenResident(pass.roomCover,p,floor))continue;
      const m=cached('p:'+actorKey(p,detail)+(p.cinemaProp||'')+(p.wheelView?'/arms':''),()=>makePerson(p,detail));
      const localSeat=p.flight&&pass.seatView;
      const motion=localSeat?viewPose(p,f,range2):seatedMotion(p,deckMotion(p,viewPose(p,f,range2),f));
      // Rigid silhouettes in the shadow pass and distant crowds only use
      // the original sixteen matrices. Keep those uploads at 1 KiB.
      const palette=m.skinned?skinPalette(motion.matrices,skinBuffer,motion.expression):motion.body||motion.matrices.subarray(0,256);
      gl.uniformMatrix4fv(u['uJoint[0]'],false,palette);
      // Indoor floors and raised courts sit above the underlying street.
      // Use their own plane so contact shadows remain under moving feet.
      const ground=p.groundY??floor,offset=floor+py-ground;
      if(markers&&p.seatFloor===undefined&&!p.swimming&&range2<625&&Math.abs(offset)<.8){
        const shadeY=ground+(p.groundY==null&&(!world.walkHeightAt||floor<=heightAt(p.x,p.z))?.082:.021);
        const fade=(1-ease(14,25,Math.sqrt(range2)))*(1-ease(.1,.82,Math.abs(offset)));
        effect(p.x,shadeY,p.z,.51,0,0,0,0,.4,shade,.30*fade,2);
        // Ground each foot at the animated sole, with less occlusion on lift.
        const co=Math.cos(p.a||0),si=Math.sin(p.a||0),rig=actorGeometry(p,false);
        for(const bone of [34,35]){
          const pivot=rig.pivots[bone];
          const [x,h,z]=articulatePoint([pivot[0],pivot[1]-.087,pivot[2]-.042,bone],motion);
          const leg=motion.planted?motion.legs[bone-34]:null;
          const slope=leg?.floor||0;
          effect(p.x+x*co-z*si,shadeY+.001+slope,p.z+x*si+z*co,
            .17*co,.17*(leg?.gx||0),.17*si,-.31*si,.31*(leg?.gz||0),.31*co,
            shade,.63*fade*(1-ease(.04,.20,h+offset-slope)),2);
        }
      }
      const cabin=p.flight?ternRig(p.flight):coachOf(p);
      if(markers&&cabin&&!cabin.tern&&p.pose==='ride'&&p.seatFloor!==undefined&&range2<256){
        const co=Math.cos(p.a||0),si=Math.sin(p.a||0),rig=actorGeometry(p,false);
        const fade=1.-ease(9,16,Math.sqrt(range2)),seat=ease(.67,1,p.sitProgress??1);
        coachShade(cabin,p.x-.036*si,cabin.floor+.407+(p.seatRise||0),p.z+.036*co,
          .322*co,0,.322*si,-.207*si,0,.207*co,shade,.65*fade*seat,2);
        for(const bone of [34,35]){
          const pivot=rig.pivots[bone];
          const [x,h,z]=articulatePoint([pivot[0],pivot[1]-.087,pivot[2]-.042,bone],motion);
          const footprint=fade*(1-ease(.04,.19,h+py));
          coachShade(cabin,p.x+x*co-z*si,cabin.floor+.009+(p.seatRise||0),p.z+x*si+z*co,
            .131*co,0,.131*si,-.244*si,0,.244*co,shade,.74*footprint,2);
        }
      }
      illuminate(cabin);
      if(localSeat){
        gl.uniform3f(u.uFlight,p.flight.bank,p.flight.pitch,0);gl.uniform1f(u.uBodyPivot,2.53);
        gl.uniform4f(u.uModel,...p.seatPoint,p.a);
      }else modelPose(p.x,floor+py,p.z,p.a||0);
      // The crowd can be much larger than the number of visible faces.
      // Start decoding only at conversation distance. Consecutive actors
      // sharing the same atlas need no change to the texture bindings.
      const close=markers&&m.dress&&range2<100;
      if(close){
        const local=m.dress[0]>2.5;
        if(local&&!ensemble){
          gl.activeTexture(gl.TEXTURE4);
          ensemble=portraitAtlas(gl,anisotropy,undefined,ensembleURL);
        }
        const next=local?ensemble:portraits;
        if(next!==actorAtlas){
          next.bind(u);gl.activeTexture(gl.TEXTURE0);
          actorAtlas=next;
        }
      }
      const dress=close&&actorAtlas.loaded;
      if(dress)gl.uniform4fv(u.uDoor,m.dress);
      const immersion=markers&&p.swimming&&!cabin&&range2<1024?(p.swim?.sea??-.62)-eye[1]:0;
      if(immersion<-.08){
        drawSwimmer(gl,u,immersion,f.reducedMotion?0:f.time||0,()=>drawMesh(shader,m));
        swimWake.watch(p,actorGeometry(p,false),motion,floor+py,f,Math.sqrt(range2));
      }
      else drawMesh(shader,m);
      if(dress)gl.uniform4f(u.uDoor,0,0,0,0);
      if(p.shopBag){
        const basket=cached('basket:'+p.shopBag.key+Number(detail===true),
          ()=>makePerson(p,detail,basketGeometry(p.shopBag,detail)));
        drawMesh(shader,basket);
      }
    }
    if(actorAtlas!==portraits){portraits.bind(u);gl.activeTexture(gl.TEXTURE0)}
    // Filter leaf coverage over the actual backdrop, including the sky
    // and moving traffic. Keep the same silhouettes in the sunlight pass.
    if(markers){illuminate(null);background()}
    if(cityView&&grove?.draw(foliage,planes,eye,f,pass,hidden)){
      bindProgram(shader);
      // The foliage pass borrows the portrait unit for its canopy.
      if(markers){portraits.bind(u);gl.activeTexture(gl.TEXTURE0)}
    }
    if(!markers){gl.uniform4f(u.uAnchor,0,0,0,0);return}
    if(glazing.length){
      if(finishReady)coachwork.bind(u,eye);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      for(const {v,m,pose,y,door,angle,craft,cabin=null} of glazing.sort((a,b)=>b.range-a.range)){
        gl.uniform2f(u.uSlope,pose.bank,pose.pitch);gl.uniform4f(u.uDoor,door.hingeX,door.hingeZ,angle,v.boarding?.rightDoorAngle||v.officerOnFoot?.rightDoorAngle||v.passengerOnFoot?.rightDoorAngle||0);
        gl.uniform1f(u.uBodyPivot,craft?.pivot??.47);
        gl.uniform3f(u.uFlight,craft?.bank??-(v.roll||0),craft?.pitch??(v.bodyPitch||0),0);
        illuminate(cabin);
        if(finishReady)coachwork.select(u,eye,!cabin&&!craft);
        modelPose(v.x,y,v.z,v.a||0);drawMesh(shader,m,m.solidCount,m.count-m.solidCount);
      }
      illuminate(null);if(finishReady)coachwork.release(u);
      gl.depthMask(true);gl.disable(gl.BLEND);
      gl.uniform2f(u.uSlope,0,0);gl.uniform4f(u.uDoor,0,0,0,0);gl.uniform3f(u.uFlight,0,0,0);
    }
    function marker(p,isItem){
      if(!p||!Number.isFinite(p.x)||['recreation-ball','fishing-float'].includes(p.type))return;
      const floor=heightAt(p.x,p.z);
      if(p.type==='corner-object'){
        if(p.moving||!sphereVisible(planes,p.x,p.floor+p.y+.7,p.z,1.47))return;
        const mesh=cached('corner/'+p.name+'/'+(p.tag||'')+'/'+Number(!!p.on),()=>{
          const g=builder();cornerMesh(p,g.tri,false,true);return g;
        });
        modelPose(p.x,p.floor+p.y,p.z,p.a);drawMesh(shader,mesh);return;
      }
      if(p.type==='matinee-screen'){
        if(!sphereVisible(planes,p.x,floor+6.1,p.z,7.6))return;
        const film=cached('matinee-screen:'+p.frame,()=>{
          const g=builder();for(const face of ferryFilm(p.frame))g[face.points.length===4?'quad':'tri'](...face.points,face.color,4);
          return g;
        });
        modelPose(p.x,floor,p.z,p.a);drawMesh(shader,film);return;
      }
      if(!sphereVisible(planes,p.x,floor+(p.y||0)+1.4,p.z,4.1))return;
      if(isItem&&(p.type==='hotel-case'||p.type==='dispatch-box'||p.type?.startsWith('sample-')||isExposureSet(p))){
        const luggage=p.type==='hotel-case';
        const faces=isExposureSet(p)?exposureMesh(p.type,p.frame):p.type==='dispatch-box'?dispatchBoxMesh(p.color):luggage?suitcaseMesh(p.color):samplerMesh(p.type,p.length);
        const key=isExposureSet(p)?p.type+p.frame:p.type==='dispatch-box'?p.type+p.color:luggage?'luggage:'+p.color:'sampler:'+p.type+Math.round((p.length||0)*4);
        const mesh=cached(key,()=>{
          const g=builder();
          for(const face of faces)g[face.points.length===4?'quad':'tri'](...face.points,face.color);
          return g;
        });
        modelPose(p.x,floor+(p.y||0),p.z,p.a||0);drawMesh(shader,mesh);return;
      }
      const pkg=isItem&&p.type==='package',falling=pkg&&p.y>1;
      const col=p.color||(isItem?'#95fff0':'#ffcb73'),m=pkg?cached('package:'+falling,()=>makePackage(falling)):cached('m:'+col+isItem+!!p.indoor,()=>makeMarker(col,isItem,p.indoor));
      const y=(p.indoor?0:floor)+(p.y||0)+(pkg&&world.ground(p.x,p.z)==='water'?-.61:0);
      modelPose(p.x,y,p.z,(f.time||0)*(pkg?.21:isItem?1.25:.60));drawMesh(shader,m);
    }
    marker(f.target,false);for(const p of f.items||[])marker(p,true);
    for(const p of f.fx||[]){
      if(isBloodEffect(p)||p.type==='police-round')continue;
      if(p.type==='fragment'){
        if(!sphereVisible(planes,p.x,p.y,p.z,.28))continue;
        const part=cached('fragment:'+p.kind+p.color,()=>{const g=builder();g.quad(...fragments[p.kind].points,p.color);return g});
        modelPose(p.x,p.y,p.z,p.yaw);drawMesh(shader,part);continue;
      }
      const floor=heightAt(p.x,p.z);
      if(!sphereVisible(planes,p.x,floor+.8,p.z,1))continue;
      if(p.type==='flash'){
        const flash=cached('muzzle-flash',()=>{const g=builder();
          for(let i=0;i<5;i++){
            const a=i*TAU/5,b=(i+1)*TAU/5;
            const v=[.08*Math.cos(a),.08*Math.sin(a),0],w=[.08*Math.cos(b),.08*Math.sin(b),0];
            g.tri(v,w,[0,0,-.13],'#fff0ae',4);g.tri(w,v,[0,0,.10],'#ffb050',4);
          }
          return g;
        });
        modelPose(p.x,floor+p.y,p.z,0);drawMesh(shader,flash);continue;
      }
      const m=cached('spark',()=>{const g=builder();for(let i=0;i<4;i++){const a=i*TAU/4;g.tri([0,.6,0],[Math.sin(a)*.20,.91,Math.cos(a)*.20],[Math.sin(a+.33)*.46,1.34,Math.cos(a+.33)*.46],'#ffcb85',4);}return g;});
      modelPose(p.x,floor+(p.y||0),p.z,f.time||0);drawMesh(shader,m);
    }
    gl.uniform4f(u.uAnchor,0,0,0,0);
  }
  function draw(f){
    if(contextLost||!f.cam)return false;
    f={...f,cam:explosionCamera(f.cam,f.sky,f.reducedMotion)};
    for(const [car,model] of damagedModels){
      if(!hasPanelDamage(car.crush)||!f.cars?.includes(car)){
        releaseModel(model);damagedModels.delete(car);
      }
    }
    const now=performance.now()/1000,dt=now-lastWall;lastWall=now;frameNum++;
    retireModels();
    if(frameNum>1&&dt>0&&dt<2)avgDt=avgDt*.96+Math.min(dt,.14)*.04;
    // Respond to sustained stalls before a slow device spends a minute
    // rendering at native resolution. Recover more slowly to avoid cycling.
    if(frameNum%15===0&&avgDt>.060)scale=Math.max(.59,scale-.14);
    else if(frameNum%45===0){
      if(avgDt>.039)scale=Math.max(.59,scale-.09);
      else if(avgDt<.023)scale=Math.min(1,scale+.06);
    }
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.7)*scale;
    const size=Math.min(dpr,scale*Math.sqrt(1440000/Math.max(1,rect.width*rect.height)));
    const width=Math.max(1,Math.round(rect.width*size)),height=Math.max(1,Math.round(rect.height*size));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    foliage?.update(f.cam.x,f.cam.z);pavement.trim();
    const {cam}=f,eye=[cam.x,cam.y,cam.z],target=[cam.tx,cam.ty,cam.tz],forward=unit(sub(target,eye));
    const right=cameraRight(forward,cam.viewHeading,cam.roll),up=cross(right,forward);
    const fov=clamp(cam.fov||61,cam.spyglass?1.3:cam.optics?20:32,100),aspect=width/height;
    const lens=perspective(fov,aspect,cam.spyglass?3.24:.24,world.kind==='state'?6500:2700);
    const view=multiply(lens,lookAt(eye,target,up)),planes=clipPlanes(view);
    const relative=multiply(lens,lookAt([0,0,0],forward,up));
    const alley=laneLight(world.recreationSites,eye),half=Math.tan(fov*Math.PI/360);
    const enclosed=hallEnclosed(alley,eye,forward,right,up,half*aspect,half);
    effectSize=0;effectEye=eye;poses.clear();swimWake.begin();prepareMovingGeometry(f,eye,planes,enclosed);
    const day=Number.isFinite(f.day)?f.day:.72;
    const elevation=-Math.cos(day*TAU),angle=(day-.5)*TAU;
    const sun=unit([-Math.sin(angle)*.53,elevation*.97,-.78]);
    const light=ease(-.23,.17,elevation),dusk=(1-ease(.035,.54,Math.abs(elevation)))*ease(-.29,-.015,elevation);
    const time=(f.time||0)%36000,shadows=!enclosed&&canShadow&&light>.13&&(f.weather?.cloud||0)<.86;
    const cloud=cloudCover(f),rain=f.weather?.rain||0,wet=f.weather?.wetness||0,flash=skyFlash(f);
    if(!shadows)lastShadow=-Infinity;
    const shadowInterval=scale<.83?.14:avgDt<.028?.040:.083;
    const follow=tileSize&&shadows?reflectionSubject(f.cars,eye):null;
    let moving=[0,0,-1,shadowSize/shadowWidth];
    if(shadows&&(now-lastShadow>=shadowInterval||follow!==caster)){
      caster=follow;
      const sunDir=unit([sun[0],Math.max(.22,sun[1]),sun[2]]);
      const center=[target[0]+forward[0]*12,4+heightAt(target[0],target[2]),target[2]+forward[2]*12];
      const lightEye=center.map((v,i)=>v+sunDir[i]*325);
      sunMatrix=stabilizeShadow(multiply(ortho(46,650),lookAt(lightEye,center)),shadowSize);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,shadowSize,shadowSize);gl.clearColor(1,1,1,1);
      gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,shadowSize,shadowSize);
      gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      bindProgram(depth);matrix(depth.u.uView,sunMatrix);drawObjects(depth,clipPlanes(sunMatrix),f,eye,false,null,{depth:true,view:sunMatrix,follow});lastShadow=now;
    }
    if(follow){
      const u=depth.u,v=follow;
      const pose=roadPose(v),y=pose.height+(v.y||0)+.012;
      const range=Math.hypot(v.x-eye[0],v.z-eye[2]);
      const m=vehicleModel(v,range,f.cam.driverView&&v.occupied);
      const doors=v.boarding||v.officerOnFoot||v.passengerOnFoot;
      const {tile,offset,redraw}=followSun(sunMatrix,v.x,y,v.z,m,[
        v.a||0,v.roll||0,v.bodyPitch||0,pose.bank,pose.pitch,wheelPose(v,f.time||0)[1],
        doors?.doorAngle||0,doors?.rightDoorAngle||0
      ]);
      moving=offset;
      if(redraw){
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(shadowSize,0,tileSize,tileSize);
        gl.enable(gl.SCISSOR_TEST);gl.scissor(shadowSize,0,tileSize,tileSize);
        gl.clearColor(1,1,1,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);bindProgram(depth);matrix(u.uView,tile);
        gl.uniform1i(u.uStatic,0);gl.uniform4f(u.uAnchor,0,0,0,-1);
        gl.uniform4f(u.uModel,0,0,0,v.a||0);
        positionCar(u,v,pose,f,null);
        drawMesh(depth,m,0,m.solidCount);
        gl.disable(gl.SCISSOR_TEST);
      }
    }
    waterLight.project(eye,relative,sun,light,cloud,reflect=>{
      if(enclosed)return;
      visitQuays(world,f,eye,(x,y,z,r)=>sphereVisible(planes,x,y,z,r+2),(name,level,x,y,z,a,d2)=>{
        reflect(cached('quay:'+name+level,()=>quayMesh(builder(),name,level)),x,y,z,a,null,1-ease(105,161,Math.sqrt(d2)));
      },'mirror');
      for(const v of f.ferries||[]){
        const d=Math.hypot(v.x-eye[0],v.z-eye[2]);
        if(d>165||!sphereVisible(planes,v.x,-3.64,v.z,11))continue;
        const q=craftPose(v,f),near=fleetDetail(v,eye);
        reflect(cached('packet:'+v.id+near,()=>packetMesh(builder(),v,near)),
          v.x,q.y,v.z,v.a,q,1-ease(104,165,d));
      }
      for(const v of f.cars||[]){
        if(!isWatercraft(v.style)||(v.y||0)>2)continue;
        const d=Math.hypot(v.x-eye[0],v.z-eye[2]);
        if(d>116||!sphereVisible(planes,v.x,-1.7,v.z,8.4))continue;
        const q=craftPose(v,f);
        reflect(vehicleModel(v,d,false),v.x,q.y,v.z,v.a,q,1-ease(63,116,d));
      }
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);gl.clearColor(.13,.17,.24,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    // Render sky only where opaque geometry left the depth buffer clear.
    function background(){
      gl.depthFunc(gl.LEQUAL);gl.depthMask(false);bindProgram(sky);
      const s=sky.u,L=Math.tan(fov*Math.PI/360);
      gl.uniform3fv(s.uForward,forward);gl.uniform3fv(s.uRight,right);gl.uniform3fv(s.uUp,up);gl.uniform3fv(s.uSun,sun);gl.uniform2f(s.uLens,L*aspect,L);
      gl.uniform4f(s.uWeather,cloud,rain,wet,flash);gl.uniform1f(s.uDusk,dusk);gl.uniform1f(s.uLight,light);gl.uniform1f(s.uTime,time);
      gl.bindBuffer(gl.ARRAY_BUFFER,fullscreen);gl.vertexAttribPointer(sky.a.aScreen,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.depthFunc(gl.LESS);gl.depthMask(true);bindProgram(street);
    }
    const clip=cam.streetClip,street=streetShader(clip);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);bindProgram(street);const u=street.u;
    if(clip){const nx=Math.sin(clip.a),nz=-Math.cos(clip.a);gl.uniform3f(u.uExteriorPlane,nx,nz,-nx*clip.x-nz*clip.z+.09);}
    // Subtract the eye before projection to avoid losing depth precision
    // several kilometres away from the map origin.

    matrix(u.uView,relative);gl.uniform3fv(u.uOrigin,eye);matrix(u.uSunMat,sunMatrix);gl.uniform3fv(u.uEye,eye);gl.uniform3fv(u.uSun,sun);gl.uniform1f(u.uDusk,dusk);gl.uniform1f(u.uLight,light);gl.uniform1f(u.uTime,time);
    gl.uniform4f(u.uWeather,cloud,rain,wet,flash);gl.uniform1f(u.uSignalTime,(f.simTime??time)%44);
    strata.bind(u);
    const travel=previousEye?Math.hypot(eye[0]-previousEye[0],eye[1]-previousEye[1],eye[2]-previousEye[2]):0;
    const turn=previousForward?Math.hypot(forward[0]-previousForward[0],forward[1]-previousForward[1],forward[2]-previousForward[2]):0;
    const cut=travel>12||turn>.68;
    const from=cut||!previousEye?eye:previousEye,look=cut||!previousForward?forward:previousForward;
    const motion=sub(eye,from),sweep=sub(forward,look);
    gl.uniform4f(u.uTread,motion[0],motion[1],motion[2],2*Math.tan(fov*Math.PI/360)/height);
    gl.uniform3fv(u.uSweep,sweep);
    previousEye=eye;previousForward=forward;
    const streetPower=enclosed?0:lampPower(light,rain);
    const district=streetLamps.set(u,cam,streetPower);
    installAlley(gl,u,alley,eye,f,pinBuffer);
    const park=parkLight(world.recreationSites,eye,light,rain);
    if(park){
      gl.uniform4f(u.uCourt,park.x,park.y,park.z,park.power);
      gl.uniform2f(u.uCourtAxis,park.c,park.s);
    }else gl.uniform4f(u.uCourt,0,0,0,0);
    gl.uniform4fv(u['uDials[0]'],dials);
    spots.fill(0);let si=0;
    for(const unit of f.airUnits||[]){const b=unit.beam;if(b&&si<8){spots.set([b.x,b.y,b.z,b.r],si);si+=4}}
    gl.uniform4fv(u['uSearch[0]'],spots);
    gl.uniform4fv(u['uBlast[0]'],explosionLights(f.sky,eye));
    const playerCar=(f.cars||[]).find(v=>v.occupied);
    const fog=(world.kind==='state'?.00032:.00086)+cloud*.00065+rain*.0039;
    gl.uniform1f(u.uFogDensity,fog);
    const head=[0,0,0,0],headY=playerCar?roadPose(playerCar).height:0;
    gl.uniform1f(u.uHeadY,headY);
    if(playerCar){
      const angle=playerCar.a||0,d=vehicleDamageProfile(playerCar);
      const roadCar=playerCar.style!=='boat'&&playerCar.style!=='plane'&&playerCar.style!=='seaplane';
      const left=Number(!roadCar||!lampBroken(d,-1,-1)),rightLamp=Number(!roadCar||!lampBroken(d,1,-1));
      const side=(rightLamp-left)*.72,brightness=clamp(1.-light+.19*dusk+rain*.78,0,1)*(left+rightLamp)*.5;
      head[0]=playerCar.x+side*Math.cos(angle);head[1]=playerCar.z+side*Math.sin(angle);
      head[2]=angle;head[3]=brightness;
    }
    gl.uniform4fv(u.uHead,head);
    waterLight.bind(u,width,height,f.reducedMotion);
    portraits.bind(u);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,coast);gl.uniform1i(u.uCoast,2);gl.uniform4fv(u.uChart,chartUV);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,surface);gl.uniform1i(u.uSurface,1);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u.uDepth,0);gl.uniform1f(u.uShadowSize,shadowSize);gl.uniform4fv(u.uMoving,moving);gl.uniform1f(u.uShadows,shadows?1:0);
    const room=enclosedShop(world,cam,planes,foliage,aspect);
    const roomCover=f.rooms?.length&&roomWalls(cam,null,aspect,f.rooms);
    const seatView=cam.local&&f.flight?multiply(lens,lookAt(cam.local.eye,cam.local.aim)):null;
    drawObjects(street,planes,f,eye,true,background,
      {view:relative,motion,sweep,seatView,roomCover,enclosed,aspect,pixelAngle:2*Math.tan(fov*Math.PI/360)/height,weather:[cloud,rain,wet,flash],sun,light,dusk,fog,sunMatrix,shadows,shadowSize,moving,district,streetPower,head,headY,room});
    swimWake.draw(effect,right,up,light);
    for(const a of f.wildlife?.animals||[]){
      if(!a.water||a.airborne||Math.abs(a.x-eye[0])>36||Math.abs(a.z-eye[2])>36)continue;
      const sea=world.waterHeightAt?.(a.x,a.z)??-.62;
      const radius=Math.max(.16,a.radius||.55),depth=Math.abs(a.y-sea)/radius;
      if(depth>.79)continue;
      const c=Math.cos(a.a),s=Math.sin(a.a),wave=(f.time||0)*1.17+(a.phase||0);
      for(let i=0;i<2;i++){
        const age=(wave+i*.5)%1,r=radius*(.47+.63*age),shift=age*.47;
        const power=ease(0,.13,age)*(1-age)*(1-ease(.20,.79,depth))*(.35+.26*light);
        effect(a.x-shift*s,sea+.016,a.z-shift*c,r*c,0,-r*s,r*1.42*s,0,r*1.42*c,[.78,.91,.92],power,-1);
      }
    }
    trails.update(f);let offset=0;
    trails.visit((a,b,c,d,opacity,wet)=>{
      const tag=wet?26:25+opacity;
      for(const p of [a,b,c,a,c,d]){
        trailVertices[offset]=p[0];trailVertices[offset+1]=p[1];trailVertices[offset+2]=p[2];
        trailVertices[offset+4]=1;trailVertices[offset+6]=p===a||p===d?0:1;trailVertices[offset+7]=opacity;
        trailVertices[offset+9]=tag;offset+=10;
      }
    });
    if(offset){
      gl.bindBuffer(gl.ARRAY_BUFFER,trailBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,trailVertices.subarray(0,offset));
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      gl.uniform4f(u.uModel,0,0,0,0);gl.uniform3f(u.uFlight,0,0,0);
      drawMesh(street,{buffer:trailBuffer,count:offset/10});gl.depthMask(true);gl.disable(gl.BLEND);
    }
    roomMeshes.draw(f.rooms||[],relative,eye,roomCover,f.rooms?.length?windowSun(day,light,cloud):undefined);
    steam.draw(f.cars,f.time||0,view,right,up,eye,heightAt);
    visitExplosionParticles(f.sky,eye,right,up,effect);
    if(!enclosed){
      lampGlows(district,cam,right,up,streetPower,effect);
      waterfrontLights(world,f,right,up,light,effect);
      visitWeather(f,forward,right,up,light,effect,true);
    }
    if(effectSize){
      bindProgram(rainfall);matrix(rainfall.u.uView,relative);
      if(swimWake.active)drift.bind(rainfall.u);
      gl.bindBuffer(gl.ARRAY_BUFFER,effectBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,effectVertices.subarray(0,effectSize));
      const a=rainfall.a;
      gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,40,0);gl.vertexAttribPointer(a.aUv,2,gl.FLOAT,false,40,12);
      gl.vertexAttribPointer(a.aTint,4,gl.FLOAT,false,40,20);gl.vertexAttribPointer(a.aKind,1,gl.FLOAT,false,40,36);
      gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES,0,effectSize/10);gl.disable(gl.BLEND);gl.depthMask(true);
    }
  }
  function dispose(){
    coachwork.dispose();tread.dispose();districts.dispose();shore?.dispose();roads?.dispose();iron.dispose();bounce.dispose();contacts.dispose();drift.dispose();cedar.dispose();strata.dispose();portraits.dispose();ensemble?.dispose();paint.dispose();foliage?.dispose();pavement.trim();blocks.dispose();grove?.dispose();steam.dispose();roomMeshes.dispose();animalBatch.dispose();
    canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);
    for(const model of damagedModels.values())releaseModel(model);
    damagedModels.clear();
    for(const model of modelCache.values())releaseModel(model);
    modelCache.clear();
    streetLamps.dispose();rubble.dispose();avenue.dispose();quays.dispose();waterLight.destroy();
    allBuffers.forEach(b=>gl.deleteBuffer(b));programs.forEach(p=>gl.deleteProgram(p.p));gl.deleteTexture(surface);gl.deleteTexture(coast);gl.deleteTexture(tex);gl.deleteRenderbuffer(rb);gl.deleteFramebuffer(fb);
  }
  return {world,draw,dispose,mode:'WebGL',portraitReady:portraits.ready,landscapeReady,get ensembleReady(){return ensemble?.ready},get ensemblePainted(){return !!ensemble?.loaded},get grovePainted(){return !!grove?.painted},get driftPainted(){return drift.loaded},get cedarPainted(){return cedar.loaded},get ridgePainted(){return strata.loaded},get portraitPainted(){return portraits.loaded}};
}

// Reuse the authored vehicle mesh on browsers without a GPU canvas.
export function getSoftwareVehicleGeometry(style,color,crush,livery,model,driver=false){
  const mesh=isWatercraft(style)?assembleHarbor(builder(),style,color):
    assembleMotor(builder(),roadSpec({style,model,livery}),color,false,driver);
  if(hasPanelDamage(crush)&&style!=='boat'&&style!=='plane'&&style!=='seaplane')
    damageVehicleMesh(mesh,style,crush);
  return mesh.map.values().next().value.v;
}
