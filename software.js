import {cedarSampler,timberAxes,timberFrame} from './canvas-cedar.js';
import {meadowBrush,meadowPaint,meadowField} from './canvas-meadow.js';
import {bankMask} from './canvas-coast.js';
import {createSwimWake} from './swim-wake.js';
import {canvasSwimmer} from './swim-light.js';
import {bankBrush} from './bank-light.js';
import {sandFace,sandSampler,beachBrush} from './canvas-strand.js';
import {canvasStrata,reliefAxes} from './canvas-strata.js';
import {reliefBatches,visibleRelief} from './canvas-terrain.js';
import {roadInk} from './road-ink.js';
import {canvasMotor,panelFrame} from './canvas-motor.js';
import {foundryURL} from './paving-light.js';
import {canvasRoad,ironSampler} from './canvas-road.js';
import {terrainSampler} from './terrain-sampler.js';
import {visitRamp,projectRamp} from './apron-models.js';
import {assembleHarbor,visitInstruments} from './harbor-models.js';
import {craftPose,craftPoint,deckMotion,isWatercraft} from './harbor-motion.js';
import {actorFloor} from './walk-surfaces.js';
import {actorColor} from './human-appearance.js';
import {createCastDetail} from './cast-detail.js';
import {waveTile} from './coastal-light.js';
import {coastField,sampleCoast} from './coast-field.js';
import {projectInterior} from './tern-interior.js';
import {ternRig,ternFill} from './tern-light.js';
import {projectFlight} from './flight-art.js';
import {flatArtwork} from './court-paint.js';
import {resinBrush} from './lane-resin.js';
import {alleyFill,laneContacts} from './lane-light.js';
import {visitLanes,projectLane,laneLight,hallEnclosed} from './bowling-alley.js';
import {finishes,parkLight,parkExposure,visitCourts,projectCourt} from './court-models.js';
import {drawSportScene} from './sport-art.js';
import {placeTalus,projectTalus,talusBrush} from './talus.js';
import {projectStreet} from './avenue.js';
import {projectQuays,waterfrontLights} from './quay-art.js';
import {projectPacket} from './island-fleet.js';
import {projectSign} from './transit-signs.js';
import {coachRig,coachOf,coachFill,coachSurface} from './coach-light.js';
import {projectTransit,serviceDetail} from './transit-art.js';
import {glassVersion,projectWindow,windowDetail,RIGID_LOAD} from './glazing.js';
import {canvasShade,axleShade,axleMask} from './street-shade.js';
import {wheelDetail,loadWheels,UPRIGHT} from './wheel-detail.js';
import {fitWheels,canvasSweep} from './canvas-wheels.js';
import {assembleMotor,steeringColumn,turnSteeringWheel,wheelFit} from './studio-motor.js';
import {roadSpec} from './motor-catalog.js';
import {visitExplosionParticles,explosionLights,explosionCamera} from './explosion-effects.js';
import {cornerMesh} from './corner-art.js';
import {visitRecreationProp} from './recreation-art.js';
import {cameraRight} from './look-controls.js';
import {ferryFilm} from './matinee-screen.js';
import {wallVisibility} from './wall-visibility.js';
import {hiddenResident} from './room-visibility.js';
import {windowSun} from './room-lighting.js';
import {projectRoom,textureTriangle} from './room-mesh.js';
import {visitPoliceRound} from './police-fire.js';
import {visitAirSupport} from './response-models.js';
import {visitSkyTraffic} from './sky-traffic-art.js';
import {isBloodEffect,visitBloodEffect,visitActorInjuries} from './blood-effects.js';
import {dispatchBoxMesh} from './courier.js';
import {cabinDimensions,seatedActors,glassMaterial,rotateDoor,seatedMotion,visibleFromSeat,visitDashboard} from './vehicle-cabin.js';
import {exteriorHalfSpace} from './room-street.js';
import {drawWildlife,wildlifeContacts,drawExhibits} from './wildlife-draw.js';
import {captureRainRoofs,cloudCover,createWeatherEffects,skyFlash} from './weather-effects.js';
import {createStormPanorama} from './storm-sky.js';
import {suitcaseMesh} from './hotel-luggage.js';
import {samplerMesh} from './marina-sampler.js';
import {isExposureSet,exposureMesh} from './exposure-scenery.js';
import {basketGeometry} from './shopping.js';
import {cinematicActorGeometry} from './cinematic-props.js';
import {actorElevation,actorMovement,articulatePoint} from './actor-model.js';
import {lensLit} from './road-signals.js';
import {lampPower,lampGlows} from './lamp-grid.js';
import {createPavementLighting} from './road-lighting.js';
import {fragments} from './collision-fragments.js';
import {canvasGrove} from './grove-canvas.js';
import {drawBuildingMesh,buildingLevel} from './building-models.js';
import {createSceneryStream} from './state-scenery.js';
import {createRoadPose} from './surface-pose.js';
import {vehicleDamageProfile} from './bodywork.js';
import {visitRadiatorSteam} from './steam.js';
import {addStreetDetails,lampBroken,createSurfaceTexture,createVehicleTrails,createWheelAnimation,deformVehiclePoint,getSoftwareVehicleGeometry,surfaceMaterial} from './render.js';
// Canvas raster path for mobile and embedded browsers that disable GPU contexts.
// The flat world is sampled in perspective. True 3D polygons carry the rest of the scene.
const TAU=Math.PI*2, CELL=38;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const rgb=c=>{
  if(Array.isArray(c))return c.map(v=>v*255);
  let n=Number.parseInt(String(c||'#969199').replace('#',''),16);return [n>>16,(n>>8)&255,n&255];
};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const css=a=>'rgb('+a.map(v=>Math.round(clamp(v,0,255))).join(',')+')';
const px=a=>(255<<24)|(clamp(a[2]+.5,0,255)<<16)|(clamp(a[1]+.5,0,255)<<8)|(clamp(a[0]+.5,0,255)|0);
const vec=(x,y,z)=>[x,y,z];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function unit(v){const m=Math.hypot(...v)||1;return v.map(t=>t/m)}
const palette=new Map(),materials=[];
function colorIndex(c){const key=c||'#999999';if(!palette.has(key)){palette.set(key,materials.length);materials.push(rgb(c));}return palette.get(key)}
function makeBuilder(){
 const tiles=new Map(),relief=new Map(),ground=[],shadows=[],banks=[];
 function add(points,col,mat=0,solid=false,landscape=false,normal=null,rock=false,planks=null){
  const ink=col?.encode?col:null;
  if(ink?.walk){col='#b2aa9f';mat=17}
  else if(ink||col==='#545767'||col==='#565967'){col='#4c4e54';mat=8}
  if(col==='#a89e84')col='#887f6b';
  const n=normal||unit(cross(minus(points[1],points[0]),minus(points[2],points[0]))),cx=points.reduce((v,p)=>v+p[0],0)/points.length,
   cy=points.reduce((v,p)=>v+p[1],0)/points.length,cz=points.reduce((v,p)=>v+p[2],0)/points.length;
  if(!landscape && Math.abs(n[1])>.999 && cy<.1){
   if(mat!==3&&cy>=-.1)ground.push({points,col,cy});
   if(!ink)return;
   landscape=true;
  }
  // Culling uses the centroid. Half the bounding-box diagonal only
  // encloses a box about its midpoint, which can cut off the long end
  // of a narrow triangle as it crosses the camera plane.
  let r2=0;
  for(const p of points)r2=Math.max(r2,(p[0]-cx)**2+(p[1]-cy)**2+(p[2]-cz)**2);
  const rad=Math.sqrt(r2),area=Math.hypot(...cross(minus(points[1],points[0]),minus(points[2],points[0])))*(points.length===3?.5:1);
  if(area<(mat===35||ink||mat===36||mat===37||mat===8?1e-7:.005) || cy<-.3&&mat!==202&&mat!==203)return;
  const grid=landscape?relief:tiles,step=landscape?480:CELL;
  const id=Math.floor(cx/step)+","+Math.floor(cz/step);
  if(!grid.has(id))grid.set(id,{x:(Math.floor(cx/step)+.5)*step,z:(Math.floor(cz/step)+.5)*step,faces:[]});
  let material=surfaceMaterial(col,mat);
  if(material===14&&cy>1.3){
   const seed=Math.sin(Math.floor(cx*.52)*13.19+Math.floor(cy*.82)*7.23+Math.floor(cz*.52)*31.71)*23457.32;
   if(seed-Math.floor(seed)>.70)material=18;
  }
  const f={points,cx,cy,cz,n,id:colorIndex(col),mat:material,rad,area,solid,ink,rock};
  if(planks)f.planks=timberFrame(points,planks);
  grid.get(id).faces.push(f);
 }
 function quad(a,b,c,d,col,m=0){
  // Individual window bays let rooms switch on separately after sunset.
  const span=m===2&&b[1]-a[1]>.45?Math.hypot(c[0]-b[0],c[2]-b[2]):0;
  if(span<5.7){add([a,b,c,d],col,m,true);return;}
  const bays=Math.min(10,Math.round(span/2.25));
  const lerp=(p,q,t)=>p.map((value,i)=>value+(q[i]-value)*t);
  let base=a,upper=b;
  for(let i=1;i<=bays;i++){
   const nextBase=lerp(a,d,i/bays),nextUpper=lerp(b,c,i/bays);
   add([base,upper,nextUpper,nextBase],col,m,true);base=nextBase;upper=nextUpper;
  }
 }
 function box(x,y,z,w,h,d,col,a=0,mat=0){
  if(h<.04 && y<.09)return;
  const co=Math.cos(a),si=Math.sin(a),p=(i,j,k)=>[x+i*w*.5*co-k*d*.5*si,y+j*h*.5,z+i*w*.5*si+k*d*.5*co];
  const b0=p(-1,-1,-1),b1=p(1,-1,-1),b2=p(1,-1,1),b3=p(-1,-1,1),t0=p(-1,1,-1),t1=p(1,1,-1),t2=p(1,1,1),t3=p(-1,1,1);
  quad(b0,t0,t1,b1,col,mat);quad(b1,t1,t2,b2,col,mat);quad(b2,t2,t3,b3,col,mat);quad(b3,t3,t0,b0,col,mat);quad(t0,t3,t2,t1,col,mat);
  if(y-h/2>.25)quad(b0,b1,b2,b3,col,mat);
  if(y-h/2<.12 && h>3.3 && w>3 && d>3) shadows.push({x,z,w,d,h});
 }
 function cyl(x,y,z,rb,rt,h,col,sides=8,mat=0){
  const n=Math.min(8,sides),top=[];
  for(let i=0;i<n;i++){
   const a=i*TAU/n,b=(i+1)*TAU/n,pp=(angle,r,yy)=>[x+Math.sin(angle)*r,yy,z+Math.cos(angle)*r];
   const p=pp(a,rb,y-h/2),q=pp(b,rb,y-h/2),r=pp(b,rt,y+h/2),s=pp(a,rt,y+h/2);
   if(rt&&rb)quad(p,q,r,s,col,mat);else if(rb)add([p,q,s],col,mat,true);else add([q,r,s],col,mat,true);
   top.push(s);
  }
  if(rt)add(top,col,mat,true);
 }
 function architecture(site){
  const [x,y,z,,c,s,sx,sz]=site.root,i=Math.floor(x/CELL),j=Math.floor(z/CELL),id=i+','+j;
  if(!tiles.has(id))tiles.set(id,{x:(i+.5)*CELL,z:(j+.5)*CELL,faces:[]});
  const cell=tiles.get(id);
  (cell.buildings??=[]).push(site);
  if(!site.open&&y<.12)shadows.push({x,z,w:14*sx*Math.abs(c)+12*sz*Math.abs(s),
   d:12*sz*Math.abs(c)+14*sx*Math.abs(s),h:site.top-y-3});
 }
 function tri(a,b,c,col,mat=0,n,field,contact,bones,tones){
  if(mat===202){
   if(Math.max(a[1],b[1],c[1])<=-.62)return;
   const points=[a,b,c];
   add(points,col,mat,false,true,n,sandFace(points,field,tones,colorIndex));
  }else if(mat===203){
   // A canal wall can span several street cells. Frustum-test the
   // whole face like the hills, never just the cell at its centroid.
   if(a[1]===b[1])banks.push([a,b]);
   add([a,b,c],col,mat,true,true);
  }else add([a,b,c],col,mat,false,false,null,false,mat===199?tones:null);
 }
 return {roadInk,ground,tiles,relief,shadows,banks,architecture,box,cyl,quad,
   farMeadow:(...points)=>ground.push({points,col:'#78865f',cy:-.038}),
   terrainTri:(a,b,c,col,mat=0,n,field,contact,bones,tones)=>add([a,b,c],col,mat,false,true,n,!!tones),
   tri,water(){},material(){}};
}
function groundTexture(builder,world,filterEdges=false){
 const b=world.bounds,spanX=b.maxX-b.minX,spanZ=b.maxZ-b.minZ;
 const s=Math.min(2.1,3100/Math.max(spanX,spanZ),Math.sqrt(3900000/(spanX*spanZ)));
 const w=Math.ceil(spanX*s),h=Math.ceil(spanZ*s);
 const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;const ctx=sheet.getContext('2d',{willReadFrequently:true});
 const water='#5d9fa2',sea=colorIndex(water);ctx.fillStyle=water;ctx.fillRect(0,0,w,h);ctx.setTransform(s,0,0,s,-b.minX*s,-b.minZ*s);
 for(const f of builder.ground.sort((a,b)=>a.cy-b.cy)){
  if(f.cy>.048&&f.cy<.082&&f.col!=='#565967')continue;
  colorIndex(f.col);ctx.fillStyle=f.col;ctx.beginPath();f.points.forEach((p,i)=>i?ctx.lineTo(p[0],p[2]):ctx.moveTo(p[0],p[2]));ctx.closePath();ctx.fill();
  // Close antialias seams between triangles cut from the same large surface.
  ctx.lineWidth=Math.min(.60,1/s);ctx.strokeStyle=f.col;ctx.stroke();
 }
 // Contact shadows are baked after linework, so tall structures ground the view.
 ctx.fillStyle='rgba(58,52,73,.16)';
 for(const p of builder.shadows){
  const l=p.x-p.w/2,r=p.x+p.w/2,t=p.z-p.d/2,bt=p.z+p.d/2,dx=Math.min(13,p.h*.37),dz=Math.min(9,p.h*.23);
  ctx.beginPath();ctx.moveTo(l,t);ctx.lineTo(r,t);ctx.lineTo(r+dx,t+dz);ctx.lineTo(r+dx,bt+dz);ctx.lineTo(l+dx,bt+dz);ctx.lineTo(l,bt);ctx.fill();
 }
 const bytes=ctx.getImageData(0,0,w,h).data,indices=new Uint16Array(w*h),cache=new Map();
 // There are only a few dozen authored ground colors. Keep antialiasing and shadows
 // through a quantized color cache while lighting the texture with one palette per frame.
 for(let i=0,j=0;j<indices.length;i+=4,j++){
  const r=bytes[i],g=bytes[i+1],b=bytes[i+2],k=(r>>3)*1024+(g>>3)*32+(b>>3);
  let id=cache.get(k);if(id===undefined){id=colorIndex('#'+((r<<16)+(g<<8)+b).toString(16).padStart(6,'0'));cache.set(k,id)}indices[j]=id;
 }
 const known=Array.from(new Set(builder.ground.map(f=>f.col))).filter(c=>typeof c==='string').map(c=>({color:rgb(c),mat:surfaceMaterial(c)}));
 known.push({color:rgb(water),mat:3},{color:rgb('#439da1'),mat:3});
 const grass=colorIndex('#718865'),forest=colorIndex('#647d58'),city=colorIndex('#9ba784'),sand=colorIndex('#efcda1');
 const types=new Uint8Array(materials.length);
 for(const id of cache.values()){
  const sample=materials[id];let best=Infinity;
  for(const v of known){
   const error=v.color.reduce((d,c,k)=>d+(c-sample[k])**2,0);
   if(error<best){best=error;types[id]=v.mat;}
  }
 }
 types[sea]=3;types[grass]=9;types[forest]=9;types[city]=9;types[sand]=16;
 const bank=bankMask(builder.banks,b.minX,b.minZ,w,h,s);
 const seaKey=(93>>3)*1024+(159>>3)*32+(162>>3);
 // A local texel covers almost half a metre. Blend just boundary texels
 // around a road or pier so diagonal edges stay smooth at walking distance.
 const edges=filterEdges?new Uint8Array(indices.length):null;
 if(edges)for(let z=0;z<h-1;z++)for(let x=0;x<w-1;x++){
  const i=z*w+x,id=indices[i];
  if(id!==indices[i+1]||id!==indices[i+w]||id!==indices[i+w+1])edges[i]=1;
 }
 return {indices,types,edges,grass,forest,city,sand,bank,w,h,s,x:b.minX,z:b.minZ,sea:cache.get(seaKey)??sea};
}
function distantVehicle(car,crush){
 const faces=[];
 const mesh={tri:(a,b,c,col,mat)=>{
  let pts=[a,b,c];
  if(crush&&mat!==23&&mat!==24&&mat!==UPRIGHT&&mat!==RIGID_LOAD){
   if((mat===4||mat===19||mat===31)&&Math.abs(a[2])>1.8&&lampBroken(crush,a[0],a[2])){
    mat=0;col='#34363c';
   }
   pts=pts.map(p=>deformVehiclePoint(p,crush));
  }
  faces.push({pts,col,mat});
 }};
 if(isWatercraft(car.style))assembleHarbor(mesh,car.style,car.color,true);
 else assembleMotor(mesh,roadSpec(car),car.color,'far');
 return faces;
}
export function createSoftwareRenderer(canvas,buildWorld){
 const roomWalls=wallVisibility([]);
  const castDetail=createCastDetail(true),paintPanel=flatArtwork(finishes);
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');
 const stage=makeBuilder(),nearbyRoofs=captureRainRoofs(stage),world=buildWorld(stage);addStreetDetails(stage,world);
 const hills=reliefBatches(stage.relief),strata=canvasStrata(world.ridgeTexture);
 const iron=canvasStrata(world.roads?.some(r=>r.roadClass==='local')?foundryURL:null,undefined,ironSampler);
 const cedar=canvasStrata(world.cedarTexture,undefined,cedarSampler);
 const drift=canvasStrata(world.strand?.texture,undefined,sandSampler);
 const grove=canvasGrove();
 const landscapeReady=Promise.all([strata.ready,cedar.ready,drift.ready,grove.ready,iron.ready,loadWheels()]).then(([rocks])=>rocks);
 const airport=world.venues?.find(v=>v.ramp);
 // Only fit the Blender templates in sight. Keep recently used levels
 // bounded even when a driver travels the whole regional map.
 const fitted=new Map();
 function fit(site,level){
  const last=fitted.get(site);
  if(last)fitted.delete(site);
  let cells=last?.level===level?last.cells:null;
  if(!cells){
   const model=makeBuilder();
   drawBuildingMesh(model,site,level);
   cells=model.tiles;
  }
  fitted.set(site,{level,cells});
  if(fitted.size>160)fitted.delete(fitted.keys().next().value);
  return cells;
 }
 const foliage=createSceneryStream(world,(x,z,lod)=>{
  const tile=makeBuilder(),trees=[],street=[],rocks=[];
  tile.talus=p=>rocks.push(placeTalus(p));
  tile.street=p=>street.push(p);
  tile.plant=t=>{
    const item=grove.plant(t);
    if(item)trees.push(item);
    return !!item;
  };
  world.drawSceneryTile(tile,x,z,lod);
  return {cells:tile.tiles,trees,street,rocks};
 },()=>{},2);
 const atlas=groundTexture(stage,world),pavementLighting=createPavementLighting();
 const coast=world.coastMask?coastField(world.coastMask,world.bounds,1024):null;
 const heightAt=world.heightAt||(()=>0),roadPose=createRoadPose(world);
 const visitWeather=createWeatherEffects(world,lampBroken,vehicleDamageProfile,nearbyRoofs);
 const particleColors=new Map(),softStamps=new Map(),swimWake=createSwimWake();
 let stormPanorama;
 const ocean=waveTile().data,materialTile=createSurfaceTexture(),trails=createVehicleTrails(world.heightAt),wheelPose=createWheelAnimation();
 const broad=atlas.s<1;
 const localSources=broad?stage.ground.map(f=>{
  const x=f.points.map(p=>p[0]),z=f.points.map(p=>p[2]);
  return {f,minX:Math.min(...x),maxX:Math.max(...x),minZ:Math.min(...z),maxZ:Math.max(...z)};
 }):null;
 const localShadows=broad?stage.shadows.slice():null;
 let localAtlas=null,localX=Infinity,localZ=Infinity;
 function refreshLocalGround(x,z){
  if(!broad||Math.abs(x-localX)<48&&Math.abs(z-localZ)<48)return;
  localX=x;localZ=z;
  const radius=150,minX=x-radius,maxX=x+radius,minZ=z-radius,maxZ=z+radius;
  const ground=localSources.filter(f=>f.maxX>=minX&&f.minX<=maxX&&f.maxZ>=minZ&&f.minZ<=maxZ).map(s=>s.f);
  const shadows=localShadows.filter(p=>Math.abs(p.x-x)<radius+p.w/2+14&&Math.abs(p.z-z)<radius+p.d/2+14);
  localAtlas=groundTexture({ground,shadows,banks:stage.banks},{bounds:{minX,maxX,minZ,maxZ}},true);
 }
 const stripes=stage.ground.filter(f=>f.cy>=.048&&f.cy<.082 || f.col==='#958d8e').map(f=>{
  const mid=f.points.reduce((v,p)=>[v[0]+p[0]/f.points.length,v[1]+p[2]/f.points.length],[0,0]);
  return {...f,x:mid[0],z:mid[1],radius:Math.max(...f.points.map(p=>Math.hypot(p[0]-mid[0],p[2]-mid[1])))};
 });
 stage.ground.length=0;stage.shadows.length=0;
 let nearbyCells=[],nearbyMarks=[],previousCell='';
 const markTiles=new Map(),markCell=128;
 for(const mark of stripes){
  const xs=mark.points.map(p=>p[0]),zs=mark.points.map(p=>p[2]);
  for(let x=Math.floor(Math.min(...xs)/markCell);x<=Math.floor(Math.max(...xs)/markCell);x++){
   for(let z=Math.floor(Math.min(...zs)/markCell);z<=Math.floor(Math.max(...zs)/markCell);z++){
    const key=x+','+z;
    if(!markTiles.has(key))markTiles.set(key,[]);
    markTiles.get(key).push(mark);
   }
  }
 }
 const nearWatercraft=new WeakSet();
 const cabinOrigin=ternRig({x:0,y:0,z:0,a:0,bank:0,pitch:0});
 const wheelLevel=wheelDetail();
 const queue=[],glazing=[],timeNow=()=>performance.now(),vehicles=new Map(),damagedVehicles=new WeakMap();
 function detailedVehicle(style,color,crush,livery,model,driver){
  const raw=getSoftwareVehicleGeometry(style,color||'#ab7972',crush,livery,model,driver),vertices=[],faces=[],ids=new Map();
  const vertex=(i,prop)=>{
   const key=[raw[i],raw[i+1],raw[i+2],prop].join(',');
   if(!ids.has(key)){ids.set(key,vertices.length);vertices.push([raw[i],raw[i+1],raw[i+2],prop]);}return ids.get(key);
  };
  for(let i=0;i<raw.length;i+=30){
   const mat=raw[i+9],prop=mat===20?1:mat===23||mat===24?2:mat===34||mat===39?3:mat===21?4:0, col='#'+[6,7,8].map(j=>clamp(Math.round(raw[i+j]*255),0,255).toString(16).padStart(2,'0')).join('');
   const face={idx:[vertex(i,prop),vertex(i+10,prop),vertex(i+20,prop)],n:[raw[i+3],raw[i+4],raw[i+5]],mat,id:colorIndex(col)};
   if(mat===1||mat===34||glassMaterial(mat)){
     face.n1=[raw[i+13],raw[i+14],raw[i+15]];
     face.n2=[raw[i+23],raw[i+24],raw[i+25]];
   }
   faces.push(face);
  }
  return {faces,vertices};
 }
 function vehicleModel(car,detailed,driver=false){
  const key=glassVersion(car)+car.style+car.color+(car.livery||'')+'/'+(car.model||'');
  const crush=car.crush?.some(v=>v>0)&&!['boat','plane','seaplane'].includes(car.style)?vehicleDamageProfile(car):null;
  let entry;
  if(crush){
   entry=damagedVehicles.get(car);
   // Impacts mutate the four zones in place. Keep a copy so subsequent hits rebuild this car alone.
   if(!entry||entry.key!==key||entry.zones.length!==crush.length||entry.zones.some((v,i)=>v!==crush[i])){
    entry={key,zones:crush.slice()};damagedVehicles.set(car,entry);
   }
  }else{
   damagedVehicles.delete(car);
   entry=vehicles.get(key);
   if(!entry){
    // Keep colour/model variants bounded across long journeys and rental swaps.
    if(vehicles.size>=72)vehicles.delete(vehicles.keys().next().value);
    entry={};vehicles.set(key,entry);
   }
  }
  if(driver)return entry.driver||(entry.driver=detailedVehicle(car.style,car.color,crush,car.livery,car.model,true));
  if(detailed)return entry.near||(entry.near=detailedVehicle(car.style,car.color,crush,car.livery,car.model));
  return entry.far||(entry.far=distantVehicle(car,crush));
 }
 const cloudLayer=docCanvas(768,144),cloudCtx=cloudLayer.getContext('2d');
 const cloudImage=cloudCtx.createImageData(cloudLayer.width,cloudLayer.height);
 const texture=materialTile.data;
 const {sampleTile,reliefTone,filtered}=terrainSampler(materialTile);
 const grassField=meadowField(filtered);
 for(let y=0;y<144;y++)for(let x=0;x<768;x++){
  const u=x/768,alt=y/144;
  const fetch=(dx,dy,channel)=>texture[(((Math.floor(dy)&127)*128+(Math.floor(dx)&127))*4)+channel]/255;
  const stretch=fetch(u*256,alt*82,2),coarse=fetch(u*512,alt*165,2),grain=fetch(u*1024,alt*395,0);
  const density=clamp((stretch*.50+coarse*.32+grain*.18-.47)*3.5,0,1);
  const edge=clamp(alt*7,0,1)*clamp((1-alt)*9,0,1);
  const depth=clamp(.29+coarse*.49+alt*.19,0,1),j=(y*768+x)*4;
  cloudImage.data[j]=184+depth*70;cloudImage.data[j+1]=163+depth*79;cloudImage.data[j+2]=177+depth*55;
  cloudImage.data[j+3]=Math.round(156*density*density*edge);
 }
 cloudCtx.putImageData(cloudImage,0,0);
 const shot=docCanvas(1,1),groundCtx=shot.getContext('2d',{alpha:true}),objects=docCanvas(1,1),objectCtx=objects.getContext('2d');
 let cabinCache=null;
 let objectImage,zBuffer,colorBuffer;const strokeColors=new Map();
 function strokeCss(packed){
  let color=strokeColors.get(packed);
  if(!color){color='rgb('+(packed&255)+','+((packed>>8)&255)+','+((packed>>16)&255)+')';strokeColors.set(packed,color);}
  return color;
 }
 let lowRes=null,packed=null,dayBin=-999,lighting={},shades=[],paletteLength=0,performanceScale=1,average=19,frames=0;
 let lastTime=-1,disposed=false;
 function docCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function lightingFor(day,cloud,flash){
  const bin=Math.round(day*180)*512+Math.round(cloud*12)*24+Math.round(flash*10);
  if(bin===dayBin&&paletteLength===materials.length)return;
  dayBin=bin;paletteLength=materials.length;
  const el=-Math.cos(day*TAU),light=clamp((el+.26)/.42,0,1),dusk=(1-clamp(Math.abs(el)/.70,0,1))*light;
  let horizon=mix(mix([72,84,106],[194,217,224],light),[251,185,156],dusk);
  horizon=mix(horizon,mix([45,55,68],[128,149,157],light),cloud*.98).map(v=>v+flash*85);
  let zenith=mix(mix([25,34,55],[62,150,194],light),[112,126,173],dusk*.91);
  zenith=mix(zenith,mix([16,21,30],[55,71,88],light),cloud).map(v=>v+flash*71);
  const sea=mix(mix(mix([46,76,89],[73,150,151],light),[126,152,156],dusk*.38),horizon,.42*cloud);
  const sun=[-Math.sin((day-.5)*TAU)*.6,Math.max(.27,el),-.60];
  lighting={el,light,dusk,horizon,zenith,sea,sun:unit(sun)};
  shades=new Uint32Array(12*materials.length);
  for(let n=0;n<12;n++){
   const fog=n/11*.70;
   for(let i=0;i<materials.length;i++){
    const base=materials[i].map((v,k)=>(v*(.67+.37*light)+(1-light)*[3,5,8][k])*(1+([.06,.01,-.03][k])*dusk)*(1-cloud*[.36,.31,.27][k])+flash*34);
    shades[n*materials.length+i]=px(mix((i===atlas.sea||i===localAtlas?.sea)?sea:base,horizon,fog));
   }
  }
 }
 function sky(w,h,horizonY,yaw,time,day,cloud,flash){
  const {horizon,zenith,dusk,light}=lighting;
  const gr=ctx.createLinearGradient(0,0,0,Math.max(h*.19,horizonY));gr.addColorStop(0,css(zenith));gr.addColorStop(.64,css(mix(zenith,horizon,.48)));
  gr.addColorStop(1,css(horizon));ctx.fillStyle=gr;ctx.fillRect(0,0,w,h);
  const wrap=t=>(t%1+1)%1,az=yaw/TAU;
  if(light<.39){
   ctx.fillStyle='rgba(248,245,220,.60)';
   for(let j=0;j<48;j++){const x=wrap(Math.sin(j*15.13)*235.31-az)*w*2-w*.5;const y=wrap(j*.678)*Math.max(1,horizonY-20);ctx.fillRect(x,y,j%11===0?1.7:1,1)}
  }
  // Thin bands of maritime cumulus drift across a panorama tied to compass direction.
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,Math.max(1,horizonY));ctx.clip();
  const panorama=w*3,cloudX=wrap(-az+time*.00008)*panorama,cloudH=Math.max(h*.65,horizonY);
  ctx.globalAlpha=.19+.68*light;
  for(let k=-1;k<=1;k++){
   const x=cloudX+k*panorama;
   if(x<w&&x+panorama>0)ctx.drawImage(cloudLayer,x,horizonY-cloudH,panorama,cloudH);
  }
  ctx.globalAlpha=1;
  const sunYaw=Math.atan2(lighting.sun[0],-lighting.sun[2]),rel=Math.atan2(Math.sin(sunYaw-yaw),Math.cos(sunYaw-yaw));
  const sx=w*.50+rel*w*.92,sy=horizonY-(.12+.65*Math.max(0,lighting.el))*h;
  if(light>.18 && sx>-90&&sx<w+90){
   const r=Math.max(7,Math.min(w,h)*.034),glow=ctx.createRadialGradient(sx,sy,r*.55,sx,sy,r*4.7);
   glow.addColorStop(0,'rgba(255,224,169,.60)');glow.addColorStop(1,'rgba(255,208,163,0)');
   ctx.fillStyle=glow;ctx.fillRect(sx-r*4.7,sy-r*4.7,r*9.4,r*9.4);
   ctx.fillStyle=dusk>.28?'#ffdfae':'#fff2cf';ctx.beginPath();ctx.arc(sx,sy,r,0,TAU);ctx.fill();
  }
  if(cloud>.01){
   if(!stormPanorama)stormPanorama=createStormPanorama();
   const offset=wrap(-az+time*.00038)*panorama;
   const height=Math.max(h*.66,horizonY);
   ctx.globalAlpha=cloud;
   for(let k=-1;k<=1;k++){
    const x=offset+k*panorama;
    if(x>=w||x+panorama<=0)continue;
    if(light<.995){ctx.globalAlpha=cloud;ctx.drawImage(stormPanorama.night,x,horizonY-height,panorama,height)}
    if(light>.005){ctx.globalAlpha=cloud*light;ctx.drawImage(stormPanorama.day,x,horizonY-height,panorama,height)}
   }
   if(flash>.001){ctx.globalAlpha=flash*.39;ctx.fillStyle='#b9cad8';ctx.fillRect(0,0,w,horizonY)}
  }
  ctx.restore();
 }
 const streetShade=canvasShade(world),coachwork=canvasMotor(world,stage,foliage,heightAt);
 let previousEye=null,previousLook=null;
 function draw(frame){
  if(disposed||!frame.cam)return false;
  frame={...frame,cam:explosionCamera(frame.cam,frame.sky,frame.reducedMotion)};
  const now=timeNow();if(!frame.forceRender&&lastTime>=0&&now-lastTime<29)return false;lastTime=now;
  const {cam}=frame,camPos=[cam.x,cam.y,cam.z],forward=unit([cam.tx-cam.x,cam.ty-cam.y,cam.tz-cam.z]);
  let right=cameraRight(forward,cam.viewHeading),up=cross(right,forward);
  const cw=Math.max(1,canvas.clientWidth||canvas.width),ch=Math.max(1,canvas.clientHeight||canvas.height),size=Math.min(1.12,Math.sqrt(410000/(cw*ch)))*performanceScale;
  const vw=Math.max(4,Math.round(cw*size)),vh=Math.max(4,Math.round(ch*size));
  if(canvas.width!==vw||canvas.height!==vh){canvas.width=vw;canvas.height=vh}
  // Ground is sampled one horizontal line at a time. In an airliner
  // only this background needs overscan. Its fixed-size sampling buffer
  // covers a wider footprint through a bank without reallocating.
  const cabin=frame.flight&&cam.cabin;
  const margin=cabin?Math.abs(Math.sin(cam.roll||0)):cam.overscan||0;
  let w=vw+2*Math.ceil(.5*vh*margin),h=vh+2*Math.ceil(.5*vw*margin);
  if(margin){
    ctx.save();ctx.translate(.5*vw,.5*vh);ctx.rotate(-cam.roll);ctx.translate(-.5*w,-.5*h);
  }
  const fov=clamp(cam.fov||64,cam.spyglass?1.3:cam.optics?20:32,100),lens=vh/(2*Math.tan(fov*Math.PI/360));
  let xlim=w/(2*lens),ylim=h/(2*lens);
  const horizonY=h*.5+lens*forward[1]/Math.max(.08,up[1]);
  const day=Number.isFinite(frame.day)?frame.day:.72,cloud=cloudCover(frame),rain=frame.weather?.rain||0,wet=frame.weather?.wetness||0,flash=skyFlash(frame);
  refreshLocalGround(cam.x,cam.z);lightingFor(day,cloud,flash);
  sky(w,h,horizonY,Math.atan2(forward[0],-forward[2]),frame.time||0,day,cloud,flash);
  const gw=Math.max(4,Math.round((cabin?vw:w)*.83)),gh=Math.max(4,Math.round((cabin?vh:h)*.83));
  if(!lowRes||lowRes.width!==gw||lowRes.height!==gh){shot.width=gw;shot.height=gh;lowRes=groundCtx.createImageData(gw,gh);packed=new Uint32Array(lowRes.data.buffer)}
  const minRow=clamp(Math.floor(horizonY*gh/h),0,gh),scalePer=2*xlim/gw,sharp=materials.length;
  const waterTime=frame.reducedMotion?0:(frame.time||0)*128;
  const haze=.06363/((frame.flight?32+Math.min(1,frame.flight.y/370)*125:32)*(1-.47*rain));
  const fieldStep=previousEye?Math.hypot(cam.x-previousEye[0],cam.z-previousEye[2]):0;
  const meadow=meadowPaint(grassField,shades[atlas.grass],lighting.horizon,haze,
    fieldStep<1.8?Math.min(.74,fieldStep*2.48):0);
  const groundShade=cam.y<53;
  if(groundShade)streetShade.update(cam.x,cam.z);
  const localReach=98/Math.sqrt(1+xlim*xlim);
  const spotlights=(frame.airUnits||[]).map(u=>u.beam).filter(b=>b&&Math.hypot(b.x-cam.x,b.z-cam.z)<160);
  const blastLight=explosionLights(frame.sky,camPos);
  function warmBlast(color,x,y,z){
    let power=0;
    for(let i=0;i<8;i+=4){const strength=blastLight[i+3];if(!strength)continue;
      const reach=strength*7,rr=(x-blastLight[i])**2+(y-blastLight[i+1])**2+(z-blastLight[i+2])**2;
      if(rr<reach*reach)power+=Math.min(1.4,strength)*(1-rr/(reach*reach))**2;
    }
    if(!power)return color;
    return px([Math.min(255,(color&255)+power*95),Math.min(255,((color>>8)&255)+power*42),Math.min(255,((color>>16)&255)+power*10)]);
  }
  function litPixel(color,x,z){
    if(blastLight[3]||blastLight[7])color=warmBlast(color,x,0,z);
    let amount=0;
    for(const b of spotlights){const d=((x-b.x)**2+(z-b.z)**2)/(b.r*b.r);if(d<1)amount=Math.max(amount,(1-d)**2*.59)}
    if(!amount)return color;
    const r=color&255,g=color>>8&255,b=color>>16&255;
    return (0xff000000|((b+(239-b)*amount)<<16)|((g+(238-g)*amount)<<8)|(r+(230-r)*amount))>>>0;
  }
  for(let row=minRow;row<gh;row++){
   const ny=(.5-(row+.5)/gh)*ylim*2,ry=forward[1]+up[1]*ny;
   const t=(-.04-cam.y)/Math.min(-.00001,ry),fog=clamp(Math.floor((t-25)/((frame.flight?32+Math.min(1,frame.flight.y/370)*125:32)*(1-.47*rain))),0,11),base=fog*sharp,start=row*gw;
   const current=localAtlas&&t<localReach?localAtlas:atlas;
   const contactRow=groundShade&&t<52;
   const {indices:ti,types,w:tw,h:th,s:sc,sea,bank}=current,texScale=8/sc;
   const dx=t*right[0]*scalePer*sc,dz=t*right[2]*scalePer*sc;
   let xx=(cam.x-current.x+t*(forward[0]-right[0]*xlim+up[0]*ny))*sc,zz=(cam.z-current.z+t*(forward[2]-right[2]*xlim+up[2]*ny))*sc;
   // Fade grain when a pixel spans several texels on a grazing surface.
   const footprint=t*scalePer*8/Math.max(.035,-ry);
   const nearTexture=clamp((4-footprint)/3,0,1),seaDepth=clamp((t-4)/240,0,1);
   for(let j=0;j<gw;j++,xx+=dx,zz+=dz){
    const ix=Math.floor(xx),iz=Math.floor(zz),key=ix>=0&&iz>=0&&ix<tw&&iz<th?iz*tw+ix:-1;
    let idx=key>=0?ti[key]:sea;
    const bankPixel=bank&&(bank[key>>3]&(1<<(key&7)))&&world.coastMask?.shoreline&&
      (types[idx]===3||types[idx]===9||types[idx]===16);
    if(bankPixel){
     const kind=world.coastMask.shoreline(current.x+xx/sc,current.z+zz/sc);
     idx=kind==='water'?sea:kind==='city'?current.city:kind==='sand'?current.sand:current.grass;
    }
    if((idx===current.grass||idx===current.forest)&&(!current.edges||!current.edges[key])){
     const x=current.x+xx/sc,z=current.z+zz/sc,color=meadow(x,z,t,footprint/8);
     const shaded=contactRow?streetShade.shade(color,x,z,cam):color;
     packed[start+j]=spotlights.length?litPixel(shaded,x,z):shaded;
     continue;
    }
    let packedColor=shades[base+idx];
    if(current.edges&&!bankPixel){
     const x0=Math.floor(xx-.5),z0=Math.floor(zz-.5),i=z0*tw+x0;
     if(current.edges[i]){
      const u=xx-.5-x0,v=zz-.5-z0;
      const a=shades[base+ti[i]],b=shades[base+ti[i+1]],c=shades[base+ti[i+tw]],d=shades[base+ti[i+tw+1]];
      const w0=(1-u)*(1-v),w1=u*(1-v),w2=(1-u)*v,w3=u*v;
      const r=(a&255)*w0+(b&255)*w1+(c&255)*w2+(d&255)*w3;
      const g=(a>>8&255)*w0+(b>>8&255)*w1+(c>>8&255)*w2+(d>>8&255)*w3;
      const blue=(a>>16&255)*w0+(b>>16&255)*w1+(c>>16&255)*w2+(d>>16&255)*w3;
      packedColor=0xff000000|blue<<16|g<<8|r;
     }
    }
    const mat=types[idx];
    if(mat===3||nearTexture>0&&mat||frame.flight&&mat===9){
     const tx=xx*texScale+current.x*8,tz=zz*texScale+current.z*8;
     let offset=0;
     if(mat===3&&seaDepth<1){
      // Same swell spectrum as WebGL. Fade the shortest waves first
      // as a row projects across more metres of the surface.
      const a=sampleTile(.2192*tx+.007*waterTime,.2192*tz-.011*waterTime,2,ocean)-127.5;
      const b=sampleTile(.525*tx-.34*tz-.013*waterTime,.34*tx+.525*tz-.026*waterTime,2,ocean)-127.5;
      const ripple=nearTexture>0?(sampleTile(.867*tx+1.78*tz+.041*waterTime,
        -1.78*tx+.867*tz+.017*waterTime,2,ocean)-127.5)*nearTexture:0;
      offset=(a*.123+b*.171*nearTexture+ripple*.092+Math.max(0,ripple+a*.34+b*.45-73)*.49)*(1-seaDepth);
     }else if(mat===8)offset=(sampleTile(tx,tz,0)-128)*.16*nearTexture;
     else if(mat===9||mat===16)offset=(sampleTile(tx,tz,1)-128)*.16*nearTexture;
     else if(mat===17)offset=((sampleTile(tx,tz,0)-128)*.048-(12*Math.max(0,1-Math.min(Math.abs(tx-22*Math.round(tx/22)),Math.abs(tz-22*Math.round(tz/22))))))*nearTexture;
     let r=(packedColor&255)+offset,g=(packedColor>>8&255)+offset,b=(packedColor>>16&255)+offset;
     if(mat===3&&coast){
      const depth=sampleCoast(coast,tx*.125,tz*.125)-128;
      const bar=clamp(1-depth/23,0,1),deep=clamp((depth-13)/98,0,1);
      const scale=(.42+.57*lighting.light)*(1-fog*.069);
      r+=scale*(bar*34-deep*53-12);g+=scale*(bar*48-deep*62+12);b+=scale*(bar*26-deep*31+14);
     }else if(mat===9&&frame.flight){
      const greens=(sampleTile(tx*.026,tz*.026,0)-128)*.33;
      r+=greens-7;g+=greens;b+=greens-5;
     }
     if(mat===8&&wet>.01){
      const patch=sampleTile(tx*.125,tz*.125,1)/255;
      const puddle=clamp((patch-.31)*2.25,0,1);
      const mirror=wet*(.16+.84*puddle)*(.09+.44*clamp((t-2)/26,0,1));
      const dark=(1-wet*.32)*(1-mirror);
      r=r*dark+lighting.horizon[0]*mirror;g=g*dark+lighting.horizon[1]*mirror;b=b*dark+lighting.horizon[2]*mirror;
     }
     packedColor=0xff000000|(clamp(b,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(r,0,255);
    }
    if(contactRow&&mat!==3)packedColor=streetShade.shade(packedColor,current.x+xx/sc,current.z+zz/sc,cam);
    packed[start+j]=spotlights.length?litPixel(packedColor,current.x+xx/sc,current.z+zz/sc):packedColor;
   }
  }
  if(minRow<gh){groundCtx.putImageData(lowRes,0,0,0,minRow,gw,gh-minRow);ctx.drawImage(shot,0,minRow,gw,gh-minRow,0,minRow*h/gh,w,(gh-minRow)*h/gh)}
  if(cabin&&margin){
    // Project directly into the final pixel grid. Resampling the
    // overhead trim, faces and seat edges after rotation made them crawl.
    ctx.restore();w=vw;h=vh;xlim=w/(2*lens);ylim=h/(2*lens);
    right=cameraRight(forward,cam.viewHeading,cam.roll);up=cross(right,forward);
  }
  queue.length=0;glazing.length=0;
  let carCoverage=1,coach=null;
  const near=cam.spyglass?3.24:.24,far=cam.spyglass?1024:performanceScale<.79?140:200,cut=performanceScale<.79?2.0:.65;
  const shadeCache=new Map(),{horizon,sun,light,dusk}=lighting;
  const shade=(id,shadeBin,fog,mat)=>{
   const index=((id*24+shadeBin)*13+fog)*256+mat;
   let c=shadeCache.get(index);if(c)return c;
   const source=materials[id],scatter=shadeBin/15,exposure=(.67+.39*scatter)*(.66+.36*light);
   let base=source.map((v,i)=>(v*exposure+(1-light)*[3,5,8][i])*(1+[.08,.010,-.035][i]*dusk)*(1-cloud*[.36,.32,.27][i])+flash*39);
   if(mat===8&&wet>.01)base=mix(base.map(v=>v*(1-.33*wet)),horizon,wet*(.14+.11*scatter));
   if(mat===1||mat===24||mat===34)base=mix(base,mix(lighting.zenith,horizon,.53),.045+.12*scatter);
   if(mat===2)base=mix(base,mix(lighting.zenith,horizon,.33+.30*scatter),.19+.15*scatter);
   if(mat===14||mat===18){
    base=mix(base,mix(lighting.zenith,horizon,.59),.14+.22*scatter);
    if(mat===18)base=mix(base,[233,187,125],Math.max(0,.78-light)*.91);
   }
   if(mat===15)base=mix(base,source,.35+.45*(1-light));
   if(mat===19)base=source.map(v=>v*.85);
   if(mat===31)base=source.map(v=>v*.60);
   if(mat===22)base=source.map(v=>Math.min(255,v*1.55+13));
   if(mat===4)base=mix(base,source,.77);
   if(mat===-32)base=source.map((v,i)=>v*([.64,.77,.844][i]+scatter*.299)+[1,7,12][i]);
   if(mat===29)base=mix(base,[255,233,186],Math.max(1-light,rain*.71));
   if(mat===30)base=mix(base,source.map(v=>v*.84),.78*(1-light));
   if(mat>=40&&mat<172)base=lensLit(mat,frame.simTime??frame.time??0)?source.map(v=>Math.min(255,v*1.23+5)):source.map(v=>17+v*.08);
   c=px(mix(base,horizon,fog*.043));shadeCache.set(index,c);return c;
  };
  // Project the actual 3D cabin from its metric seat coordinates.
  // World geometry remains in the ordinary view, including the terrain
  // and runway that are visible through the open windows.
  let brush=null;
  const finishBall=p=>resinBrush(p,camPos,forward,right,up,w,h,lens,alley?.house);
  const alley=!cabin&&laneLight(world.recreationSites,camPos);
  const enclosed=hallEnclosed(alley,camPos,forward,right,up,xlim,ylim);
  const park=!cabin&&parkLight(world.recreationSites,camPos,light,rain);
  const local=cabin&&cam.local;
  const along=local&&unit(minus(local.aim,local.eye));
  const side=local&&cameraRight(along);
  const above=local&&cross(side,along);
  const planeSun=local&&ternRig(frame.flight).fromWorld(...sun);
  const planeUp=local&&ternRig(frame.flight).fromWorld(0,1,0);
  const cameraPoint=p=>{
    if(coach===cabinOrigin){
      const v=minus(p,local.eye);return [dot(v,side),dot(v,above),dot(v,along)];
    }
    const x=p[0]-cam.x,y=p[1]-cam.y,z=p[2]-cam.z;
    return [x*right[0]+y*right[1]+z*right[2],x*up[0]+y*up[1]+z*up[2],x*forward[0]+y*forward[1]+z*forward[2]];
  };
  const nearClip=verts=>{
   let last=verts[verts.length-1],lastOk=last[2]>=near,out=[];
   for(const v of verts){const ok=v[2]>=near;
    if(lastOk!==ok){const t=(near-last[2])/(v[2]-last[2]);out.push([last[0]+t*(v[0]-last[0]),last[1]+t*(v[1]-last[1]),near])}
    if(ok)out.push(v);last=v;lastOk=ok;
   }return out;
  };
  const door=cam.streetClip;
  const clip=door?{x:door.x-.09*Math.sin(door.a),z:door.z+.09*Math.cos(door.a),nx:Math.sin(door.a),nz:-Math.cos(door.a)}:null;
  const painted=[],land=[];
  const travel=previousEye?minus(camPos,previousEye):null;
  const roadCamera={cam,w,h,lens,right,up,forward,travel:travel&&dot(travel,travel)<144?travel:null};
  const sight=previousLook?minus(forward,previousLook):null;
  roadCamera.sweep=sight&&dot(sight,sight)<.11?sight:null;
  const flow=roadCamera.travel&&roadCamera.sweep?
    [dot(travel,right),-dot(travel,up),dot(travel,forward),dot(sight,right),-dot(sight,up)]:null;
  previousEye=camPos;previousLook=forward;
  const hillside=meadowBrush(roadCamera,meadow);
  const materialAxes=reliefAxes(roadCamera,reliefTone,strata.sample);
  const lines=[colorIndex('#e8e7d9'),colorIndex('#e4b65b'),colorIndex('#746f68'),colorIndex('#c5aa69')];
  let bodyFinish=null,rimFinish=null;
  function emit(points,id,n,mat,cz,area,solid=false,depthBias=0,opacity=1,projected=null,panel=null,ink=null,rock=false,planks=null){
   if(clip){points=exteriorHalfSpace(points,clip);if(points.length<3)return}
   let points3=projected||points.map(cameraPoint);
   if(points3.every(p=>p[2]<near)||points3.every(p=>p[0]<-p[2]*xlim)||points3.every(p=>p[0]>p[2]*xlim)||points3.every(p=>p[1]<-p[2]*ylim)||points3.every(p=>p[1]>p[2]*ylim))return;
   const clipped=points3.some(p=>p[2]<near);
   if(clipped){points3=nearClip(points3);if(points3.length<3)return}
   const xy=new Array(points3.length*2),iz=new Array(points3.length);let depth=0;
   for(let i=0;i<points3.length;i++){const v=points3[i],inv=lens/v[2];xy[i*2]=w*.5+v[0]*inv;xy[i*2+1]=h*.5-v[1]*inv;iz[i]=1/v[2];depth+=v[2]}
   let area2=0;for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2)area2+=xy[j]*xy[i+1]-xy[i]*xy[j+1];
   if(Math.abs(area2)<(ink||mat===8||mat===36||mat===37||mat===202?.001:mat>=40||mat===35?.065:cut) || solid&&area2>0)return;
   const incidence=dot(n,coach===cabinOrigin?planeSun:sun);
   const facing=solid?incidence:rock?Math.max(0,incidence):Math.abs(incidence);
   const nd=.83*facing+.17*Math.max(0,coach===cabinOrigin?dot(n,planeUp):n[1]);
   if(panel){id=colorIndex('#ffffff');cz=cameraPoint([panel.cx,panel.cy,panel.cz])[2]}
   const slope=mat===36&&!rock?.corners;
   const fog=mat===203||slope?0:clamp(Math.floor(Math.max(0,cz-30)/(cam.spyglass?86-rain*29:17-rain*7)),0,12);
   let color=shade(id,clamp(Math.round((.42+.55*nd)*15),0,15),fog,mat),middle=points[0];
   // An illuminated cabin strip has its own output. Sun direction must
   // never modulate it through a bank or a refresh of the depth layer.
   if(coach?.tern&&mat===4)color=px(materials[id].map(c=>c*1.025));
   if(coach&&mat!==4&&!glassMaterial(mat)){
    let x=0,y=0,z=0;
    for(const p of points){x+=p[0];y+=p[1];z+=p[2]}
    middle=[x/points.length,y/points.length,z/points.length];
    const interior=(coach.tern?ternFill:coachFill)(coach,middle,area2>0?[-n[0],-n[1],-n[2]]:n,light*(1-cloud*.54));
    if(interior){
     const source=materials[id],{weight,power}=interior;
     const blend=weight*(1-fog*.043);
     color=px(mix([color&255,color>>8&255,color>>16&255],
      [source[0]*power+3,source[1]*(power*.96+.023)+4,source[2]*(power*.89+.082)+6],blend));
    }
   }
   if(park&&mat!==4&&!coach&&cz<140){
    const power=parkExposure(park,panel?[panel.cx,panel.y+.2,panel.cz]:middle,!!panel);
    if(power>0){
     const source=materials[id];
     color=px([(color&255)+power*(11+.29*source[0]),
       (color>>8&255)+power*(10+.27*source[1]),(color>>16&255)+power*(9+.23*source[2])]);
    }
   }
   if(alley&&!coach&&cz<74){
    const point=panel?[panel.cx,panel.cy,panel.cz]:middle;
    const fill=alleyFill(alley,point,n,area2>0,mat,materials[id]);
    if(fill)color=px(fill);
   }
   if(blastLight[3]||blastLight[7])color=warmBlast(color,middle[0],middle[1],middle[2]);
   if(panel){
    const {texture,uv}=paintPanel(panel,points3,cam,right,up,forward);
    queue.push({xy,iz,uv,texture,tint:color,depth:depth/points3.length,color,alpha:1,coverage:1});
    return;
   }
   const alpha=glassMaterial(mat)?bodyFinish?.inside?.142:.36+.061*(bodyFinish?.weight||0):opacity;
   // The texture footprint expands at grazing angles. On a triangle
   // at depth d the projected cosine is plane distance / d. Check the
   // closest vertex so a large triangle never swaps detail at its centre.
   let earth=0;
   if(slope||mat===203||(mat===36||mat===37||mat===202||planks&&cedar.sample)&&points3.some(p=>p[2]<140)){
     const a=points[0];
     const plane=Math.abs((a[0]-cam.x)*n[0]+(a[1]-cam.y)*n[1]+(a[2]-cam.z)*n[2]);
     const axis=planks?timberAxes(roadCamera,planks,cedar.sample):rock&&mat===36&&materialAxes.shelf?
       Math.abs(n[1])>.73?materialAxes.shelf:Math.abs(n[0])>Math.abs(n[2])?materialAxes.east:materialAxes.north:
       materialAxes.flat;
     earth={axis,scale:1/(lens*Math.max(.01,plane))};
   }
   let polish=slope?hillside:mat>=192&&mat<196?brush:rimFinish;
   if(bodyFinish&&!clipped&&points.length===3)polish=coachwork.paint(bodyFinish,points,xy,iz);
   if(earth&&mat===203)polish=bankBrush(roadCamera,earth,filtered,n,light,waterTime/128,id===colorIndex('#968e82'),horizon,cam.spyglass?86-rain*29:17-rain*7);
   if(earth&&rock?.sand)polish=beachBrush(roadCamera,rock,earth,drift.sample,c=>{
     const light=.83*Math.max(0,dot(c.n,sun))+.17*Math.max(0,c.n[1]);
     return shade(c.id,Math.round((.42+.55*light)*15),fog,202);
   },waterTime/128,light,horizon,world.watch);
   if(earth&&rock?.corners)polish=talusBrush(rock,roadCamera,earth,c=>{
     const light=.83*Math.max(0,dot(c.n,sun))+.17*Math.max(0,c.n[1]);
     return shade(c.id??=colorIndex(c.color),Math.round((.42+.55*light)*15),fog,36);
   });
   if(ink&&points3.some(p=>p[2]<240)){
     const bin=clamp(Math.round((.42+.55*nd)*15),0,15);
     const [white,yellow,fill,hatch]=lines.map(id=>shade(id,bin,fog,8));
     polish=canvasRoad(ink,roadCamera,points[0],n,{white,yellow,fill,hatch,metal:iron.sample,
       contact:groundShade?streetShade.shade:null,grain:filtered});
   }
   // Roads and hills both sample their material per pixel. Opaque
   // objects hide the road, and the road hides the ground beneath it.
   // Let their depth reject those texture lookups before shading.
   const layer=alpha<1?glazing:earth?land:ink?painted:queue;
   layer.push({xy,iz,depth:depth/points3.length+depthBias,color,alpha,polish,coverage:carCoverage,earth});
  }
  // Project roads and their paint at screen resolution. Stripes are thinner than a texel.
  const cellX=Math.floor(cam.x/CELL),cellZ=Math.floor(cam.z/CELL),span=cam.spyglass?28:8,currentCell=cellX+','+cellZ+','+span;
  if(currentCell!==previousCell){
   previousCell=currentCell;nearbyCells=[];
   for(let x=cellX-span;x<=cellX+span;x++)for(let z=cellZ-span;z<=cellZ+span;z++){
    const tile=stage.tiles.get(x+','+z);
    if(tile)nearbyCells.push(tile);
   }
   const marks=new Set();
   const mx=Math.floor(cam.x/markCell),mz=Math.floor(cam.z/markCell);
   for(let x=mx-2;x<=mx+2;x++)for(let z=mz-2;z<=mz+2;z++){
    const section=markTiles.get(x+','+z);
    if(section)for(const mark of section)marks.add(mark);
   }
   nearbyMarks=[...marks].sort((a,b)=>a.cy-b.cy);
  }
  for(const mark of nearbyMarks){
   const dx=mark.x-cam.x,dz=mark.z-cam.z;
   const reach=mark.col==='#eee9cf'?170:mark.cy>=.075?23:mark.cy>.048?135:52;
   if(Math.abs(dx)>reach+mark.radius||Math.abs(dz)>reach+mark.radius)continue;
   const d=dx*forward[0]+dz*forward[2];if(d+mark.radius<near||d-mark.radius>reach)continue;
   const count=queue.length;emit(mark.points,colorIndex(mark.col),[0,1,0],wet>.01?surfaceMaterial(mark.col):0,Math.max(near,d),1,false);
   if(queue.length===count)continue;
   // Arrows and crosswalks must also clear the elevated asphalt layer.
   const poly=queue[count],xy=poly.xy;
   ctx.fillStyle=strokeCss(poly.color);ctx.beginPath();ctx.moveTo(xy[0],xy[1]);for(let j=2;j<xy.length;j+=2)ctx.lineTo(xy[j],xy[j+1]);ctx.closePath();ctx.fill();if(mark.cy<.049||mark.col==='#565967'){ctx.lineWidth=.60;ctx.strokeStyle=ctx.fillStyle;ctx.stroke()}
  }
  trails.update(frame);
  trails.visit((a,b,c,d,opacity,wet)=>{
   const poly=nearClip([a,b,c,d].map(cameraPoint));
   if(poly.length<3)return;
   ctx.fillStyle=(wet?'rgba(188,222,219,':'rgba(26,30,35,')+opacity+')';ctx.beginPath();
   for(let i=0;i<poly.length;i++){
    const q=poly[i],x=w*.5+q[0]*lens/q[2],y=h*.5-q[1]*lens/q[2];
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
   }
   ctx.closePath();ctx.fill();
  });
  if(!enclosed&&hills.length){
   visibleRelief(hills,cam,forward,right,up,xlim,ylim,near,performanceScale<.79?2800:4000,
    world.hiddenFrom?.(cam),(p,d)=>emit(p.points,p.id,p.n,p.mat,d,p.area,p.solid,0,1,null,null,p.ink,p.rock));
  }
  foliage?.update(cam.x,cam.z);
  const breeze=frame.reducedMotion?0:1+rain;
  function renderTile(tile){
   const xx=tile.x-cam.x,zz=tile.z-cam.z,zFlat=xx*forward[0]+zz*forward[2],side=xx*right[0]+zz*right[2];
   if(zFlat< -44||zFlat>far+47||Math.abs(side)>Math.max(0,zFlat)*xlim+47)return;
   if(tile.buildings)for(const site of tile.buildings){
    const [x,,z]=site.root,r=site.radius;
    const [sx,sy,depth]=cameraPoint([x,site.mid,z]);
    if(depth+r<near||depth-r>far||Math.abs(sx)>Math.max(0,depth)*xlim+r*(1+xlim)||
      Math.abs(sy)>Math.max(0,depth)*ylim+r*(1+ylim))continue;
    const lod=buildingLevel(site,cam.x,cam.y,cam.z);
    if(lod===3)continue;
    for(const cell of fit(site,lod).values())renderTile(cell);
   }
   for(const p of tile.faces){
    const x=p.cx-cam.x,y=p.cy-cam.y,z=p.cz-cam.z,d=x*forward[0]+y*forward[1]+z*forward[2],r=p.rad;
    if(d+r<near||d-r>far||Math.abs(x*right[0]+y*right[1]+z*right[2])>Math.max(0,d)*xlim+r*(1+xlim))continue;
    if(p.mat<40&&p.mat!==35&&p.area*lens*lens/Math.max(1,d*d)<cut*(d>80?4:1))continue;
    const side=p.n[0]*x+p.n[1]*y+p.n[2]*z;if(p.solid&&side>=.0001)continue;
    if(p.mat===28&&breeze){
      const points=p.points.map(([x,y,z])=>{
        const air=x*.58+z*.32+(frame.time||0)*1.34,s=Math.sin(air)*breeze;
        return [x+.073*s,y+.042*Math.sin(air*1.62+y)*breeze,z+.039*s];
      });
      emit(points,p.id,p.n,p.mat,d,p.area,p.solid);
    }else emit(p.points,p.id,p.n,p.mat,d,p.area,p.solid,0,1,null,null,p.ink,false,p.planks);
   }
  }
  if(!enclosed)for(const tile of nearbyCells)renderTile(tile);
  const leafyView={cam,flow,cameraPoint,w,h,lens,xlim,ylim,near,far,light,cloud,queue,wind:breeze,time:frame.time||0,
    barkTint(points,color){
      const n=unit(cross(minus(points[1],points[0]),minus(points[2],points[0])));
      const nd=.83*Math.max(0,dot(n,sun))+.17*Math.max(0,n[1]);
      const c=shade(colorIndex(color),Math.round((.42+.55*nd)*15),0,0);
      return px([(c&255)*1.38,(c>>8&255)*1.38,(c>>16&255)*1.38]);
    },
    opaque(points,color,d){
      const n=unit(cross(minus(points[1],points[0]),minus(points[2],points[0])));
      emit(points,colorIndex(color),n,0,d,1,false);
    }
  };
  if(!enclosed)foliage?.forEach(({cells,trees})=>{
    for(const tile of cells.values())renderTile(tile);
    grove.draw(trees,leafyView);
  });
  function dynamic(pts,col,mat=0,bias=0){
   const n=unit(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0]))),c=cameraPoint(pts[0]);
   emit(pts,colorIndex(col),n,mat,c[2],2,false,bias);
  }
  // A ground-level ellipse is covered when the road is reprojected.
  // Blend once against its finished pixels with normal depth testing.
  function paintAxles(x,y,z,ux,uy,uz,vx,vy,vz,color,alpha){
   const corner=(i,j)=>[x+i*ux+j*vx,y+i*uy+j*vy,z+i*uz+j*vz];
   const p=[corner(-1,-1),corner(-1,1),corner(1,1),corner(1,-1)];
   const start=glazing.length;
   emit(p,colorIndex('#070910'),[0,1,0],0,cameraPoint(p[0])[2],1,false,0,alpha);
   if(start<glazing.length){
    glazing[start].color=0xff100907;
    glazing[start].mask=axleMask(roadCamera,x,z,ux,uz,vx,vz);
   }
  }
  function shadow(x,z,radX,radZ,a=0,opacity=.30,floor){
   const p=[];for(let i=0;i<12;i++){const ang=TAU*i/12,u=Math.cos(ang)*radX,v=Math.sin(ang)*radZ;const xx=x+Math.cos(a)*u-Math.sin(a)*v,zz=z+Math.sin(a)*u+Math.cos(a)*v;p.push([xx,floor==null?heightAt(xx,zz)+.065:floor+.019,zz])}
   if(floor!=null){
    emit(p,colorIndex('#242538'),[0,1,0],0,cameraPoint(p[0])[2],1,false,0,opacity);return;
   }
   const v=p.map(cameraPoint);if(v.some(q=>q[2]<near))return;
   ctx.fillStyle='rgba(28,28,39,'+opacity+')';ctx.beginPath();v.forEach((q,i)=>{const sx=w/2+q[0]*lens/q[2],sy=h/2-q[1]*lens/q[2];if(i)ctx.lineTo(sx,sy);else ctx.moveTo(sx,sy)});ctx.closePath();ctx.fill();
  }
  if(!enclosed)world.roadProps?.drawNear(cam.x,cam.z,far,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat));
  if(!enclosed)visitSkyTraffic(frame.sky,camPos,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat));
  if(!enclosed)world.shopContacts?.(camPos,shadow);
  if(alley)laneContacts(alley,frame,shadow);
  drawSportScene(frame.sport,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat),p=>{
    brush=p.name==='HouseBall'?finishBall(p):null;
    if(p.name!=='Pin'&&p.name!=='HouseBall')return true;
    return p.blur>.35||Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z)>(p.name==='Pin'?1.91:2.64);
  });
  brush=null;
  const visible=(x,y,z,r)=>{
   const [side,high,depth]=cameraPoint([x,y,z]);
   return depth+r>=near&&depth-r<=far&&Math.abs(side)<=Math.max(0,depth)*xlim+r*(1+xlim)&&Math.abs(high)<=Math.max(0,depth)*ylim+r*(1+ylim);
  };
  const roomCover=frame.rooms?.length&&roomWalls(cam,null,w/h,frame.rooms);
  function fixtureFace(pts,col,mat,screen,face,panel=null){
    if(!screen&&!panel)return dynamic(pts,col,mat);
    if(!screen)screen=pts.map(cameraPoint);
    const a=screen[0];
    if(a[2]<near&&screen.every(p=>p[2]<near)||
       a[0]<-a[2]*xlim&&screen.every(p=>p[0]<-p[2]*xlim)||
       a[0]>a[2]*xlim&&screen.every(p=>p[0]>p[2]*xlim))return;
    const n=face.normal??=unit(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0])));
    emit(pts,face.dye??=colorIndex(col),n,mat,a[2],2,false,0,1,clip?null:screen,panel);
  }
  if(!enclosed)projectTalus(foliage,frame,camPos,visible,f=>{
    emit(f.pts,f.dye??=colorIndex(f.hex),f.n,36,cameraPoint(f.pts[0])[2],2,false,0,1,null,null,null,f);
  });
  if(!enclosed)projectStreet(foliage,frame,camPos,visible,fixtureFace,clip?null:cameraPoint);
  if(airport)visitRamp(airport,camPos,frame,visible,true,
    (part,level,angle)=>{
      if(level&&part.contact)shadow(part.x,part.z,...part.contact,angle,.34,part.y);
      projectRamp(part,level,angle,fixtureFace,clip?null:cameraPoint);
    },roomCover);
  visitCourts(world.recreationSites,camPos,frame,visible,true,
    (part,level,rows,display)=>projectCourt(part,level,rows,display,
      (pts,col,mat,screen,face)=>fixtureFace(pts,col,mat,screen,face,mat===35?part:null),
      clip?null:cameraPoint),roomCover);
  visitLanes(world.recreationSites,camPos,frame,visible,true,
    (part,level,display)=>{
      if(part.model==='RackBall')brush=finishBall(part);
      projectLane(part,level,
        (pts,col,mat,screen,face)=>fixtureFace(pts,col,mat,screen,face,mat===197||mat===198?part:null),
        clip?null:cameraPoint,display);
      brush=null;
    },roomCover);
  visitAirSupport(frame.airUnits,camPos,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat),visible);
  visitDashboard(frame,roadPose,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat));
  visitInstruments(frame,camPos,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat));
  let roomLight=null;
  for(const room of frame.rooms||[])projectRoom(room,cameraPoint,{
    w,h,lens,near,cam,roomCover,forward,right,up,sun:room.scene.daylight&&windowSun(day,light,cloud),
    defer:brush=>{roomLight??=brush}
  },queue,glazing);
  const riders=[];
  // Keep at most one colour and depth layer for the rigid fittings.
  // When a reader lifts a card the camera moves continuously, so bypass
  // the cache. All people, moving parts and the view outside remain live.
  const stable=local&&!cam.moving;
  const surface=stable?[w,h,cut,dayBin,cam.fov,cam.window||0,...local.eye,...local.aim].join('/'):'';
  let refreshCabin=null;
  if(!local)cabinCache=null;
  if(frame.flight){
    coach=local?cabinOrigin:cabin?ternRig(frame.flight):null;
    const fit=surface?(world,draw,cam)=>{
      if(cabinCache?.key===surface)return;
      const start=queue.length;
      projectInterior(world,draw,cam);
      refreshCabin=queue.splice(start);
    }:undefined;
    projectFlight(frame.flight,dynamic,cabin&&cam,local?p=>p:undefined,fit);coach=null;
  }
  if(!enclosed&&world.quays)projectQuays(world,frame,camPos,(x,y,z,r)=>{
    const [u,v,d]=cameraPoint([x,y,z]);
    return d>=-r&&d<far+r&&Math.abs(u)<Math.max(0,d)*xlim+r*1.72&&Math.abs(v)<Math.max(0,d)*ylim+r*1.41;
  },dynamic,cedar.sample?(pts,col,mat,uv)=>{
    const n=unit(cross(minus(pts[1],pts[0]),minus(pts[2],pts[0]))),c=cameraPoint(pts[0]);
    const grain=c[2]<104&&timberFrame(pts,uv);
    emit(pts,colorIndex(col),n,mat,c[2],2,false,0,1,null,null,null,false,grain);
  }:null);
  const pane=frame.sunriseWindow;
  if(!enclosed&&pane){
   const [x,y,d]=cameraPoint([pane.x,pane.y+.984,pane.z]);
   if(d>-1.6&&d<far+1.6&&Math.abs(x)<Math.max(d,0)*xlim+3&&Math.abs(y)<Math.max(d,0)*ylim+2.5){
    const level=windowDetail(pane,camPos);
    if(level)projectWindow(pane,level,dynamic);
   }
  }
  for(const sign of frame.departures||[])projectSign(sign,dynamic);
  for(const v of frame.ferries||[]){
   const pc=cameraPoint([v.x,2.5,v.z]);
   if(pc[2]<-10||pc[2]>far+10||Math.abs(pc[0])>Math.max(0,pc[2])*xlim+12)continue;
   projectPacket(v,frame,camPos,dynamic);
  }
  for(const v of frame.transit||[]){
   const pc=cameraPoint([v.x,v.y,v.z]);
   if(pc[2]<-7||pc[2]>far||Math.abs(pc[0])>Math.max(0,pc[2])*xlim+7)continue;
   if(v.kind==='bus'&&pc[2]<75)shadow(v.x,v.z,v.shuttle?1.35:1.73,v.shuttle?3.52:5.4,v.a,.33);
   const detail=serviceDetail(v,cam.x,cam.y,cam.z,true);
   coach=detail?coachRig(v):null;
   projectTransit(v,detail,dynamic);
   coach=null;
  }
  let paintCars;
  for(const v of frame.cars||[]){
   const pose=roadPose(v),baseY=pose.height+(v.y||0);
   const pc=cameraPoint([v.x,baseY,v.z]);if(pc[2]<-8||pc[2]>far||Math.abs(pc[0])>Math.max(0,pc[2])*xlim+6)continue;
   carCoverage=clamp((far-pc[2])/(far*.42),0,1);
   const craft=isWatercraft(v.style)?craftPose(v,frame):null;
   if(pc[2]<100&&!craft)riders.push(...seatedActors(v,camPos,pose,wheelPose(v,frame.time||0)[1]/.52,frame.simTime,cam.driverView));
   if(pc[2]<53&&!craft)axleShade(v,pose,wheelFit(v.style),camPos,paintAxles);
   const distance=Math.hypot(cam.x-v.x,cam.z-v.z);
   const close=craft?v.occupied||distance<(nearWatercraft.has(v)?42:35):distance<(v.occupied||v.boarding?38:25);
   if(craft){if(close)nearWatercraft.add(v);else nearWatercraft.delete(v)}
   if(close){
    const model=vehicleModel(v,true,cam.driverView&&v.occupied),a=v.a||0,co=Math.cos(a),si=Math.sin(a);
    const af=craft?.spin||0,cf=Math.cos(af),sf=Math.sin(af);
    const bank=craft?.bank??-(v.roll||0),pitch=craft?.pitch??(v.bodyPitch||0);
    const cb=Math.cos(bank),sb=Math.sin(bank),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const yy=craft?craft.y:baseY+.012;
    const wheel=wheelPose(v,frame.time||0),cw=Math.cos(wheel[0]),sw=Math.sin(wheel[0]),ct=Math.cos(wheel[1]),st=Math.sin(wheel[1]);
    const bc=Math.cos(pose.bank),bs=Math.sin(pose.bank),pcos=Math.cos(pose.pitch),psin=Math.sin(pose.pitch);
    const door=cabinDimensions(v.style),angle=v.boarding?.doorAngle||v.officerOnFoot?.doorAngle||v.passengerOnFoot?.doorAngle||0;
    const rightAngle=v.boarding?.rightDoorAngle||v.officerOnFoot?.rightDoorAngle||v.passengerOnFoot?.rightDoorAngle||0;
    const column=craft?null:steeringColumn(roadSpec(v),wheel[1]);
    const fit=!craft&&wheelFit(v.style);
    const replace=fit&&!(cam.driverView&&v.occupied)&&
      wheelLevel(v,fit.r*lens/Math.max(.1,Math.hypot(distance,yy+fit.r-cam.y)-1.2));
    const pts=model.vertices.map(([u,h,z,prop])=>{
     if(replace&&prop===2)return null;
     if(prop===4)[u,h,z]=turnSteeringWheel(u,h,z,column);
     if(prop===3){
       const rightAngle=v.boarding?.rightDoorAngle||v.officerOnFoot?.rightDoorAngle||v.passengerOnFoot?.rightDoorAngle||0;
       if(u<0&&angle)[u,z]=rotateDoor(u,z,door,angle);
       if(u>0&&rightAngle){[u,z]=rotateDoor(-u,z,door,rightAngle);u=-u}
     }
     if(prop===2){
      const front=z<0,axle=wheel[2]*(front?-.59:.58),height=h-wheel[3],depth=z-axle;
      h=height*cw-depth*sw+wheel[3];z=height*sw+depth*cw+axle;
      if(front){
       const hub=Math.sign(u)*(fit.w-.076),side=u-hub,offset=z-axle;
       u=side*ct-offset*st+hub;z=side*st+offset*ct+axle;
      }
     }
     if(prop===1){h-=2.16;[u,h]=[cf*u-sf*h,sf*u+cf*h];h+=2.16}
     if(prop!==2&&(bank||pitch)){const pivot=craft?.pivot??.47;h-=pivot;[u,h]=[cb*u+sb*h,-sb*u+cb*h];[h,z]=[cp*h-sp*z,sp*h+cp*z];h+=pivot}
     if(pose.bank||pose.pitch){[u,h]=[bc*u+bs*h,-bs*u+bc*h];[h,z]=[pcos*h-psin*z,psin*h+pcos*z]}
     return [v.x+u*co-z*si,yy+h,v.z+u*si+z*co];
    });
    const blink=v.hazards&&Math.floor((frame.simTime??frame.time??0)*2.6)%2===0;
    if(!craft&&distance<20)paintCars??=coachwork.prepare(frame.cars,camPos,lighting,cloud,dayBin);
    const glaze=paintCars&&!craft&&distance<20?{
      basis:panelFrame(a,bank,pitch,pose.bank,pose.pitch),
      weight:clamp((20-distance)/7,0,1),inside:cam.driverView&&v.occupied
    }:null;
    for(const f of model.faces){
     if(replace&&(f.mat===23||f.mat===24))continue;
     const p=f.idx.map(i=>pts[i]),nn=f.n;
     const n=craft?unit(cross(minus(p[1],p[0]),minus(p[2],p[0]))):
       [nn[0]*co-nn[2]*si,nn[1],nn[0]*si+nn[2]*co];
     // The mesh includes two-sided glazing, wing plates, spokes and coachwork.
     // Per-pixel depth selects their visible side, as in the GPU path.
     const flashing=(v.emergencyLights||(v.driver==='police'&&v.policeDuty==='response'));
     const beacon=f.mat===6||f.mat===7;
     const pulse=beacon&&flashing&&(Math.sin((frame.time||0)*13)>0)===(f.mat===6);
     const mat=f.mat===31&&blink||f.mat===19&&v.braking||pulse?22:beacon?0:f.mat;
     if(glaze&&f.n1){
       glaze.face=f;
       glaze.rotation=mat===34||mat===39?model.vertices[f.idx[0]][0]<0?angle:-rightAngle:0;
       bodyFinish=glaze;
     }
     emit(p,f.id,n,mat,pc[2],1,false);
     bodyFinish=null;
    }
    if(replace){
     const axes=panelFrame(a,0,0,pose.bank,pose.pitch);
     const rim=roadSpec(v).rim;
     const filter=canvasSweep(roadCamera,rim,v.speed||0,wheel[0],light*(1-cloud*.285));
     fitWheels(fit,rim,wheel,(p,q,t,color,mat,n)=>{
       emit([p,q,t],colorIndex(color),n,mat,pc[2],1,true);
     },axes,[v.x,yy,v.z],(x,y,z,r,lateral,up,long)=>{
       const [u,h,d]=cameraPoint([x,y,z]);
       if(d+r*1.1<=near||Math.abs(u)>=(d+r*1.1)*xlim+r*1.1||Math.abs(h)>=(d+r*1.1)*ylim+r*1.1)return false;
       rimFinish=filter&&filter(x,y,z,r,lateral,up,long);
       return true;
     });
     rimFinish=null;
    }
   }else{
    const a=v.a||0,co=Math.cos(a),si=Math.sin(a),y=baseY;
    const sx=Math.tan(pose.bank),sz=Math.tan(pose.pitch);
    let rotating=false;
    const cf=craft&&Math.cos(craft.spin),sf=craft&&Math.sin(craft.spin);
    const worldPoint=craft?([x,b,z])=>{
     if(rotating)[x,b]=[cf*x-sf*(b-2.16),sf*x+cf*(b-2.16)+2.16];
     const [u,h,w]=craftPoint(craft,x,b,z);
     return [v.x+u*co-w*si,craft.y+h,v.z+u*si+w*co];
    }:([u,h,w])=>[v.x+u*co-w*si,y+h-u*sx-w*sz,v.z+u*si+w*co];
    const responding=(v.emergencyLights||(v.driver==='police'&&v.policeDuty==='response')),beacon=Math.sin((frame.time||0)*13);
    for(const face of vehicleModel(v,false)){
     rotating=face.mat===20;
     const pulse=responding&&((face.mat===6&&beacon>0)||(face.mat===7&&beacon<0));
     const flash=face.mat===31&&v.hazards&&Math.floor((frame.simTime??frame.time??0)*2.6)%2===0;
     const mat=pulse||flash||face.mat===19&&v.braking?22:face.mat===6||face.mat===7?0:face.mat;
     dynamic(face.pts.map(worldPoint),face.col,mat);
    }
   }
  }
  carCoverage=1;
  const animalShadow=wildlifeContacts(world.landHeightAt||heightAt,
   (x,y,z,u,v,a,opacity,animal)=>shadow(x,z,u*.78,v*.78,a,opacity*.62,animal.floor));
  const animalFace=(a,b,c,color,mat)=>dynamic([a,b,c],color,mat);
  drawWildlife(frame.wildlife,camPos,visible,animalFace,true,animalShadow);
  drawExhibits(frame.rooms,camPos,visible,animalFace,true,animalShadow);
  swimWake.begin();
  for(const p of [...(frame.people||[]),...riders]){
   if(cam.helm&&p.carrier?.pilot)continue;
   const floor=actorFloor(p,heightAt,world.walkHeightAt);
   const y=floor+actorElevation(p,frame.time||0),c=cameraPoint([p.x,y+.9,p.z]);if(c[2]<-.8||c[2]>115||Math.abs(c[0])>Math.max(0,c[2])*xlim+2)continue;
   const a=p.a||0,co=Math.cos(a),si=Math.sin(a),range=Math.hypot(p.x-cam.x,p.z-cam.z);
   const detail=castDetail(p,range**2+(y+.9-cam.y)**2,cam);
   if(hiddenResident(roomCover,p,floor))continue;
   const localSeat=local&&p.flight;
   const mesh=cinematicActorGeometry(p,detail),pose=actorMovement(p,p.flight?.time??frame.time??0,mesh,detail?world.walkHeightAt:null);
   const motion=localSeat?pose:seatedMotion(p,deckMotion(p,pose,frame));
   const worldPoint=v=>{
    const [x,h,z]=articulatePoint(v,motion);
    if(localSeat)return [x+p.seatPoint[0],h+p.seatPoint[1],z+p.seatPoint[2]];
    return coachSurface(cabin,[p.x+x*co-z*si,y+h,p.z+x*si+z*co]);
   };
   const eye=localSeat?local.eye:camPos;
   const cabin=localSeat?cabinOrigin:p.flight?ternRig(p.flight):coachOf(p);
   if(range<30&&!p.swimming&&p.seatFloor===undefined)shadow(p.x+.07,p.z+.05,.31,.41,a,.27,p.groundY??(y>heightAt(p.x,p.z)&&!p.y?y:undefined));
   if(cabin&&!cabin.tern&&range<12&&p.pose==='ride'&&p.seatFloor!==undefined){
    const fade=clamp((12-range)/4,0,1);
    shadow(p.x-.036*si,p.z+.036*co,.25,.165,a,.37*fade*clamp(((p.sitProgress??1)-.67)/.33,0,1),cabin.floor+.388);
    for(const bone of [34,35]){
     const pivot=mesh.pivots[bone];
     const [x,h,z]=worldPoint([pivot[0],pivot[1]-.087,pivot[2]-.042,bone]);
     if(h<cabin.floor+.19)shadow(x,z,.106,.19,a,.45*fade*clamp((cabin.floor+.19-h)/.15,0,1),cabin.floor-.01);
    }
   }
   coach=cabin;
   if(range<29&&p.blood?.marks?.length)visitActorInjuries(p,mesh,worldPoint,(a,b,c,col)=>dynamic([a,b,c],col));
   const water=p.swimming&&range<32&&!cabin?canvasSwimmer(roadCamera,p.swim?.sea??-.62,waterTime/128,light):null;
   if(water)swimWake.watch(p,mesh,motion,y,frame,range);
   function piece(body){
     const transformed=body.vertices.map(worldPoint);
     const bent=water&&transformed.map(water.bend);
     for(const f of body.faces){
      if(p.wheelView&&!visibleFromSeat(f.bone))continue;
      const points=f.ids.map(i=>transformed[i]);
      const normal=unit(cross(minus(points[1],points[0]),minus(points[2],points[0])));
      if(normal[0]*(eye[0]-points[0][0])+normal[1]*(eye[1]-points[0][1])+normal[2]*(eye[2]-points[0][2])<=0)continue;
      const start=queue.length;
      emit(water?f.ids.map(i=>bent[i]):points,colorIndex(actorColor(body,f)),normal,0,c[2],1,false);
      if(water&&queue.length>start)queue[start].polish=water.polish;
     }
   }
   piece(mesh);
   if(p.shopBag)piece(basketGeometry(p.shopBag,detail));
   coach=null;
  }
  for(const [p,item] of [[frame.target,false],...(frame.items||[]).map(p=>[p,true])]){
   if(!p)continue;
   if(p.type==='corner-object'){
     const c=cameraPoint([p.x,p.floor+p.y+.55,p.z]);
     if(c[2]>-1.42&&c[2]<Math.min(far+4,85)&&Math.abs(c[0])<Math.max(0,c[2])*xlim+1.42)
       cornerMesh(p,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat),c[2]>5);
     continue;
   }
   if(item&&['recreation-ball','fishing-float'].includes(p.type)){visitRecreationProp(p,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat));continue;}
   const floor=p.indoor?p.y||0:heightAt(p.x,p.z),c=cameraPoint([p.x,floor+1,p.z]);if(c[2]<-.5||c[2]>far+30)continue;
   if(item&&(p.type==='matinee-screen'||p.type==='hotel-case'||p.type==='dispatch-box'||p.type?.startsWith('sample-')||isExposureSet(p))){
     const si=Math.sin(p.a||0),co=Math.cos(p.a||0);
     const faces=isExposureSet(p)?exposureMesh(p.type,p.frame):p.type==='matinee-screen'?ferryFilm(p.frame):p.type==='dispatch-box'?dispatchBoxMesh(p.color):p.type==='hotel-case'?suitcaseMesh(p.color):samplerMesh(p.type,p.length);
     for(const f of faces){
       dynamic(f.points.map(([x,y,z])=>[p.x+x*co-z*si,floor+(p.y||0)+y,p.z+x*si+z*co]),f.color,p.type==='matinee-screen'?4:0);
     }
     continue;
   }
   const col=p.color||(item?'#9cf5d4':'#ffce71'),t=frame.time||0,r=p.indoor?.46:item?.72:3.28;
   for(let j=0;j<24;j++){const a=TAU*j/24,b=TAU*(j+1)/24,pp=(k,u)=>[p.x+Math.cos(u)*k,floor+(p.indoor?.034:.13),p.z+Math.sin(u)*k];dynamic([pp(r*.92,a),pp(r,a),pp(r,b),pp(r*.92,b)],col,4)}
   for(let j=0;j<4;j++){const a=t*.8+j*Math.PI/2,b=a+Math.PI/2,rr=p.indoor?.22:item?.34:.55,v=p.indoor?1.86:item?1.1:2.9;
    dynamic([[p.x,floor+(p.indoor?1.45:item?.62:2.0)+.12*Math.sin(t*2),p.z],[p.x+rr*Math.sin(a),floor+v,p.z+rr*Math.cos(a)],[p.x+rr*Math.sin(b),floor+v,p.z+rr*Math.cos(b)]],col,4);
   }
  }
  for(const p of frame.fx||[]){
    if(p.type==='police-round'){visitPoliceRound(p,heightAt,(a,b,c,col,mat)=>dynamic([a,b,c],col,mat));continue}
    if(isBloodEffect(p)){
      if(Math.hypot(p.x-cam.x,p.z-cam.z)<65){
        const c=cameraPoint([p.x,heightAt(p.x,p.z)+.6,p.z]);
        if(c[2]>-4&&Math.abs(c[0])<Math.max(0,c[2])*xlim+4)visitBloodEffect(p,heightAt,(a,b,c,col)=>dynamic([a,b,c],col));
      }
      continue;
    }
    if(p.type==='fragment'){
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
      dynamic(fragments[p.kind].points.map(([x,y,z])=>[p.x+x*c-z*s,p.y+y,p.z+x*s+z*c]),p.color);continue;
    }
    if(p.type==='flash'){
      const y=heightAt(p.x,p.z)+p.y;
      const h=[right[0]*.10,right[2]*.10],left=[p.x-h[0],y,p.z-h[1]],rightEdge=[p.x+h[0],y,p.z+h[1]];
      dynamic([left,rightEdge,[p.x,y+.09,p.z]],'#fff0ae',4);
      dynamic([left,[p.x,y-.09,p.z],rightEdge],'#ffb050',4);continue;
    }
    const y=heightAt(p.x,p.z);dynamic([[p.x-.16,y+.4,p.z],[p.x,y+.95,p.z],[p.x+.18,y+.64,p.z]],'#ffd699',4)}
  // Reciprocal camera depth is affine in screen space. A real depth buffer prevents
  // long building fronts from painting over their own signs, window frames and balconies.
  if(!objectImage||objectImage.width!==w||objectImage.height!==h){
   objects.width=w;objects.height=h;objectImage=objectCtx.createImageData(w,h);zBuffer=new Float32Array(w*h);colorBuffer=new Uint32Array(objectImage.data.buffer);
  }else{colorBuffer.fill(0);zBuffer.fill(0)}
  function raster(x0,y0,z0,x1,y1,z1,x2,y2,z2,colour,earth,opacity,coverage,polish,mask){
   let alpha=opacity;
   if(y1<y0){[x0,x1]=[x1,x0];[y0,y1]=[y1,y0];[z0,z1]=[z1,z0]}
   if(y2<y0){[x0,x2]=[x2,x0];[y0,y2]=[y2,y0];[z0,z2]=[z2,z0]}
   if(y2<y1){[x1,x2]=[x2,x1];[y1,y2]=[y2,y1];[z1,z2]=[z2,z1]}
   const ht=y2-y0;if(ht<.002)return;
   const lo=Math.max(0,Math.ceil(y0-.5)),hi=Math.min(h,Math.ceil(y2-.5));if(lo>=hi)return;
   const longX=(x2-x0)/ht,longZ=(z2-z0)/ht;
   const topH=y1-y0||1,botH=y2-y1||1,sxA=(x1-x0)/topH,szA=(z1-z0)/topH,sxB=(x2-x1)/botH,szB=(z2-z1)/botH;
   for(let yy=lo;yy<hi;yy++){
    const y=yy+.5,A=y-y0,B=y-y1;let l=x0+A*longX,r=B<0?x0+A*sxA:x1+B*sxB,zl=z0+A*longZ,zr=B<0?z0+A*szA:z1+B*szB;
    if(r<l){let k=l;l=r;r=k;k=zl;zl=zr;zr=k}
    const xx0=Math.max(0,Math.ceil(l-.5)),xx1=Math.min(w,Math.ceil(r-.5));if(xx1<=xx0)continue;
    const step=(zr-zl)/(r-l),stop=yy*w+xx1;let dep=zl+(xx0+.5-l)*step;
    if(alpha<1||coverage<1){
      let red=colour&255,green=colour>>>8&255,blue=colour>>>16&255;
      for(let j=yy*w+xx0;j<stop;j++,dep+=step){
        if(dep<=zBuffer[j]||coverage<1&&((j%w*13+yy*7)&31)+.5>coverage*32)continue;
        if(mask){alpha=opacity*mask(j-yy*w+.5,y,dep);if(alpha<.004)continue}
        if(alpha===1){zBuffer[j]=dep;colorBuffer[j]=colour;continue}
        if(polish&&polish!==roomLight){
          const t=polish(j-yy*w+.5,y,dep,colour,earth);
          red=t&255;green=t>>>8&255;blue=t>>>16&255;
        }
        const dst=colorBuffer[j],da=(dst>>>24)/255,out=alpha+da*(1-alpha),k=da*(1-alpha);
        colorBuffer[j]=(Math.round(out*255)<<24)|(Math.round((blue*alpha+(dst>>>16&255)*k)/out)<<16)|
          (Math.round((green*alpha+(dst>>>8&255)*k)/out)<<8)|Math.round((red*alpha+(dst&255)*k)/out);
      }
    }else if(polish&&polish===roomLight){
      // Opaque geometry has alpha 255. Reserve 254 until the depth pass
      // finishes, then illuminate only the surviving pixels once.
      const raw=colour&0xfeffffff;
      for(let j=yy*w+xx0;j<stop;j++,dep+=step)if(dep>zBuffer[j]){zBuffer[j]=dep;colorBuffer[j]=raw}
    }else if(polish){
      for(let j=yy*w+xx0;j<stop;j++,dep+=step){
        if(dep<=zBuffer[j])continue;
        zBuffer[j]=dep;colorBuffer[j]=polish(j-yy*w+.5,y,dep,colour,earth);
      }
    }else if(earth){
      const v=(h*.5-y)/lens,u=(xx0+.5-w*.5)/lens;
      const {axis,scale}=earth;
      let rx=axis.a+v*axis.c+u*axis.e,rz=axis.b+v*axis.d+u*axis.f;
      const {du,dv}=axis,red=colour&255,green=colour>>>8&255,blue=colour>>>16&255;
      for(let j=yy*w+xx0;j<stop;j++,dep+=step,rx+=du,rz+=dv){
        if(dep<=zBuffer[j])continue;
        const d=1/dep,wx=axis.x+rx*d,wz=axis.z+rz*d;
        const tone=axis.read(wx,wz,d,Math.max(d/lens,d*d*scale));
        zBuffer[j]=dep;colorBuffer[j]=0xff000000|Math.min(255,blue*tone)<<16|Math.min(255,green*tone)<<8|Math.min(255,red*tone);
      }
    }else{
      for(let j=yy*w+xx0;j<stop;j++,dep+=step){if(dep>zBuffer[j]){zBuffer[j]=dep;colorBuffer[j]=colour}}
    }
   }
  }
  if(surface){
    if(refreshCabin){
      for(const {xy,iz,color} of refreshCabin)for(let i=1;i+1<iz.length;i++){
        raster(xy[0],xy[1],iz[0],xy[i*2],xy[i*2+1],iz[i],xy[i*2+2],xy[i*2+3],iz[i+1],color,false,1,1);
      }
      if(cabinCache?.z.length!==zBuffer.length){
        cabinCache={z:new Float32Array(zBuffer.length),rgba:new Uint32Array(colorBuffer.length)};
      }
      cabinCache.z.set(zBuffer);cabinCache.rgba.set(colorBuffer);cabinCache.key=surface;
    }else{
      zBuffer.set(cabinCache.z);colorBuffer.set(cabinCache.rgba);
    }
  }
  glazing.sort((a,b)=>b.depth-a.depth);
  // Fill the depth buffer with opaque panels and people before filtering
  // the visible pixels of artwork. Glass still blends over both passes.
  const artwork=[],canopy=[];
  for(const layer of [queue,painted,land,artwork,canopy,glazing]){
   if(layer===canopy)canopy.sort((a,b)=>b.depth-a.depth);
   if(roomLight&&layer===artwork){
     for(let j=0;j<colorBuffer.length;j++){
       const c=colorBuffer[j];
       if((c>>>24)===254)colorBuffer[j]=roomLight(j%w+.5,Math.floor(j/w)+.5,zBuffer[j],c);
     }
   }
   for(const poly of layer){
    const {xy,iz,color:colour}=poly;
    if(poly.texture&&layer===queue){(poly.foliage?canopy:artwork).push(poly);continue}
    if(poly.texture){for(let i=1;i+1<iz.length;i++)textureTriangle(poly,i,w,h,zBuffer,colorBuffer);continue}
    for(let i=1;i+1<iz.length;i++)raster(xy[0],xy[1],iz[0],xy[i*2],xy[i*2+1],iz[i],xy[i*2+2],xy[i*2+3],iz[i+1],colour,poly.earth,poly.alpha,poly.coverage,poly.polish,poly.mask);
   }
  }
  objectCtx.putImageData(objectImage,0,0);ctx.drawImage(objects,0,0);
  const streetPower=enclosed?0:lampPower(light,rain);
  const district=streetPower>0&&world.roadside?.lighting(cam.x,cam.z);
  if(streetPower>0){
    const car=frame.cars?.find(v=>v.occupied);
    let head=null;
    if(car&&!['boat','plane','seaplane'].includes(car.style)){
      const damage=vehicleDamageProfile(car),left=Number(!lampBroken(damage,-1,-1)),rightLamp=Number(!lampBroken(damage,1,-1));
      if(left+rightLamp){const co=Math.cos(car.a),si=Math.sin(car.a),offset=(rightLamp-left)*.72;
        head={x:car.x+co*offset,z:car.z+si*offset,sin:si,cos:co,y:heightAt(car.x,car.z),strength:(left+rightLamp)*.5};}
    }
    pavementLighting(ctx,w,h,lens,cam,forward,right,up,zBuffer,district,streetPower,head);
  }
  visitRadiatorSteam(frame.cars,frame.time||0,camPos,(x,y,z,radius,opacity)=>{
   const [side,height,depth]=cameraPoint([x,y,z]);
   if(depth<=near||opacity<=0)return;
   const scale=lens/depth,r=radius*scale,cx=w/2+side*scale,cy=h/2-height*scale;
   const left=Math.max(0,Math.floor(cx-r)),right=Math.min(w,Math.ceil(cx+r));
   const top=Math.max(0,Math.floor(cy-r)),bottom=Math.min(h,Math.ceil(cy+r));
   if(left>=right||top>=bottom||r<.5)return;
   // Clip each soft puff against opaque geometry already drawn. Sample a small
   // grid in framebuffer coordinates so a plume can pass behind a window pillar.
   const stride=Math.max(1,Math.ceil(r/8)),invDepth=1/depth;
   let anyVisible=false,anyHidden=false;
   ctx.save();ctx.beginPath();
   for(let row=top;row<bottom;row+=stride){
    const rowEnd=Math.min(row+stride,bottom),base=Math.floor((row+rowEnd)/2)*w;
    let start=-1;
    for(let col=left;col<right;col+=stride){
     const colEnd=Math.min(col+stride,right);
     if(zBuffer[base+Math.floor((col+colEnd)/2)]<=invDepth){
      if(start<0)start=col;
      anyVisible=true;
     }else{
      if(start>=0){ctx.rect(start,row,col-start,rowEnd-row);start=-1}
      anyHidden=true;
     }
    }
    if(start>=0)ctx.rect(start,row,right-start,rowEnd-row);
   }
   if(anyVisible){
    if(anyHidden)ctx.clip();
    const vapor=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
    vapor.addColorStop(0,'rgba(220,224,220,1)');vapor.addColorStop(.47,'rgba(220,224,220,.52)');vapor.addColorStop(1,'rgba(220,224,220,0)');
    ctx.globalAlpha=opacity;ctx.fillStyle=vapor;ctx.fillRect(left,top,right-left,bottom-top);
   }
   ctx.restore();
  },heightAt);
  ctx.save();
  const paintEffect=(x,y,z,ux,uy,uz,vx,vy,vz,color,alpha,kind)=>{
    if(alpha<.012)return;
    const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,depth=dx*forward[0]+dy*forward[1]+dz*forward[2];
    if(depth<near)return;
    const scale=lens/depth,sx=w*.5+(dx*right[0]+dy*right[1]+dz*right[2])*scale,sy=h*.5-(dx*up[0]+dy*up[1]+dz*up[2])*scale;
    if(sx<0||sx>=w||sy<0||sy>=h||zBuffer[(sy|0)*w+(sx|0)]>1/(depth-.045))return;
    let style=particleColors.get(color);
    if(!style){style=css(color.map(v=>v*255));particleColors.set(color,style)}
    ctx.globalAlpha=alpha;ctx.fillStyle=ctx.strokeStyle=style;
    const ddU=ux*forward[0]+uy*forward[1]+uz*forward[2],ddV=vx*forward[0]+vy*forward[1]+vz*forward[2];
    const nx=(sx-w*.5)/lens,ny=(h*.5-sy)/lens;
    const du=(ux*right[0]+uy*right[1]+uz*right[2]-nx*ddU)*scale,dv=-(ux*up[0]+uy*up[1]+uz*up[2]-ny*ddU)*scale;
    const lu=(vx*right[0]+vy*right[1]+vz*right[2]-nx*ddV)*scale,lv=-(vx*up[0]+vy*up[1]+vz*up[2]-ny*ddV)*scale;
    ctx.beginPath();
    if(kind===0){
      ctx.lineWidth=clamp(Math.abs(du)*1.35,.55,1.65);
      ctx.moveTo(sx-lu,sy-lv);ctx.lineTo(sx+lu,sy+lv);ctx.stroke();
    }else if(Math.abs(du*lv-dv*lu)>.001){
      const stampKey=kind>2.5?'fire:'+color.join(','):kind===-1||kind===-4?kind+':'+style:color;
      let stamp=softStamps.get(stampKey);
      if(!stamp){
        stamp=docCanvas(40,40);
        const paint=stamp.getContext('2d'),fade=paint.createRadialGradient(20,20,0,20,20,20);
        const rgb=color.map(v=>Math.round(v*255)).join(',');
        if(kind>2.5){fade.addColorStop(0,'rgba('+rgb+',1)');fade.addColorStop(.43,'rgba('+rgb+',.95)');fade.addColorStop(.77,'rgba(226,54,5,.72)');fade.addColorStop(1,'rgba(198,26,1,0)')}
        else if(kind===-1){
          for(const [u,a] of [[0,0],[.7,0],[.814,.76],[.91,0],[1,0]])fade.addColorStop(u,'rgba('+rgb+','+a+')');
        }else{fade.addColorStop(0,'rgba('+rgb+',.91)');fade.addColorStop(.52,'rgba('+rgb+',.55)');fade.addColorStop(1,'rgba('+rgb+',0)')}
        paint.fillStyle=fade;paint.fillRect(0,0,40,40);
        if(kind===-1||kind===-4){
          paint.globalCompositeOperation='destination-out';
          for(let i=0;i<56;i++){
            paint.fillStyle=i%3?'rgba(0,0,0,.91)':'rgba(0,0,0,.55)';
            paint.beginPath();paint.arc(20+19*Math.cos(i*17.7),20+19*Math.sin(i*16.4),1.61+i%4*.42,0,TAU);paint.fill();
          }
        }
        softStamps.set(stampKey,stamp);
      }
      ctx.save();ctx.transform(du,dv,lu,lv,sx,sy);ctx.drawImage(stamp,-1,-1,2,2);ctx.restore();
    }
  };
  swimWake.draw(paintEffect,right,up,light,true);
  visitExplosionParticles(frame.sky,camPos,right,up,paintEffect);
  if(!enclosed){
    lampGlows(district,cam,right,up,streetPower,paintEffect);
    waterfrontLights(world,frame,right,up,light,paintEffect,true);
    visitWeather(frame,forward,right,up,light,paintEffect);
  }
  ctx.restore();
  if(margin&&!cabin)ctx.restore();
  const elapsed=timeNow()-now;average=average*.93+elapsed*.07;
  if(++frames%35===0){if(average>33)performanceScale=Math.max(.65,performanceScale-.10);else if(average<18)performanceScale=Math.min(1,performanceScale+.045)}
 }
 return {world,draw,landscapeReady,get grovePainted(){return grove.painted},get driftPainted(){return !!drift.sample},get cedarPainted(){return !!cedar.sample},get ridgePainted(){return !!strata.sample},dispose(){grove.dispose();iron.dispose();drift.dispose();cedar.dispose();strata.dispose();cabinCache=null;foliage?.dispose();fitted.clear();disposed=true;queue.length=0},mode:'Canvas 3D'};
}
