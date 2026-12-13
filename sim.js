import {glassTruck,loadGlass,ambrosiaWindow} from './glazing.js';
import {advanceSwim,swimGlide,swimPace,walkingBottom,shorePace} from './swimming.js';
import {trackStride,resetStride,stridePhase} from './locomotion.js';
import {treadAt} from './step-sound.js';
import {onDeck} from './harbor-motion.js';
import {displayName} from './crew-names.js';
import {createCorners} from './corners.js';
import {createNeighborhood} from './neighborhood.js';
import {createBeachLife} from './beach-life.js';
import {createSwimClub} from './swim-club.js';
import {createKeeper} from './keeper.js';
import {createHiking} from './hiking.js';
import {createAirline} from './airline.js';
import {createSports} from './sports.js';
import {createTransit} from './transit.js';
import {outfitFor} from './studio-actor.js';
import {blastTarget,blastOrigin,blastHarm} from './blast-damage.js';
import {createFieldJobs} from './field-jobs.js';
import {createRecreation} from './recreation.js';
import {roomReach,storyRoomMarks,kitchenStation} from './legacy-sites.js';
import {progressSaveKey,readResetStamp} from './save-slots.js';
import {campaignForWorld, storyStep, storyEnding, restoreStoryChoices} from './campaign-stories.js';
import {atTable,openTable,restoreTable,operateTable,tickTable} from './supper-table.js';
import {readCue,restoreCue} from './show-cues.js';
import {surveyStage,projectionSite} from './exposure-scenery.js';
import {locateStoryContact,storyContactActor} from './story-contacts.js';
import {startVehicleRagdoll,tickImpactFall} from './vehicle-ragdoll.js';
import {createCityFleet} from './city-fleet.js';
import {createCourier} from './courier.js';
import {createStreetCast} from './street-cast.js';
import {addBloodImpact,snapshotBloodEffects,restoreBloodEffects} from './blood-effects.js';
import {createStreetCombat,isGrounded} from './street-combat.js';
import {createSkyTraffic} from './sky-rockets.js';
import {weapons} from './armory.js';
import {createPoliceDispatch} from './police-dispatch.js';
import {carSpec,seriesFor,motorCatalog,availableColors} from './motor-catalog.js';
import {handling,roadStats,pavedTopSpeed,wheelbase} from './vehicle-handling.js';
import {beginBoarding,animateBoarding,beginPassage,animatePassage} from './vehicle-boarding.js';
import {hasSeatedDriver,isRoadVehicle,cabinDimensions,driverIdentity,localToStreet} from './vehicle-cabin.js';
import {createVehicleDestruction,EXPLOSION_WEAR} from './vehicle-destruction.js';
import {makeResident,tickResident,residentSnapshot,restoreResidents,saveReaction,loadReaction} from './street-life.js';
import {createTrafficFlow,trafficCorner,pointOnCorner,bypassOffset,alignTrafficRoute} from './traffic-flow.js';
import {trafficView,trafficVisible,trafficRoads} from './traffic-stream.js';
import {createWorldLifecycle} from './world-lifecycle.js';
import {sweptPedestrianContact} from './pedestrian-contact.js';
import {createCityServices,roadFuel,fuelLevel} from './city-services.js';
import {createWeather} from './weather.js';
import {createValetJob,walkingApproach} from './valet-job.js';
import {createMarinaOuting} from './key-lento-job.js';
import {createRoadTrip} from './autodrive.js';
import {laneCenter,permittedTurn} from './road-network.js';
import {createStreetIncidents} from './street-incidents.js';
import {stopForSignal} from './traffic-approach.js';
import {scatterFragments,stepFragment} from './collision-fragments.js';
import {bumperAllowance,damageVehicle,restoreVehicleDamage,repairVehicleDamage} from './damage.js';
import {createCollisionWorld} from './physics.js';
// Planar simulation. World distances are metres, speeds are metres per second.
const TAU = Math.PI * 2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleTo = (from, to) => Math.atan2(to.x - from.x, from.z - to.z);
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p) => ({x:p.x, z:p.z});
const forward = (p, a, n) => ({x:p.x + Math.sin(a)*n, z:p.z - Math.cos(a)*n});
const beside = (p, a, n) => ({x:p.x + Math.cos(a)*n, z:p.z + Math.sin(a)*n});
const palette = ['#f0b45b','#c0555e','#497b93','#62a7a4','#ded6bd','#495570','#849483','#833f61'];
const shirts = ['#396e7c','#e87672','#cbaf71','#657e51','#ad6c96','#7a9aa6','#4d5671'];
const crewColors = {Lucia:'#cb5369',Jason:'#667950'};
const names = {sport:'Paloma GT',coupe:'Pelican coupe',sedan:'Palm sedan',suv:'Mangrove 4×4',van:'Delivery van',police:'Patrol cruiser',taxi:'City cab',boat:'Runabout',seaplane:'Marlin floatplane'};
const curbMass={sport:1430,coupe:1370,sedan:1580,taxi:1580,suv:2030,van:2460,police:1850,boat:970,seaplane:1620};



function closestPoint(p, road) {
  const dx = road.x2 - road.x1, dz = road.z2 - road.z1;
  const t = clamp(((p.x-road.x1)*dx+(p.z-road.z1)*dz)/(dx*dx+dz*dz||1),0,1);
  return {x:road.x1+t*dx,z:road.z1+t*dz};
}

function buildNetwork(world) {
  const nodes = [], byKey = new Map(), edges = [];
  function node(x,z) {
    const key = Math.round(x*10)+','+Math.round(z*10);
    if (!byKey.has(key)) {byKey.set(key,nodes.length); nodes.push({x,z,i:nodes.length,neighbors:[],roadCount:0,rampCount:0});}
    return nodes[byKey.get(key)];
  }
  for (const r of world.roads) {
    const a = node(r.x1,r.z1), b = node(r.x2,r.z2), length=distance(a,b);
    if (!length) continue;
    const e = {...r,a,b,length,index:edges.length};
    if(r.roadClass==='ramp')e.exitInfo={roadClass:'ramp',exitName:r.exitName,exitNumber:r.exitNumber,direction:r.direction};
    if (r.streetName) e.streetInfo={streetName:r.streetName};
    edges.push(e);a.roadCount++;b.roadCount++;
    if(e.roadClass==='ramp'){a.rampCount++;b.rampCount++;}
    a.neighbors.push({node:b,edge:e}); if(!e.oneWay)b.neighbors.push({node:a,edge:e});
  }
  for(const n of nodes)n.rampGate=n.rampCount===1&&n.roadCount>=3;
  // Use the same spatial hierarchy for statewide map snapping, local traffic and
  // road lookup. Long highways can span several districts and still match exactly.
  function split(items) {
    if(!items.length)return null;
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(const e of items){
      minX=Math.min(minX,e.x1,e.x2);minZ=Math.min(minZ,e.z1,e.z2);
      maxX=Math.max(maxX,e.x1,e.x2);maxZ=Math.max(maxZ,e.z1,e.z2);
    }
    const box={minX,minZ,maxX,maxZ};
    if(items.length<=10){box.items=items;return box}
    const xAxis=maxX-minX>maxZ-minZ;
    items.sort(xAxis?(a,b)=>a.x1+a.x2-b.x1-b.x2:(a,b)=>a.z1+a.z2-b.z1-b.z2);
    const middle=items.length>>1;
    box.left=split(items.slice(0,middle));box.right=split(items.slice(middle));
    return box;
  }
  const tree=split(edges.slice());
  function boxDistance(box,p){
    return Math.max(0,box.minX-p.x,p.x-box.maxX)**2+Math.max(0,box.minZ-p.z,p.z-box.maxZ)**2;
  }
  function nearestEdge(p) {
    let best=null,d=Infinity,pos=null;
    function visit(box,lower){
      if(!box||lower>d)return;
      if(box.items){
        for(const e of box.items){
          const q=closestPoint(p,e),s=(q.x-p.x)**2+(q.z-p.z)**2;
          if(s<d||s===d&&e.index<best.index){d=s;best=e;pos=q}
        }
        return;
      }
      const a=boxDistance(box.left,p),b=boxDistance(box.right,p);
      if(a<b){visit(box.left,a);visit(box.right,b)}else{visit(box.right,b);visit(box.left,a)}
    }
    visit(tree,0);
    return {edge:best,point:pos||point(p),d:Math.sqrt(d)};
  }
  function nearby(p,radius) {
    const candidates=[],r2=radius*radius;
    function visit(box){
      if(!box||boxDistance(box,p)>r2)return;
      if(box.items){
        for(const edge of box.items){
          const q=closestPoint(p,edge),d=(q.x-p.x)**2+(q.z-p.z)**2;
          if(d<=r2)candidates.push({edge,point:q,d});
        }
      }else{visit(box.left);visit(box.right)}
    }
    visit(tree);
    return candidates;
  }
  function route(from, to, connectedOnly=false, departureHeading, closures) {
    const first=nearestEdge(from), last=nearestEdge(to);
    if (!first.edge||!last.edge) return connectedOnly?[]:[point(from),point(to)];
    const driving=Number.isFinite(departureHeading);
    const sameEdge=first.edge===last.edge;
    const withRoad=(p,e)=>{
      const road=e?.exitInfo||e?.streetInfo;
      return road?{...point(p),viaRoad:road}:point(p);
    };
    const direct=[point(from),first.point,withRoad(last.point,last.edge),point(to)];
    // The driver will take a reasonable block loop in preference to turning
    // back into traffic. On a dead end, the ordinary three-point turn remains.
    function departureCost(p){
      const dx=p.x-first.point.x,dz=p.z-first.point.z,len=Math.hypot(dx,dz);
      if(!driving||len<.35)return 0;
      const alignment=(dx*Math.sin(departureHeading)-dz*Math.cos(departureHeading))/len;
      const reversalCost=first.edge.roadClass==='freeway'?1400:230;
      return reversalCost*clamp((-alignment-.32)/.68,0,1);
    }
    // The origin and destination can be in the middle of a directed ramp.
    // Only the legal portion of that segment may connect to the node graph.
    function accessible(edge,a,b){
      const begin=distance(edge.a,a),end=distance(edge.a,b);
      if(edge.oneWay&&end<begin-.05)return false;
      const obstruction=closures?.get(edge.index);
      return obstruction==null||obstruction<Math.min(begin,end)-.03||obstruction>Math.max(begin,end)+.03;
    }
    const canGoDirect=sameEdge&&accessible(first.edge,first.point,last.point);
    const directCost=canGoDirect?distance(first.point,last.point)+departureCost(last.point):Infinity;
    if(canGoDirect&&(!driving||!departureCost(last.point)))return direct;
    // A ramp junction can be reached from both carriageway directions, but
    // only one approach is permitted to exit. Keep their costs independent.
    const key=(n,e)=>n.rampGate&&e?nodes.length+2*e.index+(n===e.b?1:0):n.i;
    function nodeFor(k){
      if(k<nodes.length)return nodes[k];
      const v=k-nodes.length,e=edges[Math.floor(v/2)];return v%2?e.b:e.a;
    }
    const count=nodes.length+edges.length*2;
    const costs=new Float64Array(count).fill(Infinity),prev=new Int32Array(count).fill(-1),via=new Array(count),heap=[];
    const push=(n,c)=>{heap.push([n,c]);let i=heap.length-1;while(i>0){const j=(i-1)>>1;if(heap[j][1]<=c)break;heap[i]=heap[j];i=j;}heap[i]=[n,c];};
    const pop=()=>{const top=heap[0],end=heap.pop();if(heap.length){let i=0;while(2*i+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][1]<heap[j][1])j++;if(end[1]<=heap[j][1])break;heap[i]=heap[j];i=j;}heap[i]=end;}return top;};
    for(const n of [first.edge.a,first.edge.b]){
      if(!accessible(first.edge,first.point,n))continue;
      const e=distance(first.point,n)<.05?null:first.edge,k=key(n,e);
      const c=distance(first.point,n)+departureCost(n);costs[k]=c;via[k]=e;push(k,c);
    }
    let finish=-1,bestScore=directCost;
    while(heap.length){
      const [k,c]=pop();if(c!==costs[k])continue;if(c>=bestScore)break;
      const n=nodeFor(k),incoming=via[k],origin=prev[k]===-1?first.point:nodeFor(prev[k]);
      const atStart=prev[k]===-1&&distance(first.point,n)<.35;
      if((n===last.edge.a||n===last.edge.b)&&accessible(last.edge,n,last.point)&&(!sameEdge||prev[k]!==-1)&&
        permittedTurn(origin,n,last.point,incoming,last.edge)){
        const score=c+distance(n,last.point)+(atStart?departureCost(last.point):0);
        if(score<bestScore){bestScore=score;finish=k;}
      }
      for(const {node:next,edge} of n.neighbors){
        if(edge===first.edge||closures?.has(edge.index)||!permittedTurn(origin,n,next,incoming,edge))continue;
        const nc=c+edge.length+(atStart?departureCost(next):0),nextKey=key(next,edge);
        if(nc<costs[nextKey]){costs[nextKey]=nc;prev[nextKey]=k;via[nextKey]=edge;push(nextKey,nc);}
      }
    }
    if(finish<0)return canGoDirect?direct:connectedOnly||first.edge.oneWay||last.edge.oneWay?[]:direct;
    const path=[];for(let k=finish;k!==-1;k=prev[k])path.push(withRoad(nodeFor(k),via[k]||first.edge));
    return [point(from),first.point,...path.reverse(),withRoad(last.point,last.edge),point(to)].filter((p,i,a)=>!i||distance(p,a[i-1])>0.3);
  }
  return {nodes,edges,nearestEdge,nearby,route};
}

export function createGame(world, callbacks={}) {
  const graph=buildNetwork(world), spatial=createCollisionWorld(world), origin=world.spawn;
  const regional=world.kind==='state';
  const saveStamp=readResetStamp();
  let populationCenter=null,roadTrip=null,autoGoal=null,driveStatus='',retryRoadAt=0;
  const weather=createWeather();
  const closures=new Map();
  const recentContacts=new WeakMap(),incidents=createStreetIncidents(),flow=createTrafficFlow();
  const locations=new Map(world.places.map(p=>[p.id,p]));
  const getPlace=id=>locations.get(id)||origin;
  const campaigns=callbacks.freePlay?[]:campaignForWorld(regional,locations),meetingSpots=new Map();
  const stageSites=new Map(),palaceIndex=campaigns.findIndex(e=>e.key==='floatingpalace');
  const windowIndex=campaigns.findIndex(e=>e.key==='sugarglass');
  let installation;
  const storefront=()=>installation??(installation=ambrosiaWindow(world,getPlace('sugar'),p=>graph.nearestEdge(p).point));
  const cinemaIndex=campaigns.findIndex(e=>e.key==='seventeenth');
  const showIndex=campaigns[cinemaIndex]?.steps.findIndex(st=>st.mode==='picture');
  let firstEdition=null,lastStoryResult=null,recordTime=null,radioDial=null;
  let savedScene=null,sceneDirection=null;
  let storyChoices={},cueBoard=null,table=null;
  function curb(id,key,spec){
    if(!meetingSpots.has(key))meetingSpots.set(key,locateStoryContact(world,spatial,locations.get(id),spec));
    return meetingSpots.get(key);
  }
  function storyOffer(){
    const ep=campaigns[story];
    if(!ep||missionOn||side||fieldJobs.active||callbacks.storyAvailable?.()===false||courier.active||marina.active||valet.active||s.status==='scene'||s.status==='failed'||savedScene)return null;
    const spec={id:ep.key,placeId:ep.place,title:ep.title,contact:ep.name,name:ep.name,initial:ep.initial,color:ep.color,brief:ep.brief,
      label:(shelved?'Resume ':'Meet ')+(shelved?ep.title:ep.name),chapter:ep.chapter};
    return curb(ep.place,'offer/'+ep.key+(shelved?'/resume':''),spec);
  }
  function canMeetStory(){
    const offer=storyOffer();
    return !!offer&&!activeCar&&!building&&!boardingCar&&!s.surrendering&&!footPerson?.duel?.rig&&!s.heat&&distance(player,offer)<=5;
  }
  function storyVanSave(){
    if(!missionVan)return null;
    return {...snapshotCar(missionVan),slot:missionVan===activeCar?'active':missionVan===boardingCar?'boarding':missionVan===parkedCar?'parked':null};
  }
  function restoreStoryVan(data){
    if(!data)return null;
    const alias={active:activeCar,boarding:boardingCar,parked:parkedCar}[data.slot];
    return alias?.style==='van'?alias:loadCar(data);
  }
  function stageSpot(id,name){
    return curb(id,'stage/'+id+'/'+name,{id,name})||getPlace(id);
  }
  function showScenery(){
    // The original palace and the new touring screen have independent sites.
    // Both remain visitable after the epilogue, even on a restored save.
    if(cinemaIndex>=0&&story>=cinemaIndex){
      const show=storyStep(campaigns[cinemaIndex],showIndex,regional,firstEdition,storyChoices);
      if(distance(player,stageSpot(show.id,show.name))<=130){
        const key='premiere/'+show.id;
        if(!stageSites.has(key))stageSites.set(key,projectionSite(world,spatial,stageSpot(show.id,show.name)));
        const running=story>cinemaIndex||missionOn&&(stage>=showIndex||!!cueBoard);
        return stageSites.get(key).map(p=>({...p,frame:!running?0:
          p.type==='gala-screen'?1+Math.floor(s.time*2)%4:p.type==='film-projector'?Math.floor(s.time*12)%8:0}));
      }
    }
    const index=savedScene?.index??story,ep=campaigns[index];
    const stageIndex=savedScene?.atStage??stage;
    let st=(missionOn||savedScene)&&storyStep(ep,stageIndex,regional,firstEdition,storyChoices);
    let type,frame;
    if(st?.scenery){
      type=st.scenery;
      const finished=savedScene&&savedScene.beat!=='intro';
      if(type==='gala-screen')frame=cueBoard||finished?1+Math.floor(s.time*2)%4:0;
      else if(st.dismantle)frame=finished?0:4-(cueBoard?.matched||0);
      else frame=finished?4:cueBoard?.matched||0;
    }else if(palaceIndex>=0&&story>palaceIndex){
      const palace=campaigns[palaceIndex];
      st=storyStep(palace,palace.steps.length-1,regional,firstEdition,storyChoices);
      type='palace-windows';frame=4;
    }else return [];
    if(distance(player,getPlace(st.id))>130)return [];
    if(!stageSites.has(st.id))stageSites.set(st.id,surveyStage(world,spatial,stageSpot(st.id,st.name)));
    const site=stageSites.get(st.id);
    const y=site&&world.walkHeightAt?world.walkHeightAt(site.x,site.z)-world.heightAt(site.x,site.z):0;
    return site?[{...site,type,frame,y}]:[];
  }
  function alternateStop(){
    const st=step();
    if(st?.mode==='edition')return stageSpot(st.alternateId,'Farm order · '+getPlace(st.alternateId).name);
    if(st?.mode==='crewChoice')return stageSpot(st.alternateId,st.alternateName+' · '+getPlace(st.alternateId).name);
    return null;
  }
  let seed=0x6ad359, serial=0;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const choice=a=>a[Math.min(a.length-1,Math.floor(rand()*a.length))];
  const pedTraffic=[], fleet=[], fx=[], found=new Set(), films=[];
  const injuredResidents=new Map();
  const transientLife=createWorldLifecycle(),residentLife=createWorldLifecycle({distance:300,grace:90});
  let encounterActors=[],activeCar,parkedCar,partner,footPerson, story=0, stage=0, missionOn=false, side=null, preScene, lines=[], lineIndex=0, afterScene=()=>{}, currentSceneTitle='';
  let checkpoint=null, missionVan=null, eventMessage='', messageTimer=0, timer=0, cargo=100, heatMeter=0, crimeDelay=0, contactDelay=0, shotDelay=0, partnerDistance=0;
  let steerNow=0, skidAngle=0, mapTimer=0, route=[], autoSaveTimer=0, hornTimer=0, invisibleGrace=0;
  let district='',target=null,targetName='',nearestRoad={d:0,edge:null}, nearestCar=null, currentAction='', active=true, saved;
  let lastDay=.738, completedSide=0;
  function wardrobeFrom(data){
    return Object.fromEntries(['Lucia','Jason'].map(lead=>[lead,outfitFor(data?.[lead]).id]));
  }
  let wardrobe=wardrobeFrom();
  let crew='Lucia',standby=null,crewTogether=false,boardingCar=null,lastBooking=null;
  function load(){try{return JSON.parse(globalThis.localStorage?.getItem(progressSaveKey)||'null');}catch{return null;}}
  saved=load();
  const validSave=()=>saved?.v===3 && Number.isFinite(saved.x)&&Number.isFinite(saved.z);
  const hiredDriver=p=>['Lucia','Jason'].includes(p?.hiredBy)?p.hiredBy:undefined;
  const car=(style,p,a,color)=>({id:++serial,x:p.x,z:p.z,a,color:color||choice(palette),style,
    model:carSpec({style,model:p.model})?.name||seriesFor(style),hiredBy:hiredDriver(p),speed:0,occupied:false,damaged:0,braking:false,driver:null});
  // Water and air routes use charted coordinates independently of the road GPS.
  const fishingSteps=[
    {x:-112,z:311,name:'First airdrop',text:'Follow Denny’s plane and slow by the first floating package.'},
    {x:-151,z:298,name:'Second airdrop',text:'Collect the second floating package with Cal.'},
    {x:-188,z:272,name:'Third airdrop',text:'Collect the final package before heading for the camp.'},
    {x:-192,z:250,name:'Pelican Valley landing',text:'Take the boat to the camp landing. Stop and go ashore.'},
    {x:-204,z:223,name:'Denny’s camp',text:'Search the camp on foot and help Denny at the marker.'},
    {x:-207,z:252,name:'Denny’s seaplane',text:'Walk or swim to Denny’s seaplane. Board it at the marker.'},
    {x:-231,z:386,name:'Keys flight corridor',text:'Hold gas to take off. Fly through the marker over the Keys.'},
    {x:-83,z:313,name:'Benji’s marina',text:'Fly to Benji’s marina. Hold brake over the water to land, then stop.'}
  ];
  const coast=regional?world.keyLento?.fishingRoute:null;
  if(coast)for(let i=0;i<fishingSteps.length;i++)Object.assign(fishingSteps[i],coast.stages[i]);
  const fishingStart=coast?.start||{x:-87,z:315},campLanding=coast?.campLanding||{x:-192,z:241};
  const campaignPier={x:-87,z:318.7,name:'Key Lento fishing pier'};
  function fishingHome(){return coast?.safehouse||getPlace('marina');}
  function canStartFishing(){
    if(missionOn||side||fieldJobs.active||marina.active||valet.active)return false;
    return !activeCar&&(regional?!!coast&&[world.keyLento.door,world.keyLento.boarding].some(p=>distance(player,p)<7.4):distance(player,campaignPier)<5.4);
  }
  let missionPlane=null,packageDrop=null,dropTime=0,landedTime=0,fishingComplete=false;
  const fishing=()=>side?.kind==='fishing';
  function planeAt(p,a){const v=car('seaplane',p,a,'#d8cdb1');v.y=0;v.bank=0;v.pitch=0;return v;}
  function cleanupFishing(){
    if(missionPlane&&missionPlane!==activeCar&&(coast||missionPlane.driver==='display')){
      const idx=fleet.indexOf(missionPlane);if(idx!==-1)fleet.splice(idx,1);
    }
    if(coast)for(let i=fleet.length-1;i>=0;i--){
      if(fleet[i].fishingBoat&&fleet[i]!==activeCar)fleet.splice(i,1);
    }
    missionPlane=null;packageDrop=null;landedTime=0;
    encounterActors=[];makePartner();refreshPeople();
  }
  function setFishingTarget(){
    const st=fishingSteps[side.phase];side.text=st.text;
    target=st;targetName=st.name;mapTimer=0;routeTo(st);
    if(side.phase===4)encounterActors=[{x:st.x,z:st.z,a:.7,color:'#bac9aa',walk:0,contact:true,company:'Denny'}];else encounterActors=[];
    makePartner();refreshPeople();
  }
  function setupFishingPhase(){
    packageDrop=null;landedTime=0;dropTime=0;
    const phase=side.phase,st=fishingSteps[phase];
    if(phase<3){
      const last=phase?fishingSteps[phase-1]:fishingStart,a=angleTo(last,st);
      if(!missionPlane){missionPlane=planeAt(st,a);fleet.push(missionPlane);}
      const q=forward(st,a,-30);Object.assign(missionPlane,{...q,a,y:14,driver:'display',speed:22,pitch:0,bank:0});
    }else if(phase<=5){
      const p=fishingSteps[5];if(!missionPlane){missionPlane=planeAt(p,Math.PI);fleet.push(missionPlane);}
      Object.assign(missionPlane,{x:p.x,z:p.z,a:coast?angleTo(p,fishingSteps[6]):Math.PI,y:0,driver:null,speed:0,bank:0,pitch:0});
    }else if(activeCar?.style==='seaplane'){missionPlane=activeCar;}
    setFishingTarget();
  }
  function startFishing(){
    if(!['play','pause'].includes(s.status)||!canStartFishing())return;
    if(coast)marina.rememberShoreCar?.();
    s.status='play';changeRole('Jason');setHeat(0);
    side={kind:'fishing',title:'Gone Fishing',phase:0,id:'marina',mode:'fishing',text:'',...(coast?{marina:'key-lento'}:{})};
    const boat=fleet.find(v=>v.style==='boat'&&!v.marinaId&&distance(v,fishingStart)<60)||car('boat',fishingStart,0,'#a4b9ad');
    if(!fleet.includes(boat))fleet.push(boat);
    if(coast)boat.fishingBoat=true;
    Object.assign(boat,point(fishingStart),{a:angleTo(fishingStart,fishingSteps[0]),speed:0});sit(boat);
    setupFishingPhase();markCheckpoint();save();
    makeScene('Gone Fishing',[['Cal','Look up. Denny is lining up the first drop.'],['Jason','I’ll bring us alongside. You take the rope.']],()=>notify(s.objective,4));
  }
  function nextFishing(talk=null){
    if(!fishing())return;
    const phase=side.phase;
    if(phase===7){
      const title=side.title;side=null;checkpoint=null;fishingComplete=true;cleanupFishing();chooseTarget();
      signal('reward');save();makeScene(title,[['Benji','That landing was loud enough to wake the whole marina. Good to see you both.'],['Jason','Save me a key, Benji. I think I’m staying in Key Lento tonight.']],()=>notify('Gone Fishing complete · Key Lento safehouse unlocked',4));
      return;
    }
    side.phase++;setupFishingPhase();markCheckpoint();save();signal('checkpoint');
    if(talk)makeScene('Gone Fishing',talk,()=>notify(s.objective,4));else notify(s.objective,3);
  }
  function tickFishing(dt){
    const phase=side.phase,st=fishingSteps[phase],d=distance(player,st);
    if(phase<3){
      dropTime+=dt;const plane=missionPlane;if(!plane)return;
      const prev=phase?fishingSteps[phase-1]:fishingStart,a=angleTo(prev,st);
      // A single approach, release, then a sustained orbit until the boat arrives.
      const travel=22*dropTime-30;
      if(travel<20){const q=forward(st,a,travel);Object.assign(plane,q,{a,y:14,bank:0});}
      else{const arc=(travel-20)/31,start=forward(st,a,20),center=beside(start,a,31);
        plane.x=center.x-31*Math.cos(a+arc);plane.z=center.z-31*Math.sin(a+arc);plane.a=turn(a+arc);plane.y=14;plane.bank=.23;}
      if(travel>=0&&!packageDrop){packageDrop={...point(st),type:'package',y:13.7};signal('drop');}
      if(packageDrop)packageDrop.y=Math.max(0,packageDrop.y-dt*9);
      if(packageDrop?.y===0&&activeCar?.style==='boat'&&d<8&&Math.abs(player.speed)<5){
        landedTime+=dt;if(landedTime>.65){nextFishing(phase===2?[['Cal','That’s all three. The plane is down by the camp. I don’t see Denny.']]:null);}
      }else landedTime=0;
      return;
    }
    if(phase===6&&activeCar?.style==='seaplane'&&activeCar.y>=7&&d<25)nextFishing();
    else if(phase===7&&activeCar?.style==='seaplane'&&d<14&&activeCar.y<.18&&Math.abs(player.speed)<4)nextFishing();
  }
  function fishingInteraction(){
    const phase=side.phase,d=distance(player,target);
    if(phase<3&&activeCar?.style==='boat'&&d<10&&packageDrop?.y===0){
      anchor();if(Math.abs(player.speed)<1)nextFishing(phase===2?[['Cal','The last package is here. Take us to the camp.']]:null);return true;
    }
    if(phase===3&&activeCar?.style==='boat'&&d<11){
      anchor();const boat=activeCar;activeCar=null;boat.occupied=false;setPlayer(campLanding,angleTo(campLanding,fishingSteps[4]));makePartner();refreshPeople();
      nextFishing([['Cal','I’ll stay with the boat. That’s his jacket by the camp.']]);return true;
    }
    if(phase===4&&!activeCar&&d<7){
      nextFishing([['Denny','My ankle went out on those steps. The plane is still in the inlet.'],['Jason','I’ll fly. Stay close.']]);return true;
    }
    if(phase===5&&!activeCar&&d<7.5&&missionPlane){sit(missionPlane);signal('enter');nextFishing();return true;}
    return false;
  }
  function anchor(){
    if(!activeCar||!(activeCar.style==='boat'||(activeCar.style==='seaplane'&&(activeCar.y||0)<1)))return false;
    activeCar.speed=0;player.speed=0;activeCar.braking=true;return true;
  }
  function fly(dt,input){
    const v=activeCar,t=clamp(input.throttle||0,0,1),b=clamp(input.brake||0,0,1),steer=clamp(input.steer||0,-1,1);
    const altitude=v.y||0,air=altitude>1,wet=isWater(v);
    v.speed=clamp(v.speed+(t*10.3-b*(air?14:17)-(t<.02?1:0))*dt,(air&&!wet?9:air?0:-3),42);
    const climbing=v.speed>13,desired=climbing?clamp((v.speed-13)*1.75,0,47):0;
    // The pontoons settle on water; low speed over land holds a shallow approach.
    const level=wet?desired:Math.max(air?7:0,desired);
    v.y=altitude+clamp(level-altitude,-dt*8.8,dt*8.4);
    v.climbRate=dt>0?(v.y-altitude)/dt:0;v.helmTurn=steer;
    const rotation=steer*(air?1.13:1.55)*clamp(Math.abs(v.speed)/4,0,1)*(v.speed<0?-1:1);
    const heading=turn(v.a+rotation*dt);v.bank=(v.bank||0)+(steer*(air?.48:.035)-(v.bank||0))*Math.min(1,dt*3.2);
    v.pitch=(v.pitch||0)+(clamp((level-v.y)*.012,-.10,.15)-(v.pitch||0))*Math.min(1,dt*2.8);
    const q=forward(v,heading,v.speed*dt);
    // Wings can overhang a shoreline while the floats are on water. Fold the
    // chart bounds, traffic, and obstacles tall enough to reach the wings into
    // the same swept contact calculation used by the other vehicles.
    if(v.y>1.8||isWater(q)){
      const hits=spatial.move(v,heading,q.x-v.x,q.z-v.z,fleet,null);
      if(hits.length){
        const normal=Math.max(...hits.map(h=>Math.max(0,-v.speed*(Math.sin(v.a)*h.nx-Math.cos(v.a)*h.nz))));
        if(normal>2){bump(normal);v.speed*=Math.max(.05,1-normal/(Math.abs(v.speed)||1))}
      }
    }else{v.speed*=Math.exp(-dt*9)}
    v.a=turn(v.a);
    v.braking=b>.05;player.x=v.x;player.z=v.z;player.a=v.a;player.speed=v.speed;
  }

  const player={...point(origin),a:origin.a||0,speed:0};
  let building=null,indoorContact=null;
  // A room controller supplies floor-constrained motion. Traffic, time and the
  // outdoor renderer continue to use this same player object in world metres.
  function syncInterior(pose,record){
    if(airline.active||activeCar||boardingCar||s.surrendering||!pose||![pose.x,pose.z,pose.a,pose.y].every(Number.isFinite)||!record?.id)return false;
    // The room controller updates before game.update. Retain its short movement
    // once, but never interpret entering a room or teleporting as body contact.
    indoorContact=building?.id===record.id&&s.status==='play'&&record.speed>4&&distance(player,pose)<=1.6?point(player):null;
    building=record;player.x=pose.x;player.z=pose.z;player.a=pose.a;player.worldY=pose.y;player.speed=record.speed||0;
    return true;
  }
  function leaveInterior(pose){
    const leaving=building;building=null;indoorContact=null;delete player.worldY;
    if(pose&&Number.isFinite(pose.x)&&Number.isFinite(pose.z))setPlayer(pose,pose.a||0);
    // Room controllers move the playable lead. Bring their scene partner
    // through the same exit before either can approach a parked car.
    if(leaving&&partner&&paired()&&(distance(partner,player)>3||!clearDoorGround(partner))){
      const door=world.storyDoors?.[leaving.id],out=(door?.a??player.a)+Math.PI;
      const candidates=[forward(player,out,1.1),beside(player,out,.9),beside(player,out,-.9)];
      Object.assign(partner,point(candidates.find(clearDoorGround)||player),{a:player.a,walk:0});
    }
    refreshPeople();refreshContext();save();
  }
  const s={
    get interior(){return building},get storyRoom(){return currentStep()?.room||null},get roomTask(){return step()?.room?step().label:null},
    get cookingAtHome(){return currentStep()?.mode==='supper'},
    get storyTrail(){const id=step()?.trail;return id&&world.trails?.find(t=>t.id===id)},syncInterior,leaveInterior,
    get swimClub(){return swimClub},get beachLife(){return beachLife},
    get swim(){return !activeCar&&!building&&!boardingCar?footPerson?.swim:null},
    get footstep(){
      return lastStep&&!activeCar&&!boardingCar&&!footPerson?.swim&&s.time>=lastStep.time&&s.time-lastStep.time<.153?
        lastStep:null;
    },
    player,cars:fleet,people:[],fx,get items(){const props=packageDrop?films.concat(packageDrop):marina.active?marina.items:valet.active?valet.items:films;return props.concat(courier.items(player),fieldJobs.items(player,s.time),showScenery(),recreation.items());},status:'ready',health:100,cash:180,day:lastDay,time:0,elapsedSeconds:0,
    get city(){return city},get neighbors(){return neighbors},get encounters(){return encounters},
    rentVehicle,rentalIssue,
    rentalCost(name){return callbacks.freePlay?0:motorCatalog.find(m=>m.name===name)?.fee},
    outfit(lead=crew){return wardrobe[lead]},
    wear(id){
      const look=outfitFor(id);
      if(swimClub.active||look.id!==id||look.club&&!swimClub.member||!['play','pause'].includes(s.status)||boardingCar)return false;
      wardrobe[crew]=id;
      refreshPeople();save();return true;
    },
    get fuel(){return regional&&roadFuel(activeCar)?Math.round(fuelLevel(activeCar)*100):null},
    emergencyFuel(){if(!regional||!roadFuel(activeCar)||fuelLevel(activeCar)>.015)return false;activeCar.fuel=.12;save();return true},
    get weather(){return weather.state;},
    setWeather(mode,immediate=false){
      if(!weather.setMode(mode,immediate))return false;
      save();return true;
    },
    get medicalCalls(){return municipal.calls},get vehicle(){return activeCar;},get recoveringFromImpact(){return !!footPerson?.duel?.rig},get boarding(){return !!boardingCar;},get protagonist(){return crew;},get otherProtagonist(){return otherLead()},get switchDestination(){return switchDestination()},get canSwitchCharacter(){return canSwitchCharacter()},get role(){return crew==='Lucia'?'Driver':'Partner';},
    get speedKmh(){return Math.round(Math.abs(player.speed)*3.6);},get district(){return building?.name||district||'Vice City';},
    get streetName(){
      const {edge,d}=nearestRoad;
      return !building&&edge&&d<=edge.w/2+5?edge.streetName||'':'';
    },
    get heat(){return Math.ceil(heatMeter);},get heatEscape(){return police.escape;},get reportedRide(){return police.reportedRide},
    get sky(){return sky.scene},get policeAir(){return police.aircraft},get specialResponse(){return police.special},get policeAssigned(){return police.assigned;},get wantedState(){return police.phase;},get custodyProgress(){return police.custody},
    get canSurrender(){return canFight()&&police.canSurrender(player)},
    get surrendering(){return police.surrenderTime>=0},get lastBooking(){return lastBooking},
    get sunriseWindow(){return windowIndex>=0&&story>windowIndex?storefront():null},
    get freePlaySlot(){return !!callbacks.freePlay},get missionIndex(){return story;},get completed(){return story;},get sideCount(){return completedSide;},get filmsFound(){return found.size;},
    get progress(){if(swimClub.active)return swimClub.current.next+' / '+swimClub.current.station.gates.length;if(fieldJobs.active)return fieldJobs.progress;if(valet.active)return (valet.phase+1)+' / 6';if(marina.active)return (marina.phase+1)+' / 6';if(fishing())return (side.phase+1)+' / '+fishingSteps.length;return missionOn?(stage+1)+' / '+campaigns[story].steps.length:'';},
    get missionTitle(){if(swimClub.active)return swimClub.current.station.name;if(fieldJobs.active)return fieldJobs.title;if(courier.active)return courier.title;return valet.active?'Late Checkout':marina.active?'Low Tide':side?side.title:missionOn?campaigns[story].title:'Free roam';},
    get episodeType(){if(fishing())return 'Waterfront job';return missionOn?campaigns[story].kind:'Free roam';},get stageIndex(){return stage;},get missionActive(){return missionOn;},
    get objective(){
      if(swimClub.active)return swimClub.objective;
      if(recreation.active)return recreation.objective;
      if(fieldJobs.active)return fieldJobs.objective;if(courier.active)return courier.objective;if(valet.active)return valet.objective;if(marina.active)return marina.objective;
      if(fishing()||side)return side.text;
      if(missionOn){
        if(s.storyTrail)return activeCar?'Park at the Mount Kalaga Summit trailhead.':'Follow the marked summit trail and take the captain’s photograph at the overlook.';
        if(step().missionVan&&missionVan&&activeCar!==missionVan)return 'Return to the marked '+campaigns[story].truckName+'.';
        if(cueBoard){const q=readCue(step(),cueBoard);return 'Cue '+q.index+' of '+q.count+' · Wait for '+q.wanted+'. Press the action when the board shows '+q.wanted+'. Now showing '+q.card+'.'}
        if(step().mode==='relay'&&activeCar!==missionVan)return 'Return to the marked broadcast van to operate the transmitter.';
        if(recordTime!==null)return 'Recording '+step().sample+' · '+Math.min(step().seconds,Math.floor(recordTime))+' / '+step().seconds+' seconds. Stay still.';
        if(step().mode==='edition')return 'Choose the first stop: '+getPlace(step().id).name+' (pier crew) or '+getPlace(step().alternateId).name+' (farm order). Hand over a bundle on foot.';
        return step().text;
      }
      if(!campaigns.length)return 'Explore Leonida or choose a destination on the map.';
      return story<campaigns.length?'Free play · '+campaigns[story].name+' is at '+getPlace(campaigns[story].place).name+'.':'Explore Leonida, collect film rolls, or take a side job.';
    },
    get recreation(){return recreation},get airline(){return airline},get transit(){return transit},get sports(){return sports},get hiking(){return hiking},get keeper(){return keeper},
    get fishingPier(){return campaignPier;},
    get storyContact(){return storyOffer()},get storyMeeting(){return storyOffer()},get canMeetStory(){return canMeetStory()},
    get storyAlternates(){const other=alternateStop();return other?[other]:[]},
    get storyTable(){return table?.open?table:null},useTable,
    get recording(){return recordTime===null?null:{name:step()?.sample,elapsed:recordTime}},
    get storyDecisions(){return {...storyChoices}},
    get filmUnlocked(){return cinemaIndex>=0&&story>cinemaIndex},
    get storyFinished(){return campaigns.length>0&&story===campaigns.length},
    get storyCue(){return readCue(step(),cueBoard)},get storyRadio(){return radioDial},get lastStoryResult(){return lastStoryResult},
    get nextMission(){return campaigns[story]?.title||'';},get target(){return target;},get targetName(){return targetName;},get route(){return route;},
    get vehicleLabel(){return activeCar?labelFor(activeCar):s.swim?(s.swim.afloat>.53?'Swimming':'Wading'):'On foot';},
    get scene(){return s.status==='scene'?neighbors.scene||encounters.scene||{speaker:lines[lineIndex][0],text:lines[lineIndex][1],title:currentSceneTitle,direction:sceneDirection,episode:sceneDirection?.episode,beat:sceneDirection?.beat,placeId:sceneDirection?.place,index:lineIndex+1,count:lines.length}:null;},
    get actionLabel(){return currentAction;},get toast(){return eventMessage;},get remainingTime(){return Math.max(0,Math.ceil(timer));},get cargo(){return missionOn&&step()?.mode==='fragile'?Math.round(cargo):null;},
    get canContinue(){return !!validSave();},get courier(){return courier},get fieldJobs(){return fieldJobs},get sideActive(){return fieldJobs.active||courier.active||!!side||marina.active||valet.active;},get canStartFishing(){return !courier.active&&canStartFishing()},get fishingDone(){return fishingComplete;},get fishingActive(){return fishing();},get fishingProgress(){return fishing()?side.phase:-1;},get routeMode(){if(valet.active)return valet.direct?'direct':'road';return fishing()||marina.active&&!marina.roadApproach?'direct':'road';},get safehouse(){return fishingComplete?fishingHome():null;},get vehicleHealth(){return activeCar?Math.round((1-activeCar.damaged)*100):null;},
    get availableEpisodes(){return campaigns.map((c,i)=>({id:c.key,title:c.title,type:c.kind,completed:i<story,available:i===story,chapter:c.chapter,contact:c.name,brief:c.brief,placeName:getPlace(c.place).name}));},
    get marinaActive(){return marina.active},get marinaPhase(){return marina.phase},get marinaBusy(){return marina.busy},
    get marinaCompletions(){return marina.completed},get marinaAtOffice(){return !fieldJobs.active&&!missionOn&&!courier.active&&!side&&!valet.active&&marina.atOffice},get marinaBusyHarbor(){return marina.busyHarbor},
    get marinaWalkRoute(){return marina.walkRoute()},
    marinaOfficeVisit(){return !fieldJobs.active&&!missionOn&&!side&&!valet.active&&marina.visit()},
    get valetActive(){return valet.active},get valetPhase(){return valet.phase},
    get valetAtHotel(){return !fieldJobs.active&&!missionOn&&!courier.active&&valet.atHotel},get valetCompletions(){return valet.completed},
    walkRouteTo(p){return walkingApproach(player,p,q=>safe(q,.43)&&!insideVehicle(q,.43)&&!isWater(q))},
    get valetLastPay(){return valet.lastPay},get valetWalkRoute(){return valet.walkRoute},get valetDriveRoute(){return valet.driveRoute},get valetRoadGoal(){return valet.roadGoal},
    valetDeskVisit(){return !missionOn&&['play','pause'].includes(s.status)&&!fieldJobs.active&&!courier.active&&!side&&!marina.active&&valet.visit()},
    startAutoDrive,stopAutoDrive,
    setTrafficView,
    get autoDriving(){return !!roadTrip;},get autoDriveStatus(){return driveStatus;},get canAutoDrive(){return !!activeCar&&!['boat','seaplane'].includes(activeCar.style);},
    get autoDriveRoute(){return roadTrip?.remainingRoute(player)||[];},
    roadRoute:graph.route,waypointRoute:p=>graph.route(player,p,true,activeCar?.a),snapToRoad:p=>graph.nearestEdge(p).point,travelTo,
    update,act,start,resume,reset,save,destroy,serviceVehicle,clearStreetLine,takeMeleeHit:n=>streetCombat.hurt(n),fireWeapon:drawWeapon,melee,punch,guard,beginReload,aimTarget,aimCandidates:targets,meleeLabel,streetActors,talk,nearbyPerson,
    get lastImpact(){return streetCombat.lastImpact},get combatHit(){return streetCombat.hit},get canFight(){return canFight()},get canShoot(){return canShoot()},anchor
  };
  const notify=(msg,sec=3)=>{eventMessage=msg;messageTimer=sec;callbacks.toast?.(msg);};
  const signal=name=>callbacks.event?.(name);
  const isWater=p=>world.ground(p.x,p.z)==='water';
  const feetSurface=walkingBottom(world);
  const inBounds=(p,r=1)=>p.x>=world.bounds.minX+r&&p.x<=world.bounds.maxX-r&&p.z>=world.bounds.minZ+r&&p.z<=world.bounds.maxZ-r;
  const city=createCityServices(s,()=>activeCar||parkedCar,save,()=>setHeat(Math.min(5,Math.ceil(heatMeter)+1)));
  const safe=(p,r=.4)=>inBounds(p,r)&&!spatial.hit(p,r);
  const streetCombat=createStreetCombat({player,time:()=>s.time,available:canFight,crime,signal,heightAt:world.heightAt,
    clear:(a,b)=>clearStreetLine(a,b,true),walkable:personCanWalk,impactBlocked:spatial.hitAtHeight,
    onDriverDeath(p){
      const v=p.vehicleRef;if(!v||v.destroyed)return;
      v.deadDriver={id:p.id,color:p.color,officer:p.officer,health:0,incapacitated:true,down:true,headDestroyed:!!p.headDestroyed};
      delete v.driverActor;delete v.nav;v.driver=null;v.waitingDriver=false;v.speed=v.lateral=0;v.braking=true;
      refreshPeople();
    },
    engage:p=>{
      streetCast.engage(p);
      if(incidents.drivers.includes(p)){
        const car=fleet.find(v=>v.incident?.driver===p);
        if(car){incidents.releaseDriver(car);car.driver=null;car.speed=0;car.nav=null;car.waitingDriver=false;releasePedestrian(p,false);refreshPeople()}
      }
    },
    impact:(p,info)=>{addBloodImpact(fx,p,info);municipal.call(p)},
    damage:amount=>{s.health=Math.max(0,s.health-amount);if(amount&&footPerson)addBloodImpact(fx,footPerson,{kind:'melee',heading:player.a+Math.PI})}
  });
  function personCanWalk(q,p){
    return safe(q,.32)&&!isWater(q)&&!insideVehicle(q,.30)&&world.roomWalkable?.(q,p)!==false;
  }
  function clearStreetLine(a,b,aiming=false){
    const length=distance(a,b),steps=Math.max(1,Math.ceil(length/.38));
    const gunY=(a.worldY??((world.heightAt?.(a.x,a.z)||0)+(a.y||0)))+1.35;
    const targetY=(b.worldY??((world.heightAt?.(b.x,b.z)||0)+(b.y||0)))+(isGrounded(b)?.28:b.pose==='sit'?.94:1.29);
    if(world.roomLineClear?.(a,b,gunY,targetY)===false)return false;
    for(let i=1;i<steps;i++){
      const t=i/steps,q={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
      const y=gunY+(targetY-gunY)*t;
      if((aiming?spatial.hitAtHeight(q,.10,y):spatial.hit(q,.10)))return false;
      if(b.vehicleRef){
        if(fleet.some(v=>v!==b.vehicleRef&&v!==activeCar&&spatial.touchesVehicle(q,.11,v)))return false;
      }else if(insideVehicle(q,.11,aiming&&a===player?activeCar:null))return false;
    }
    return true;
  }
  function canFight(){return !(encounters.live&&encounters.visible)&&!swimClub.active&&!sports.active&&!airline.active&&!transit.active&&s.status==='play'&&!recreation.active&&!footPerson?.duel?.rig&&!s.surrendering&&!boardingCar&&!activeCar&&(building||!isWater(player))&&!valet.handling}
  function canShoot(){return canFight()||!!(s.status==='play'&&!s.surrendering&&!building&&!boardingCar&&isRoadVehicle(activeCar))}
  function streetActors(){
    const people=s.people.concat(streetCast.nearby(),encounters.actors(),beachLife.actors());
    const actor=keeper.actor();
    if(actor)people.push(actor);
    return people;
  }
  function vehicleOccupants(){
    const actors=[];
    if(building)return actors;
    for(const v of fleet){
      if(v.destroyed||v.deadDriver||v.occupied||v.inactiveLead||!(v.driver==='traffic'||v.driver==='police'||v.waitingDriver)||distance(v,player)>130)continue;
      const {seatX,seatZ,seatY}=cabinDimensions(v.style),pos=localToStreet(v,seatX,seatZ);
      const p=v.driverActor||(v.driverActor={...driverIdentity(v),health:100,vehicleRef:v});
      Object.assign(p,pos,{a:v.a,y:seatY,seatFloor:(world.heightAt?.(v.x,v.z)||0)+(v.y||0),pose:'drive'});
      actors.push(p);
    }
    return actors;
  }
  function targets(rivals){return pedTraffic.concat(police.actors(),incidents.drivers,streetCast.nearby(),vehicleOccupants(),rivals||[])}
  function meleeLabel(view,rivals){const p=aimTarget('melee',view,rivals);return p&&isGrounded(p)?'Stomp':'Melee'}
  function aimTarget(kind,view,rivals){return (['heavy','melee','punch'].includes(kind)?canFight():canShoot())?streetCombat.aim(kind,view,targets(rivals)):null}
  function melee(view,rivals,kind='melee'){if(!canFight())return false;const actors=targets(rivals);return streetCombat.strike(kind,view,actors,actors)}
  function punch(view,rivals,heavy=false){return melee(view,rivals,heavy?'heavy':'punch')}
  function guard(on){streetCombat.guard(on&&canFight())}
  function beginReload(){if(!canShoot())return false;streetCombat.reload();signal('reload');return true}
  const neighbors=createNeighborhood(s,world,{
    save,notify,
    canCall:()=>!encounters.live&&!activeCar&&!building&&!boardingCar&&!missionOn&&!side&&!recreation.active&&!sports.active&&!airline.active&&
      !transit.active&&!fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!s.surrendering&&
      !footPerson?.duel?.rig&&!isWater(player)&&callbacks.storyAvailable?.()!==false,
    begin(p){
      hiking.stop();streetCombat.reset();stopAutoDrive();currentAction='';signal('chat');
      if(p)player.a=Math.atan2(p.x-player.x,player.z-p.z);
    },
    end(p){
      if(p)streetCombat.talk(p);
      refreshPeople();refreshContext();
    },
    reward(pay){signal('reward');notify('Favor complete · +$'+pay,4)}
  });
  function nearbyPerson(){
    if(!canFight()||heatMeter>0)return null;
    let best=null,gap=2.7;
    for(const p of pedTraffic){
      if(!p.name||p.duel||p.fallen>0||p.recovery!==undefined)continue;
      const n=distance(p,player);
      if(n<gap&&clearStreetLine(player,p)){best=p;gap=n}
    }
    return best;
  }
  function talk(){
    const p=nearbyPerson();if(!p)return false;
    if(p.life&&!building&&!radioDial&&neighbors.talk(p))return true;
    streetCombat.talk(p);signal('chat');
    const lines={morning:'I’m on my way to work.',day:'I’ve still got a few errands before I head home.',evening:'Finally off the clock.',night:'Quiet out here this late.'};
    const hour=s.day*24;
    const line=p.greeting||lines[hour<5?'night':hour<11?'morning':hour<17?'day':hour<21?'evening':'night'];
    notify(p.name+' · '+line,3.5);return true;
  }

  function step(){
    if(!missionOn)return null;
    const st=storyStep(campaigns[story],stage,regional,firstEdition,storyChoices);
    // Existing deliveries predate Rosa's carrier. Those saves can finish
    // in their current vehicle without losing the pane or their checkpoint.
    return st?.missionVan&&story===windowIndex&&!missionVan?{...st,missionVan:false}:st;
  }
  const currentStep=()=>side||step();
  const courier=createCourier(world,graph,{unavailable:id=>streetCast.unavailable(id),clear:safe,line:clearStreetLine,ground:world.ground,pay:n=>{s.cash+=n},notify,signal,
    changed:()=>{chooseTarget();refreshPeople();refreshContext();save()}
  });
  courier.addCounters(spatial.addStatic);
  const fieldJobs=createFieldJobs(world.fieldSites,(a,b)=>graph.route(a,b),{
    player:()=>player,onFoot:()=>!activeCar&&!boardingCar,roadCar:()=>!!activeCar&&isRoadVehicle(activeCar),
    blocked:()=>!!building||!!boardingCar||!!footPerson?.duel?.rig||s.surrendering||heatMeter>0,
    available:()=>!missionOn&&!side&&!courier.active&&!marina.active&&!valet.active&&callbacks.storyAvailable?.()!==false,
    unavailable:id=>streetCast.unavailable(id),pay:n=>{s.cash+=n;completedSide++},notify,signal,
    changed:()=>{chooseTarget();refreshPeople();refreshContext();save()}
  });
  const recreation=createRecreation(world.recreationSites||[],{
    available:()=>!swimClub.active&&!building&&!missionOn&&!side&&!fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&heatMeter===0&&!boardingCar&&!s.surrendering,
    onFoot:()=>!activeCar,player:()=>player,notify,event:signal,save,recover:n=>{s.health=Math.min(100,s.health+n)}
  });
  const sports=createSports(world.recreationSites||[],s,{
    available:()=>!swimClub.active&&!building&&!activeCar&&!boardingCar&&!missionOn&&!side&&!recreation.active&&!airline.active&&!transit.active&&!fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!s.surrendering&&!footPerson?.duel?.rig&&callbacks.storyAvailable?.()!==false,
    sound:signal,save,practice:recreation.finishPractice,
    enter(){streetCombat.reset();currentAction='';player.speed=0;stopAutoDrive()},
    exit(){makePartner();refreshPeople();refreshContext();signal('sport-exit')}
  });
  let coaches=[];
  function storyPass(from,to){
    const st=step();
    return st?.mode==='passage'&&from===st.from&&to===st.to;
  }
  const transit=createTransit(world,graph,s,{
    free:callbacks.freePlay,save,pass:storyPass,
    available:(from,to)=>!swimClub.active&&!airline.active&&!building&&(!missionOn||storyPass(from,to))&&!side&&!recreation.active&&!sports.active&&!fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!boardingCar&&!s.surrendering&&!footPerson?.duel?.rig&&callbacks.storyAvailable?.()!==false,
    board(){streetCombat.reset();stopAutoDrive();currentAction='';signal('enter')},
    arrive(stop){
      const a=stop.ferry?stop.a+Math.PI/2:Math.atan2(stop.road.x-stop.x,stop.z-stop.road.z);
      let exit=stop;
      for(const n of [0,.8,-.8,1.6,-1.6]){
        const p={x:stop.x+n*stop.dx,z:stop.z+n*stop.dz};
        if(safe(p,.37)&&!insideVehicle(p,.4)){exit=p;break}
      }
      const start=stop.access?.corners[1];
      setPlayer(exit,start?Math.atan2(start.x-exit.x,exit.z-start.z):a);
      makePartner();district=placeAt(exit);nearestRoad=graph.nearestEdge(exit);
      if(step()?.mode==='passage'&&step().to===stop.id)completeStep();
      refreshPeople();refreshContext();notify('Arrived · '+stop.name,3);signal('transit-arrived');save();
    }
  });
  const airline=createAirline(world,s,{
    free:callbacks.freePlay,save,
    available:()=>!swimClub.active&&!activeCar&&!boardingCar&&!missionOn&&!side&&!recreation.active&&!sports.active&&!transit.active&&
      !fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!s.surrendering&&!footPerson?.duel?.rig&&callbacks.storyAvailable?.()!==false,
    board(){
      streetCombat.reset();stopAutoDrive();currentAction='';building=null;indoorContact=null;
      signal('flight-start');
    },
    arrive(stop){
      delete player.worldY;
      const a=stop===world.airports.keys?stop.a:stop.a+Math.PI;
      const p=[0,.72,-.72,1.5,-1.5].map(d=>beside(stop,a,d)).find(q=>safe(q,.37)&&!insideVehicle(q,.4))||stop;
      setPlayer(p,a);makePartner();district=placeAt(p);nearestRoad=graph.nearestEdge(p);
      refreshPeople();refreshContext();notify('Welcome to '+stop.name,3.3);signal('flight-arrived');save();
    }
  });
  const keeper=createKeeper(world,s,{
    save,pay:n=>{s.cash+=n;completedSide++},
    available:()=>!building&&!missionOn&&!side&&!recreation.active&&!sports.active&&!airline.active&&!transit.active&&
      !fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!s.surrendering&&
      !boardingCar&&!footPerson?.duel?.rig&&callbacks.storyAvailable?.()!==false
  });
  const swimClub=createSwimClub(world,s,{
    save,notify,sound:signal,
    available:()=>!activeCar&&!building&&!boardingCar&&!missionOn&&!side&&!recreation.active&&!sports.active&&!airline.active&&!transit.active&&
      !fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!encounters.live&&!s.surrendering&&
      !footPerson?.duel?.rig&&callbacks.storyAvailable?.()!==false,
    blocked:(p,r)=>!safe(p,r)||insideVehicle(p,r),
    enter(p){
      hiking.stop();stopAutoDrive();lastStep=null;player.speed=0;
      if(p){setPlayer(p,p.a);makePartner()}
      refreshPeople();refreshContext();signal('swim-start');
    },
    leave(){player.speed=0;refreshPeople();refreshContext();signal('swim-exit')},
    finished(){player.speed=0;refreshPeople();refreshContext();signal('swim-result')}
  });
  const beachLife=createBeachLife(world,s,swimClub,spatial.hit);
  const hiking=createHiking(world,s,{
    save,notify,sound:signal,shuttle:transit.here,
    available:()=>!activeCar&&!building&&!boardingCar&&!missionOn&&!side&&!recreation.active&&!sports.active&&!airline.active&&!transit.active&&
      !fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&!heatMeter&&!s.surrendering&&!footPerson?.duel?.rig&&callbacks.storyAvailable?.()!==false
  });
  const encounters=createCorners(s,world,{
    save,notify,sound:signal,
    available:()=>!missionOn&&!side&&!building&&!fieldJobs.active&&!courier.active&&!marina.active&&!valet.active&&
      !sports.active&&!transit.active&&!airline.active&&!recreation.active&&!hiking.guide&&!boardingCar&&!s.surrendering&&
      !heatMeter&&!footPerson?.duel?.rig&&!neighbors.active&&callbacks.storyAvailable?.()!==false,
    clear:q=>sidewalkClear(q)&&!insideVehicle(q,.41),line:(a,b)=>clearStreetLine(a,b,true),
    greet(){stopAutoDrive();player.speed=0;currentAction='';signal('chat')},
    started(){if(eventMessage.startsWith('Nearby · ')){eventMessage='';messageTimer=0}signal('corner-start')},resume(){refreshPeople();refreshContext()}
  });
  const marina=createMarinaOuting(world.keyLento,{
    player:()=>player,vehicle:()=>activeCar,parked:()=>parkedCar,crew:()=>crew,water:isWater,
    roadCar:v=>!!v&&Object.prototype.hasOwnProperty.call(handling,v.style)&&!['boat','seaplane'].includes(v.style),
    spawnCraft(style,p,a,color){
      const v=style==='seaplane'?planeAt(p,a):car('boat',p,a,color||'#6cafa8');
      if(color)v.color=color;fleet.push(v);return v;
    },
    restoreShoreCar:restoreParkedRoadCar,
    restoreDamage:restoreVehicleDamage, sit, anchor, signal, notify, save,
    pay:n=>{s.cash+=n;completedSide++},setCrew:changeRole,
    changed:()=>{chooseTarget();refreshPeople();refreshContext()},
    scene:(title,lines)=>makeScene(title,lines,()=>notify(marina.objective,3)),
    land(p){
      if(activeCar){activeCar.occupied=false;activeCar.speed=0;activeCar=null}
      setPlayer(p,p.a||0);makePartner();refreshPeople();refreshContext();
    }
  });
  function labelFor(v){return glassTruck(v)?'Rosa’s glazing truck':!v.livery&&carSpec(v)?.name||names[v.style]}
  function restoreParkedRoadCar(data){
    if(!['coupe','sedan','sport','van','suv','taxi','police'].includes(data?.style)||!Number.isFinite(data.x)||!Number.isFinite(data.z))return null;
    const existing=fleet.find(c=>!c.driver&&c.style===data.style&&c.color===data.color&&distance(c,data)<.7);
    if(existing){
      existing.model=carSpec(data)?.name||seriesFor(data.style);
      if(glassTruck(data))existing.livery=data.livery;
      return existing;
    }
    const v=car(data.style,data,data.a||0,data.color);restoreVehicleDamage(v,data);v.fuel=fuelLevel(data);
    if(!spatial.canPlace(v,fleet,'land')){
      const spot=arrivalOnRoad(data,v);if(!spot)return null;Object.assign(v,spot);
    }
    fleet.push(v);return v;
  }
  // A single vehicle belongs to the curb at Chuck's, independent of Gear Up.
  // Its slot records an alias when the main save already owns its body.
  let tackleSuv=null;
  function installTackleSuv(saved){
    const counter=locations.get('tackle');
    if(!counter)return;
    const existing={active:activeCar,parked:parkedCar,boarding:boardingCar}[saved?.slot];
    if(existing?.style==='suv'){tackleSuv=existing;return}
    const remembered=Number.isFinite(saved?.x)&&Number.isFinite(saved?.z);
    const bay=world.tackleBay||{x:counter.x+22,z:counter.z+5.4,a:-Math.PI/2};
    const data={...(remembered?saved:bay),style:'suv',color:'#464350'};
    tackleSuv=restoreParkedRoadCar(data);
    if(tackleSuv)tackleSuv.waitingDriver=remembered?!!saved.waiting:true;
  }
  function tackleSnapshot(){
    if(!tackleSuv)return undefined;
    const v=tackleSuv,slot=v===activeCar?'active':v===boardingCar?'boarding':v===parkedCar&&!activeCar?'parked':null;
    return {...point(v),a:v.a,...bodySnapshot(v),slot,waiting:!!v.waitingDriver||v===boardingCar&&!v.boarding?.mode};
  }
  const valet=createValetJob(world.oceanHotel,{
    transitioning:()=>!!boardingCar,
    player:()=>player,vehicle:()=>activeCar,parked:()=>parkedCar,crew:()=>crew,body:bodySnapshot,
    walkable:p=>safe(p,.43)&&!insideVehicle(p,.43)&&!isWater(p),
    restoreCar:restoreParkedRoadCar,sit,signal,notify,save,refreshCast:refreshPeople,
    stop(){
      stopAutoDrive();if(activeCar){activeCar.speed=activeCar.lateral=0;activeCar.braking=true;}
      player.speed=0;
    },
    pay:n=>{s.cash+=n;completedSide++},
    setCrew:changeRole,
    land(p,name){
      changeRole(name,()=>{
        if(activeCar){activeCar.occupied=false;activeCar.speed=activeCar.lateral=0;parkedCar=activeCar;activeCar=null}
        setPlayer(p,p.a||0);
      });
    },
    recoverCar(v,p){
      const pose={...v,...p};
      if(!spatial.canPlace(pose,fleet,'land',v)){const q=arrivalOnRoad(p,v);if(!q)return;Object.assign(pose,q)}
      arrive(pose);
    },
    releaseParked(v){
      // A cancelled ticket does not remove a car from the visible motor court.
      // Once it no longer belongs to the job, normal off-screen streaming applies.
      if(v&&v!==activeCar&&v!==parkedCar&&v!==tackleSuv)v.ambient=true;
    },
    changed:()=>{chooseTarget();refreshPeople();refreshContext()},
    scene:(title,lines)=>makeScene(title,lines,()=>notify(valet.objective,3))
  });
  function clearWater(){
    for(const p of [footPerson,partner])if(p?.swimming){p.swimming=false;delete p.swim}
  }
  function setPlayer(p,a){stopAutoDrive();clearWater();player.x=p.x;player.z=p.z;player.a=a;player.speed=0;resetStride(footPerson);resetStride(partner);mapTimer=0;}
  function makePartner(){footPerson={...point(player),a:player.a,lead:crew,color:crewColors[crew],walk:0};const other=crew==='Lucia'?'Jason':'Lucia';
    partner={...beside(player,player.a,-1),a:player.a,lead:other,color:crewColors[other],walk:0};
    if(!activeCar&&!building){
      if(isWater(footPerson))advanceSwim(footPerson,world,0,0);
      if(isWater(partner))advanceSwim(partner,world,0,0);
    }
  }
  function stopImpactMotion(v){
    delete v.impactMotion;v.impactYaw=v.impactX=v.impactZ=0;
  }
  function sit(c){hiking.stop();clearWater();if(parkedCar&&parkedCar!==c)parkedCar.abandoned=true;delete c.abandoned;if(standby?.parkedRef===c)standby.parkedRef=null;delete c.inactiveLead;stopAutoDrive();c.waitingDriver=false;parkedCar=null;if(activeCar)activeCar.occupied=false;activeCar=c;c.driver=null;c.occupied=true;c.route=null;setPlayer(c,c.a);player.speed=c.speed;skidAngle=c.a;steerNow=0;c.lateral=0;c.roll=0;c.bodyPitch=0;c.skid=0;stopImpactMotion(c);makePartner();refreshPeople();}
  function insideVehicle(p,r,except){
    return spatial.coachAt(p,r)||fleet.some(c=>c!==except&&(c.y||0)<2&&Math.abs(c.x-p.x)<6+r&&Math.abs(c.z-p.z)<6+r&&spatial.touchesVehicle(p,r,c));
  }
  function clearDoorGround(q){return safe(q,.30)&&!isWater(q)&&!insideVehicle(q,.27)}
  function stand(){
    if(!activeCar)return;
    if(activeCar.style==='seaplane'&&(activeCar.y||0)>.9){notify('Land on the water before getting out.');return;}
    if(Math.abs(activeCar.speed)>4){notify('Slow down to get out.');return;}
    const v=activeCar;
    if(isRoadVehicle(v)){
      const b=beginPassage(v,'exit',player,v.companion&&!valet.separate?partner:null,clearDoorGround);
      if(!b){notify('Find a clear spot beside a door.');return}
      stopAutoDrive();parkedCar=v;activeCar=null;v.occupied=false;v.driver=null;
      v.speed=v.lateral=v.roll=v.bodyPitch=v.skid=0;stopImpactMotion(v);v.braking=true;
      v.boarding=b;boardingCar=v;tickBoarding(0);refreshPeople();return;
    }
    let pos;
    for(const offset of [2.3,-2.3,3.8,-3.8]){const q=beside(v,v.a,offset);if(safe(q)&&!insideVehicle(q,.35)&&(!isWater(q)||v.style==='boat'||v.style==='seaplane')){pos=q;break;}}
    if(!pos){const q=forward(v,v.a,-3.6);if(safe(q)&&!insideVehicle(q,.35))pos=q;}
    if(!pos){notify('Find a clear spot to get out.');return;}
    stopAutoDrive();parkedCar=v.style==='boat'||v.style==='seaplane'?null:v;
    activeCar=null;v.occupied=false;v.speed=0;v.lateral=0;v.roll=0;v.bodyPitch=0;v.skid=0;v.driver=null;v.braking=false;setPlayer(pos,v.a);makePartner();refreshPeople();notify('On foot · '+displayName(crew),1.4);signal('exit');}
  function refreshPeople(){
    syncCompanions();
    if(activeCar&&isRoadVehicle(activeCar)){activeCar.crewLead=crew;activeCar.companion=paired()?otherLead():null;}
    if(partner){
      const other=crew==='Lucia'?'Jason':'Lucia';
      partner.lead=fishing()?null:other;partner.company=fishing()?(side.phase>=5?'Denny':'Cal'):undefined;partner.color=fishing()?(side.phase>=5?'#bac9aa':'#b9a06f'):crewColors[other];
    }
    if(footPerson&&!footPerson.duel?.rig&&!boardingCar)footPerson.pose=s.surrendering?'surrender':recordTime!==null?'phone':valet.handling?'handlebags':undefined;
    const withPartner=!swimClub.active&&(paired()||boardingCar?.boarding?.passenger||fishing()&&side.phase!==3&&side.phase!==4);
    const walkers=activeCar?[]:withPartner?[partner,footPerson]:[footPerson];
    if(standby&&!crewTogether&&!standby.vehicleRef&&!swimClub.current?.rival)walkers.push(standby.actor);
    let crewAboard=[];
    if(activeCar&&!isRoadVehicle(activeCar)){
      const aboard=marina.crewActors().filter(actor=>crewTogether||actor.lead===crew);
      if(!aboard.length){
        aboard.push({lead:crew,color:crewColors[crew],pose:'helm'});
        if(fishing()){
          const boat=activeCar.style==='boat';
          aboard.push(boat?{company:'Cal',role:'deckhand',color:'#c6aa79',pose:side.phase<3?'line':'watch'}:
            {company:'Denny',color:'#bac9aa',pose:'sit'});
        }else if(paired())aboard.push({lead:otherLead(),pose:'sit'});
      }
      crewAboard=aboard.map((actor,i)=>onDeck(activeCar,actor,i));
    }
    const offer=storyOffer();
    if(offer&&!building)walkers.push(storyContactActor(offer,player,s.time));
    const victim=boardingCar?.boarding;
    for(const actor of [...walkers,...crewAboard])if(actor?.lead)actor.outfit=wardrobe[actor.lead];
    const race=swimClub.current;
    if(race?.suit)footPerson.outfit=race.suit;
    if(race?.rival)walkers.push(race.rival.actor);
    for(const car of [activeCar,boardingCar,standby?.vehicleRef])if(car)car.wardrobe=wardrobe;
    s.people=pedTraffic.concat(police.actors(),incidents.drivers,encounterActors,walkers,crewAboard,valet.actors(),victim?.driver&&!victim.inSeat?[victim.driver]:[]);
  }
  function contacts(id,colors,reference=null){
    const location=reference||getPlace(id),n=graph.nearestEdge(location);
    if(!n.edge)return [];
    const a=angleTo(n.edge.a,n.edge.b),from=reference||n.point;
    return colors.map((color,i)=>{
      const center=forward(from,a,i*1.7-1.1),options=reference
        ?[beside(center,a,2.3),beside(center,a,-2.3),center]
        :[beside(center,a,n.edge.w*.42),beside(center,a,-n.edge.w*.42),center];
      const p=options.find(q=>safe(q,.32)&&!isWater(q))||center;
      return {...p,a:angleTo(p,location),color,walk:0,contact:true};
    });
  }
  function refreshEncounters(){
    const st=currentStep();encounterActors=[];
    if(!regional&&missionOn&&story===0&&st.id==='hearts')encounterActors=contacts('hearts',['#773397','#c86c38']);
    if(missionOn&&story===1&&stage===0)encounterActors=contacts('beach',['#879252']);
    if(!regional&&missionOn&&story===2&&st.id==='cuba')encounterActors=contacts('cuba',['#e3b653']);
    if(!regional&&missionOn&&story===3&&st.id==='marsh')encounterActors=contacts('marsh',['#7e664d']);
    if(missionOn&&story===4&&stage===0)encounterActors=contacts('gellhorn',['#536b78']);
    if(!regional&&missionOn&&story===5&&stage===0)encounterActors=contacts('port',['#476a86']);
    if(missionOn&&campaigns[story].streetStaging){
      const episode=campaigns[story],place=locations.get(st.id);
      if(st.name&&['record','foot','cue','splice','picture'].includes(st.mode)){
        const spot=stageSpot(st.id,st.name);
        encounterActors=[storyContactActor({...spot,name:st.name,color:st.name==='Captain Ward'?'#476a86':episode.color},player)];
      }else if(st.mode==='crewChoice'){
        const first=stageSpot(st.id,st.name+' · '+place.name),other=alternateStop();
        encounterActors=[storyContactActor({...first,name:st.name,color:episode.color},player),storyContactActor({...other,name:st.alternateName,color:'#428e89'},player)];
      }else if(st.mode==='edition'){
        const dock=stageSpot(st.id,'Pier crew · '+place.name),market=alternateStop();
        encounterActors=[storyContactActor({...dock,name:'Captain Ward',color:'#476a86'},player),storyContactActor({...market,name:'Inez',color:'#428e89'},player)];
      }
    }
    refreshPeople();
  }
  function baseCar(){
    const v=car('sport',origin,origin.a||0,'#b52a42');
    if(!spatial.canPlace(v,fleet)){const pos=arrivalOnRoad(origin,v);if(pos)Object.assign(v,pos)}
    fleet.push(v);sit(v);return v;
  }
  const viewedRoads=[];
  let latestView=null,nextPopulation=0;
  function setTrafficView(camera,aspect=1){
    if(!camera||!Number.isFinite(aspect))return;
    if(latestView&&s.time<latestView.time)viewedRoads.length=0;
    latestView=trafficView(camera,aspect,s.time);
    while(viewedRoads.length&&viewedRoads[0].time<s.time-4)viewedRoads.shift();
    const last=viewedRoads.at(-1);
    if(!last||s.time-last.time>.40||last.dx*latestView.dx+last.dz*latestView.dz<.94)viewedRoads.push(latestView);
  }
  function mayStreamTraffic(p){
    if(distance(player,p)<75)return false;
    const current=latestView||trafficView({...player,tx:player.x+Math.sin(player.a),tz:player.z-Math.cos(player.a)},1.8,s.time);
    return !trafficVisible(current,p)&&!viewedRoads.some(view=>view.time>=s.time-4&&trafficVisible(view,p));
  }
  function retireWorldObjects(){
    for(let i=fleet.length-1;i>=0;i--){
      const v=fleet[i];
      const keep=v===activeCar||v===parkedCar||v===boardingCar||v===missionVan||v===missionPlane||v===standby?.parkedRef||v.inactiveLead||v.driver==='police'||v.incident||marina.keeps(v)||valet.keeps(v);
      if(transientLife.retire(v,player,s.time,mayStreamTraffic,keep||!v.destroyed&&!v.deadDriver&&!v.abandoned))fleet.splice(i,1);
    }
    for(const [id,p] of injuredResidents)if(residentLife.retire(p,player,s.time,mayStreamTraffic))injuredResidents.delete(id);
    streetCast.prune?.(mayStreamTraffic);
    for(let i=fx.length-1;i>=0;i--)if(transientLife.retire(fx[i],player,s.time,mayStreamTraffic))fx.splice(i,1);
  }
  function addTraffic(e,t,parked=false,center=origin,alongEdge=false,streaming=false) {
    if(!e)return;
    const reverse=rand()<.5&&!e.oneWay,from=reverse?e.b:e.a,to=reverse?e.a:e.b,a=angleTo(from,to);
    if(alongEdge&&reverse)t=1-t;
    const p={x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t};
    // Leave both traffic lanes and junction mouths clear of background parking.
    // An offshore bridge deck has no dry shoulder to park on.
    const laneIndex=(serial+1)%Math.max(1,e.lanes||1);
    const lane=laneCenter(e,laneIndex),shoulder=Math.max(e.w*.47,laneCenter(e,(e.lanes||1)-1)+2.75);
    const q=beside(p,a,parked?shoulder:lane);
    if(parked&&(e.oneWay||e.roadClass==='freeway'||Math.min(t,1-t)*e.length<7||
      world.terrain?.(p.x,p.z)==='water'||world.terrain?.(q.x,q.z)==='water'))return;
    if(streaming&&!mayStreamTraffic(q))return;
    if(distance(center,q)<13||fleet.some(c=>distance(c,q)<11)||!safe(q,1)||isWater(q))return;
    if(!parked){
      const margin=Math.min(10,e.length*.19);
      if(e.length<13||Math.min(t,1-t)*e.length<margin)return;
      const dx=Math.sin(a),dz=-Math.cos(a);
      for(const c of fleet){
        const x=c.x-q.x,z=c.z-q.z,run=x*dx+z*dz;
        if(Math.abs(run)>40||Math.abs(-x*dz+z*dx)>2.1)continue;
        // New traffic joins with room to brake on either side of the gap.
        const spacing=run>0?(e.roadClass==='freeway'?30:18):Math.max(12,5+(c.speed||0)*1.35);
        if(Math.abs(run)<spacing)return;
      }
    }
    const v=car(choice(['coupe','sedan','taxi','suv','van','sport']),q,a);
    if((regional||parked)&&!spatial.canPlace(v,fleet,'land'))return;
    v.ambient=true;
    v.model=seriesFor(v.style,(v.id*13)^(Math.floor(v.x)+Math.imul(47,Math.floor(v.z))));
    if(parked)v.waitingDriver=true;
    if(!parked){v.driver='traffic';v.nav={from,to,edge:e,t:t*e.length,laneIndex,lateralOffset:lane};v.cruise=(e.roadClass==='freeway'?15:8)+rand()*6;v.speed=v.cruise;}
    fleet.push(v);
  }
  function moorBoats() {
    // Put the hull just offshore, facing out into open water. The crew can board
    // from the shallows and swim back to either bank after leaving the boat.
    for(const [id,color] of [['marina','#d2bd9a'],['beach','#efc9b9'],['keys','#85b0a7']]){
      const base=locations.get(id);if(!base)continue;
      let closest=null;
      for(let i=0;i<24;i++){
        const a=i*TAU/24;
        for(let d=7;d<85;d+=2){
          const q=forward(base,a,d);
          if(!inBounds(q,5))break;
          if(isWater(q)&&isWater(forward(q,a,4))&&isWater(forward(q,a,9))&&safe(q,1.5)){
            if(!closest||d<closest.d)closest={q,a,d};break;
          }
        }
      }
      if(closest)fleet.push(car('boat',closest.q,closest.a,color));
    }
  }
  const sidewalkClear=p=>safe(p,.34)&&!isWater(p)&&(!regional||world.terrain?.(p.x,p.z)!=='water');
  function addWalker(q,e,a,color){
    if(!e||e.oneWay||e.roadClass==='freeway'||e.deck||!sidewalkClear(q)||insideVehicle(q,.33)||
        pedTraffic.some(p=>distance(p,q)<1.2))return;
    const p=makeResident({...q,a,color,walk:0},e,a,sidewalkClear,s.day,world.roadside?.destinations);
    if(!pedTraffic.some(q=>q.id===p.id))pedTraffic.push(p);
  }
  function neighborsAtStart(center){
    const near=graph.nearestEdge(center),edge=near.edge;if(!edge)return;
    const a=angleTo(edge.a,edge.b);
    for(const [along,side] of [[4,-1],[-5,1],[6.4,-1]]){
      const q=beside(forward(near.point,a,along),a,side*(edge.w/2+1.25));
      if(distance(q,edge.a)+distance(q,edge.b)<edge.length+8)addWalker(q,edge,a,shirts[pedTraffic.length%shirts.length]);
    }
  }
  function populateRegion(seed=false){
    if(seed){viewedRoads.length=0;latestView=null;}
    const center=point(player),radius=240;
    populationCenter=center;
    nextPopulation=s.time+4;
    for(let i=fleet.length-1;i>=0;i--){
      const v=fleet[i],d=distance(v,center);
      if(!v.ambient||v.inactiveLead||v===standby?.parkedRef||v.driver==='police'||v===activeCar||v===parkedCar||v===missionVan||v.incident||marina.keeps(v)||valet.keeps(v))continue;
      // Wrecks, dead occupants and abandoned personal cars use the same
      // off-screen grace as other transient objects instead of this fast refresh.
      if(!seed&&(v.destroyed||v.deadDriver||v.abandoned))continue;
      if(d>(seed?310:375)&&(seed||d>1100||!(v.streamUntil>s.time))&&(seed||mayStreamTraffic(v)))fleet.splice(i,1);
    }
    for(let i=pedTraffic.length-1;i>=0;i--){
      const p=pedTraffic[i];
      if(distance(p,center)<=radius||!seed&&!mayStreamTraffic(p))continue;
      if(p.life&&neighbors.friend(p.id))neighbors.remember(p);
      if(p.life&&p.health<100){
        injuredResidents.set(p.id,residentSnapshot([p],p,s.time)[0]);
        if(injuredResidents.size>72)injuredResidents.delete(injuredResidents.keys().next().value);
      }
      pedTraffic.splice(i,1);
    }
    for(const [id,record] of injuredResidents){
      if(distance(record,center)>200)continue;
      restoreResidents([record],pedTraffic,center,sidewalkClear,s.time,true);injuredResidents.delete(id);
    }
    const familiar=neighbors.returning(pedTraffic,injuredResidents);
    if(familiar.length)restoreResidents(familiar,pedTraffic,center,sidewalkClear,s.time,true);
    const nearby=trafficRoads(graph,center,radius);
    if(!nearby.length){refreshPeople();return}
    const terrain=world.terrain?.(center.x,center.z),urban=terrain==='city';
    const carCount=clamp(1+Math.ceil(nearby.length/(urban?85:120)),5,urban?27:17);
    const walkerCount=terrain==='water'?0:clamp(Math.ceil(nearby.length/(urban?75:225)),2,urban?28:8);
    const localCars=fleet.filter(v=>v.driver!=='police'&&distance(v,center)<=radius).length;
    let budget=Math.min(seed?carCount:4,carCount-localCars);
    for(let i=0;i<90&&budget>0;i++){
      const {edge,t}=nearby.sample(rand),before=fleet.length;
      addTraffic(edge,t,i%4===0,center,true,!seed);
      if(fleet.length>before)budget--;
    }
    // A second band feeds approaching traffic into long sightlines. Cars there
    // follow the road into view, including on a straight rural highway.
    if(!seed&&fleet.filter(v=>v.ambient&&distance(v,center)>radius).length<18){
      const distant=trafficRoads(graph,center,1040);
      if(distant.length)for(let i=0;i<24;i++){
        const {edge,t}=distant.sample(rand),p={x:edge.x1+(edge.x2-edge.x1)*t,z:edge.z1+(edge.z2-edge.z1)*t};
        if(distance(center,p)<440||!mayStreamTraffic(p))continue;
        const before=fleet.length;addTraffic(edge,t,false,center,true,true);
        if(fleet.length>before){fleet.at(-1).streamUntil=s.time+55;break;}
      }
    }
    if(seed&&walkerCount)neighborsAtStart(center);
    for(let i=0;i<55&&pedTraffic.length<walkerCount;i++){
      const {edge:e,t}=nearby.sample(rand),a=angleTo(e.a,e.b),q=beside({x:e.x1+(e.x2-e.x1)*t,z:e.z1+(e.z2-e.z1)*t},a,(rand()<.5?-1:1)*(e.w/2+1.25));
      if(!seed&&!mayStreamTraffic(q)||!safe(q)||isWater(q)||world.terrain?.(q.x,q.z)==='water'||insideVehicle(q,.4)||distance(q,center)<6)continue;
      addWalker(q,e,a,choice(shirts));
    }
    refreshPeople();
  }
  function populate(){
    if(regional){if(campaigns.length)placeFilms();populateRegion(true);return}
    const near=graph.edges.filter(e=>distance(closestPoint(origin,e),origin)<210);
    for(let i=0;i<18;i++)addTraffic(choice(near),.12+rand()*.75,i%3===0);
    for(let i=0;i<66;i++)addTraffic(choice(graph.edges),.10+rand()*.80,i%4===0);
    neighborsAtStart(origin);
    for(let i=0;i<58;i++){
      const e=choice(i<17&&near.length?near:graph.edges);if(!e)continue;
      const a=angleTo(e.a,e.b), t=.12+rand()*.75, side=rand()<.5?-1:1,
        p={x:e.x1+(e.x2-e.x1)*t,z:e.z1+(e.z2-e.z1)*t}, q=beside(p,a,side*(e.w/2+1.25));
      if(!safe(q)||isWater(q))continue;
      addWalker(q,e,a,choice(shirts));
    }
    placeFilms();moorBoats();fleet.push(planeAt({x:-79,z:309},-1.1));refreshPeople();
  }
  function placeFilms(){
    films.length=0;
    for(const id of ['beach','marina','park','motel','sugar','airport','cuba','port']){
      const p=locations.get(id);if(!p||found.has(id))continue;
      const n=graph.nearestEdge(p),e=n.edge;if(!e)continue;
      const a=angleTo(e.a,e.b);
      const candidates=[beside(forward(n.point,a,8),a,e.w/2+1),beside(n.point,a,-e.w/2-1),n.point];
      const q=candidates.find(q=>safe(q)&&!isWater(q));if(q)films.push({...q,id,type:'film'});
    }
  }
  function planNext(nav) {
    if(nav.next||!nav.to.neighbors)return;
    const legal=nav.to.neighbors.filter(n=>permittedTurn(nav.from,nav.to,n.node,nav.edge,n.edge));
    const choices=legal.filter(n=>n.node!==nav.from);
    nav.next=choice(choices.length?choices:legal);
    if(nav.next)nav.corner=trafficCorner(nav,nav.next);
  }
  function chooseTravelLane(v,nav,cars){
    const road=nav.edge,lanes=road.lanes||1;
    if(lanes<2||road.length-nav.t<34||nav.next||v.signalWait||nav.bypass)return;
    const i=clamp(nav.laneIndex||0,0,lanes-1),fx=Math.sin(v.a),fz=-Math.cos(v.a);
    const from=laneCenter(road,i),occupied=new Set();
    let catchUp=false;
    for(const o of cars){
      const dx=o.x-v.x,dz=o.z-v.z,along=dx*fx+dz*fz;
      if(along>35||along<-Math.max(12,(o.speed||0)*1.2))continue;
      const side=(nav.lateralOffset??from)-dx*fz+dz*fx;
      if(side<0||side>road.w/2+1)continue;
      if(along>0&&along<29&&Math.abs(side-from)<2.1&&(o.speed||0)+1.25<v.cruise)catchUp=true;
      if(along<22)for(let n=0;n<lanes;n++)if(Math.abs(side-laneCenter(road,n))<2.45)occupied.add(n);
    }
    const target=catchUp&&!v.incident?(i>0?i-1:i+1):i+1;
    if(target>=0&&target<lanes&&!occupied.has(target))nav.laneIndex=target;
  }
  function trafficTick(v,dt) {
    const nav=v.nav;if(!nav)return;
    if(v.incident?.driver){v.speed=0;v.braking=true;return}
    const pavement=weather.state.wetness,cruise=v.cruise*(1-.26*pavement);
    const range=distance(v,player),local=range<105,near=range<20;
    let remaining=nav.edge.length-nav.t,wanted=cruise;
    if(remaining<33)planNext(nav);
    const arm=nav.to===nav.edge.a?nav.edge.signalAtStart:nav.edge.signalAtEnd;
    const signalLimit=stopForSignal(v,arm,s.time,nav,undefined,pavement);
    v.signalWait=Number.isFinite(signalLimit)&&signalLimit<3;
    const cars=flow.neighbors(v);
    if((nav.laneReview??0)<=s.time&&(nav.edge.lanes||1)>1){
      chooseTravelLane(v,nav,cars);nav.laneReview=s.time+1.25+((v.id||0)%5)*.17;
    }
    const lane=bypassOffset(v,cars,(q,car)=>safe(q,.99)&&!isWater(q)&&
      spatial.canPlace({...car,...q},[], 'land'),s.time);
    const laneTarget=incidents.pullOver(v,lane);
    wanted=Math.min(wanted,signalLimit,flow.crossingSpeed(v,remaining,signalLimit,s.time,cars),incidents.speedLimit(v,s.time));
    if(nav.corner&&remaining<18||nav.previousCorner&&nav.t<nav.previousCorner.bend)wanted=Math.min(wanted,6.5);
    const fx=Math.sin(v.a),fz=-Math.cos(v.a);
    if(local)for(const bus of coaches){
      const dx=bus.x-v.x,dz=bus.z-v.z,ahead=dx*fx+dz*fz;
      if(ahead<0||ahead>36)continue;
      const same=Math.cos(bus.a-v.a),side=Math.abs(-dx*fz+dz*fx);
      if(side>2.31+3.7*Math.abs(Math.sin(bus.a-v.a)))continue;
      const gap=Math.max(0,ahead-8.86),pace=Math.max(0,same*bus.speed);
      wanted=Math.min(wanted,Math.sqrt(pace*pace+11*gap),pace+.72*gap);
    }
    // Approach the outer edge of an opening door as a temporary stop.
    // Waiting for the occupant to step into the lane leaves too little
    // braking distance on a fast street. Include the passenger side too.
    if(local&&boardingCar?.boarding?.mode){
      const {primary,passenger}=boardingCar.boarding;
      for(const plan of [primary,passenger]){
        if(!plan)continue;
        const edge=localToStreet(boardingCar,plan.side*2.04,.16);
        const dx=edge.x-v.x,dz=edge.z-v.z,ahead=dx*fx+dz*fz;
        if(ahead<=0||ahead>42||Math.abs(-dx*fz+dz*fx)>1.86)continue;
        const gap=Math.max(0,ahead-4.75);
        wanted=Math.min(wanted,Math.sqrt(9*gap),gap);
      }
    }
    if(near&&!activeCar&&!building&&!airline.active&&!transit.active){
      const dx=player.x-v.x,dz=player.z-v.z,ahead=dx*fx+dz*fz,side=Math.abs(-dx*fz+dz*fx);
      if(ahead>=0&&ahead<12&&side<1.6)wanted=Math.min(wanted,Math.max(0,ahead-3)*1.45);
    }
    if(hornTimer>0&&range<14)wanted=Math.min(wanted,3);
    for(const o of cars){
      if(Math.abs(o.x-v.x)>34||Math.abs(o.z-v.z)>34)continue;
      const dx=o.x-v.x,dz=o.z-v.z,ahead=dx*fx+dz*fz,side=Math.abs(-dx*fz+dz*fx);
      const alignment=Math.cos(o.a-v.a);
      if(ahead<=0||ahead>=32||side>1.88+(1-Math.abs(alignment))*.9)continue;
      const clearance=Math.max(0,ahead-(v.style==='van'||o.style==='van'?5.75:5.25)-pavement*Math.min(3.2,v.speed*.23));
      const leadSpeed=Math.max(0,alignment*(o.speed||0));
      wanted=Math.min(wanted,Math.sqrt(leadSpeed*leadSpeed+11*clearance),leadSpeed+.72*clearance);
    }
    v.speed+=clamp(wanted-v.speed,-9*(1-.28*pavement)*dt,2.5*dt);
    const oldNav=nav.t+v.speed*dt>nav.edge.length?{...nav}:null,oldT=nav.t;
    nav.t+=v.speed*dt;
    if(nav.t>nav.edge.length){
      if(!nav.next){nav.t=nav.edge.length;v.speed=0;v.braking=true;return}
      const next=nav.next,overflow=nav.t-nav.edge.length;
      nav.from=nav.to;nav.to=next.node;nav.edge=next.edge;nav.t=overflow;
      nav.previousCorner=nav.corner;delete nav.arrivedAt;nav.next=null;nav.corner=null;nav.bypass=null;
      nav.laneIndex=Math.min(nav.laneIndex||0,(nav.edge.lanes||1)-1);
      nav.lateralOffset=laneCenter(nav.edge,nav.laneIndex);
    }
    remaining=nav.edge.length-nav.t;
    const t=clamp(nav.t/nav.edge.length,0,1);
    const center={x:nav.from.x+(nav.to.x-nav.from.x)*t,z:nav.from.z+(nav.to.z-nav.from.z)*t};
    let a=angleTo(nav.from,nav.to);
    nav.lateralOffset=(nav.lateralOffset??laneTarget)+clamp(laneTarget-(nav.lateralOffset??laneTarget),-dt*2.7,dt*2.7);
    let pos=beside(center,a,nav.lateralOffset);
    if(nav.previousCorner&&nav.t<nav.previousCorner.bend){pos=pointOnCorner(nav.previousCorner,nav.t);a=pos.a;}
    else if(nav.corner&&remaining<nav.corner.bend){pos=pointOnCorner(nav.corner,-remaining);a=pos.a;}
    const blend=1-Math.exp(-dt*6);
    const yaw=turn(a-v.a);
    const angle=v.a+(nav.realigning?clamp(yaw,-1.65*dt,1.65*dt):yaw*Math.min(1,dt*6));
    let dx=(pos.x-v.x)*blend,dz=(pos.z-v.z)*blend;
    if(nav.realigning){
      const scale=Math.min(1,(Math.max(.7,v.speed)*dt)/(Math.hypot(dx,dz)||1));
      dx*=scale;dz*=scale;
      if(Math.abs(yaw)<.07)delete nav.realigning;
    }
    if(local){
      if(!airline.active&&!transit.active&&!activeCar&&near&&!building&&!footPerson?.duel?.rig&&Math.abs(v.speed)<3.4&&spatial.touchesVehicle(player,.38,{...v,x:v.x+dx,z:v.z+dz,a:angle})){
        if(oldNav)Object.assign(nav,oldNav);else nav.t=oldT;
        v.speed=0;v.braking=true;return;
      }
      const contacts=spatial.move(v,angle,dx,dz,cars,null);
      if(contacts.length){
        const scale=Math.min(1/dt,Math.abs(v.speed)/(Math.hypot(dx,dz)||1));
        for(const h of contacts)recordImpact(v,h,dx*scale,dz*scale);
      }
      if(contacts.some(h=>dx*h.nx+dz*h.nz<-.009)){
        if(oldNav)Object.assign(nav,oldNav);else nav.t=oldT;
        v.speed=Math.max(0,v.speed-dt*14);wanted=0;
      }
    }else{v.x+=dx;v.z+=dz;v.a=angle}
    v.a=turn(v.a);v.braking=wanted<cruise-1;
  }
  function slideRoadCar(v,dt){
    const motion=v.impactMotion,wet=weather.state.wetness,spin=v.impactYaw||0;
    const angle=turn(v.a+spin*dt);
    const contacts=spatial.move(v,angle,motion.x*dt,motion.z*dt,fleet,'land');
    for(const h of contacts){
      recordImpact(v,h,motion.x,motion.z);
      if(!h.obstacle?.actor){
        const inward=Math.min(0,motion.x*h.nx+motion.z*h.nz);
        motion.x-=inward*h.nx;motion.z-=inward*h.nz;
      }
    }
    const sn=Math.sin(v.a),cs=Math.cos(v.a);
    const along=(motion.x*sn-motion.z*cs)*Math.exp(-dt*(v.driver ? .56 : 1.9));
    const side=(motion.x*cs+motion.z*sn)*Math.exp(-dt*(2.35-1.05*wet));
    motion.x=sn*along+cs*side;motion.z=-cs*along+sn*side;
    v.speed=along;v.skid=clamp((Math.abs(side)+Math.abs(spin)*1.2)/4,0,1);v.braking=true;
    v.impactYaw*=Math.exp(-dt*(1.7-.55*wet));
    motion.age+=dt;
    if(motion.age<.35||Math.abs(v.impactYaw)>.24||Math.abs(side)>.85)return;
    if(!v.driver&&Math.hypot(motion.x,motion.z)>.18)return;
    v.speed=v.driver?Math.max(0,along):0;v.lateral=v.skid=v.impactYaw=0;delete v.impactMotion;
    if(v.nav){alignTrafficRoute(v);v.nav.realigning=true}
  }
  function contactDrift(v,dt){
    const x=v.impactX||0,z=v.impactZ||0;
    if(Math.abs(x)+Math.abs(z)<.08){v.impactX=0;v.impactZ=0;return}
    const medium=v.style==='boat'?'water':v.style==='seaplane'?null:'land';
    const contacts=spatial.move(v,v.a,x*dt,z*dt,fleet,medium);
    let vx=x,vz=z;
    for(const h of contacts){
      recordImpact(v,h,vx,vz);
      const inward=Math.min(0,vx*h.nx+vz*h.nz);
      vx-=inward*h.nx;vz-=inward*h.nz;
    }
    const damping=Math.exp(-dt*(v.driver?3.3:2.4));
    v.impactX=vx*damping;v.impactZ=vz*damping;
  }
  function releasePedestrian(p,down){
    const direction=p.a+Math.PI*.62;
    p.path={anchor:point(p),dir:direction,t:0,sign:1,max:10};
    p.pace=1.65;p.walk=0;p.y=0;
    p.recovery=down&&!p.incapacitated?0:undefined;p.pose=down?'down':'idle';
    if(p.incapacitated){p.health=0;p.down=true;p.speed=0;p.walk=0;}
    pedTraffic.push(p);
  }
  function cancelBoarding(){
    if(!boardingCar)return;
    const v=boardingCar,b=v.boarding;
    if(b.mode==='exit'){
      delete v.boarding;boardingCar=null;sit(v);return;
    }
    Object.assign(player,b.start);v.driver=b.originalDriver||null;v.waitingDriver=!!b.waiting;
    delete v.boarding;boardingCar=null;makePartner();refreshPeople();
  }
  function tickBoarding(dt){
    const v=boardingCar,b=v.boarding,wasSeated=b.inSeat,previousAngle=Math.max(b.doorAngle||0,b.rightDoorAngle||0);
    if(b.mode){
      const done=animatePassage(v,b,footPerson,partner,dt,world);
      if(previousAngle<=.05&&Math.max(b.doorAngle,b.rightDoorAngle)>.05)signal('door-open');
      Object.assign(player,{x:footPerson.x,z:footPerson.z,a:footPerson.a,speed:0});
      if(!done)return;
      delete v.boarding;boardingCar=null;v.braking=false;
      if(b.mode==='exit'){
        for(const p of [footPerson,partner]){delete p.doorSide;delete p.doorContact;delete p.doorStep;delete p.doorSeat;delete p.passenger;delete p.actionT;delete p.y;p.pose=undefined;p.walk=p.speed=0}
        // Restore the street heading immediately for navigation. Let the
        // shoulders finish turning away from the door after letting go.
        player.a=v.a+b.primary.side*.53;
        footPerson.exitTurn=turn(footPerson.a-player.a);
        footPerson.exitTime=s.time;
        resetStride(footPerson);resetStride(partner);mapTimer=0;refreshPeople();signal('exit');notify('On foot · '+displayName(crew),1.4);
      }else{
        sit(v);signal('enter');
        if(b.transfer){setHeat(0);completeStep()}else notify(labelFor(v),1.5);
      }
      if(valet.active)chooseTarget();refreshContext();save();return;
    }
    if(b.stopping){
      // Let a rolling driver brake along their own heading before anyone opens
      // the door. Recheck the approach at the actual stopping position.
      const speed=v.speed,dx=Math.sin(v.a),dz=-Math.cos(v.a);
      v.speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-12*dt);
      const ahead=(player.x-v.x)*dx+(player.z-v.z)*dz;
      const across=(player.x-v.x)*Math.cos(v.a)+(player.z-v.z)*Math.sin(v.a);
      if(Math.abs(across)<1.45&&ahead*Math.sign(speed)>0&&Math.abs(ahead)<3.0)v.speed=0;
      else if(spatial.move(v,v.a,dx*v.speed*dt,dz*v.speed*dt,fleet,'land').length)v.speed=0;
      if(v.speed!==0)return;
      const stop=beginBoarding(v,player,q=>safe(q,.30)&&!isWater(q)&&!insideVehicle(q,.27));
      if(!stop){cancelBoarding();notify('The driver’s door is blocked.',2);return}
      b.route=stop.route;b.door=stop.door;b.landing=stop.landing;b.length=stop.length;b.approach=stop.approach;b.stopping=false;
    }
    const done=animateBoarding(v,b,footPerson,dt);
    if(previousAngle<=.05&&b.doorAngle>.05)signal('door-open');
    Object.assign(player,{x:footPerson.x,z:footPerson.z,a:footPerson.a,speed:0});
    if(wasSeated!==b.inSeat)refreshPeople();
    if(!done)return;
    if(b.deadDriver){b.driver.incapacitated=true;b.driver.health=0;b.driver.down=true;delete b.driver.recovery;delete v.deadDriver;}
    releasePedestrian(b.driver,true);delete v.boarding;boardingCar=null;
    sit(v);if(valet.active)chooseTarget();refreshContext();signal('enter');notify(labelFor(v),1.5);save();
  }
  function citizens(dt){
    streetCast.tick(dt,streetCombat);
    for(const p of police.actors())if(p.duel)streetCombat.tickActor(p,dt);
    for(const p of pedTraffic){
      if(distance(p,player)>218)continue;
      if(p.incapacitated){p.pose='down';p.walk=p.speed=0;delete p.recovery;continue;}
      if(streetCombat.tickActor(p,dt))continue;
      if(p.recovery!==undefined){
        p.recovery+=dt;
        if(p.recovery<1.15){p.pose='down';p.actionT=1;continue}
        if(p.recovery<2.45){p.pose='rise';p.actionT=(p.recovery-1.15)/1.30;continue}
        delete p.recovery;delete p.actionT;delete p.pose;
      }
      if(p.fallen>0){p.fallen-=dt;p.walk=0;continue;}
      if(incidents.watch(p,s.time))continue;
      if(p.life){tickResident(p,dt,s.day,s.time,q=>safe(q,.32)&&!isWater(q)&&!insideVehicle(q,.30),pedTraffic,s.weather.rain,!activeCar&&neighbors.friend(p.id)?player:null);continue;}
      const path=p.path,alarm=(heatMeter>0||hornTimer>0)&&distance(p,player)<19,
        t=path.t+path.sign*dt*p.pace*(alarm?2.7:1), q=forward(path.anchor,path.dir,t);
      if(Math.abs(t)>path.max||!safe(q,.3)||isWater(q)){path.sign*=-1;continue;}
      path.t=t;p.x=q.x;p.z=q.z;p.a=turn(path.dir+(path.sign<0?Math.PI:0));p.speed=p.pace*(alarm?2.7:1);p.walk=stridePhase(p.walk,dt*p.speed,p.speed);
    }
  }
  function makeScene(title,dialogue,next,direction=null) {
    stopAutoDrive();
    if(!dialogue?.length){next();return;}
    sceneDirection=direction;lines=dialogue;lineIndex=0;currentSceneTitle=title;afterScene=next;s.status='scene';signal('scene');
  }
  function advanceScene(skip=false){if(s.status!=='scene')return;
    if(neighbors.active)return neighbors.next(skip);
    if(encounters.scene)return encounters.advance(skip);
    if(!skip&&lineIndex+1<lines.length){lineIndex++;if(savedScene)save();return;}
    const next=afterScene;afterScene=()=>{};lines=[];savedScene=sceneDirection=null;s.status='play';next();refreshContext();save();}
  function routeTo(p){if(!p){route=[];return;}route=(valet.active&&(valet.walkRoute||valet.driveRoute))||marina.walkRoute()||(s.routeMode==='direct'?[point(player),point(p)]:graph.route(player,p));}
  function chooseTarget(){
    if(fieldJobs.active){target=fieldJobs.target;targetName=target.name;mapTimer=0;routeTo(target);return}
    if(courier.active){target=courier.target;targetName=target.name;mapTimer=0;routeTo(target);return}
    if(valet.active){target=valet.target;targetName=valet.name;mapTimer=0;routeTo(target);return;}
    if(marina.active){target=marina.target;targetName=marina.name;mapTimer=0;routeTo(target);return;}
    if(fishing()){setFishingTarget();return;}
    const st=currentStep();
    target=st?getPlace(st.id):null;
    const returnToVan=(st?.mode==='relay'||st?.missionVan)&&missionVan&&activeCar!==missionVan;
    const ep=missionOn?campaigns[story]:null;
    if((st?.mode==='van'||returnToVan)&&missionVan)target=missionVan;
    else if(st?.glazing)target=storefront().road;
    else if(st?.trail&&s.storyTrail)target=activeCar?s.storyTrail.road:s.storyTrail.lookout;
    else if(st?.mode==='passage')target=transit.table.lookup.get(st.from)||target;
    else if(st&&ep?.streetStaging&&!st.room){
      if(['record','foot','cue','edition','crewChoice','splice','picture'].includes(st.mode)){
        const name=st.mode==='edition'?'Pier crew · '+target.name:st.mode==='crewChoice'?st.name+' · '+target.name:st.name||target.name;
        target=stageSpot(st.id,name);
      }else if(st.missionVan){
        const curbside=stageSpot(st.id,st.id);
        target=curbside.road||graph.nearestEdge(target).point;
      }
    }
    targetName=target?(returnToVan?ep.truckName||'Broadcast van':st.mode==='van'?ep?.truckName||'Marked van':target.name||getPlace(st.id).name):'';mapTimer=0;routeTo(target);refreshEncounters();
  }
  // Stage Rafe's transfer vehicle while the crew is still on the way to the
  // lot. A save made during that drive builds the same scene before rendering.
  function needsTransfer(st){
    return st&&(st.mode==='van'||missionOn&&!side&&campaigns[story]?.steps[stage+1]?.mode==='van');
  }
  function createTransfer(){
    if(missionVan&&fleet.includes(missionVan))return;
    const broadcast=campaigns[story]?.key==='borrowedtime';
    const ep=campaigns[story],vanIndex=ep?.steps.findIndex(st=>st.mode==='van')??-1;
    const vanStep=storyStep(ep,vanIndex,regional,firstEdition,storyChoices);
    const p=getPlace(vanStep?.id||'rialto'),n=graph.nearestEdge(p),a=n.edge?angleTo(n.edge.a,n.edge.b):0;
    const candidates=[beside(forward(n.point,a,9),a,-(n.edge?.w||10)*.26),forward(n.point,a,12),forward(n.point,a,-10),n.point];
    const q=candidates.find(k=>safe(k,1.1)&&!isWater(k)&&(!activeCar||distance(k,activeCar)>4))||n.point;
    missionVan=car('van',q,a,ep?.truckColor||(broadcast?'#568682':'#ded4ad'));
    missionVan.storyTruck=ep?.key;
    if(ep?.truckLivery){missionVan.livery=ep.truckLivery;void loadGlass()}
    if(ep?.key==='getaway'&&world.transferBay&&spatial.canPlace({...missionVan,...world.transferBay},fleet,'land'))Object.assign(missionVan,world.transferBay);
    if(ep?.truckName)missionVan.fuel=1;
    if(!spatial.canPlace(missionVan,fleet,'land')){const bay=arrivalOnRoad(p,missionVan);if(bay)Object.assign(missionVan,bay)}
    fleet.push(missionVan);
  }
  function routeLength(points=route){let n=0;for(let i=1;i<points.length;i++)n+=distance(points[i-1],points[i]);return n;}
  function timedLeg(st){
    const delivery=st.missionVan&&target===missionVan?graph.route(missionVan,stageSpot(st.id,st.id).road||getPlace(st.id)):[];
    return Math.round(45+(routeLength()+routeLength(delivery))/8);
  }
  function bodySnapshot(v){
    return {model:v?.model,hiredBy:v?.hiredBy,parkingBayId:v?.parkingBayId,livery:v?.livery,fuel:roadFuel(v)?fuelLevel(v):undefined,damage:v?.damaged||0,crush:v?.crush?.slice()||null,panelDepths:v?.panelDepths?.slice()||null,destroyed:!!v?.destroyed,deadDriver:v?.deadDriver||null};
  }
  function parkedSnapshot(){
    if(activeCar||!parkedCar)return null;
    return {...point(parkedCar),a:parkedCar.a,style:parkedCar.style,color:parkedCar.color,...bodySnapshot(parkedCar)};
  }
  function markCheckpoint(){checkpoint={inStoryVan:!!missionVan&&activeCar===missionVan,parkedStoryVan:!!missionVan&&parkedCar===missionVan,...point(player),interior:building?{...building,worldY:player.worldY}:null,a:player.a,style:activeCar?.style||null,color:activeCar?.color||null,...bodySnapshot(activeCar),parkedCar:parkedSnapshot(),y:activeCar?.y||0,flightSpeed:activeCar?.style==='seaplane'?activeCar.speed:0,cargo,crew};}
  function enterStage(retry=false){
    table=recordTime=radioDial=cueBoard=null;
    if(fishing()){setupFishingPhase();if(!retry)markCheckpoint();refreshContext();save();return;}
    const st=currentStep();if(!st){chooseTarget();return;}
    if(needsTransfer(st))createTransfer();
    chooseTarget();
    if(!retry)markCheckpoint();
    if(st.mode==='timed'||st.timed)timer=timedLeg(st);else timer=0;
    if(st.heat){setHeat(st.heat);invisibleGrace=3;}
    if(!retry&&st.mode==='fragile'&&stage===1)cargo=100;
    refreshContext();save();
  }
  function storyScene(index,beat,atStage=0,cursor=0){
    const ep=campaigns[index],st=storyStep(ep,atStage,regional,firstEdition,storyChoices);
    const outro=beat==='outro',last=storyEnding(ep,firstEdition,storyChoices);
    const dialogue=outro?last.dialogue:beat==='meeting'?st.talk:ep.intro;
    const place=beat==='intro'?ep.place:st.id;
    const direction={episode:ep.title,beat,place,cast:[...new Set(dialogue.map(line=>line[0]))],location:getPlace(place).name};
    savedScene={index,beat,atStage};
    makeScene(ep.title,dialogue,()=>{
      if(outro){
        if(index===0&&story===1){launch();return}
        notify((story===2?'Free play unlocked':'Episode complete')+' · +$'+last.reward,4);
        signal('story-complete');
      }else{
        refreshEncounters();notify(s.objective,3);
      }
    },direction);
    lineIndex=clamp(Math.floor(cursor)||0,0,dialogue.length-1);
    save();
  }
  function launch(){
    if(story>=campaigns.length){notify('Story complete. Side jobs are available.');return;}
    if(side||fieldJobs.active||courier.active||marina.active||valet.active||missionOn)return;
    firstEdition=null;shelved=null;missionOn=true;stage=0;cargo=100;s.status='play';enterStage();
    storyScene(story,'intro');
  }
  function completeStep() {
    const st=currentStep();if(!st)return;
    if(side){s.cash+=side.reward;completedSide++;notify('Fare complete · +$'+side.reward,4);side=null;chooseTarget();signal('reward');save();return;}
    const index=story,completedStage=stage,camp=campaigns[index],previousContacts=encounterActors;
    if(stage+1===camp.steps.length){
      const {reward,outcome}=storyEnding(camp,firstEdition,storyChoices);
      if(st.glazing&&missionVan){
        missionVan.livery='glazier';
        delete missionVan.storyTruck;
      }
      missionOn=false;story++;stage=0;timer=0;checkpoint=null;cargo=100;missionVan=null;recordTime=radioDial=cueBoard=null;
      s.cash+=reward;lastStoryResult={title:camp.title,reward,outcome,freePlay:index>=1};
      chooseTarget();signal('reward');storyScene(index,'outro',completedStage);
    }else{
      stage++;enterStage();signal('checkpoint');
      if(st.talk){encounterActors=previousContacts;refreshPeople();storyScene(index,'meeting',completedStage)}
      else notify(s.objective,3);
    }
  }
  function startJob(){
    if(missionOn){notify('Finish the episode or select Free roam first.');return;}
    if(side){notify(side.text);return;}
    const pool=world.places.filter(p=>distance(p,player)>80);
    const dest=choice(pool)||world.places[0];if(!dest)return;
    const km=graph.route(player,dest);let meters=0;for(let i=1;i<km.length;i++)meters+=distance(km[i],km[i-1]);
    const reward=100+Math.round(meters*.18/5)*5;
    side={id:dest.id,title:'Coast Cab',text:'Take the passenger to '+dest.name+' and stop in the marker.',mode:'park',reward};
    enterStage();notify('Passenger aboard · Fare $'+reward,3);signal('checkpoint');
  }
  const police=createPoliceDispatch(world,graph,fleet,car,spatial,mayStreamTraffic,refreshPeople,()=>s.time);
  function harmBlastPeople(origin){
    const victims=new Set(pedTraffic.concat(police.actors(),streetCast.nearby()));
    for(const p of victims){
      if(!p||p.protected||p.lead||p.incapacitated)continue;
      const harm=blastHarm(world,spatial,origin,blastTarget(world,p,isGrounded(p)?.3:.9));
      if(harm)streetCombat.wound(p,harm,'vehicle',angleTo(origin,p),true);
    }
    if(!activeCar&&s.health>0){
      const harm=blastHarm(world,spatial,origin,blastTarget(world,player));
      if(harm){s.health=Math.max(0,s.health-harm);stopAutoDrive();}
    }
  }
  const destruction=createVehicleDestruction({
    fleet:()=>fleet,
    blastWear:(a,b)=>blastHarm(world,spatial,blastTarget(world,a,1.2),blastTarget(world,b),{radius:16,power:160})/100,
    burst:p=>sky.burst({...p,y:(world.heightAt?.(p.x,p.z)||0)+1.2+(p.y||0)}),
    onExplode(v,source){
      if(distance(v,player)<70)stopAutoDrive();
      signal('rocket-impact');
      if(v===activeCar){s.health=0;notify('Vehicle destroyed',2);}
      harmBlastPeople(blastTarget(world,v,1.2));
    }
  });
  const sky=createSkyTraffic(world,spatial,{
    cars:()=>fleet,air:()=>police.aircraft,disableAir:police.disableAir,
    hitCar(v,shot){
      const horizontal=Math.hypot(shot.d.x,shot.d.z);
      const nx=horizontal>.01?-shot.d.x/horizontal:-Math.sin(v.a);
      const nz=horizontal>.01?-shot.d.z/horizontal:Math.cos(v.a);
      destruction.detonate(v,'rpg');v.braking=true;
    },
    onImpact(kind,p){
      if(kind!=='vehicle'){
        if(distance(p,player)<250)signal('rocket-impact');
        const origin=blastOrigin(world,p);harmBlastPeople(origin);
        // Direct car impacts are handled once by onExplode; a ground impact
        // can still detonate a nearby car if neither elevation nor cover blocks it.
        for(const v of fleet){
          if(v.destroyed)continue;
          const wear=blastHarm(world,spatial,origin,blastTarget(world,v),{radius:12,power:150})/100;
          if(wear)destruction.hit(v,wear,'blast');
        }
      }
      if(kind==='plane')notify('Display plane hit',2);
      if(kind==='helicopter'){crime(2);notify('Air unit disabled',2)}
    }
  });
  const municipal=createCityFleet(world,graph,fleet,car,spatial,player,id=>streetActors().find(p=>p.id===id),()=>s.time);
  const streetCast=createStreetCast(world,player,courier,()=>s.time,()=>marina.busyHarbor,()=>valet.phase,personCanWalk,municipal.people);
  function setHeat(level){
    if(level<=0){heatMeter=0;invisibleGrace=0;police.end();return}
    const next=Math.min(5,Math.max(Math.ceil(heatMeter),level));
    if(next>heatMeter)signal('wanted');
    heatMeter=next;
    const venue=building&&world.venues?.find(v=>v.id===building.id);
    police.report(venue?.door||player,heatMeter,activeCar);
  }
  function crime(severity=1){if(crimeDelay>0)return;crimeDelay=3.5;setHeat(Math.min(5,Math.ceil(heatMeter)+severity));}
  function bookPlayer(){
    if(s.heat>2)return;
    if(missionOn){fail('Busted. Retry from the episode checkpoint.');return}
    const release=police.stationRelease(player,p=>safe(p,.4)&&!isWater(p)&&!insideVehicle(p,.4));
    if(!release){fail('Busted. The patrol caught the crew.');return}
    const voluntary=s.surrendering,stars=s.heat;
    const bail=Math.min(Math.max(0,s.cash),stars*(voluntary?25:50));
    lastBooking={station:release.station,name:release.name,bail,stars,voluntary};
    cancelBoarding();stopAutoDrive();streetCombat.reset();
    if(activeCar){
      activeCar.occupied=false;activeCar.speed=activeCar.lateral=0;
      if(isRoadVehicle(activeCar))parkedCar=activeCar;
      activeCar=null;
    }
    building=null;delete player.worldY;
    s.cash-=bail;s.health=Math.max(s.health,1);setHeat(0);
    arrive(release.at);chooseTarget();refreshContext();
    // Save the debit, cleared report and release spot together before displaying
    // the receipt. Resuming from this screen can never charge the player twice.
    save();
    makeScene('Released from custody',[['Desk officer',release.name+' · Bail $'+bail+' · Cash $'+Math.floor(s.cash)]],()=>{});
  }
  function policeShot(officer,damage,end){
    const d=distance(officer,player);
    if(d>65)return;
    const at=forward(officer,officer.a,.66);
    fx.push({type:'flash',...at,y:1.36,life:.13},
      {type:'police-round',...at,y:1.36,endX:end.x,endZ:end.z,endY:damage?1.20:.45,life:.15});signal('fire');
    if(damage<=0||invisibleGrace>0)return;
    s.health=Math.max(0,s.health-damage);
    if(!activeCar&&footPerson)addBloodImpact(fx,footPerson,{kind:'shot',heading:officer.a,zone:'torso'});
    if(messageTimer<=0)notify('Taking fire',1.15);
  }
  function tickHeat(dt){
    invisibleGrace=Math.max(0,invisibleGrace-dt);
    const lost=police.tick(dt,Math.ceil(heatMeter),player,building||(activeCar?.y||0)>3,activeCar,recordImpact,()=>{
      if(invisibleGrace<=0)bookPlayer();
    },policeShot);
    if(lost){setHeat(0);notify('Pursuit lost',2.4);signal('clear');}
  }
  function contactMap(vehicle){
    let map=recentContacts.get(vehicle);
    if(!map){map=new WeakMap();recentContacts.set(vehicle,map);}
    return map;
  }
  // A driven car consumes the contact impulse in its current motion step.
  // Other cars coast independently of their lane controller until grip returns.
  function applyRoadImpulse(car,vx,vz,dx,dz,spin,movingContact){
    car.impactYaw=clamp((car.impactYaw||0)+spin,-3.5,3.5);
    if(car!==activeCar){
      const motion=car.impactMotion??={x:vx,z:vz,age:0};
      motion.x+=dx;motion.z+=dz;motion.age=0;
    }else if(movingContact){
      movingContact.kickX=dx;movingContact.kickZ=dz;
    }else{
      const sn=Math.sin(car.a),cs=Math.cos(car.a);
      car.speed+=dx*sn-dz*cs;car.lateral=(car.lateral||0)+dx*cs+dz*sn;
    }
  }
  function resolveRoadContact(v,other,h,vx,vz,ox,oz){
    const arm=(h.point.x-v.x)*h.nz-(h.point.z-v.z)*h.nx;
    const otherArm=(h.point.x-other.x)*h.nz-(h.point.z-other.z)*h.nx;
    const normal=(vx-ox)*h.nx+(vz-oz)*h.nz+arm*(v.impactYaw||0)-otherArm*(other.impactYaw||0);
    if(normal>=-.75)return;
    const mass=curbMass[v.style]||1580,otherMass=curbMass[other.style]||1580;
    const inertia=mass*wheelbase(v.style)**2*.29,otherInertia=otherMass*wheelbase(other.style)**2*.29;
    const impulse=-1.04*normal/(1/mass+1/otherMass+arm*arm/inertia+otherArm*otherArm/otherInertia);
    applyRoadImpulse(v,vx,vz,h.nx*impulse/mass,h.nz*impulse/mass,arm*impulse/inertia,h);
    applyRoadImpulse(other,ox,oz,-h.nx*impulse/otherMass,-h.nz*impulse/otherMass,-otherArm*impulse/otherInertia);
  }
  function recordImpact(v,h,vx,vz){
    const other=h.obstacle?.actor;
    if(other){
      const sin=Math.sin(other.a),cos=Math.cos(other.a),side=other.lateral||0,speed=other.speed||0;
      const ox=other.impactMotion?.x??(sin*speed+cos*side+(other.impactX||0));
      const oz=other.impactMotion?.z??(-cos*speed+sin*side+(other.impactZ||0));
      if(isRoadVehicle(v)&&isRoadVehicle(other)&&h.point&&!v.boarding&&!other.boarding){
        resolveRoadContact(v,other,h,vx,vz,ox,oz);
      }
      vx-=ox;vz-=oz;
    }
    if(h.obstacle?.service){
      const bus=h.obstacle.service;
      vx-=Math.sin(bus.a)*bus.speed;vz+=Math.cos(bus.a)*bus.speed;
    }
    const closing=Math.max(0,-vx*h.nx-vz*h.nz);
    incidents.react(v,other,closing,h.point||v,s.time,player,pedTraffic,signal);
    // A swept contact may be reported by both movers and in consecutive substeps.
    // Apply only increases in peak closing speed until the pair separates.
    const key=other||h.obstacle||spatial,map=contactMap(v);
    let contact=map.get(key);
    if(!contact||s.time-contact.time>.12){
      if(closing<=bumperAllowance)return closing;
      contact={time:s.time,peak:0};map.set(key,contact);
      if(other)contactMap(other).set(v,contact);
    }
    contact.time=s.time;
    if(closing>contact.peak){
      // A wall takes the full normal speed out of a car. Two mobile bodies
      // share the impulse according to their masses; side-slip along the
      // contact has already been removed from the closing speed.
      const mass=curbMass[v.style]||1580,otherMass=other?(curbMass[other.style]||1580):0;
      const share=other?otherMass/(mass+otherMass):1;
      damageVehicle(v,closing*share,h.nx,h.nz,contact.peak*share,h.point);
      if(other)damageVehicle(other,closing*(1-share),-h.nx,-h.nz,contact.peak*(1-share),h.point);
      destruction.hit(v,0,'collision');if(other)destruction.hit(other,0,'collision');
      if(v===activeCar||other===activeCar){
        const playerShare=v===activeCar?share:1-share;
        const power=closing*playerShare,previousPower=contact.peak*playerShare;
        courier.impact(power,previousPower);
        if(h.point&&previousPower<10&&power>=10)scatterFragments(fx,activeCar,power,h.point,
          v===activeCar?h.nx:-h.nx,v===activeCar?h.nz:-h.nz,world.heightAt?.(h.point.x,h.point.z)||0);
        if(power>4.4)bump(power,true,h.point);
      }
      contact.peak=closing;
    }
    return closing;
  }
  function bump(power,bodyDamageApplied=false,contactPoint){
    if(contactDelay>0||!activeCar)return;
    contactDelay=.68;const impact=Math.max(0,power-3.8);
    if(impact<.6)return;
    if(!bodyDamageApplied){activeCar.damaged=clamp(activeCar.damaged+impact*.004,0,1);destruction.hit(activeCar,0,'collision');}
    s.health=Math.max(0,s.health-Math.max(0,power-8)*.28);
    if(step()?.mode==='fragile'&&(!step().missionVan||activeCar===missionVan))cargo=Math.max(0,cargo-impact*1.2);
    if(power>8)fx.push({type:'spark',x:contactPoint?.x??player.x,z:contactPoint?.z??player.z,life:.3});
    signal('bump');
    if(step()?.mode==='fragile'&&impact>6)notify((step().cargoName||'Glass')+' condition '+Math.round(cargo)+'%',1.8);
  }
  function tickCar(dt,input) {
    if(activeCar.style==='seaplane'){fly(dt,input);return;}
    const v=activeCar,stats=roadStats(v);
    if(v.destroyed){s.health=0;return;}
    const powered=!regional||!roadFuel(v)||fuelLevel(v)>0;
    const boat=v.style==='boat',throttle=powered?clamp(+input.throttle||0,0,1):0,brake=clamp(+input.brake||0,0,1);
    const hand=!!input.handbrake;
    steerNow+=(clamp(input.steer||0,-1,1)-steerNow)*(1-Math.exp(-dt*8.8));
    const onRoad=roadUnder(v),surface=boat?'water':onRoad?'paved':world.surface?.(v.x,v.z)||'grass';
    const dryGrip=surface==='sand'?.55:surface==='grass'||surface==='marsh'?.68:surface==='dirt'?.78:1;
    const wet=boat?0:weather.state.wetness;
    const grip=dryGrip*(1-wet*(surface==='paved'?.37:.17));
    const limit=pavedTopSpeed(v)*(boat||onRoad?1:v.style==='suv'?.88:.70);
    const before=v.speed,abs=Math.abs(before);
    if(throttle)v.speed+=dt*throttle*(before<0?15*(1-.37*wet):stats[1]*(1-.12*wet)*(1-.55*clamp(before/limit,0,1))*(1-.72*(v.crush?.[0]||0)));
    if(brake){if(powered)v.speed-=dt*brake*(before>0?17*grip:4.8);else v.speed=Math.sign(v.speed)*Math.max(0,abs-dt*brake*17*grip)}
    if(world.heightAt&&!boat&&!hand&&(throttle||brake||abs>.18)){
      const dx=1.4*Math.sin(v.a),dz=-1.4*Math.cos(v.a);
      const grade=(world.heightAt(v.x+dx,v.z+dz)-world.heightAt(v.x-dx,v.z-dz))/2.8;
      v.speed-=dt*9.81*grade/Math.hypot(1,grade);
    }
    if(!throttle&&!brake||hand){
      const drag=(boat?.78:.31)+(boat?.055:.0037)*abs+(boat?.003:.00125)*abs*abs+(hand?(boat?3.5:8.9)*grip:0)+(1-dryGrip)*1.8;
      v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-drag*dt);
    }
    if(v.speed>limit)v.speed=Math.max(limit,v.speed-dt*6);
    v.speed=clamp(v.speed,-7.6,stats[0]);v.braking=brake>.04||hand;
    const startA=v.a,speed=Math.abs(v.speed);
    let desiredA,vx,vz;
    if(boat){
      v.helmTurn=steerNow;
      desiredA=startA+steerNow*stats[2]*clamp(speed/3.4,0,1)/(1+.033*speed)*Math.sign(v.speed)*dt;
      skidAngle=turn(skidAngle+turn(desiredA-skidAngle)*Math.min(1,dt*5.5));
      vx=Math.sin(skidAngle)*v.speed;vz=-Math.cos(skidAngle)*v.speed;
    }else{
      // Bicycle steering with a speed-dependent lateral grip limit; releasing the
      // handbrake lets the rear tyres reacquire the road instead of snapping straight.
      const axleDistance=wheelbase(v.style);
      const frontPull=v.panelDepths?(v.panelDepths[2]-v.panelDepths[0])*.11:0;
      const steerAngle=(steerNow+frontPull+((v.crush?.[3]||0)-(v.crush?.[2]||0))*.16)*(.64/(1+speed*.038));
      const yawLimit=clamp((hand?24:16)*grip/Math.max(4,speed),.24,2.15);
      const spin=v.impactYaw||0;
      const yawRate=clamp(v.speed*Math.tan(steerAngle)/axleDistance*(hand?1.5:1),-yawLimit,yawLimit)+spin;
      const yaw=yawRate*dt,priorLateral=v.lateral||0;
      desiredA=startA+yaw;
      const gripRate=hand?1.45:10.4/(1+3.5*Math.abs(spin));
      const slip=(priorLateral*Math.cos(yaw)-v.speed*Math.sin(yaw))*Math.exp(-dt*gripRate*grip);
      const along=v.speed*Math.cos(yaw)+priorLateral*Math.sin(yaw);
      v.impactYaw=Math.abs(spin)<.015?0:spin*Math.exp(-dt*(1.65+.5*grip));
      vx=Math.sin(desiredA)*along+Math.cos(desiredA)*slip;
      vz=-Math.cos(desiredA)*along+Math.sin(desiredA)*slip;
      const smooth=1-Math.exp(-dt*7);
      v.roll=(v.roll||0)+(clamp(yawRate*speed*.006*(v.style==='suv'?1.35:1),-.13,.13)-(v.roll||0))*smooth;
      v.bodyPitch=(v.bodyPitch||0)+(clamp((v.speed-before)/dt*.006,-.10,.077)-(v.bodyPitch||0))*smooth;
      v.skid=clamp((Math.abs(slip)-.80)/4+(hand&&speed>5?.35:0),0,1);
    }
    const hits=spatial.move(v,desiredA,vx*dt,vz*dt,fleet,boat?'water':'land');
    for(const h of hits){
      const other=h.obstacle?.actor;
      const closing=recordImpact(v,h,vx,vz);
      if(other?.driver==='police'&&closing>12||other?.driver==='traffic'&&closing>17)crime(1);
      // Remove only the component into the contact. A scraped kerb or side mirror
      // must not reverse the car or apply head-on damage at its full road speed.
      if(other&&isRoadVehicle(v)&&isRoadVehicle(other)){
        vx+=h.kickX||0;vz+=h.kickZ||0;
      }else if(other&&closing>0){
        const mass=curbMass[v.style]||1580,otherMass=curbMass[other.style]||1580;
        const impulse=1.03*closing/(1/mass+1/otherMass);
        vx+=h.nx*impulse/mass;vz+=h.nz*impulse/mass;
        other.impactX=clamp((other.impactX||0)-h.nx*impulse/otherMass,-22,22);
        other.impactZ=clamp((other.impactZ||0)-h.nz*impulse/otherMass,-22,22);
      }else if(!other){
        const inward=Math.min(0,vx*h.nx+vz*h.nz);vx-=inward*h.nx;vz-=inward*h.nz;
      }
      if(h.surface&&!boat&&closing>6)notify('Shoreline · turn back toward the road',1.7);
    }
    v.a=turn(v.a);
    const fX=Math.sin(v.a),fZ=-Math.cos(v.a);
    if(boat){if(hits.length)v.speed=vx*fX+vz*fZ;}
    else{
      v.speed=vx*fX+vz*fZ;v.lateral=vx*(-fZ)+vz*fX;
      if(!throttle&&!brake&&Math.hypot(v.speed,v.lateral)<.015)v.speed=v.lateral=0;
    }
    if(!boat&&Math.abs(v.speed)>4.6){
      const nearby=targets();
      for(const n of nearby)if(!isGrounded(n)&&Math.abs(n.x-v.x)<3&&Math.abs(n.z-v.z)<3&&spatial.touchesVehicle(n,.28,v)){
        const side=(n.x-v.x)*Math.cos(v.a)+(n.z-v.z)*Math.sin(v.a);
        streetCombat.vehicleStrike(n,v.speed,v.a,nearby,side);v.speed*=.94;crime();}
    }
    if(regional&&!boat){
      const level=fuelLevel(v);v.fuel=Math.max(0,level-Math.hypot(v.x-player.x,v.z-player.z)/55000);
      if(level>0&&v.fuel===0){stopAutoDrive();notify('Tank empty · roadside fuel is available in Pause.',5)}
    }
    player.x=v.x;player.z=v.z;player.a=v.a;player.speed=v.speed;
  }
  function roadUnder(p){
    // Cache the current edge while moving along it. Recheck at intersections
    // instead of inheriting a one-second-old surface after leaving the asphalt.
    const on=e=>e&&distance(p,closestPoint(p,e))<=e.w*.5;
    if(on(nearestRoad.edge))return true;
    nearestRoad=graph.nearestEdge(p);
    return nearestRoad.edge&&nearestRoad.d<=nearestRoad.edge.w*.5;
  }
  function tickFoot(dt,input) {
    if(footPerson.duel?.rig){
      const done=tickImpactFall(footPerson,dt,world.heightAt||flatGround,spatial.hitAtHeight);
      Object.assign(player,point(footPerson),{a:footPerson.a,speed:0});
      if(done){delete footPerson.duel;delete footPerson.pose;delete footPerson.actionT}
      return;
    }
    const mx=s.surrendering?0:clamp(input.moveX||0,-1,1),my=s.surrendering?0:clamp(input.moveY||0,-1,1);
    const formerX=player.x,formerZ=player.z;
    const attack=streetCombat.playerPose(),aiming=attack?.pose==='fire'||attack?.pose==='aim';
    const magnitude=Math.hypot(mx,my),view=Number.isFinite(input.viewAngle)?input.viewAngle:player.a;
    const wet=footPerson.swim?.afloat>.16&&footPerson.swim;
    const driving=magnitude>.05;
    if((driving||wet&&player.speed>0)&&attack?.pose!=='tackle'){
      const stairs=world.lantern?.near(player.x,player.z)&&world.lantern.onStairs(player);
      const pace=stairs?(input.sprint?2.28:input.stroll?1.08:1.52):
        isWater(player)?swimPace(footPerson,input.sprint,input.stroll):
        shorePace(world,player,input.sprint?8:input.stroll?1.52:encounters.pace,input.sprint,input.stroll);
      const a=driving?view+Math.atan2(mx,my):player.a;
      const speed=driving?pace*Math.min(1,magnitude):0;
      const glide=wet&&swimGlide(player,wet,dt,a,speed);
      const q=glide?forward(player,glide.travel,glide.speed*dt):forward(player,a,speed*dt);
      const walkable=k=>safe(k,.36)&&!insideVehicle(k,.31)&&!beachLife.occupied(k);
      const alreadyInside=insideVehicle(player,.31);
      const sx={x:q.x,z:player.z};if(walkable(sx)||alreadyInside&&safe(sx,.36))player.x=sx.x;
      const sz={x:player.x,z:q.z};if(walkable(sz)||alreadyInside&&safe(sz,.36))player.z=sz.z;
      player.a=aiming?attack.a:turn(glide?glide.facing:player.a+turn(a-player.a)*Math.min(1,dt*12));
      player.speed=Math.hypot(player.x-formerX,player.z-formerZ)/dt;
    }else player.speed=0;
    if(player.speed>4&&!attack&&!isWater(player)){
      const from={x:formerX,z:formerZ},heading=Math.atan2(player.x-formerX,formerZ-player.z);
      for(const p of targets())if(sweptPedestrianContact(from,player,p)&&streetCombat.bump(p,heading,player.speed)){
        // Contact absorbs momentum and holds the player outside the other body.
        player.x=formerX;player.z=formerZ;player.speed*=.45;break;
      }
    }
    animateFoot(dt,Math.atan2(player.x-formerX,formerZ-player.z),streetCombat.playerPose(),Math.hypot(player.x-formerX,player.z-formerZ),input.sprint);

    const behind=beside(forward(player,player.a,-1.15),player.a,-1.25),d=distance(partner,behind);
    const oldX=partner.x,oldZ=partner.z;
    if((paired()||fishing())&&d>1.2){
      const a=angleTo(partner,behind),pace=partner.swimming?
        Math.min(2.83,Math.max(1.2,player.speed)+(d-1.2)*1.5):6;
      const q=forward(partner,a,Math.min(d,dt*pace));
      if(safe(q,.4)){
        const travelled=distance(partner,q);
        partner.x=q.x;partner.z=q.z;partner.a=a;partnerDistance=0;
        trackStride(partner,dt,travelled,a,feetSurface(partner));
      }else{
        trackStride(partner,dt,0,partner.a,feetSurface(partner));
        partnerDistance+=dt;
      }
      if(d>16||partnerDistance>4){const p=safe(behind,.4)?behind:point(player);partner.x=p.x;partner.z=p.z;partnerDistance=0;
        resetStride(partner);partner.walk=partner.speed=0;}
    }else if(partner.walk||partner.speed)trackStride(partner,dt,0,partner.a,feetSurface(partner));
    if((paired()||fishing())&&isWater(partner)){
      advanceSwim(partner,world,dt,Math.min(dt*2.83,Math.hypot(partner.x-oldX,partner.z-oldZ)),partner.speed>2.24);
    }else if(partner.swimming){partner.swimming=false;delete partner.swim}
    for(let i=films.length-1;i>=0;i--){
      const item=films[i];if(distance(player,item)<2.9){found.add(item.id);films.splice(i,1);s.cash+=50;s.health=Math.min(100,s.health+10);notify('Film roll '+found.size+' / 8 · +$50',3);signal('collect');save();}
    }
  }
  let lastStep=null,stepNumber=0;
  function plantFoot(side,x,z,speed){
    lastStep={time:s.time,serial:++stepNumber,speed,side,x,z,
      surface:treadAt(world,x,z,!!building),wetness:building?0:weather.state.wetness};
  }
  function animateFoot(dt,travelYaw,attack,travelled=player.speed*dt,sprint=false){
    const aiming=attack?.pose==='fire'||attack?.pose==='aim';
    footPerson.strideAngle=aiming&&player.speed>.1?turn(travelYaw-attack.a):0;
    footPerson.groundY=building?player.worldY:undefined;
    footPerson.x=player.x;footPerson.z=player.z;footPerson.a=player.a;
    if(footPerson.exitTurn!=null){
      const t=clamp((s.time-footPerson.exitTime)/.36,0,1);
      if(t>=1||building||player.speed>.2){delete footPerson.exitTurn;delete footPerson.exitTime}
      else footPerson.a+=footPerson.exitTurn*(1-t*t*(3-2*t));
    }
    footPerson.y=building?(player.worldY||0)-(world.heightAt?.(player.x,player.z)||0):0;
    footPerson.swimming=!building&&isWater(player);
    if(footPerson.swimming)advanceSwim(footPerson,world,dt,travelled,sprint);
    else if(footPerson.swim)delete footPerson.swim;
    trackStride(footPerson,dt,travelled,travelYaw,building?null:feetSurface(footPerson),false,
      footPerson.swim?null:plantFoot);
    if(footPerson.swim)footPerson.swim.step=footPerson.walk;
    footPerson.carryParcel=courier.carrying||missionOn&&campaigns[story].key==='morningedition'&&stage>0;
    const performance=s.surrendering?{pose:'surrender',actionT:clamp(police.surrenderTime/.65,0,1)}:recreation.performance||attack;
    if(performance){Object.assign(footPerson,performance);footPerson.combatPose=true}
    else if(footPerson.combatPose){delete footPerson.pose;delete footPerson.actionT;delete footPerson.aimPitch;delete footPerson.combatPose}

  }
  function crewAction(st){
    if(!st||building||boardingCar)return '';
    const d=target?distance(player,target):Infinity;
    if(st.mode==='passage'&&!activeCar&&transit.here()?.id===st.from)return st.label;
    if(!st.room&&atTable(st.mode)&&!activeCar&&d<=5)return st.label;
    if(st.mode==='record'&&!activeCar&&d<=4)return recordTime===null?st.label:'Cancel recording';
    if(st.mode==='relay'&&target!==missionVan&&activeCar===missionVan&&activeCar&&d<13&&Math.abs(activeCar.speed)<.8)return st.label;
    if(st.mode==='cue'&&!activeCar&&d<=5){
      const cue=readCue(st,cueBoard);return cue?'Call '+cue.card:st.label;
    }
    if((st.mode==='edition'||st.mode==='crewChoice')&&!activeCar){
      if(d<=5)return st.label;
      if(distance(player,alternateStop())<=5)return st.alternateLabel;
    }
    return '';
  }
  function startTable(st){
    table=openTable(st,table);
    player.speed=0;
    signal('open-table');
  }
  function useTable(key){
    if(!table?.open||s.status!=='play'||table.mode!==step()?.mode)return;
    const result=operateTable(table,key);
    if(result?.done){
      if(result.stars)storyChoices.supper=result.stars;
      table=null;completeStep();
    }
    refreshContext();save();
  }
  function fieldAction(st){
    const label=crewAction(st);
    if(!label)return false;
    if(st.mode==='passage'){
      const ride=transit.buy(st.from,st.to);
      if(ride.error)notify(ride.error,3);
    }else if(atTable(st.mode))startTable(st);
    else if(st.mode==='record'){
      recordTime=recordTime===null?0:null;
      refreshPeople();
      if(recordTime!==null){signal('record-start');if(st.sample==='Harbor bell')signal('harbor-bell')}
    }else if(st.mode==='relay'){
      stopAutoDrive();
      radioDial={frequency:st.dial,target:st.frequency,name:st.name,locked:false,message:''};
    }else if(st.mode==='cue'){
      if(!cueBoard)cueBoard={matched:0,elapsed:0};
      else{
        const cue=readCue(st,cueBoard);
        if(cue.card!==cue.wanted)notify('Hold for '+cue.wanted+'. The board will come around again.',2);
        else if(++cueBoard.matched===st.cues.length){cueBoard=null;completeStep()}
        else signal('checkpoint');
      }
    }else if(st.mode==='crewChoice'){
      storyChoices[st.choiceKey]=label===st.label?st.value:st.alternateValue;
      completeStep();
    }else{
      firstEdition=label===st.label?'pier':'farm';storyChoices.edition=firstEdition;
      completeStep();
    }
    refreshContext();save();return true;
  }
  function tuneRadio(action){
    if(!radioDial||s.status!=='play')return;
    if(action==='radio-close'){radioDial=null;return}
    if(!crewAction(step())){radioDial=null;return}
    if(action==='radio-send'){
      if(!radioDial.locked){radioDial.message='Static. Match the marked frequency.';return}
      radioDial=null;signal('radio-transmit');completeStep();return;
    }
    if(!['radio-up','radio-down'].includes(action))return;
    const next=Math.round(radioDial.frequency*10)+(action==='radio-up'?2:-2);
    radioDial.frequency=(next<879?1079:next>1079?879:next)/10;
    radioDial.locked=radioDial.frequency===radioDial.target;
    radioDial.message=radioDial.locked?'Carrier locked. Ready to transmit.':'';
  }
  function tickMission(dt){
    if(fieldJobs.active){fieldJobs.tick(dt);return}
    if(courier.active)return;
    valet.tick(dt);if(valet.active)return;
    if(marina.active){marina.tick(dt);return;}
    if(fishing()){tickFishing(dt);return;}
    const st=currentStep();if(!st||s.status!=='play')return;
    if(st.trail&&s.storyTrail&&target!==(activeCar?s.storyTrail.road:s.storyTrail.lookout))chooseTarget();
    if(st.mode==='timed'||st.timed){
      timer=Math.max(0,timer-dt);if(timer===0){fail('The time window closed.');return;}
    }
    if((st.missionVan||st.mode==='van')&&missionVan?.destroyed&&story===windowIndex){fail('Rosa’s truck needs replacing.');return}
    if(st.mode==='fragile'&&cargo<=0){fail(st.cargoName?st.cargoName+' were damaged in transit.':'The glass shipment broke.');return;}
    if(st.mode==='cue'){
      if(cueBoard){
        if(crewAction(st))cueBoard.elapsed+=dt;
        else{cueBoard=null;notify('Return to the cue board to restart this sequence.',2)}
      }
      return;
    }
    if(st.mode==='record'){
      if(recordTime===null)return;
      if(!crewAction(st)||Math.abs(player.speed)>.35){recordTime=null;refreshPeople();notify('Take interrupted. Stand still and start recording again.',3);return}
      recordTime+=dt;
      if(recordTime>=st.seconds){recordTime=null;signal('record-finish');completeStep()}
      return;
    }
    if(st.mode==='relay'){if(radioDial&&!crewAction(st))radioDial=null;return}
    if(st.missionVan&&activeCar===missionVan&&target===missionVan)chooseTarget();
    if(!target||atTable(st.mode)||['passage','foot','van','edition','crewChoice'].includes(st.mode)||st.missionVan&&activeCar!==missionVan)return;
    const d=distance(target,player),requiresCar=!!activeCar&&(!st.requires||activeCar.style===st.requires);
    if(!requiresCar)return;
    if(st.mode==='park'||st.stop){if(d<10.5&&Math.abs(player.speed)<2.4)completeStep();}
    else if(d<(st.mode==='timed'?14:11.5))completeStep();
  }
  function refreshContext() {
    nearestCar=null;
    if(swimClub.active){currentAction=swimClub.label;return}
    if(sports.active||airline.active||transit.active||boardingCar||footPerson?.duel?.rig){currentAction='';return}
    if(!activeCar){
      let best=7.4;
      for(const c of fleet){
        if(c.destroyed||c.inactiveLead||c.officerOnFoot&&['exit','enter'].includes(c.officerOnFoot.phase))continue;
        const d=distance(player,c);
        if(d<best&&Math.abs(c.speed)<16){best=d;nearestCar=c;}
      }
    }
    const st=currentStep(),near=target&&distance(player,target)<11.5;
    const fieldLabel=crewAction(st);
    if(canMeetStory())currentAction=storyOffer().label;
    else if(fieldLabel)currentAction=fieldLabel;
    else if(fieldJobs.label)currentAction=fieldJobs.label;
    else if(courier.handoff(player,activeCar,building||heatMeter>0))currentAction=courier.label;
    else if(!fieldJobs.active&&!missionOn&&!courier.active&&!side&&!marina.active&&valet.action)currentAction=valet.action;
    else if(!fieldJobs.active&&!missionOn&&!courier.active&&!side&&!valet.active&&marina.action)currentAction=marina.action;
    else if(fishing()&&target&&distance(player,target)<8&&side.phase<3&&activeCar?.style==='boat'&&packageDrop?.y===0)currentAction='Lift package';
    else if(fishing()&&near&&distance(player,target)<11&&side.phase===3&&activeCar?.style==='boat')currentAction='Go ashore';
    else if(fishing()&&near&&side.phase===4&&!activeCar&&distance(player,target)<7)currentAction='Help Denny';
    else if(fishing()&&near&&side.phase===5&&!activeCar&&distance(player,target)<7.5)currentAction='Board plane';
    else if(fishingComplete&&!missionOn&&!side&&!activeCar&&distance(player,fishingHome())<(coast?4.5:8))currentAction='Rest at home';
    else if(!activeCar&&near&&(st?.mode==='foot'||st?.room))currentAction=st.label;
    else if(!activeCar&&st?.mode==='van'&&missionVan&&distance(player,missionVan)<7.4)currentAction=st.label||'Board van';
    else if(activeCar?.style==='seaplane'&&(activeCar.y||0)>1)currentAction='';
    else if(activeCar)currentAction='Exit';
    else if(encounters.label)currentAction=encounters.label;
    else if(airline.atKeys())currentAction='Coast Air';
    else if(transit.label)currentAction='Transit';
    else if(keeper.label)currentAction=keeper.label;
    else if(swimClub.label)currentAction=swimClub.label;
    else if(sports.label)currentAction=sports.label;
    else if(recreation.label)currentAction=recreation.label;
    else if(nearestCar&&!hiking.guide)currentAction='Enter';
    else currentAction=hiking.label;
  }
  function startAutoDrive(destination){
    stopAutoDrive();
    if(!s.canAutoDrive){notify('Enter a road vehicle to use auto-drive.');return false;}
    if(!['play','pause'].includes(s.status)||!Number.isFinite(destination?.x)||!Number.isFinite(destination?.z)){
      notify('Choose a waypoint on the road map.');return false;
    }
    const first=graph.nearestEdge(player),last=graph.nearestEdge(destination);
    if(!first.edge||!last.edge||first.d>first.edge.w/2+12){
      notify('Drive closer to a road to start auto-drive.');return false;
    }
    if(distance(player,last.point)<3){notify('Already at the waypoint.');return false;}
    const path=graph.route(first.point,last.point,true,activeCar.a);
    autoGoal=last.point;roadTrip=createRoadTrip(path,p=>graph.nearestEdge(p).edge);
    if(!roadTrip){notify('No connected road route to this waypoint.');return false;}
    notify('Auto-drive · '+(destination.name||'Waypoint'));return true;
  }
  function stopAutoDrive(message){
    if(message&&roadTrip)notify(message);
    roadTrip=null;autoGoal=null;closures.clear();retryRoadAt=0;driveStatus='';
  }
  function automaticInput(dt,input){
    if(!roadTrip)return input;
    if(input.throttle||input.brake||Math.abs(input.steer||0)>.04||input.handbrake){
      stopAutoDrive('Manual driving');return input;
    }
    const safeLane=(x,z,a)=>spatial.canPlace({x,z,a,style:activeCar.style},[],'land');
    const clearPose=(x,z,a)=>{
      const r=graph.nearestEdge({x,z});
      // Leave the pavement and its roadside foot traffic clear during a bypass.
      if(!r.edge||r.d>r.edge.w/2-.65)return false;
      const probe={x,z,a,style:activeCar.style};
      return spatial.canPlace(probe,fleet,'land',activeCar)&&pedTraffic.every(p=>p.fallen||Math.abs(x-p.x)>4||Math.abs(z-p.z)>4||!spatial.touchesVehicle(p,.50,probe));
    };
    if(s.time<retryRoadAt)return {handbrake:true};
    const control=roadTrip.controls(dt,activeCar,fleet,pedTraffic,safeLane,clearPose,s.time,weather.state.wetness);
    driveStatus=control.status||'';
    if(control.blocked){
      const block=graph.nearestEdge(roadTrip.obstruction());
      if(block.edge){
        closures.set(block.edge.index,distance(block.edge.a,block.point));
        // A local closure can be on the very edge the car currently occupies.
        // The virtual source can still depart along its unobstructed half.
        if(closures.size>5)closures.delete(closures.keys().next().value);
      }
      const from=graph.nearestEdge(player).point;
      const detour=graph.route(from,autoGoal,true,activeCar.a,closures);
      const next=createRoadTrip(detour,p=>graph.nearestEdge(p).edge);
      if(next){roadTrip=next;driveStatus='Taking a detour';notify(driveStatus,3);}
      else{
        driveStatus='Road obstructed · waiting for a gap';
        retryRoadAt=s.time+2.5;
        roadTrip.retry();
      }
      return {handbrake:true};
    }
    if(control.arrived){
      activeCar.speed=0;activeCar.lateral=0;stopAutoDrive('Arrived at waypoint');
      signal('auto-arrived');return {handbrake:true};
    }
    return control;
  }
  const flatGround=()=>0;
  const nearbyMovingCars=new Map();
  function watchTrafficContact(){
    nearbyMovingCars.clear();
    if(activeCar||building||boardingCar||!footPerson||footPerson.duel?.rig)return;
    for(const v of fleet){
      if(!isRoadVehicle(v)||Math.abs(v.x-player.x)>8||Math.abs(v.z-player.z)>8)continue;
      if(v.driver||v.emergencyLights||v.impactMotion||v.impactX||v.impactZ)nearbyMovingCars.set(v,point(v));
    }
  }
  function checkTrafficImpact(dt){
    if(activeCar||building||boardingCar||!footPerson||footPerson.duel?.rig)return;
    for(const [v,previous] of nearbyMovingCars){
      const dx=v.x-previous.x,dz=v.z-previous.z,speed=Math.hypot(dx,dz)/dt;
      if(speed<3.4||!spatial.touchesVehicle(player,.33,v))continue;
      if((player.x-previous.x)*dx+(player.z-previous.z)*dz<0)continue;
      const heading=Math.atan2(dx,-dz),side=(player.x-v.x)*Math.cos(heading)+(player.z-v.z)*Math.sin(heading);
      const damage=Math.min(100,Math.round((Math.min(35,speed)-2.3)*3.2));
      s.health=Math.max(0,s.health-damage);footPerson.incapacitated=s.health===0;
      const rig=startVehicleRagdoll(footPerson,speed,heading,side);
      footPerson.duel={phase:'fall',start:s.time,end:s.time+rig.recoverAt+1.2,rig};
      footPerson.pose='collapse';footPerson.actionT=0;footPerson.speed=footPerson.walk=player.speed=0;
      streetCombat.reset();v.braking=true;signal('bump');
      if(damage>=14)addBloodImpact(fx,footPerson,{kind:'vehicle',heading,zone:'torso',severe:damage>38});
      return;
    }
  }
  function tick(dt,input){
    sky.tick(dt,!!callbacks.freePlay||story>=2,player);
    if(world.roadProps?.update(dt,player,recordImpact))signal('bump');
    weather.update(dt);
    s.time+=dt;s.elapsedSeconds+=dt;s.day=(s.day+dt/1060)%1;
    beachLife.step(dt);
    if(!crewTogether&&!standby?.vehicleRef&&standby?.actor?.swim)advanceSwim(standby.actor,world,dt,0);
    crimeDelay=Math.max(0,crimeDelay-dt);contactDelay=Math.max(0,contactDelay-dt);shotDelay=Math.max(0,shotDelay-dt);hornTimer=Math.max(0,hornTimer-dt);
    messageTimer-=dt;if(messageTimer<=0)eventMessage='';
    neighbors.tick();
    for(let i=fx.length-1;i>=0;i--){if(fx[i].type==='fragment')stepFragment(fx[i],dt,world.heightAt);fx[i].life-=dt;if(fx[i].life<=0)fx.splice(i,1);}
    if(airline.active){
      // No street contacts or population streaming along the flight path.
      airline.tick(dt);
      autoSaveTimer+=dt;if(autoSaveTimer>=5){autoSaveTimer=0;save()}
      return;
    }
    mapTimer-=dt;
    if(mapTimer<=0){
      retireWorldObjects();
      if(regional&&(!populationCenter||distance(populationCenter,player)>90||s.time>=nextPopulation))populateRegion();
      if((step()?.mode==='relay'||step()?.missionVan)&&missionVan&&(activeCar===missionVan)===(target===missionVan))chooseTarget();
      const offer=storyOffer();
      if(offer&&distance(player,offer)<15)storyContactActor(offer,player,s.time);
      mapTimer=1;nearestRoad=graph.nearestEdge(player);routeTo(target);
      let closest=null,d=Infinity;for(const p of world.places){const nd=distance(player,p);if(nd<d){d=nd;closest=p;}}district=world.lantern?.near(player.x,player.z)?world.lantern.name:closest?.name||'Vice City';
    }
    if(world.transitSites){
      coaches=transit.nearby(player,145,true);
      spatial.setCoaches(coaches);
    }
    if(!airline.active&&!transit.active)watchTrafficContact();
    flow.refresh(s.time,fleet);
    for(const c of fleet){
      if(c.destroyed)continue;
      if(c!==activeCar&&c.impactMotion){slideRoadCar(c,dt);continue}
      if(c!==activeCar&&(c.impactX||c.impactZ))contactDrift(c,dt);
      if(c.driver==='traffic'||c.driver==='police'&&c.policeDuty==='patrol')trafficTick(c,dt);
      else if(c.driver==='police'&&c.policeDuty==='return')police.returnToStation(c,dt,recordImpact);
    }
    for(const v of fleet)if(!v.destroyed&&v.damaged>=EXPLOSION_WEAR)destruction.hit(v,0,'collision');
    municipal.tick(dt,Math.ceil(heatMeter));
    streetCombat.tick(dt);
    recreation.update(dt);
    if(transit.active||sports.active||swimClub.active){
      citizens(dt);
      if(swimClub.active)swimClub.step(dt,input,tickFoot);
      else if(sports.active)sports.tick(dt,input);else transit.tick(dt);
      autoSaveTimer+=dt;if(autoSaveTimer>=5){autoSaveTimer=0;save()}
      return;
    }
    if(building){
      const from=indoorContact;indoorContact=null;
      if(from&&player.speed>4&&!streetCombat.playerPose()){
        const heading=Math.atan2(player.x-from.x,from.z-player.z);
        for(const p of targets())if(sweptPedestrianContact(from,player,p)&&streetCombat.bump(p,heading,player.speed))break;
      }
      const attack=streetCombat.playerPose();
      if(Number.isFinite(attack?.a))player.a=attack.a;
      animateFoot(dt,building.facing??player.a,attack);
      tickHeat(dt);citizens(dt);
      if(s.health<=0){fail(heatMeter?'Downed during the pursuit.':'The crew needs a fresh start.');return}
      autoSaveTimer+=dt;if(autoSaveTimer>=5){autoSaveTimer=0;save()}
      return;
    }
    if(marina.busy&&activeCar?.marinaId==='boat')anchor();
    else if(boardingCar)tickBoarding(dt);else if(activeCar)tickCar(dt,automaticInput(dt,input));else{
      tickFoot(dt,hiking.controls(dt,input));
      hiking.step(dt);
    }
    if(activeCar&&!isRoadVehicle(activeCar))refreshPeople();
    if(incidents.update(s.time,player,fleet,p=>safe(p,.4)&&!isWater(p)&&!insideVehicle(p,.4)))refreshPeople();
    citizens(dt);tickHeat(dt);checkTrafficImpact(dt);
    if(s.status!=='play')return;
    if(s.health<=0&&(!footPerson?.duel?.rig||footPerson.duel.rig.rested||footPerson.duel.rig.age>1.6)){fail(heatMeter?'Downed during the pursuit.':'The crew needs a fresh start.');return;}
    tickMission(dt);encounters.tick(dt);refreshContext();
    autoSaveTimer+=dt;if(autoSaveTimer>=5){autoSaveTimer=0;save();}
  }
  function update(dt,input={}) {
    if(!active||!Number.isFinite(dt)||dt<=0)return;
    if(s.status!=='play')return;
    if(table?.open){tickTable(table,Math.min(.25,dt));return}
    let left=Math.min(.16,dt);
    while(left>.00001&&s.status==='play'){const h=Math.min(left,1/60);tick(h,input);left-=h;}
  }
  function repairAtCurrentPosition(v){
    if(v.style!=='boat'&&v.style!=='seaplane'){
      // A straightened bumper may extend through the wall the dent used to clear.
      const probe={...v,crush:null,panelDepths:null};
      if(!spatial.canPlace(probe,fleet,'land',v)){
        spatial.move(probe,probe.a,0,0,fleet,'land',v);
        if(!spatial.canPlace(probe,fleet,'land',v)){
          const spot=arrivalOnRoad(v,probe,v);
          if(!spot)return false;
          Object.assign(probe,spot);
        }
        Object.assign(v,point(probe),{a:probe.a});
        setPlayer(v,v.a);skidAngle=v.a;
      }
    }
    repairVehicleDamage(v);return true;
  }
  function serviceVehicle(color){
    if(!activeCar||!repairAtCurrentPosition(activeCar))return false;
    if(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color))activeCar.color=color;
    signal('service');save();return true;
  }
  function damageShotVehicle(kind,view,heading){
    const gun=weapons[kind];if(!gun||gun.projectile)return;
    let best=null,score=Infinity;
    const origin=player;
    for(const v of fleet){
      if(v===activeCar||v.destroyed||distance(origin,v)>Math.min(gun.range,95))continue;
      const angle=angleTo(origin,v),off=Math.abs(turn(angle-heading));
      if(off>.25)continue;
      const projection=view?.project?.(v,1.0),screenError=projection?Math.hypot((projection.x-.5)*(view.aspect||1),projection.y-.5):off;
      if(projection&&(projection.x<0||projection.x>1||projection.y<0||projection.y>1)||screenError>.14)continue;
      const visibility={x:v.x,z:v.z,vehicleRef:v};
      if(!clearStreetLine(origin,visibility,true))continue;
      const value=screenError+distance(origin,v)*.0008;
      if(value<score){score=value;best=v}
    }
    if(best)destruction.hit(best,kind==='marksman'?.20:kind==='moreland'?.16:kind==='carbine'?.11:kind==='mediator'?.08:kind==='compact'?.045:.12,'bullet');
  }
  function drawWeapon(kind='sidearm',view,rivals){
    if(!canShoot()||(activeCar&&kind!=='sidearm'))return false;
    const actors=targets(rivals),human=streetCombat.aim(kind,view,actors);
    if(!streetCombat.strike(kind,view,actors,actors))return false;
    police.heardShot(player);
    const aim=streetCombat.playerPose(),heading=aim.a,pitch=aim.aimPitch||0;
    if(kind!=='launcher'&&!human)damageShotVehicle(kind,view,heading);
    if(kind==='launcher'){
      const from={x:player.x,y:(player.worldY??world.heightAt?.(player.x,player.z)??0)+1.43,z:player.z};
      return sky.launch(from,heading,pitch,view?.camera,weapons.launcher.range);
    }
    const origin=activeCar?beside(player,activeCar.a,-.72):player;
    const at=forward(origin,heading,.69*Math.cos(pitch));
    at.x+=Math.cos(heading)*.10;at.z+=Math.sin(heading)*.10;
    if(activeCar){activeCar.shotHeading=turn(heading-activeCar.a);activeCar.shotTime=s.time;activeCar.shotPitch=pitch;player.a=activeCar.a}
    fx.push({type:'flash',...at,y:(building?(player.worldY||0)-(world.heightAt?.(at.x,at.z)||0):0)+1.35+.69*Math.sin(pitch),life:.10});return true;
  }
  function interact() {
    refreshContext();const st=currentStep();
    if(swimClub.label&&currentAction===swimClub.label){
      player.speed=0;signal('open-swim');return;
    }
    if(canMeetStory()){openStory();return}
    if(fieldAction(st))return;
    if(fieldJobs.interact())return;
    if(courier.interact(player,activeCar,building||heatMeter>0))return;
    if(!fieldJobs.active&&!missionOn&&!courier.active&&!side&&!marina.active&&valet.interact()){refreshContext();return;}
    if(!fieldJobs.active&&!missionOn&&!courier.active&&!side&&!valet.active&&marina.interact()){refreshContext();return;}
    if(fishing()&&fishingInteraction()){refreshContext();return;}
    if(currentAction==='Rest at home'){s.health=100;s.day=.30;setHeat(0);notify('Key Lento · rested and saved',3);save();return;}
    if(encounters.label&&currentAction===encounters.label&&encounters.interact()){refreshContext();return}
    if(currentAction==='Trail guide'){signal('open-trail');return}
    if(airline.atKeys()){signal('open-airline');return}
    if(transit.label){signal('open-transit');return}
    if(keeper.label&&currentAction===keeper.label){
      player.speed=0;hiking.stop();signal('open-keeper');return;
    }
    if(sports.label&&callbacks.event){signal('open-sport');return}
    if(recreation.interact()){refreshContext();return}
    if(activeCar){stand();if(valet.active)chooseTarget();refreshContext();save();return;}
    if(st?.room){
      const mark=storyRoomMarks[st.room];
      if(building?.id===st.room&&building.section==='entry'&&mark&&
        (distance(building,mark)<roomReach||(st.mode==='supper'&&distance(building,kitchenStation)<roomReach))){
        if(atTable(st.mode)){startTable(st);save()}else completeStep();
        return;
      }
      if(building||target&&distance(player,target)<11.5)return;
    }else if(st?.mode==='foot'&&target&&distance(player,target)<11.5){completeStep();return;}
    const boardTransfer=st?.mode==='van'&&missionVan&&distance(player,missionVan)<7.4;
    const returnToTruck=st?.missionVan&&missionVan&&distance(player,missionVan)<7.4;
    const v=boardTransfer||returnToTruck?missionVan:nearestCar;
    if(valet.phase===4&&v){notify('Finish loading the guest’s luggage first.',2);return;}
    if(!v){notify('Move alongside a vehicle to enter.',2);return;}
    if(fishing()&&v===missionPlane&&side.phase<5){notify('Find Denny before taking the plane.',2);return;}
    if(!boardTransfer&&hasSeatedDriver(v)){
      const scene=beginBoarding(v,player,q=>safe(q,.30)&&!isWater(q)&&!insideVehicle(q,.27));
      if(!scene){notify('The driver’s door is blocked.',2);return}
      scene.originalDriver=v.driver;scene.waiting=v.waitingDriver;
      clearWater();v.boarding=scene;boardingCar=v;v.driver=null;v.waitingDriver=false;v.braking=true;
      // Traffic yields at the door before the player reaches for it.
      scene.stopping=Math.abs(v.speed)>.15;if(!scene.stopping)v.speed=0;
      v.lateral=0;stopImpactMotion(v);
      crime(scene.originalDriver==='police'?2:1);refreshContext();return;
    }
    if(isRoadVehicle(v)){
      const b=beginPassage(v,'enter',player,paired()?partner:null,clearDoorGround);
      if(!b){notify('Move to a clear door.',2);return}
      if(v.officerOnFoot&&police.takeCruiser(v))crime(2);
      if(v.incident?.driver){
        const driver=incidents.releaseDriver(v);if(driver)releasePedestrian(driver,false);crime();
      }
      clearWater();b.transfer=!!boardTransfer;v.boarding=b;boardingCar=v;v.braking=true;v.driver=null;
      v.speed=v.lateral=0;stopImpactMotion(v);refreshPeople();refreshContext();save();return;
    }
    if(v.incident?.driver){
      const driver=incidents.releaseDriver(v);
      if(driver)releasePedestrian(driver,false);
      crime();
    }
    sit(v);if(valet.active)chooseTarget();refreshContext();signal('enter');
    if(boardTransfer){setHeat(0);completeStep();}
    else notify(labelFor(v),1.5);
    save();
  }
  function otherLead(){return crew==='Lucia'?'Jason':'Lucia'}
  function jointOuting(){return missionOn||marina.phase>0||valet.phase>0}
  function paired(){return jointOuting()&&!valet.separate}
  function canSwitchCharacter(){
    return !swimClub.active&&!encounters.live&&!sports.active&&!airline.active&&!transit.active&&!fieldJobs.active&&!!standby&&['play','pause'].includes(s.status)&&!footPerson?.duel?.rig&&!boardingCar&&!s.surrendering&&!fishing()&&!marina.busy&&valet.phase<=0;
  }
  function placeAt(p){
    if(world.lantern?.near(p.x,p.z))return world.lantern.name;
    return world.places.reduce((best,place)=>!best||distance(place,p)<distance(best,p)?place:best,null)?.name||'Leonida';
  }
  function switchDestination(){
    if(!standby)return null;
    const pos=crewTogether?player:standby.vehicleRef||standby;
    return {name:standby.name,...point(pos),place:crewTogether?s.district:standby.interior?.name||placeAt(pos),
      vehicle:crewTogether?(activeCar?labelFor(activeCar):null):(standby.vehicleRef?labelFor(standby.vehicleRef):null)};
  }
  function streetActor(record){
    const actor={...point(record),a:record.a,lead:record.name,color:crewColors[record.name],walk:0,
      y:record.interior?(record.interior.worldY||0)-(world.heightAt?.(record.x,record.z)||0):0};
    if(!record.interior&&isWater(record))advanceSwim(actor,world,0,0);
    return actor;
  }
  function parkDriver(v,name){
    if(!v)return;
    v.occupied=false;v.companion=null;v.inactiveLead=name;v.speed=0;v.lateral=0;stopImpactMotion(v);v.braking=true;
  }
  function snapshotCar(v){
    return v?{...point(v),a:v.a,style:v.style,color:v.color,marinaId:v.marinaId,y:v.y||0,...bodySnapshot(v)}:null;
  }
  function loadCar(record){
    if(!record||![record.x,record.z,record.a].every(Number.isFinite)||!Object.hasOwn(handling,record.style))return null;
    if(record.marinaId)return fleet.find(v=>v.marinaId===record.marinaId&&v!==activeCar)||null;
    if(isRoadVehicle(record))return restoreParkedRoadCar(record);
    let v=fleet.find(c=>c!==activeCar&&!c.driver&&c.style===record.style&&c.color===record.color&&distance(c,record)<1);
    if(!v){v=car(record.style,record,record.a,record.color);fleet.push(v)}
    v.y=Number(record.y)||0;restoreVehicleDamage(v,record);return v;
  }
  function captureLead(){
    const activeSide=side&&!fishing()?side:null;
    const record={name:crew,...point(player),a:player.a,cash:s.cash,health:s.health,heat:heatMeter,lastBooking,
      policeCase:heatMeter?police.caseSnapshot():null,courier:courier.snapshot(),
      side:activeSide,checkpoint:activeSide?checkpoint:null,timer:activeSide?timer:0,
      vehicleRef:activeCar,parkedRef:parkedCar,flightSpeed:activeCar?.style==='seaplane'?activeCar.speed:0,
      interior:building?{...building,worldY:player.worldY}:null};
    record.actor=streetActor(record);
    if(record.actor.swim&&footPerson?.swim)record.actor.swim=footPerson.swim;
    return record;
  }
  function standbyRecord(){
    if(!standby)return null;
    const {actor,vehicleRef,parkedRef,...data}=standby;
    return {...data,vehicle:snapshotCar(vehicleRef),parked:snapshotCar(parkedRef)};
  }
  function restoreStandby(data){
    const name=otherLead();
    if(standby?.vehicleRef)delete standby.vehicleRef.inactiveLead;
    const valid=data?.name===name&&[data.x,data.z,data.a].every(Number.isFinite);
    if(valid){
      const vehicleRef=loadCar(data.vehicle),parkedRef=loadCar(data.parked);
      standby={name,...point(data),a:data.a,vehicleRef:vehicleRef!==activeCar?vehicleRef:null,parkedRef:parkedRef!==activeCar?parkedRef:null,
        cash:Number.isFinite(data.cash)?Math.max(0,data.cash):180,health:clamp(Number(data.health)||100,1,100),
        heat:clamp(Number(data.heat)||0,0,5),policeCase:data.policeCase,lastBooking:data.lastBooking||null,
        courier:data.courier,side:data.side?.mode==='park'&&locations.has(data.side.id)?data.side:null,
        checkpoint:data.checkpoint,timer:Number(data.timer)||0,flightSpeed:Number(data.flightSpeed)||0,
        interior:typeof data.interior?.id==='string'?data.interior:null};
    }else{
      const home=(name==='Jason'?world.keyLento?.parking:world.oceanHotel?.parking)||
        locations.get(name==='Jason'?'marina':'bayside')||world.places.find(p=>distance(p,origin)>40)||
        (graph.edges.length?forward(graph.edges[0].a,angleTo(graph.edges[0].a,graph.edges[0].b),graph.edges[0].length*.23):origin);
      const v=car(name==='Jason'?'suv':'sport',home,0,name==='Jason'?'#485f52':'#b52a42');
      const near=graph.nearestEdge(home);let pos=null;
      if(near.edge){
        const e=near.edge,a=angleTo(e.a,e.b);
        for(const along of [0,8,-8,16,-16]){
          for(const sign of [1,-1]){
            const q={...beside(forward(near.point,a,along),a,sign*(e.w/2+1.4)),a};
            if(spatial.canPlace({...v,...q},fleet,'land')){pos=q;break}
          }
          if(pos)break;
        }
      }
      pos=pos||arrivalOnRoad(home,v);
      if(pos){Object.assign(v,pos);fleet.push(v)}
      standby={name,...point(pos||home),a:pos?.a||0,cash:180,health:100,heat:0,vehicleRef:pos?v:null,parkedRef:null};
    }
    standby.actor=streetActor(standby);parkDriver(standby.vehicleRef,name);
    crewTogether=false;syncCompanions();
  }
  function releaseSeat(record){
    if(record.vehicleRef){
      delete record.vehicleRef.inactiveLead;
      record.parkedRef=record.vehicleRef;record.vehicleRef=null;
    }
  }
  function syncCompanions(){
    if(!standby)return;
    const together=jointOuting();
    if(together===crewTogether)return;
    crewTogether=together;
    if(together){releaseSeat(standby);return}
    // When a shared episode wraps, leave the partner at the actual last scene.
    let pos=partner||player;
    if(activeCar){
      pos=[-1.9,1.9,-3.6,3.6].map(side=>beside(activeCar,activeCar.a,side)).find(clearDoorGround)||pos;
    }
    Object.assign(standby,point(pos),{a:player.a,interior:null});standby.actor=streetActor(standby);
  }
  function applyPersonal(next){
    crew=next.name;s.health=next.health;s.cash=next.cash;lastBooking=next.lastBooking||null;courier.restore(next.courier);
    streetCombat.reset();crimeDelay=contactDelay=shotDelay=invisibleGrace=0;
    police.end();heatMeter=next.heat||0;
    if(heatMeter)police.resumeCase(next.policeCase,Math.ceil(heatMeter),player);
  }
  function changeRole(name,move=null){
    if(name===crew){
      if(move){move();makePartner();refreshPeople();refreshContext()}
      return;
    }
    const next=standby;if(!next||next.name!==name)return;
    hiking.stop();signal('switch-away');
    const old=captureLead();
    releaseSeat(next);
    // Authored duos exchange roles at their shared scene. Both personal
    // wallets, injuries and police cases still follow the named character.
    old.parkedRef=parkedCar||old.vehicleRef;old.vehicleRef=null;standby=old;
    if(move)move();
    applyPersonal(next);makePartner();refreshPeople();refreshContext();signal('switch');
  }
  function switchCrew(){
    if(!canSwitchCharacter()){
      if(valet.phase>0)notify('The crew swaps places at the ticket and the loading bay.',2);
      else if(marina.busy)notify('Finish hauling the sample to swap places.',2);
      else if(fishing())notify('Ellis is leading this episode.',2);
      return;
    }
    if(crewTogether){
      const pos=!activeCar&&partner?{...point(partner),a:partner.a}:null,old={...point(player),a:player.a};
      const currentSwim=footPerson?.swim,otherSwim=partner?.swim;
      changeRole(otherLead(),pos?()=>setPlayer(pos,pos.a):null);
      if(pos){
        Object.assign(partner,old);
        if(footPerson.swim&&otherSwim)footPerson.swim=otherSwim;
        if(currentSwim){partner.swim=currentSwim;partner.swimming=true}
        else{delete partner.swim;partner.swimming=false}
      }
    }else{
      const next=standby;
      hiking.stop();signal('switch-away');
      standby=captureLead();parkDriver(activeCar,crew);activeCar=null;parkedCar=null;
      building=next.interior||null;
      if(building)player.worldY=building.worldY||0;else delete player.worldY;
      setPlayer(next.vehicleRef||next,next.vehicleRef?.a??next.a);
      applyPersonal(next);
      side=next.side||null;checkpoint=next.checkpoint||null;timer=next.timer||0;
      if(next.vehicleRef&&fleet.includes(next.vehicleRef)){
        sit(next.vehicleRef);
        if(activeCar.style==='seaplane'){activeCar.speed=next.flightSpeed||0;player.speed=activeCar.speed}
      }else{
        parkedCar=next.parkedRef&&fleet.includes(next.parkedRef)?next.parkedRef:null;makePartner();
        if(footPerson.swim&&next.actor?.swim)footPerson.swim=next.actor.swim;
      }
      district=placeAt(player);nearestRoad=graph.nearestEdge(player);
      if(regional)populateRegion(true);
      chooseTarget();refreshPeople();refreshContext();signal('switch');
    }
    notify('Playing as '+displayName(crew),2);save();
  }
  function rentalIssue(){
    if(swimClub.active||sports.active||airline.active||transit.active||!['pause','play'].includes(s.status)||missionOn||side||marina.active||valet.active||courier.active||fieldJobs.active||recreation.active||callbacks.storyAvailable?.()===false)return 'Finish the current activity first.';
    if(heatMeter||s.surrendering||boardingCar||footPerson?.duel?.rig)return 'Delivery unavailable right now.';
    if(building||!graph.edges.length||graph.nearestEdge(player).d>20||activeCar&&!isRoadVehicle(activeCar))return 'Move outside near a street for delivery.';
    if(Math.abs(player.speed)>.5||roadTrip)return 'Stop near the curb to take delivery.';
    return '';
  }
  function rentVehicle(name,color){
    const spec=motorCatalog.find(v=>v.name===name);
    if(!spec||!availableColors.some(entry=>entry[1]===color))return {error:'Choose a model and paint.'};
    const issue=rentalIssue();
    if(issue)return {error:issue};
    const fee=s.rentalCost(name);
    if(s.cash<fee)return {error:'Not enough cash for this rental.'};
    const previous=[activeCar,parkedCar].find(c=>c?.hiredBy===crew);
    const v=car(spec.style,{...player,model:name},player.a,color);
    const spot=arrivalOnRoad(player,v,previous||v);
    if(!spot||distance(spot,player)>34)return {error:'No space for delivery. Try a quieter street.'};
    // Only return this driver's previous hire. Never remove a personal car
    // or a vehicle held by the other lead.
    if(previous&&fleet.includes(previous)&&!previous.inactiveLead&&!previous.driver)fleet.splice(fleet.indexOf(previous),1);
    if(activeCar&&activeCar!==previous)activeCar.abandoned=true;
    Object.assign(v,spot,{fuel:1,hiredBy:crew});
    fleet.push(v);sit(v);s.cash-=fee;chooseTarget();refreshContext();save();
    notify(spec.name+' · '+(fee?'$'+fee:'Free Play'),2.6);
    return {model:name,fee};
  }
  function arrivalOnRoad(dest,vehicle,ignore=vehicle){
    const closest=graph.nearestEdge(dest);
    if(!closest.edge)return null;
    const options=graph.nearby(dest,closest.d+125).sort((a,b)=>a.d-b.d);
    for(const {edge:e,point:q} of options){
      const a=angleTo(e.a,e.b),along=distance(e.a,q);
      for(const offset of [0,7,-7,16,-16,29,-29,46,-46]){
        const at=clamp(along+offset,Math.min(3,e.length/2),Math.max(e.length-3,e.length/2));
        const line=forward(e.a,a,at);
        const inner=laneCenter(e),outside=laneCenter(e,(e.lanes||1)-1);
        for(const lane of (e.oneWay?[0]:[outside,-outside,inner,-inner,0])){
          const pos=beside(line,a,lane),heading=lane<0?turn(a+Math.PI):a;
          if(vehicle){
            const probe={...vehicle,...pos,a:heading,y:0};
            if(!spatial.canPlace(probe,fleet,'land',ignore))continue;
          }else if(!safe(pos,.45)||isWater(pos)||insideVehicle(pos,.45))continue;
          return {...pos,a:heading};
        }
      }
    }
    return null;
  }
  function arrive(pos){
    if(activeCar){stopImpactMotion(activeCar);Object.assign(activeCar,pos,{speed:0,lateral:0,skid:0,bodyPitch:0,roll:0,braking:false})}
    setPlayer(pos,pos.a);skidAngle=pos.a;steerNow=0;makePartner();
    nearestRoad=graph.nearestEdge(pos);refreshPeople();refreshContext();
  }
  function travelTo(place){
    if(boardingCar||s.surrendering)return false;
    const dest=locations.get(typeof place==='string'?place:place?.id);
    if(!regional||!dest||!['play','pause'].includes(s.status))return false;
    if(fieldJobs.active){notify('Finish the local job or leave it in Jobs before fast travel.',2);return false}
    if(valet.phase>0){notify('Finish the valet ticket or return to free roam before fast travel.',2);return false;}
    if(missionOn){notify('Finish the current episode before fast travel.',2);return false;}
    if(fishing()){notify('Finish the fishing trip or return to free roam before fast travel.',2);return false;}
    if(activeCar?.style==='boat'||activeCar?.style==='seaplane'){notify('Go ashore before traveling to a road.',2);return false;}
    let pos=null;
    const bay=dest.id==='oceanhotel'?world.oceanHotel?.parking:world.venues?.find(v=>v.id===dest.id)?.parking;
    if(bay){
      if(activeCar?spatial.canPlace({...activeCar,...bay},fleet,'land',activeCar):safe(bay,.45)&&!insideVehicle(bay,.45)&&!isWater(bay))pos=bay;
    }
    pos=pos||arrivalOnRoad(dest,activeCar);
    if(!pos){notify('No clear arrival spot near '+dest.name+'.',2);return false}
    arrive(pos);district=dest.name;populateRegion(true);notify(dest.name,2);save();return true;
  }
  function recover() {
    if(valet.recover()||marina.recover())return;
    if(fishing()){retry();return}
    const leaveCraft=activeCar?.style==='boat'||activeCar?.style==='seaplane';
    const pos=arrivalOnRoad(player,leaveCraft?null:activeCar);
    if(!pos){notify('No clear road nearby.',2);return}
    if(leaveCraft){activeCar.occupied=false;activeCar.speed=0;activeCar.y=0;activeCar=null}
    if(activeCar)activeCar.damaged=Math.min(activeCar.damaged,.45);
    arrive(pos);notify('Back on the road.',2);signal('recover');save();
  }
  function fail(reason){
    cancelBoarding();stopAutoDrive();
    s.status='failed';s.failureReason=reason;recordTime=radioDial=null;notify(reason,6);signal('failed');save();
  }
  function respawn(cp) {
    streetCombat.reset();
    const p=cp&&Number.isFinite(cp.x)?cp:origin;
    const current=activeCar;if(current){current.occupied=false;current.speed=0;current.driver=null;}
    if(cp?.style||!cp){
      const style=cp?.style||'sport';let v;
      const previous=cp?.inStoryVan&&missionVan&&fleet.includes(missionVan)?missionVan:current;
      if(previous?.style===style){v=previous;v.x=p.x;v.z=p.z;v.a=p.a||0;}
      else{v=car(style,p,p.a||0,cp?.color||'#b52a42');fleet.push(v);}
      if(cp?.color)v.color=cp.color;
      v.model=carSpec(cp)?.name||seriesFor(style);v.hiredBy=hiredDriver(cp);
      restoreVehicleDamage(v,cp);v.fuel=fuelLevel(cp);
      if(style!=='boat'&&style!=='seaplane'&&!spatial.canPlace(v,fleet)){
        const pos=arrivalOnRoad(v,v);if(pos)Object.assign(v,pos);
      }
      sit(v);
      if(style==='seaplane'){v.y=cp?.y||0;v.speed=cp?.flightSpeed||0;v.pitch=0;v.bank=0;player.speed=v.speed;}
    }else{
      activeCar=null;setPlayer(p,p.a||0);
      if(cp?.interior){building={...cp.interior};player.worldY=building.worldY||0}
      makePartner();refreshPeople();
      const parked=cp?.parkedCar;
      if(parked && Object.prototype.hasOwnProperty.call(handling,parked.style) && parked.style!=='boat' &&
          Number.isFinite(parked.x) && Number.isFinite(parked.z)){
        const v=[parkedCar,current].find(c=>c?.style===parked.style&&fleet.includes(c)) ||
          car(parked.style,parked,parked.a||0,parked.color);
        Object.assign(v,point(parked),{a:parked.a||0,color:parked.color||v.color,occupied:false,driver:null,speed:0});
        v.model=carSpec(parked)?.name||seriesFor(parked.style);v.hiredBy=hiredDriver(parked);
        restoreVehicleDamage(v,parked);v.fuel=fuelLevel(parked);
        if(!spatial.canPlace(v,fleet)){
          const spot=arrivalOnRoad(v,v);
          if(spot)Object.assign(v,spot);
        }
        if(!fleet.includes(v))fleet.push(v);
        parkedCar=v;
      }else parkedCar=null;
      if(!cp?.boarding&&!fleet.some(c=>distance(c,p)<18)){
        const n=graph.nearestEdge(p),e=n.edge,a=e?angleTo(e.a,e.b):0,q=beside(forward(n.point,a,5),a,(e?.w||10)*.24);
        const v=car('coupe',q,a,'#a83242');
        if(spatial.canPlace(v,fleet)&&!spatial.touchesVehicle(player,.4,v))fleet.push(v);
      }
    }
  }
  function retry(){
    building=null;delete player.worldY;
    s.status='play';s.health=100;setHeat(0);cargo=checkpoint?.cargo??100;
    if(valet.recover()||marina.recover())return;
    respawn(checkpoint);
    if((checkpoint?.inStoryVan||step()?.mode==='relay')&&activeCar?.style==='van')missionVan=activeCar;
    else if(checkpoint?.parkedStoryVan&&parkedCar?.style==='van')missionVan=parkedCar;
    if(missionVan?.destroyed&&story===windowIndex&&step()?.mode==='van'){
      missionVan=null;
    }
    contactDelay=1;shotDelay=0;enterStage(true);notify('Checkpoint restored.',2);
  }
  let shelved=null;
  function leaveStory(){
    savedScene=sceneDirection=null;lines=[];afterScene=()=>{};recordTime=radioDial=null;
    fieldJobs.cancel();courier.cancel();
    valet.cancel();marina.cancel();
    stopAutoDrive();
    if(fishing())cleanupFishing();
    if(missionOn)shelved={index:story,stage,checkpoint,cargo,firstEdition,cue:cueBoard,table,van:snapshotCar(missionVan)};
    table=cueBoard=null;
    missionOn=false;stage=0;checkpoint=null;missionVan=null;side=null;timer=0;target=null;route=[];setHeat(0);s.status='play';refreshEncounters();notify('Free roam',2);refreshContext();save();
  }
  function openStory(){
    if(side||fieldJobs.active||courier.active||marina.active||valet.active||missionOn||!campaigns[story])return;
    if(story>=2&&!canMeetStory()){notify('Meet '+campaigns[story].name+' on foot at '+getPlace(campaigns[story].place).name+'.');return}
    if(shelved&&shelved.index===story){
      const h=shelved;shelved=null;missionOn=true;stage=clamp(h.stage,0,campaigns[story].steps.length-1);checkpoint=h.checkpoint;cargo=h.cargo??100;firstEdition=h.firstEdition||null;
      if(h.van){
        missionVan=fleet.find(v=>v.storyTruck===campaigns[story].key)||(parkedCar?.style==='van'&&distance(parkedCar,h.van)<1?parkedCar:loadCar(h.van));
        if(missionVan)missionVan.storyTruck=campaigns[story].key;
      }
      if(campaigns[story].steps[stage]?.requires==='van'&&activeCar?.style!=='van')createTransfer();
      s.status='play';enterStage(true);cueBoard=restoreCue(step(),h.cue);table=restoreTable(step(),h.table);save();notify('Episode resumed · '+campaigns[story].title,3);return;
    }
    launch();
  }
  function act(action){
    if(table?.open&&!['pause','resume','roam','freeroam'].includes(action))return;
    if(swimClub.active&&!['pause','resume','interact'].includes(action))return;
    if(sports.active&&!['pause','resume'].includes(action))return;
    if(airline.active&&!['pause','resume'].includes(action)){
      if(action==='skip')airline.skip();
      return;
    }
    if(transit.active&&!['pause','resume'].includes(action)){
      if(action==='skip')transit.skip();
      return;
    }
    if((s.surrendering||footPerson?.duel?.rig)&&s.status==='play'&&action!=='pause')return;
    if(action==='surrender'){
      if(s.canSurrender&&police.surrender(player)){
        streetCombat.reset();player.speed=0;refreshPeople();save();
      }
      return;
    }
    if(boardingCar&&!['pause','resume'].includes(action))return;
    if(action.startsWith('radio-')){tuneRadio(action);return}
    if(action.startsWith('courier-')&&['play','pause'].includes(s.status)&&!missionOn&&!s.sideActive){
      s.status='play';courier.start(action.slice(8),player);return;
    }
    if((fieldJobs.active||courier.active)&&['lateCheckout','keyLento','goneFishing','mission','job'].includes(action))return;
    if(action==='lateCheckout'&&regional&&!missionOn&&!side&&!marina.active&&['play','pause'].includes(s.status)){s.status='play';valet.start();return;}
    if(action==='keyLento'&&regional&&!missionOn&&!side&&!valet.active&&['play','pause'].includes(s.status)){s.status='play';marina.start();return;}
    if(regional&&!campaigns.length&&(action==='job'||action==='mission'))return;
    if(action==='goneFishing'){startFishing();return;}
    if(action==='anchor'){anchor();return;}
    if(action==='pause'&&['play','scene'].includes(s.status)){preScene=s.status;s.status='pause';save();return;}
    if(action==='resume'){resume();return;}
    if(action==='scene'||action==='next'||action==='skip'){advanceScene(action==='skip');return;}
    if(action==='retry'&&s.status==='failed'){retry();return;}
    if(action==='roam'||action==='freeroam'){if(s.status==='ready')start('free');else leaveStory();return;}
    if(s.status==='pause'&&['mission','job','recover','switch','repair'].includes(action))s.status='play';
    if(s.status!=='play')return;
    if(action==='interact')interact();
    if(action==='switch')switchCrew();
    if(action==='recover')recover();
    if(action==='mission')openStory();
    if(action==='job')startJob();
    if(action==='fire'){
      if(!activeCar||isRoadVehicle(activeCar))drawWeapon();
      else if(!shotDelay){shotDelay=.4;crime();police.heardShot(player);signal('fire')}
    }
    if(action==='melee')melee();
    if(action==='punch')punch();
    if(action==='talk')talk();
    if(action==='horn'&&activeCar){hornTimer=.9;signal('horn');}
    if(action==='repair'){
      if(s.cash<60){notify('A tune-up costs $60.');return;}
      if(activeCar&&!repairAtCurrentPosition(activeCar)){notify('Find a clear spot for the repair.',2);return;}
      s.cash-=60;s.health=100;notify('Crew and vehicle restored · $60');save();
    }
  }
  function save(){
    if(s.status==='ready'||!active||readResetStamp()!==saveStamp)return;
    // The street save uses the clear approach point. The optional action
    // checkpoint reconstructs the moving bodies and the exact door phase.
    const v=boardingCar,b=v?.boarding,feetAtSave=airline.journey?.origin||transit.journey?.from||b?.start||player;
    const boarding=b?{...point(v),a:v.a,style:v.style,color:v.color,...bodySnapshot(v),
      elapsed:b.elapsed,speed:b.stopping?v.speed:0,identity:b.identity,passage:b.mode?b:undefined}:undefined;
    const looseWalkers=pedTraffic.filter(p=>!p.life&&p.path&&distance(player,p)<225).slice(0,24).map(p=>{
      const {duel,reaction,...body}=p;return {...body,reaction:saveReaction(duel,s.time)};
    });
    const away=[...injuredResidents.values()];
    for(const p of pedTraffic)if(p.life&&p.health<100&&distance(player,p)>=225)away.push(residentSnapshot([p],p,s.time)[0]);
    const data={v:3,encounters:encounters.snapshot(),neighbors:neighbors.snapshot(),wardrobe:{...wardrobe},skyTraffic:sky.snapshot(),fallenProps:world.roadProps?.save(),firstEdition,storyChoices,storyCue:cueBoard,storyTable:table,lastStoryResult,storyScene:savedScene?{...savedScene,cursor:lineIndex}:null,
      failedReason:missionOn&&s.status==='failed'?s.failureReason:null,storyVan:storyVanSave(),
      playerFall:!activeCar&&footPerson?.duel?.rig?saveReaction(footPerson.duel,s.time):undefined,municipal:municipal.snapshot(),standby:standbyRecord(),lastBooking,injuredResidents:away.slice(-72),streetCast:streetCast.snapshot(),streetBlood:snapshotBloodEffects(fx,player),looseWalkers,courier:courier.snapshot(),residents:residentSnapshot(pedTraffic,player,s.time),boarding,tackleSuv:tackleSnapshot(),interior:building?{...building,worldY:player.worldY}:null,city:city.record,weather:weather.save(),...point(feetAtSave),a:feetAtSave.a??0,style:activeCar?.style||null,color:activeCar?.color||null,...bodySnapshot(activeCar),parkedCar:parkedSnapshot(),
      swimClub:swimClub.snapshot(),hiking:hiking.snapshot(),keeper:keeper.snapshot(),airline:airline.snapshot(),sports:sports.snapshot(),transit:transit.snapshot(),recreation:recreation.snapshot(),fieldJobs:fieldJobs.snapshot(),valet:valet.save(),marina:marina.save(),marinaId:activeCar?.marinaId,fishingComplete,y:activeCar?.y||0,flightSpeed:activeCar?.style==='seaplane'?activeCar.speed:0,health:s.health,cash:s.cash,crew,day:s.day,story,stage,missionOn,checkpoint,cargo,side,completedSide,films:[...found],shelved,timer,heat:Math.ceil(heatMeter),police:police.snapshot(),elapsed:s.elapsedSeconds};
    saved=data;try{globalThis.localStorage?.setItem(progressSaveKey,JSON.stringify(data));}catch{}
  }
  function restoreBoarding(record){
    if(!record||building||activeCar||!Object.prototype.hasOwnProperty.call(handling,record.style)||!isRoadVehicle(record)||
       ![record.x,record.z,record.a,record.elapsed].every(Number.isFinite)||distance(player,record)>22)return;
    if(record.passage){
      const b=record.passage;
      const validPlan=plan=>plan&&[-1,1].includes(plan.side)&&[-1,1].includes(plan.seatSide)&&Number.isFinite(plan.delay)&&
        (b.mode==='exit'||Array.isArray(plan.route)&&plan.route.length>=2&&plan.route.every(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z))&&Number.isFinite(plan.approach)&&Number.isFinite(plan.length));
      if(!['enter','exit'].includes(b.mode)||!Number.isFinite(b.elapsed)||!validPlan(b.primary)||b.passenger&&!validPlan(b.passenger))return;
      const car=restoreParkedRoadCar(record);
      if(!car)return;
      if(b.mode==='exit')parkedCar=car;
      car.boarding=b;boardingCar=car;car.waitingDriver=false;car.braking=true;
      tickBoarding(0);refreshPeople();return;
    }
    const v=car(record.style,record,record.a,record.color);restoreVehicleDamage(v,record);v.fuel=fuelLevel(record);
    if(!spatial.canPlace(v,fleet,'land'))return;
    fleet.push(v);
    const b=beginBoarding(v,player,q=>safe(q,.30)&&!isWater(q)&&!insideVehicle(q,.27));
    v.waitingDriver=true;
    if(!b)return;
    if(record.identity?.color&&/^#[0-9a-f]{6}$/i.test(record.identity.color)){
      b.identity={...b.identity,color:record.identity.color,officer:!!record.identity.officer};
      Object.assign(b.driver,b.identity);
    }
    b.waiting=true;b.originalDriver=null;b.elapsed=clamp(record.elapsed,0,b.approach+2.45);
    v.boarding=b;boardingCar=v;v.braking=true;v.speed=clamp(Number(record.speed)||0,-16,16);b.stopping=!!v.speed;
    tickBoarding(0);refreshPeople();
  }
  function restore(data){
    wardrobe=wardrobeFrom(data.wardrobe);
    sky.restore(data.skyTraffic);
    world.roadProps?.restore(data.fallenProps);
    lastBooking=data.lastBooking&&Number.isFinite(data.lastBooking.bail)&&typeof data.lastBooking.station==='string'?data.lastBooking:null;
    courier.restore(data.courier);city.restore(data.city);weather.restore(data.weather);
    crew=data.crew==='Jason'?'Jason':'Lucia';s.cash=Math.max(0,Number(data.cash)||0);s.health=clamp(data.health||100,1,100);
    s.elapsedSeconds=Math.max(0,data.elapsed||0);s.day=Number.isFinite(data.day)?data.day:lastDay;
    neighbors.restore(data.neighbors);encounters.restore(data.encounters);
    story=clamp(Math.floor(data.story)||0,0,campaigns.length);missionOn=!!data.missionOn&&story<campaigns.length;
    stage=missionOn?clamp(Math.floor(data.stage)||0,0,campaigns[story].steps.length-1):0;
    fishingComplete=!!data.fishingComplete;checkpoint=data.checkpoint||null;shelved=data.shelved||null;side=data.side||null;cargo=data.cargo??100;completedSide=data.completedSide||0;
    for(const id of data.films||[])found.add(id);
    for(let i=films.length-1;i>=0;i--)if(found.has(films[i].id))films.splice(i,1);
    injuredResidents.clear();
    for(const r of Array.isArray(data.injuredResidents)?data.injuredResidents.slice(-72):[])
      if(r?.life&&typeof r.id==='string'&&Number.isFinite(r.health)&&r.health<100)injuredResidents.set(r.id,r);
    firstEdition=['farm','pier'].includes(data.firstEdition)?data.firstEdition:null;
    lastStoryResult=data.lastStoryResult?.title?data.lastStoryResult:null;
    storyChoices=restoreStoryChoices(campaigns,data.storyChoices,firstEdition);
    cueBoard=restoreCue(step(),data.storyCue);
    table=restoreTable(step(),data.storyTable);
    if(regional){
      const validFishing=coast&&side?.kind==='fishing'&&side.marina==='key-lento'&&Number.isInteger(side.phase)&&side.phase>=0&&side.phase<fishingSteps.length;
      const validFare=side?.title==='Coast Cab'&&side.mode==='park'&&locations.has(side.id)&&Number.isFinite(side.reward);
      if(!validFishing&&!validFare){side=null;if(!missionOn)checkpoint=null;}
      if(!coast)fishingComplete=false;
      if(!data.style)activeCar=null;
      fleet.splice(0,fleet.length,...(activeCar?[activeCar]:[]));pedTraffic.length=0;
    }
    if(regional){marina.restore(data.marina);valet.restore(side||marina.active?{...data.valet,phase:-1}:data.valet);}
    hiking.restore(data.hiking);recreation.restore(data.recreation);
    fieldJobs.restore(data.fieldJobs,!missionOn&&!side&&!courier.active&&!marina.active&&!valet.active);
    respawn(data);
    building=!activeCar&&typeof data.interior?.id==='string'?data.interior:null;
    if(building)player.worldY=Number.isFinite(building.worldY)?building.worldY:0;
    else delete player.worldY;
    restoreBoarding(data.boarding);
    if(!activeCar&&!boardingCar&&!building&&data.playerFall){
      const fall=loadReaction(data.playerFall,s.time);
      if(fall?.phase==='fall'&&fall.rig){footPerson.duel=fall;footPerson.incapacitated=data.health===0;if(footPerson.incapacitated)s.health=0}
    }
    installTackleSuv(data.tackleSuv);
    if(regional){
      if(activeCar){delete activeCar.marinaId;if(data.marinaId==='boat'&&activeCar.style==='boat'||data.marinaId==='plane'&&activeCar.style==='seaplane')activeCar.marinaId=data.marinaId}
      if(fishing()&&activeCar?.style==='boat'&&!activeCar.marinaId)activeCar.fishingBoat=true;
      marina.installCraft(data.marina);valet.restoreFleet(data.valet);populateRegion(true);
    }
    restoreResidents(data.residents,pedTraffic,player,sidewalkClear,s.time);
    for(const actor of Array.isArray(data.looseWalkers)?data.looseWalkers.slice(0,24):[]){
      if(!actor?.path?.anchor||![actor.x,actor.z,actor.path.anchor.x,actor.path.anchor.z,actor.path.t,actor.path.dir,actor.path.max,actor.path.sign,actor.pace].every(Number.isFinite)||distance(player,actor)>225)continue;
      const {reaction,...p}=actor;p.duel=loadReaction(reaction,s.time);pedTraffic.push(p);
    }
    restoreStandby(data.standby);streetCast.restore(data.streetCast);restoreBloodEffects(fx,data.streetBlood);refreshPeople();
    if(fishing())setupFishingPhase();
    if(data.storyVan&&missionOn){missionVan=restoreStoryVan(data.storyVan);if(missionVan)missionVan.storyTruck=campaigns[story].key;}
    if(needsTransfer(step()))createTransfer();
    chooseTarget();timer=step()?.mode==='timed'||step()?.timed?Math.max(4,data.timer||timedLeg(step())):0;
    heatMeter=clamp(Math.ceil(data.heat||0),0,5);police.restore(data.police,heatMeter,player);municipal.restore(data.municipal,[activeCar,parkedCar,boardingCar,standby?.vehicleRef,standby?.parkedRef]);s.status='play';refreshContext();
    keeper.restore(data.keeper);sports.restore(data.sports);transit.restore(data.transit);airline.restore(data.airline);sports.resume();
    swimClub.restore(data.swimClub);
    for(const lead of Object.keys(wardrobe)){
      if(outfitFor(wardrobe[lead]).club&&!swimClub.qualified(lead))wardrobe[lead]='coast';
    }
    swimClub.resume();refreshContext();
    const scene=data.storyScene,ep=scene&&campaigns[scene.index];
    if(ep&&Number.isInteger(scene.atStage)&&ep.steps[scene.atStage]&&(
      scene.beat==='outro'&&!missionOn&&scene.index+1===story||
      scene.index===story&&missionOn&&(scene.beat==='intro'||scene.beat==='meeting'&&storyStep(ep,scene.atStage,regional,firstEdition,storyChoices).talk)
    ))storyScene(scene.index,scene.beat,scene.atStage,scene.cursor);
    else if(missionOn&&typeof data.failedReason==='string'){s.status='failed';s.failureReason=data.failedReason;}
  }
  function start(mode='story'){
    if(s.status!=='ready'){
      if(mode==='free'&&s.status==='play')leaveStory();
      else if(s.status==='pause')resume();
      return;
    }
    if(validSave()){restore(saved);return}
    s.status='play';refreshContext();
    if(mode==='free'||!campaigns.length){save();return}
    launch();
  }
  function resume(){
    if(s.status==='pause'){s.status=preScene==='scene'&&(lines.length||neighbors.active||encounters.scene)?'scene':'play';preScene=null;return;}
    if(s.status==='ready'){if(validSave())restore(saved);else start();return;}
  }
  function reset(){
    wardrobe=wardrobeFrom();neighbors.restore();encounters.restore();
    sky.restore();
    world.roadProps?.restore();
    lastBooking=null;standby=null;crewTogether=false;
    streetCombat.reset();cancelBoarding();
    fieldJobs.restore();courier.restore();city.restore();weather.restore();incidents.clear();
    try{globalThis.localStorage?.removeItem(progressSaveKey);}catch{}
    beachLife.reset();keeper.restore(null);swimClub.restore(null);hiking.restore(null);airline.restore(null);sports.restore(null);coaches=[];spatial.setCoaches(coaches);transit.restore(null);recreation.restore(null);transientLife.reset();residentLife.reset();injuredResidents.clear();streetCast.restore(null);building=null;indoorContact=null;delete player.worldY;saved=null;missionPlane=null;packageDrop=null;fishingComplete=false;encounterActors=[];found.clear();fleet.length=0;pedTraffic.length=0;fx.length=0;films.length=0;missionVan=null;activeCar=parkedCar=null;
    story=0;stage=0;side=null;missionOn=false;checkpoint=null;shelved=null;heatMeter=0;police.end();crew='Lucia';cargo=100;
    storyChoices={};table=firstEdition=recordTime=radioDial=cueBoard=lastStoryResult=savedScene=sceneDirection=null;afterScene=()=>{};stopAutoDrive();
    lines=[];preScene=null;timer=0;completedSide=0;contactDelay=0;autoSaveTimer=0;eventMessage='';messageTimer=0;
    s.cash=180;s.health=100;s.day=lastDay;s.time=0;s.elapsedSeconds=0;s.status='ready';target=null;route=[];valet.restore();marina.restore();baseCar();marina.installCraft();installTackleSuv();populate();police.populate();restoreStandby(null);municipal.restore();refreshPeople();refreshContext();
  }
  function destroy(discard=false){if(!discard)save();active=false;globalThis.removeEventListener?.('pagehide',save);}
  baseCar();marina.installCraft();if(!validSave())installTackleSuv();populate();police.populate();if(!validSave()){restoreStandby(null);municipal.restore();refreshPeople()}nearestRoad=graph.nearestEdge(player);district=(regional?world.places.reduce((a,b)=>!a||distance(player,b)<distance(player,a)?b:a,null):getPlace('beach'))?.name||'Vice City';refreshContext();
  globalThis.addEventListener?.('pagehide',save);
  return s;
}
