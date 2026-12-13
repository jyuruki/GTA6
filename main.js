import {glassTruck} from './glazing.js';
import {leaveStove} from './stove-view.js';
import {filmList,screenShort,shorts} from './short-films.js';
import {createCuttingRoom} from './cutting-room.js';
import {displayName} from './crew-names.js';
import {helmCamera} from './harbor-motion.js';
import {driverCamera} from './vehicle-cabin.js';
import {stageCorner} from './corner-art.js';
import {cornerJournal,drawCornerMeter} from './corner-ui.js';
import {neighborScene,neighborJournal,stageNeighbor} from './neighborhood-ui.js';
import {setFlightFrame} from './flight-art.js';
import {openFlights,flightCamera,updateFlight,flightViews} from './flight-board.js';
import {marketCamera} from './market-camera.js';
import {strideSnapshot} from './locomotion.js';
import {foodPages} from './market-ui.js';
import {playMenu,bindSportControls} from './sport-interface.js';
import {announcement} from './transit-cues.js';
import {transitDisplays} from './transit-signs.js';
import {transitBoard,rideCamera,rideViews,ferryViews,updateRide} from './transit-board.js';
import {showMotorPool} from './motor-pool.js';
import {showWardrobe} from './wardrobe.js';
import {createWantedDisplay} from './wanted.js';
import {freePlaySlot,initializeWorldProgress,openProgressStorage,progressKeys,clearWorldProgress,readResetStamp,resetStampKey} from './save-slots.js';
import {createCampaignCinema} from './campaign-cinema.js';
import {bindMapGestures} from './map-gestures.js';
import {dispatches} from './courier.js';
import {legacyDoor,legacyPlacement} from './legacy-sites.js';
import {createWalkableWorld} from './walkable-world.js';
import {trailGuide} from './hiking-ui.js';
import {remainingTrail} from './hike-navigation.js';
import {lookLimit,aimWithPitch,verticalLook,horizontalLook,lookReversed,setLookReversed} from './look-controls.js';
import {bindDirectory,venueNames} from './venue-directory.js';
import {photoWalkRoute} from './photo-route.js';
import {openCoach} from './shore-talk.js';
import {openKeeper} from './keeper-view.js';
import {createStormWatch} from './storm-watch.js';
import {stageCrewConversation} from './crew-conversation.js';
import {buildStateWorld as buildWorld} from './state-world.js';
import {swimPages,swimDisplay} from './swim-club-ui.js';
import {shoreFrame,swimView} from './swimming.js';
import {createCameraClip,walkView} from './camera.js';
import {createRenderer} from './render.js';
import {createGame} from './sim.js';
import {createMaps,createAerial} from './maps.js';
import {bindVenueMapControls} from './venue-map-controls.js';
import {createSound} from './sound.js';
import {directPerformance} from './dialogue-performance.js';
import {voicedLine,companyVoice} from './dialogue-audio.js';
import {stageValetScene,walkingDirection} from './hotel-presentation.js';
import {coastalRegion} from './coastal-audio.js';
import {projectStreetView,pickStreetFocus,groundedActor,bodyHeight} from './combat-view.js';
import {createSoftwareRenderer} from './software.js';
import {createLoadout} from './loadout.js';
import {createGamepadInput} from './gamepad.js';
import {createGamepadUI} from './gamepad-ui.js';
import {createWeaponWheel} from './weapon-wheel.js';

const $=id=>document.getElementById(id);
const updateWanted=createWantedDisplay($('heat'));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const dir=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const icons={
 locate:'<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
 map:'<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15"/>',
 pause:'<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 left:'<path d="m15 4-8 8 8 8" stroke-width="2.6"/>',right:'<path d="m9 4 8 8-8 8" stroke-width="2.6"/>',
 gas:'<rect x="7.5" y="2" width="9" height="20" rx="2.5"/><path d="M10.5 6v12m3-12v12"/>',
 brake:'<rect x="3" y="6.5" width="18" height="11" rx="2.5"/><path d="m8 9-1 6m5-6-1 6m5-6-1 6"/>',
 hand:'<path d="M3 18h9l8-11-2-2-9 9H3z"/>',anchor:'<circle cx="12" cy="4" r="2"/><path d="M12 6v14M4 12c0 8 16 8 16 0M2 15l2-3 3 2m10 0 3-2 2 3"/>',horn:'<path d="M3 10h4l10-5v14L7 14H3zM20 9q3 3 0 6"/>',
 fire:'<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>'
};
function icon(id,name){$(id).innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'}
[['locate','locate'],['mapBtn','map'],['pauseBtn','pause'],['closeMap','close'],['closeMenu','close'],['left','left'],['right','right'],['gas','gas'],['brake','brake'],['hand','hand'],['aux','horn']].forEach(([id,name])=>icon(id,name));
initializeWorldProgress();
const progressStorage=openProgressStorage();
const openedStamp=readResetStamp();
let hike=null,descending=false,fauna=null,animalTriangles=null;
let fishingTracked=false,watch=null,openDirectory=null,cityFocus=null;
let journalMarker=null,albumFromPause=false,directoryFromPause=false,backPage=null;
const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
let cinema,sceneDuration=0,resultUntil=0,radioVisible=false,restarting=false;
let clipCamera,coast=null,nextCoast=0,radioDue=0,heardMarina=false,heardUpdate=false,heardCurb=false,heardPier=false;
const stationReports={
 beach:['beach-report','Vice Pulse · The patio tables are out on Ocean Beach.'],
 port:['port-report','Gulf Nights · A late freighter is unloading at Port Gellhorn.'],
 harbor:['keys-tide','Keys FM · The afternoon boats are coming home to Key Lento.']
};
const audio=createSound(),held=new Set(),keys=new Set();
let lockedNoticeAt=0,enteringRoom=null,doorApproach=null,doorCooldown=0,walkableWorld=null,indoorHUD=null;
let game,gear,world,renderer,maps,aerial,fallback=false,active=false,overlay='',returnTo='',cam=null,yaw=0,orbit=0,orbitPitch=0,orbitGrace=0,camMode=0;
let tLast=0,clock=0,hudTime=0,routeAt=0,pin=null,path=[],localNotice='',localNoticeUntil=0,sceneTag='',sceneClock=0,joyX=0,joyY=0;
let garage=false,garageDone=false,garagePlace;
const leadRoutes=new Map();
function selectInventory(){
 if(!gear||gear.owner!==game.protagonist)gear=createLoadout(game,world,info);
 garage=garageDone=false;
 if(game.protagonist==='Jason'){
   try{garageDone=progressStorage.getItem(progressKeys.garageDone)==='1';garage=progressStorage.getItem(progressKeys.garageActive)==='1'}catch{}
 }
}
const canvas=$('world'),nextFrame=fn=>requestAnimationFrame(fn);
const controller=createGamepadInput();
const controllerUI=createGamepadUI({
 back:goBack,pickMap:selectAtlasPoint,
 panMap(dx,dy){maps.pan(dx,dy);drawAtlas()},
 lookPhoto(dx,dy){watch?.look(dx,dy)}
});
let controllerMode=false,controllerType='standard',controllerFrame=null,controllerScreen='';
let controllerSprint=false,controllerGuard=false,inputBlurred=false;
const weaponWheel=createWeaponWheel($('app'),equipWeapon,closeWeaponWheel);

function usePointerOrKeyboard(){
 if(!controllerMode)return;
 controllerMode=false;controllerFrame=null;controllerSprint=false;controllerScreen='';
 if(controllerGuard){controllerGuard=false;game?.guard(held.has('guard')||keys.has('g'))}
 controller.reset();controllerUI.reset();
 document.documentElement.classList.remove('using-gamepad');
 if(overlay==='atlas')mapPaint();
}
window.addEventListener('pointerdown',usePointerOrKeyboard,true);
window.addEventListener('keydown',usePointerOrKeyboard,true);
function info(msg,seconds=3.5){localNotice=msg;localNoticeUntil=performance.now()+seconds*1000;refresh()}
const controlPointers=new Map();
$('app').addEventListener('pointerdown',()=>{if(active)audio.unlock()},{capture:true,passive:true});
window.addEventListener('keydown',()=>{if(active)audio.unlock()},{capture:true,passive:true});
for(const event of ['selectstart','contextmenu','dragstart']){
  $('app').addEventListener(event,e=>e.preventDefault(),{capture:true});
}
function virtualHold(id){
 const el=$(id);
 el.addEventListener('pointerdown',e=>{
   if(controlPointers.has(el))return;
   e.preventDefault();
   if(['gas','brake','left','right','hand'].includes(id)&&game?.autoDriving){game.stopAutoDrive('Manual driving');localNoticeUntil=0;routeAt=0;refresh()}
   controlPointers.set(el,e.pointerId);el.setPointerCapture(e.pointerId);
   held.add(id);el.classList.add('pressed');if(id==='guard')game?.guard(true);
   if(id==='shoot'||id==='driveShoot')combatAction('fire');
 });
 const release=e=>{
   if(controlPointers.get(el)!==e.pointerId)return;
   controlPointers.delete(el);held.delete(id);el.classList.remove('pressed');if(id==='guard')game?.guard(false);
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,release);
}
['left','right','gas','brake','hand','run','guard','shoot','driveShoot'].forEach(virtualHold);
let stickPointer=null;const stick=$('stick');
function stickMove(e){if(e.pointerId!==stickPointer)return;const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.37),z=(b.top+b.height/2-e.clientY)/(b.height*.37),n=Math.max(1,Math.hypot(x,z));joyX=clamp(x/n,-1,1);joyY=clamp(z/n,-1,1);stick.firstElementChild.style.transform='translate('+joyX*25+'px,'+(-joyY*25)+'px)'}
stick.onpointerdown=e=>{if(stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)};stick.onpointermove=stickMove;stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId!==stickPointer)return;stickPointer=null;joyX=joyY=0;stick.firstElementChild.style.transform=''};
let drag=null,combatFocus=null,combatView=null,meleePartner=null,framePartnerUntil=0,meleeFraming=0;
const hud=$('hud');
const drawMeet=swimDisplay(hud);
hud.addEventListener('pointerdown',e=>{
 if(e.target!==hud||drag)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};
 hud.setPointerCapture(e.pointerId);
});
hud.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 if(!drag.moved){
   if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return;
   drag.moved=true;combatFocus=meleePartner=null;
 }
 orbit+=horizontalLook(e.clientX-drag.x,.009);
 orbitPitch=clamp(orbitPitch+verticalLook(e.clientY-drag.y,.005),-lookLimit,lookLimit);
 orbitGrace=2.6;drag.x=e.clientX;drag.y=e.clientY;
};
hud.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return;
 if(!drag.moved&&game?.canShoot&&!overlay&&combatView){
   const box=hud.getBoundingClientRect();
   combatFocus=pickStreetFocus(gear.candidates(),combatView.project,box,
     e.clientX-box.left,e.clientY-box.top,p=>dist(p,game.player)<=70&&game.clearStreetLine(game.player,p,true));
   lastSightCheck=-1;
 }
 drag=null;
};
hud.onpointercancel=hud.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
const sportControls=bindSportControls(()=>game?.sports,openMenu);
function clearInput(){
 sportControls.clear();
 controllerFrame=null;controllerSprint=controllerGuard=false;
 if(controllerMode)controller.blockHeld();
 game?.guard(false);nextFireCheck=0;combatFocus=combatView=meleePartner=null;meleeFraming=0;
 for(const [el,id] of [...controlPointers,[stick,stickPointer],[hud,drag?.id]]){
   if(id!=null && el.hasPointerCapture(id))el.releasePointerCapture(id);
 }
 controlPointers.clear();held.clear();keys.clear();joyX=joyY=0;stickPointer=null;drag=null;for(const b of document.querySelectorAll('.pressed'))b.classList.remove('pressed');stick.firstElementChild.style.transform=''}
function setText(id,txt){const v=String(txt??'');if($(id).textContent!==v)$(id).textContent=v}
function visible(id,on){$(id).hidden=!on}
function pauseAction(){audio.pauseWeather?.();if(game.status==='play')game.act('pause');clearInput()}
function unpause(){if(game.status==='pause')game.act('resume')}
let shortPlayer=null,activityView=null;
function stopShort(){shortPlayer?.dispose();shortPlayer=null}
function playShort(film,back){
 shortPlayer=screenShort(film,{page,button,back,muted:audio.muted,refresh});
}
function showFilm(id,back){playShort(shorts.find(f=>f.id===id),back)}
function closeAll(){if(game?.swimClub.current?.result)game.swimClub.leave();activityView?.dispose();activityView=null;stopShort();leaveStove();backPage=null;if(overlay==='photo')watch?.cancelView();overlay='';returnTo='';unpause();clearInput();refresh()}
function openMenu(){if(!active||game.status==='scene')return;doorApproach=null;audio.stopVoice();pauseAction();overlay='menu';menu();refresh()}
function openMap(){if(game?.swimClub.active){openMenu();return}if(!active||game.status==='scene')return;returnTo=overlay==='menu'?'menu':'';if(game.interior)maps.focusPlayer(game.player);
 pauseAction();togglePlaces(false);overlay='atlas';refresh();mapPaint()}
function closeMap(){if(returnTo==='menu'){returnTo='';overlay='menu';menu();refresh()}else closeAll()}
$('atlasFloor').onclick=()=>indoorHUD?.openPlan?.();
$('atlasExit').onclick=()=>{closeAll();indoorHUD?.walkOutside()};
let rideView=0,flightView=0;
function flights(notice='',back=closeAll){
 openFlights(game,{page,button,refresh,closeAll,back,notice,
   guide:(id,action)=>indoorHUD?.flightGuide(id,action),
   route(stop){
     if(stop.id==='airport')pinVenue(world.venues.find(v=>v.id===stop.id));
     else choosePin(stop.road,{...stop,kind:'flight',name:'Mile Zero · Coast Air',walkUp:true});
     closeAll();indoorHUD?.walkOutside();info('Directions to '+stop.name);
   }
 });
}
function keyPin(id){
 const place=game.keeper.goal(id);
 if(!place)return;
 journalMarker=null;fishingTracked=false;clearWaypoint();
 pin={...place,place,snapDistance:0};
 mapPaint();
}
function pinTransit(stop){
 if(stop.offshore&&dist(game.player,stop)>180){
   const quay=game.transit.table.ports.filter(p=>p.road).sort((p,q)=>dist(p,game.player)-dist(q,game.player))[0];
   if(!quay)return;
   info('Take the Island Line from '+quay.name+' to '+stop.name);
   stop=quay;
 }
 const place={...stop,id:'transit-'+stop.id,name:stop.name+' · Transit',kind:'transit',walkUp:true};
 if(stop.offshore){
   keyPin('landing');
 }else choosePin(stop.road,place);
}
function transitMenu(id,destination,back=menu){
 transitBoard(game,{page,button,refresh,menu:back,free:freePlaySlot,trailGuide:hikes,
   route(stop){pinTransit(stop);closeAll();info('Walk to the signed entrance at '+stop.name)},
   start(){rideView=0;cam=null;journalMarker=null;clearWaypoint();closeAll()}
 },id,destination);
}
$('ridePause').onclick=openMenu;
$('rideView').onclick=()=>{if(game.airline.active)flightView=(flightView+1)%flightViews.length;else rideView=(rideView+1)%rideViews.length;refresh()};
$('rideSkip').onclick=()=>{game.act('skip');refresh()};
function speakLine(speaker,text){
 const line=companyVoice(speaker,text);
 if(line)return audio.speak(line.clip,line.take);
}
let returnToJournal=false;
const cuttingRoom=createCuttingRoom($('cuttingRoom'),audio,()=>{
 routeAt=0;cam=null;clearInput();
 if(returnToJournal)showLog();
 else closeAll();
});
function openCuttingRoom(mode,fromLog=false){
 returnToJournal=fromLog;
 clearInput();audio.pauseWeather?.();audio.stopVoice();
 overlay='cutting';cuttingRoom.open(game,mode);refresh();
}
function gameEvent(name){
 if(name==='open-table'){openCuttingRoom();return}
 if(name==='corner-start'){
   clearInput();cam=null;journalMarker=null;clearWaypoint();orbit=orbitPitch=0;
   const site=game.encounters.current.site;
   yaw=Math.atan2(site.dx,-site.dz);localNoticeUntil=0;return;
 }
 if(name==='open-swim'||name==='swim-result'){
   pauseAction();
   if(name==='open-swim'&&game.swimClub.counter){
     audio.unlock();
     activityView=openCoach(game,world,audio,action=>{
       if(action!=='race'){closeAll();return}
       activityView.dispose();activityView=null;
       swimUI().lobby();
     });
     if(activityView){overlay='keeper';refresh();return}
   }
   if(game.swimClub.active)swimUI().options();else swimUI().lobby();
   return;
 }
 if(name==='swim-start'){
   journalMarker=null;clearWaypoint();localNoticeUntil=0;doorApproach=null;
   clearInput();orbit=orbitPitch=0;yaw=game.player.a;cam=null;return;
 }
 if(name==='swim-exit'){
   clearInput();routeAt=0;drawMeet(game,yaw+orbit);refresh();return;
 }
 if(name==='open-sport'){
   pauseAction();playMenu(game,{page,button,closeAll,refresh,
   showFilm,start(mode,kit){
     if(!game.sports.start(mode,null,kit))return;
     cam=null;journalMarker=null;clearWaypoint();closeAll();
   }});return;
 }
 if(name==='sport-exit'){clearInput();cam=null;yaw=game.player.a;routeAt=0;refresh();return}
 if(name==='open-trail'){pauseAction();hikes(game.hiking.near()?.trail);return}
 if(name==='open-airline'){pauseAction();flights();return}
 if(name==='flight-start'){
   flightView=0;enteringRoom=null;detachIndoor(false);
   cam=null;journalMarker=null;clearWaypoint();audio.effect('checkpoint');return;
 }
 if(name==='open-keeper'){
   if(activityView||overlay)return;
   audio.unlock();clearInput();
   const previous=game.keeper.snapshot();
   activityView=openKeeper(game,world,audio,()=>{
     const {keeper}=game;
     closeAll();
     if(keeper.complete){
       if(!previous.signature)keyPin('landing');
       info('Two Short, One Long · Play it at the Bayside stereo');
     }else if(keeper.count===keeper.marks.length){
       if(keeper.where()==='gallery')keyPin('cottage');
       info('Return to Pearl at the cottage');
     }else if(keeper.met||keeper.count){
       if(keeper.where()==='porch')keyPin('gallery');
       info('Lantern Key · '+keeper.count+'/3 bearings');
     }
   });
   if(activityView){
     if(!activityView.live)pauseAction();
     overlay='keeper';refresh();
   }
   return;
 }
 if(name==='open-transit'){pauseAction();transitMenu();return}
 if(name==='transit-arrived'||name==='flight-arrived'){
   clearInput();cam=null;yaw=game.player.a;orbit=orbitPitch=0;routeAt=0;
   if(name==='transit-arrived'&&game.transit.last?.trail){
     clearWaypoint();hike=game.transit.last.trail;
     info('Trailhead · '+hike.name+' · Open Transit for the trail guide');
   }
   audio.effect('checkpoint');refresh();return;
 }
 if(name==='switch-away'&&game){
   enteringRoom=null;detachIndoor();
   gear?.save();
   leadRoutes.set(game.protagonist,{pin,journalMarker,cityFocus,hike,descending,fishingTracked});
 }
 if(name==='switch'&&game){
   selectInventory();clearInput();cam=null;yaw=game.player.a;orbit=orbitPitch=0;
   meleePartner=combatFocus=null;doorApproach=null;doorCooldown=0;lastFire=-10;
   const prev=leadRoutes.get(game.protagonist);
   pin=prev?.pin||null;journalMarker=prev?.journalMarker||null;cityFocus=prev?.cityFocus||null;
   hike=prev?.hike||null;descending=!!prev?.descending;fishingTracked=!!prev?.fishingTracked;path=[];routeAt=0;localNoticeUntil=0;
   if(game.interior)void resumeBuilding();
   refresh();
 }
 if(name==='story-complete'&&game?.lastStoryResult){
   const result=game.lastStoryResult;
   resultUntil=clock+6;
   const openedFreePlay=game.completed===2;
   setText('resultLabel',game.storyFinished?'STORY COMPLETE':openedFreePlay?'FREE PLAY UNLOCKED':'MISSION PASSED');
   setText('resultName',result.title);
   setText('resultDetail',['+$'+result.reward,openedFreePlay?'Find the next contact on your map.':result.outcome].filter(Boolean).join(' · '));
 }
 if(name==='story-complete'&&game?.storyFinished)openCuttingRoom('credits');
 if(name==='checkpoint'&&pin?.place?.kind==='storyChoice')clearWaypoint();
 if(name==='reward'){localNoticeUntil=0;radioDue=Math.max(radioDue,clock+8)}
 if(name!=='auto-arrived'){audio.effect(name);return;}
 const destination=pin?.place?.name||(game.valetActive?game.targetName:game.marinaPhase===0?'Key Lento marina':'waypoint');
 if(pin?.place?.walkUp){path=[];routeAt=0;info('Park and walk to '+destination);return}
 clearWaypoint(true);info(hike?'Park here to start '+hike.name:'Arrived at '+destination);
}
function clearWaypoint(keepDestination=false){
 if(!keepDestination){game?.hiking.stop();hike=null;descending=false;cityFocus=null}
 if(game?.autoDriving)game.stopAutoDrive();
 pin=null;path=[];routeAt=0;
}
function choosePin(p,place=null){
 journalMarker=null;fishingTracked=false;clearWaypoint();cityFocus=world.venues?.find(v=>v.id===place?.id)||null;
 hike=world.trails?.find(t=>t.id===place?.id)||null;
 if(onSelectedTrail()){mapPaint();return}
 const road=game.snapToRoad(hike?.road||p);
 pin={x:road.x,z:road.z,name:place?.name||'Map waypoint',place,snapDistance:dist(p,road),color:'#7aefd9'};
 mapPaint();
}
function pinVenue(v){
 const place=world.places.find(p=>p.id===v.id);maps.focusPlace(v.door);choosePin(v.road,place);
}
function togglePlaces(show){
 $('mapPlaces').hidden=!show;$('mapBrowse').setAttribute('aria-expanded',String(show));
 if(overlay==='atlas')nextFrame(drawAtlas);
}
$('mapBrowse').onclick=()=>togglePlaces($('mapPlaces').hidden);
function listPlaces(){
 const list=$('placeList');list.replaceChildren();
 for(const place of world.places){
   const el=document.createElement('button');
   el.dataset.place=place.id;el.textContent=place.grid?place.grid+' · '+place.name:place.name;
   el.setAttribute('aria-pressed','false');
   el.onclick=()=>{maps.focusPlace(place);choosePin(place,place);togglePlaces(false)};
   list.append(el);
 }
}
function onSelectedTrail(){return !!hike&&!game.vehicle&&world.trailAt(game.player.x,game.player.z,4)?.id===hike.id}
function inFreePlay(){return !game.missionActive&&!game.sideActive&&!gear?.active&&!garage}
function hikeGoal(){return hike&&!pin&&inFreePlay()?(game.vehicle||descending?hike.trailhead:hike.lookout):null}
function photoGoal(){
 if(hike||cityFocus||!watch?.tracked||!inFreePlay()||pin)return null;
 const shot=watch.tracked,road=world.places.find(p=>p.id===shot.place);
 return game.vehicle&&dist(game.player,road)>52?road:shot.vantage;
}
function photoRoadGoal(){
 const point=photoGoal();return point?.id?point:null;
}
function roadDestination(){
 if(pin)return pin;
 if(game.missionActive&&game.target&&game.canAutoDrive)return game.storyTrail?.road||game.snapToRoad(game.target);
 if(journalMarker&&game.canAutoDrive)return journalMarker.road;
 if(game.canAutoDrive&&(garage||gear?.target))return game.snapToRoad(garage?garagePlace:gear.target);
 if(game.courier.active&&game.canAutoDrive)return game.courier.target.road;
 if(game.fieldJobs?.active&&game.canAutoDrive)return game.fieldJobs.road;
 if(photoRoadGoal())return photoRoadGoal();
 if(game.valetActive)return game.valetRoadGoal;
 if(game.marinaPhase===0&&game.canAutoDrive&&game.target&&dist(game.player,world.keyLento.parking)>32)
   return {...game.target,name:'Key Lento marina'};
 return null;
}
function trackHotel(){
 fishingTracked=false;clearWaypoint();closeAll();game.act('lateCheckout');routeAt=0;refresh();
}
function trackMarina(){
 fishingTracked=false;clearWaypoint();closeAll();game.act('keyLento');routeAt=0;refresh();
}
function joinFishing(){
 clearWaypoint();closeAll();
 if(game.canStartFishing){fishingTracked=false;game.act('goneFishing');refresh();return}
 const dock=world.places.find(p=>p.id==='keyquay');
 choosePin(dock,dock);fishingTracked=true;routeAt=0;info('Meet Cal on foot at Key Lento’s marina office or Slip 1.');
}
function calMeeting(){
 if(!fishingTracked||!inFreePlay())return null;
 return game.vehicle?world.keyLento.parking:world.keyLento.office;
}
function leaveStateJob(){
 fishingTracked=false;closeAll();clearWaypoint();game.act('roam');refresh();
}
function radioUpdate(){
 if(!world.keyLento||overlay||game.missionActive||game.status!=='play')return;
 if(clock>=nextCoast){coast=coastalRegion(world,game.player);nextCoast=clock+.8}
 if(!audio.ready||game.heat>0||clock<radioDue)return;
 if(world.oceanHotel){
   if(!heardCurb&&game.valetPhase===0&&dist(game.player,world.oceanHotel.door)<95){
     heardCurb=true;radioDue=clock+18;speakLine('Inez','The ferry guest is ready. Meet me at the front desk.');info('Inez · The ferry guest is ready. Meet me at the front desk.');return;
   }
   if(!heardPier&&coast?.kind==='ferry'&&dist(game.player,world.oceanHotel.dropoff)<60){
     heardPier=true;radioDue=clock+28;audio.speak('pelican-boarding');info('Pelican Pier · Passengers for the crossing, have your tickets ready.');return;
   }
 }
 const near=dist(game.player,world.keyLento.office)<820;
 if(!fishingTracked&&!game.fishingActive&&!heardMarina&&near&&!game.marinaCompletions&&game.marinaPhase<1&&(audio.station==='Keys FM'||game.marinaPhase===0||!game.vehicle&&dist(game.player,world.keyLento.office)<75)){
   heardMarina=true;radioDue=clock+50;
   speakLine('Keys FM','Keys FM. Nora needs two hands on the water. Ask at Key Lento marina.');info('Keys FM · Nora needs two hands on the water. Ask at Key Lento marina.');return;
 }
 if(!game.vehicle||game.vehicle.style==='boat'||game.vehicle.style==='seaplane')return;
 if(!heardUpdate&&game.marinaCompletions&&near&&audio.station!=='Radio off'){
   heardUpdate=true;radioDue=clock+90;
   audio.speak('keys-tide');info(stationReports.harbor[1]);return;
 }
 const report=stationReports[coast?.kind];
 if(report&&report[1].startsWith(audio.station+' ·')&&!game.sideActive&&!game.toast){
   radioDue=clock+90;audio.speak(report[0]);info(report[1]);
 }
}
function directRoute(){return ['boat','seaplane'].includes(game.vehicle?.style)||(!pin&&(game.routeMode==='direct'||fishingTracked&&!game.vehicle))}
function travelPath(target){
 if(game.autoDriving)return game.autoDriveRoute;
 if(!target)return [];
 if(target===pin&&pin?.place?.island&&!game.vehicle)return game.keeper.trail(pin.place.island);
 if(target===pin&&pin.place?.swim&&!game.vehicle){
   const beach=game.swimClub.routeTo(pin.place.swim,pin);
   if(beach)return beach;
 }
 if(target===pin&&pin.place?.walkUp&&!game.vehicle&&dist(game.player,pin.place)<(pin.place.ferry?355:90))return game.walkRouteTo(pin.place);
 if(target===game.courier.target){return game.vehicle?game.waypointRoute(target.road):dist(game.player,target)<80?game.walkRouteTo(target):game.roadRoute(game.player,target)}
 if(!pin&&game.fieldJobs.active){
   if(game.canAutoDrive)return game.waypointRoute(game.fieldJobs.road);
   if(dist(game.player,target)<80)return game.walkRouteTo(target);
 }
 if(game.storyTrail&&!game.vehicle&&target===game.target)return remainingTrail(game.storyTrail.points,game.player);
 if(game.missionActive&&!game.vehicle&&target===game.target&&dist(game.player,target)<60)return game.walkRouteTo(target);
 if(target===journalMarker&&!game.vehicle)return [game.player,target];
 if(hike&&target===hikeGoal()){
   if(game.vehicle)return [game.player,hike.trailhead];
   const approach=game.hiking.guide?.approach;
   if(approach)return [game.player,...approach,...hike.points.slice(1)];
   const stop=game.transit.here();
   const walk=stop?.trail===hike&&!descending?stop.access.corners.slice(0,-1):[];
   return remainingTrail(walk.length?walk.concat(hike.points):hike.points,game.player,descending);
 }
 if(target===venueDoorGoal())return game.walkRouteTo(target);
 if(target===photoGoal()){if(target.id&&game.canAutoDrive)return game.waypointRoute(target);return photoWalkRoute(world,watch.tracked,game.player,game.vehicle,game.cars)||[game.player,target]}
 if(!pin){
   const walk=game.valetWalkRoute||game.valetDriveRoute||game.marinaWalkRoute;
   if(walk?.length>1)return walk;
 }
 if(!pin&&game.valetRoadGoal&&game.canAutoDrive)return game.waypointRoute(game.valetRoadGoal);
 if(directRoute())return [game.player,target];
 return target===pin&&game.canAutoDrive?game.waypointRoute(target):game.roadRoute(game.player,target)
}
function routeDistance(points){
 let meters=0;for(let i=1;i<points.length;i++)meters+=dist(points[i-1],points[i]);return meters;
}
function formatDistance(meters){return meters>=1000?(meters/1000).toFixed(1)+' km':Math.round(meters)+' m'}
function navigation(){if(path.length<2)return '';const p=game.player;const total=routeDistance(path),range=formatDistance(total);
 if(hikeGoal()){
   if(game.vehicle)return 'Trailhead · Park and exit';
   // Inside the footpath, point toward the next bend instead of the point directly
   // below the hiker. Outside it, the projection remains the way back to the route.
   const ahead=dist(p,path[1])<4&&path.find((q,i)=>i>1&&dist(p,q)>3.5);
   return walkingDirection(p,ahead?[p,ahead]:path,yaw+orbit)+'  ·  '+range;
 }
 if(!game.vehicle&&(pin?.place?.island||pin?.place?.swim&&dist(path.at(-1),pin.place)<1)){
   const guide=path.find((q,i)=>i>0&&dist(p,q)>1.55)||path.at(-1);
   return walkingDirection(p,[p,guide],yaw+orbit)+'  ·  '+range;
 }
 if((venueDoorGoal()||journalMarker||game.courier.active&&!pin)&&!game.vehicle)return walkingDirection(p,path,yaw+orbit)+'  ·  '+range;
 if(photoGoal()&&!photoRoadGoal())return game.vehicle?'Photo stop  ·  '+range:walkingDirection(p,path,yaw+orbit)+'  ·  '+range;
 if(!pin&&game.valetDriveRoute&&game.vehicle){
   const next=path.slice(1).find(q=>dist(p,q)>2)||path.at(-1);
   const turn=dir(p.a,Math.atan2(next.x-p.x,p.z-next.z));
   return (total<6?'Stop in the loading bay':Math.abs(turn)<.34?'Follow the motor court':Math.abs(turn)>2.5?'Turn around':turn<0?'Steer left':'Steer right')+'  ·  '+range;
 }
 if(!pin&&game.valetActive&&!game.vehicle){
   return walkingDirection(p,path,yaw+orbit)+'  ·  '+range;
 }
 if(directRoute()){
   const next=!pin&&!game.vehicle&&game.marinaActive?path[1]:path.at(-1);
   const angle=Math.atan2(next.x-p.x,p.z-next.z);
   if(!pin&&game.marinaActive&&game.vehicle?.style==='boat'){
     const delta=dir(p.a,angle)*180/Math.PI,way=Math.abs(delta)<12?'Straight ahead':Math.abs(delta)>145?'Turn around':delta<0?'Steer left':'Steer right';
     return (total<9?'Alongside':way)+'  ·  '+range;
   }
   return 'Bearing '+Math.round((angle*180/Math.PI+360)%360)+'°  ·  '+range;
 }
 const pts=[p];
 for(const q of path.slice(1))if(dist(pts.at(-1),q)>.35)pts.push(q);
 let run=0;
 for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],r=b.viaRoad;
   if(r?.roadClass==='ramp'&&run<400){
     const enter=r.direction==='entrance';
     const action=enter?'Join the highway':'Exit '+r.exitNumber+(r.exitName?' · '+r.exitName:'');
     return action+(run>=12?' in '+formatDistance(run):'')+'  ·  '+range;
   }
   run+=dist(a,b);
   const c=pts[i+1];if(!c||dist(a,b)<3.1||dist(b,c)<3.1)continue;
   const ang1=Math.atan2(b.x-a.x,a.z-b.z),ang2=Math.atan2(c.x-b.x,b.z-c.z),turn=dir(ang1,ang2);
   if(Math.abs(turn)>.60&&run>5&&!(c.viaRoad?.roadClass==='ramp'&&run<400)){
     const way=Math.abs(turn)>2.55?'Turn around':turn>0?'Turn right':'Turn left';
     const street=c.viaRoad?.streetName;
     return way+' in '+formatDistance(run)+(street&&street!==r?.streetName?' onto '+street:'')+'  ·  '+range;
   }
 }
 if(total<16)return 'Destination  ·  '+range;
 return 'Continue  ·  '+range}
function drawAtlas(){maps.drawBig(game,path,meetingGoal()||venueDoorGoal()||pin||hikeGoal()||photoGoal()||calMeeting()||gear.target||(garage?garagePlace:null)||game.courier.target)}
function mapPaint(){
 if(!maps||!game)return;
 path=travelPath(meetingGoal()||venueDoorGoal()||pin||hikeGoal()||photoGoal()||calMeeting()||gear.target||garage&&garagePlace||game.target);
 drawAtlas();
 for(const el of $('placeList').children){
   const selected=el.dataset.place===pin?.place?.id;
   el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected));
 }
 visible('clearPin',!!pin||!!hike||!!journalMarker);
 const auto=$('atlasAutoDrive');
 auto.disabled=!game.autoDriving&&(!roadDestination()||!game.canAutoDrive);
 auto.classList.toggle('engaged',game.autoDriving);
 setText('atlasAutoDrive',game.autoDriving?'Stop auto-drive':'Auto-drive');
 let detail=controllerMode?(controllerType==='playstation'?'Left stick moves · × Pin · □ Places · L1 / R1 Zoom':'Left stick moves · A Pin · X Places · LB / RB Zoom'):'Tap to pin the nearest road, or choose a destination.';
 if(pin){
   detail=pin.name+' · '+formatDistance(routeDistance(path));
   if(!pin.place&&pin.snapDistance>15)detail+=' · Snapped '+formatDistance(pin.snapDistance)+' to road.';
   if(venueDoorGoal())detail+=' · Walk to the entrance.';
   else if(!game.canAutoDrive&&!game.autoDriving)detail+=' · Enter a road vehicle to auto-drive.';
 }
 if(!pin&&(game.marinaActive||game.valetActive||game.courier.active))detail=game.objective;
 if(!pin&&calMeeting())detail='Meet Cal on foot at the marked marina office or at Slip 1.';
 if(hike)detail=hike.name+' · '+formatDistance(hike.length)+' on foot · '+Math.round(hike.ascent)+' m ascent';
 if(!pin&&game.interior){const room=game.interior,v=world.venues?.find(site=>site.id===room.id),level=v?.sectionsById?.get(room.section)?.levelName;detail='Current position · '+room.name+(room.passage||room.connector?' · Connecting passage':level?' · '+level:'')}
 setText('mapInstruction',detail);visible('atlasFloor',!!indoorHUD?.openPlan);visible('atlasExit',!!indoorHUD);
}
function toggleAutoDrive(){
 if(game.autoDriving){
   game.stopAutoDrive('Auto-drive stopped');localNoticeUntil=0;routeAt=0;
   if(overlay==='atlas')mapPaint();
   refresh();return;
 }
 const goal=roadDestination();if(!goal)return;
 if(!game.startAutoDrive(goal)){
   if(overlay==='atlas')setText('mapInstruction',game.toast||'No drivable route to this waypoint.');
   else info(game.toast||'No drivable route to this waypoint.');
   return;
 }
 localNoticeUntil=0;routeAt=0;closeAll();
}
$('hudAutoDrive').onclick=$('atlasAutoDrive').onclick=toggleAutoDrive;
$('clearPin').onclick=()=>{journalMarker=null;clearWaypoint();mapPaint()};
const atlasCanvas=$('bigmap');
// A phone can rotate with the atlas open. Keep the drawing and tap coordinates together.
new ResizeObserver(()=>{if(overlay==='atlas')drawAtlas()}).observe(atlasCanvas);
function selectAtlasPoint(x,y){
 const storyPin=maps.contactAt(x,y);if(storyPin){selectStoryPin(storyPin);return}
 const venue=maps.venueAt(x,y);if(venue){pinVenue(venue);return}
 const stop=maps.transitAt(x,y);if(stop){pinTransit(stop);return}
 const trailId=maps.trailAt(x,y);
 if(trailId){const place=world.places.find(q=>q.id===trailId);choosePin(place,place);return}
 const place=maps.placeAt(x,y);if(place){choosePin(place,place);return}
 const q=maps.pick(x,y);
 if(q)choosePin(q);else setText('mapInstruction','Choose a road inside the map.');
}
bindMapGestures(atlasCanvas,{
 scale(factor,from,to){maps.pinch(factor,from,to,true);drawAtlas()},
 pan(dx,dy){maps.pan(dx,dy);drawAtlas()},
 tap:selectAtlasPoint
});
bindMapGestures($('miniBtn'),{
 scale(factor,from,to){if(maps){maps.pinch(factor,from,to,false);refresh()}},
 finish(){maps?.saveMiniScale()}
});
$('locate').onclick=()=>{maps.focusPlayer(game.player);mapPaint()};
$('zoomIn').onclick=()=>{maps.zoomBy(2);mapPaint()};
$('zoomOut').onclick=()=>{maps.zoomBy(.5);mapPaint()};
$('closeMap').onclick=closeMap;$('mapBtn').onclick=$('miniBtn').onclick=openMap;$('pauseBtn').onclick=openMenu;$('closeMenu').onclick=()=>{if(!active){titleScreen();return}if(game.status==='failed'){game.act('retry')}closeAll()};
function garageEligible(){return garage&&game.protagonist==='Jason'&&game.vehicle&&!['boat','seaplane'].includes(game.vehicle.style)&&Math.abs(game.player.speed)<2.5&&dist(game.player,garagePlace)<13}
function setGarage(value){garage=value;if(game.protagonist!=='Jason')return;try{progressStorage.setItem(progressKeys.garageActive,value?'1':'0')}catch{}}
function startGarage(){if(game.missionActive||game.sideActive)return;if(game.protagonist!=='Jason'&&!switchCharacter())return;setGarage(true);clearWaypoint();closeAll();info('Joey is waiting at Coastal Auto Care in Key Lento.')}
function shop(){pauseAction();overlay='shop';$('menu').dataset.page='section';setText('menuTitle','Coastal Auto Care');setText('menuStatus','Joey will restore the engine and repaint the car. Choose a finish.');const row=$('menuItems');row.replaceChildren();for(const [label,col] of [['Hot coral','#ed6265'],['Lagoon blue','#429dad'],['Citrus gold','#e7ae4f'],['Pearl white','#dce5df']]){button(row,label,()=>{if(!game.serviceVehicle?.(col)){closeAll();info('Pull up in a car to use the shop.');return}setGarage(false);garageDone=true;try{progressStorage.setItem(progressKeys.garageDone,'1')}catch{}routeAt=0;closeAll();info('Just a Scratch complete · engine restored and car resprayed')})}button(row,'Back to driving',closeAll);refresh()}
function localVenue(){
 if(!world.venues?.length)return null;
 return world.venues.find(v=>dist(game.player,v.door)<Math.min(92,Math.max(52,dist(v.parking,v.door)+28)))||null;
}
function venueDoorGoal(){
 if(!cityFocus||game.vehicle||game.interior||game.sideActive||dist(game.player,cityFocus.door)>150)return null;
 return cityFocus.door;
}
function pumpSite(){
 if(game.fuel===null||Math.abs(game.player.speed)>.7)return null;
 return world.venues?.find(v=>v.type==='gas'&&v.pumps?.some(p=>dist(game.player,p)<6))||null;
}
function roomDoor(kind){return typeof kind==='object'?kind.threshold:legacyDoor(world,kind)}
function storyMeeting(kind){return game.storyRoom===kind}
function apartmentLocked(){return !freePlaySlot&&game.completed===0&&!storyMeeting('apartment')}
function visiting(crossing=false){
 if(game.vehicle||game.recoveringFromImpact)return null;
 const venue=localVenue();if(venue&&dist(game.player,venue.threshold)<3.5)return [venue,false];
 if(game.actionLabel==='Meet Sol'&&storyMeeting('club'))return ['club',true];
 if(game.actionLabel===game.roomTask&&storyMeeting('apartment'))return ['apartment',true];
 if(game.valetAtHotel&&(!game.valetActive||game.valetPhase===0||!game.actionLabel))return ['hotel',true];
 if(!game.fishingActive&&!game.valetActive&&game.marinaAtOffice)return ['marina',true];
 if(crossing||!game.actionLabel){
   for(const kind of ['club','apartment','hotel','marina']){
     const door=roomDoor(kind);if(door&&dist(game.player,door)<3.5)return [kind,storyMeeting(kind)];
   }
 }
 if(game.missionActive||game.sideActive||gear.active||garage)return null;
 for(const [id,key] of [['hearts','club'],['bayside','apartment']]){const p=world.places.find(q=>q.id===id),d=legacyDoor(world,key);if(p&&(dist(game.player,p)<9.5||(d&&dist(game.player,d)<3.5))&&(id!=='bayside'||freePlaySlot||game.completed>0))return [key,false]}return null}
function approachRoom(kind,objective){
 const door=roomDoor(kind);if(!door||game.vehicle||overlay)return;
 if(kind==='apartment'&&apartmentLocked()){info('Bayside Apartment · The front door is locked.');return}
 // Aim just past the threshold so the assisted walk crosses the same plane
 // as a held stick, including approaches from the side of a frontage.
 const target={...door,x:door.x+.05*Math.sin(door.a),z:door.z-.05*Math.cos(door.a)},d=dist(game.player,target);
 if(d<.04){goInside(kind,objective);return}
 doorApproach={kind,objective,door:target,best:d,stuck:0};routeAt=0;
}
function steerToDoor(input,dt){
 const job=doorApproach;if(!job)return input;
 if(Math.hypot(input.moveX,input.moveY)>.1||game.vehicle){doorApproach=null;return input}
 const p=game.player,d=dist(p,job.door);
 if(d<.04){doorApproach=null;goInside(job.kind,job.objective);return {}}
 if(d<job.best-.03){job.stuck=0;job.best=d}else job.stuck+=dt;
 if(job.stuck>1.2){doorApproach=null;info('Approach the entrance from the pavement.');return {}}
 const a=Math.atan2(job.door.x-p.x,p.z-job.door.z);
 return {...input,moveX:0,moveY:Math.min(.65,d/Math.max(.16,dt*5.7)),viewAngle:a};
}
function crossedEntrance(before){
 if(game.interior||enteringRoom||game.boarding||game.vehicle||overlay||doorApproach||clock<doorCooldown||!game.player.speed)return;
 const room=visiting(true);if(!room)return;
 const d=roomDoor(room[0]);if(!d)return;
 const dx=game.player.x-d.x,dz=game.player.z-d.z,ux=Math.sin(d.a),uz=-Math.cos(d.a);
 const along=dx*ux+dz*uz,previous=(before.x-d.x)*ux+(before.z-d.z)*uz;
 const width=typeof room[0]==='object'?room[0].entryLocal.width:legacyPlacement(world,room[0]).entryLocal.width;
 if(room[0]==='apartment'&&apartmentLocked()){
   // Keep the pedestrian's body in front of the leaf, including a diagonal approach.
   if(previous<=.12&&along>-.30&&along>previous&&Math.abs(dx*uz-dz*ux)<width*.5+.36){
     game.player.x-=ux*(along+.30);game.player.z-=uz*(along+.30);game.player.speed=0;
     if(clock>lockedNoticeAt){info('Bayside Apartment · The front door is locked.');lockedNoticeAt=clock+4}
   }
   return;
 }
 if(previous<=.001&&along>=0&&along>previous&&Math.abs(dx*uz-dz*ux)<width*.5)goInside(room[0],room[1],null,true);
}
function detachIndoor(persist=true){
 if(!indoorHUD)return false;
 indoorHUD.detach(persist);indoorHUD=null;return true;
}
function buildingBridge(kind,objective,arrival,building){
 const name=typeof kind==='object'?kind.name:({hotel:'Palm Court Hotel',marina:'Key Lento Marina',club:'Club',apartment:'Bayside Apartment'}[kind]);
 const storyRoom=kind==='club'||kind==='apartment';
 const sync=(pose,record)=>game.syncInterior({...pose,y:pose.y+.14,a:record.facing??pose.a},{...record,name,objective:storyRoom?storyMeeting(kind):objective});
 return {arrival,building,map:openMap,time:()=>clock,body:()=>game.player,notice:info,focus:()=>hud.focus({preventScroll:true}),
   openGunCounter:counterMenu,
   openFlights(message){pauseAction();flights(message)},
   openMarket(venue,node,walk){
     pauseAction();food().counter(venue,node,id=>{closeAll();walk(id)});
   },
   look(a,pitch){yaw=a;orbit=0;orbitPitch=pitch},
   openPanel(which){pauseAction();overlay=which;refresh()},
   closePanel(){if(overlay==='floorplan'||overlay==='arcade')closeAll()},
   enter(pose,record){sync(pose,record);game.save()},sync,save:()=>game.save(),
   leave(pose){indoorHUD=null;game.leaveInterior(pose);doorCooldown=clock+.18;routeAt=0;refresh()}};
}
async function goInside(kind,objective,resume=null){
 if(indoorHUD||enteringRoom)return;

 if(kind==='apartment'&&apartmentLocked()){
   const d=roomDoor(kind);
   if(resume&&d)game.leaveInterior({x:d.x-.33*Math.sin(d.a),z:d.z+.33*Math.cos(d.a),a:d.a});
   info('Bayside Apartment · The front door is locked.');return;
 }
 if(kind==='club'||kind==='apartment')objective=storyMeeting(kind);
 const arrival={a:yaw+orbit,pitch:orbitPitch},request={};
 enteringRoom=request;doorApproach=null;
 let bridge;
 try{
   const building=await walkableWorld.open(kind,game);
   if(enteringRoom!==request)return;
   bridge=buildingBridge(kind,objective,arrival,building);
   if(typeof kind==='object'){
     const {openVenue}=await import('./venue-visit.js');if(enteringRoom!==request)return;audio.stopVoice();
     indoorHUD=await openVenue(kind,game,()=>{refresh()},audio,resume,bridge);
     if(resume)bridge.look(game.interior.a+kind.sectionsById.get(game.interior.section).a,game.interior.pitch||0);return;
   }
   const {enterInterior}=await import('./interior.js');if(enteringRoom!==request)return;audio.stopVoice();
   const available=kind==='hotel'?(!game.sideActive||game.valetActive):kind==='marina'?(!game.sideActive||game.marinaActive):true;
   const canRest=()=>kind==='apartment'&&(freePlaySlot||game.completed>0)&&!game.missionActive&&!game.sideActive&&!gear.active&&!garage;
   indoorHUD=enterInterior(kind,done=>{
     audio.stopVoice();refresh();
     if(done==='goneFishing'){if(game.canStartFishing)joinFishing();return}
     if(kind==='hotel'){
       if(done&&available){fishingTracked=false;clearWaypoint();game.valetDeskVisit();routeAt=0;refresh()}
       return;
     }
     if(done&&kind==='marina'&&available){fishingTracked=false;clearWaypoint();game.marinaOfficeVisit();routeAt=0;refresh()}
   },{world,bridge,resume,objective,audio,keeperRecord:game.keeper.complete,storyMeeting:()=>storyMeeting(kind),roomTask:()=>game.roomTask,cookingAtHome:()=>game.cookingAtHome,onMission:()=>game.missionActive,
     completeMeeting(){game.act('interact');routeAt=0;refresh()},
     rest(){game.health=100;game.save();info('Rested at Bayside · progress saved')},
     activities(){pauseAction();recreationMenu()},
     homeAction(action){
       if(!canRest())return;
       if(action==='sleep'){game.health=100;game.day=(game.day+.25)%1;info('Six hours of sleep · health restored · progress saved')}
       if(action==='meal'){pauseAction();food().home();return}
       game.save();refresh();
     },entryWorld:{...game.player,...(arrival&&{a:arrival.a,pitch:arrival.pitch})},day:game.day,phase:kind==='hotel'?game.valetPhase:game.marinaPhase,completed:game.valetCompletions,available,canRest,canFish:!!game.canStartFishing&&!game.marinaActive,speak:speakLine});
   if(resume)bridge.look(legacyPlacement(world,kind).toWorld(game.interior).a,game.interior.pitch||0);
 }
 catch(err){console.error(err);if(game.interior){const d=typeof kind==='object'?kind.exteriorDoor:legacyPlacement(world,kind)?.exteriorDoor;if(d){if(bridge)bridge.leave(d);else game.leaveInterior(d)}}closeAll();if(typeof kind==='object')info('The entrance could not open. Tap again to retry.');else if(kind==='hotel')info('The lobby could not open. Tap the entrance to try again.');else if(kind==='marina')info('The office could not open. Tap the door to try again.');else info('The entrance could not open. Tap again to retry.');refresh()}
 finally{if(enteringRoom===request)enteringRoom=null;refresh()}
}
function fieldJobAction(){const label=game.fieldJobs.label;return !gear.active&&!garage&&label===game.actionLabel?label:''}
function interact(){if(game.swimClub.active){game.act('interact');return}if(game.boarding||game.surrendering||enteringRoom)return;if(indoorHUD){indoorHUD.interact();refresh();return}if(nearJournalMarker()){meetContact();return}
 if(game.encounters.label&&game.actionLabel===game.encounters.label){game.act('interact');refresh();return}
 if(game.actionLabel==='Swim club'||game.actionLabel==='Trail guide'||game.actionLabel==='Coast Air'||game.actionLabel==='Transit'||game.sports.label&&!game.recreation.active){game.act('interact');return}
 if(fieldJobAction()){journalMarker=null;clearWaypoint();game.act('interact');routeAt=0;refresh();return}
 if(game.canMeetStory&&!gear.active&&!garage){journalMarker=null;clearWaypoint();game.act('mission');refresh();return}
 const interior=visiting();if(game.courier.active&&game.actionLabel===game.courier.label){game.act('interact');routeAt=0}else if(garageEligible())shop();else if(interior)approachRoom(...interior);else if(!game.actionLabel&&game.nearbyPerson())game.talk();else game.act('interact');refresh()}
let lastFire=-10,nextFireCheck=0;
function currentAim(){return {...combatView,heading:yaw+orbit,pitch:orbitPitch,focus:combatFocus}}
function combatAction(kind){
 if(overlay||!(kind==='fire'||kind==='reload'?game?.canShoot:game?.canFight))return;
 if(kind!=='reload')indoorHUD?.interrupt();
 audio.unlock();const view=currentAim(),melee=kind==='melee';
 const opponent=melee?gear.meleeTarget(view):null;
 const used=kind==='reload'?gear.reload():gear[kind](view);
 if(!used&&kind==='fire')return;
 if(used&&opponent){meleePartner=opponent;framePartnerUntil=game.time+2.7}
 if(used&&kind==='fire'){framePartnerUntil=0;lastFire=game.time}
 lastSightCheck=-1;refresh();
}
for(const id of ['shoot','driveShoot'])$(id).onclick=e=>{if(e.detail===0)combatAction('fire')};
function closeWeaponWheel(){
 if(overlay==='weapon')overlay='';
 weaponWheel.dismiss();controllerUI.reset();refresh();
}
function equipWeapon(id){
 if(!gear||!gear.owned.includes(id))return;
 gear.choose(id);combatFocus=null;lastSightCheck=-1;
 closeWeaponWheel();info(gear.stock[id].name);
}
function changeWeapon(id){
 if(id){equipWeapon(id);return}
 if(!gear||!game.canFight||overlay)return;
 clearInput();
 overlay='weapon';weaponWheel.open(gear.owned,gear.equipped,gear.stock,gear.infiniteAmmo);
 refresh();
}
$('punch').onclick=()=>combatAction('melee');
$('cycleWeapon').onclick=()=>changeWeapon();$('reload').onclick=()=>combatAction('reload');
function switchCharacter(){
 if(!game?.canSwitchCharacter)return false;
 if(game.interior&&!detachIndoor())return false;
 if(overlay)closeAll();
 const previous=game.protagonist;game.act('switch');return previous!==game.protagonist;
}
$('protag').onclick=switchCharacter;
function auxiliary(){if(game.boarding)return;if(['boat','seaplane'].includes(game.vehicle?.style)){game.act('anchor')}else if(game.vehicle){audio.horn();game.act('horn')}else{combatAction('fire')}refresh()}
$('pumpFuel').onclick=()=>{const station=pumpSite();if(station){info(game.city.use('fuel',station));refresh()}};
function surrender(){if(game.canSurrender&&!overlay){clearInput();game.act('surrender');refresh()}}
$('surrender').onclick=surrender;
function atDispatch(){return !game.sideActive&&!game.missionActive&&!gear.active&&!garage&&!game.heat&&game.canFight&&game.courier.counterAt(game.player)}
function converse(){if(overlay)return;if(indoorHUD?.alternate){indoorHUD.useAlternate();return}if(atDispatch()){pauseAction();dispatchMenu()}else{game.talk();refresh()}}
$('talk').onclick=converse;
$('action').onclick=interact;$('aux').onclick=auxiliary;
const neighborUI=neighborScene($('scene'),id=>{
 if((game.scene?.corner?game.encounters:game.neighbors).choose(id)){audio.stopVoice();clearInput();sceneClock=0;refresh()}
});
function advance(){
 if(game.scene?.choices?.length)return;
 game.act('scene');sceneClock=0;refresh()
}
function skipScene(){audio.stopVoice();game.act('skip');sceneClock=0;clearInput();refresh()}
$('skipScene').onclick=skipScene;
function useRadio(action){
 if(!game.storyRadio)return;
 game.act('radio-'+action);audio.effect(action==='up'||action==='down'?'radio-tune':'radio-click');refresh();
}
$('tuneDown').onclick=()=>useRadio('down');$('tuneUp').onclick=()=>useRadio('up');
$('radioSend').onclick=()=>useRadio('send');$('closeRadio').onclick=()=>useRadio('close');
$('next').onclick=advance;
function button(row,text,fn,style){const b=document.createElement('button');b.textContent=text;if(style)b.className=style;b.onclick=fn;row.append(b);return b}
function counterMenu(){
 if(!gear.inRange)return;
 if(!gear.staffed){info('The counter is unattended.');return}
 pauseAction();overlay='counter';$('menu').dataset.page='section';
 setText('menuTitle',gear.shop.name);
 const row=$('menuItems');row.replaceChildren();
 const balance=()=>Math.floor(game.cash);
 setText('menuStatus',displayName(game.protagonist)+' · $'+balance());
 if(gear.stage==='shop'&&gear.owned.includes('moreland')){
   button(row,'Collect Moreland 850 for Gear Up',()=>{if(gear.purchase('moreland')){closeAll();info('The Kingfishers are outside.')}});
 }
 for(const k of gear.owned){
   const w=gear.stock[k];
   const b=button(row,'',()=>{
     if(!gear.restock(k))return;
     counterMenu();setText('menuStatus','Bought '+w.box+' rounds · $'+balance()+' left');
     audio.effect('collect');
   });
   b.textContent=w.name+' · '+w.box+' rounds · $'+w.boxPrice+' ('+gear.spares(k)+' spare)';
   b.disabled=balance()<w.boxPrice;
 }
 for(const [k,w] of Object.entries(gear.stock)){
   if(gear.owned.includes(k)||w.price===undefined)continue;
   const b=button(row,w.name+' · $'+w.price,()=>{
     if(!gear.purchase(k))return;
     if(gear.stage==='encounter'){closeAll();info('The Kingfishers are outside.');return}
     counterMenu();setText('menuStatus',w.name+' equipped · $'+balance()+' left');
   });
   b.disabled=balance()<w.price;
 }
 button(row,'Leave the counter',closeAll,'menuBack');refresh();
}
function page(title,status,back){
 stopShort();leaveStove();
 overlay='sub';backPage=back;$('menu').dataset.page='section';setText('menuTitle',title);setText('menuStatus',status||'');
 const row=$('menuItems');row.replaceChildren();return row;
}
function finishPage(row,back){button(row,'Back',back,'menuBack');refresh()}
function selectStoryPin(marker){
 if(marker.kind==='storyChoice'){
   choosePin(marker,{...marker,id:'story-choice-'+marker.id});return;
 }
 const lead=contact('story');if(!lead)return;
 choosePin(lead.road,{...lead,id:'job-story'});
 journalMarker=lead;maps.focusPlace(lead);mapPaint();
}
function contact(kind){
 if(kind==='story'){
   const m=game.storyContact;
   if(!m)return null;
   return {...m,kind,name:m.title,label:'Meet '+m.name,road:{...m.road,name:m.placeName||m.name}};
 }
 const byId=id=>world.places.find(p=>p.id===id);
 const entries={
   fishing:[game.fishingPier,'Gone Fishing','Cast off with Cal'],
   gear:[byId('tackle'),'Gear Up','Meet Andrew'],
   cab:[byId('airport'),'Coast Cab','Pick up passenger']
 };
 const [p,title,label]=entries[kind]||[];if(!p)return null;
 return {...p,kind,name:title,label,road:{...game.snapToRoad(p),name:p.name}};
}
function markContact(kind){
 if(game.sideActive||game.missionActive||gear.active||garage)return;
 const m=contact(kind);if(!m)return;
 choosePin(m.road,{...m,id:'job-'+kind});journalMarker=m;closeAll();
 info(m.name+' · '+(kind==='cab'?'Bring a car to the terminal.':kind==='fishing'?'Meet Cal on foot at the fishing pier.':'Follow the marked route.'));
}
function meetingGoal(){return journalMarker?game.vehicle?pin||journalMarker.road:journalMarker:null}
function nearJournalMarker(){
 if(!journalMarker||game.missionActive||game.sideActive||gear.active||garage)return false;
 if(journalMarker.kind==='story')return game.canMeetStory;
 if(journalMarker.kind==='field')return game.actionLabel===journalMarker.label&&fieldJobAction();
 if(journalMarker.kind==='fishing')return game.canStartFishing;
 const radius=journalMarker.kind==='cab'?14:8;
 if(journalMarker.kind==='cab'&&!game.canAutoDrive)return false;
 return Math.abs(game.player.speed||0)<1.2&&dist(game.player,journalMarker)<radius;
}
function meetContact(){
 if(!nearJournalMarker())return;
 const {kind}=journalMarker;journalMarker=null;clearWaypoint();
 if(kind==='gear')gear.start();else game.act({story:'mission',fishing:'goneFishing',cab:'job',field:'interact'}[kind]);
 refresh();
}
function markFieldJob(offer){
 choosePin(offer.road,{...offer.point,id:'field-'+offer.id,name:offer.title});
 journalMarker={...offer.point,kind:'field',name:offer.title,label:'Meet '+offer.contact,road:{...offer.road,name:offer.name}};
 closeAll();info('Meet '+offer.contact+' at '+offer.name+'.');routeAt=0;refresh();
}
function markKitchen(){
 const home=legacyDoor(world,'apartment');if(!home)return;
 const wasInside=!!game.interior;
 choosePin(game.snapToRoad(home),{...home,id:'home-bayside',name:'Bayside safehouse',walkUp:true});
 closeAll();
 info(apartmentLocked()?'Collect your apartment keys in Spare Keys.':'Bayside safehouse · walk through the front door.');
 if(wasInside&&game.interior?.id!=='apartment')indoorHUD?.walkOutside();
}
function food(){
 return foodPages(game,{page,button,refresh,showFilm,close:closeAll,sound:gameEvent,notify:info,paid:bill=>indoorHUD?.paid?.(bill),
   markets:(world.venues||[]).filter(v=>v.type==='grocery').sort((a,b)=>dist(game.player,a.door)-dist(game.player,b.door)),
   routeHome:markKitchen,routeShop(s){closeAll();pinVenue(s);routeAt=0;refresh();info('Shopping · '+s.name)}});
}
function hikes(initial,back=initial?closeAll:recreationMenu){
 trailGuide(game,{page,button,finishPage,shoot:watch&&!fallback?t=>watch.lookout(t):null,back,close:closeAll,
   shuttle:(from,stop,back)=>transitMenu(from.id,stop,back),
   mark(t,mode){
     choosePin(t.road,world.places.find(p=>p.id===t.id));descending=mode==='back';
     if(mode&&mode!=='manual'&&game.hiking.begin(t,descending)){
       clearWaypoint(true);orbit=orbitPitch=0;info('Guide on · Move to take control.');
     }
     routeAt=0;closeAll();
     if(!mode){indoorHUD?.walkOutside();info('Trailhead · '+t.name)}
   }
 },initial);
}
function keyGuide(back=recreationMenu){
 const book=game.keeper;
 const row=page('Lantern Key',book.complete?'Two Short, One Long · Record unlocked':book.count+' of 3 bearings logged',back);
 const note=document.createElement('p');
 note.className='helpText';
 note.textContent=book.local?
   (book.complete?'Your copy is on the shelf at Bayside. Either mainland boat ride is included.':
    book.count===3?'Bring all three bearings down to Pearl at the cottage.':
    'Meet Pearl by the porch, then follow the lamps up to the brass telescope. Drag to pan, or choose Center. Zoom in until the ring turns green.'):
   'Board the Island Line at either striped gate. Take Daybreak to Lantern Key and walk to the cottage. The fare includes your ride home.';
 row.append(note);
 const list=document.createElement('p');list.className='helpText';
 list.textContent=book.marks.map(m=>(book.has(m)?'✓ ':'○ ')+m.mark).join('   ·   ');
 row.append(list);
 if(book.local){
   for(const [id,label] of [['cottage','Meet Pearl'],['gallery','Climb to the glass'],['landing','Return to the ferry']]){
     button(row,label,()=>{keyPin(id);closeAll();info(pin.name)});
   }
 }else{
   for(const p of game.transit.table.ports.filter(p=>p.road)){
     button(row,'Route to '+p.name,()=>{pinTransit(p);closeAll();info('Follow the timber walk to the striped gate')});
   }
 }
 button(row,'Watch Last Light',()=>showFilm('last-light',()=>keyGuide(back)));
 if(book.complete&&legacyDoor(world,'apartment'))button(row,'Route to the Bayside stereo',markKitchen);
 finishPage(row,back);
}
function swimUI(){
 return swimPages(game,{page,button,refresh,back:recreationMenu,closeAll,
   route(s){
     const road=world.strand.crossing(s.path,0);
     choosePin(road,{...s.start,id:'swim-'+s.id,name:s.name,swim:s.id,walkUp:true});
     routeAt=0;closeAll();indoorHUD?.walkOutside();
     info('Ocean Watch 0'+s.number+' · Follow the beach path to the start flags.');
   }
 });
}
function recreationMenu(){
 const r=page('Home & recreation','Walk up to an activity and use the action button. No equipment purchase needed.',journal);
 if(legacyDoor(world,'apartment'))button(r,'Bayside safehouse · sleep, cook, records',markKitchen);
 button(r,'Food & pantry',()=>food().inventory(recreationMenu));
 if(world.lantern)button(r,'Lantern Key · ferry & lighthouse',()=>keyGuide());
 if(game.swimClub.stations.length)button(r,'Ocean Beach · Swim club',()=>swimUI().guide());
 if(game.hiking.trails.length)button(r,'Trail guide',()=>hikes());
 for(const site of game.recreation?.sites||[]){
   const kind={basketball:'Basketball',bowling:'Bowling',fishing:'Catch & release fishing',workout:'Outdoor workout'}[site.kind];
   button(r,kind+' · '+site.name,()=>{
     choosePin(site.road,{...site.point,id:site.id,name:site.name,walkUp:true});journalMarker=null;cityFocus=null;fishingTracked=false;closeAll();
     info(site.name+' · park and walk to the '+(site.kind==='basketball'?'painted court':site.kind==='bowling'?'center lane':site.kind==='fishing'?'end of the pier':'exercise bars')+'.');
   });
 }
 const rec=game.sports.record;
 const stats=document.createElement('p');stats.className='playRecord';stats.textContent='Pickup · '+rec.wins+' wins / '+rec.games+' games · Bowling best '+rec.bowlingBest+' · '+rec.strikes+' strikes';r.append(stats);
 const record=game.recreation?.record;
 if(record){const p=document.createElement('p');p.className='helpText';p.textContent='Best basketball round '+record.bestRound+'/5 · Baskets '+record.baskets+' · Fish '+record.fish+' · Largest '+record.biggest+' kg · Workouts '+record.workouts;r.append(p)}
 finishPage(r,journal);
}
function showActivities(){
 const row=page('Jobs',game.missionActive||game.sideActive?game.missionTitle+' · '+game.objective:'Mark a job and meet the contact in person.',journal);
 if(game.missionActive||game.sideActive||gear.active||garage){
   button(row,'Return to current job',closeAll,'strong');
   button(row,'Leave current job',()=>{setGarage(false);gear.stop();leaveStateJob()});
 }else{
   if(game.storyContact)button(row,game.nextMission,storyLead);
   if(world.oceanHotel)button(row,'Late Checkout · Palm Court Hotel',trackHotel);
   if(world.keyLento){button(row,'Low Tide · Boat Yard',trackMarina);button(row,'Gone Fishing · Key Lento',()=>markStateFishing())}
   button(row,'Just a Scratch',startGarage);
   button(row,'Gear Up',()=>{if(game.cash<350&&!gear.complete&&gear.owned.length===1){setText('menuStatus','Andrew’s stock starts at $350.');return}markContact('gear')});
   button(row,'Coast Cab',()=>markContact('cab'));
 }
 if(!game.missionActive&&!game.sideActive&&!gear.active&&!garage){
   for(const offer of game.fieldJobs?.offers||[]){
     button(row,offer.title+' · '+offer.name+' · $'+offer.payout,()=>markFieldJob(offer));
   }
   button(row,'Neighborhood dispatch',dispatchMenu);
   button(row,'Home & recreation',recreationMenu);
 }
 finishPage(row,journal);
}
function dispatchMenu(){
 const r=page('Neighborhood dispatch','Collect and deliver parcels on foot. Use any road car between stops.',showActivities);
 for(const [kind,spec] of Object.entries(dispatches)){
   const offer=game.courier.offer(kind,game.player);if(!offer)continue;
   const desc=kind==='fragile'?' · up to $50 condition bonus':kind==='round'?' · two deliveries':'';
   button(r,spec.name+' · $'+offer.payout+desc,()=>{
     journalMarker=null;cityFocus=null;fishingTracked=false;closeAll();clearWaypoint();game.act('courier-'+kind);routeAt=0;refresh();
   });
 }
 for(const entry of game.courier.history){
   const el=document.createElement('p');el.className='log';el.textContent=dispatches[entry.kind].name+' delivered · $'+entry.pay;r.append(el);
 }
 finishPage(r,showActivities);
}
function markStateFishing(){
 clearWaypoint();const dock=world.places.find(p=>p.id==='keyquay');if(!dock)return;
 choosePin(dock,dock);fishingTracked=true;routeAt=0;closeAll();info('Meet Cal on foot at Key Lento’s marina office or Slip 1.');
}
$('ammo').onclick=()=>changeWeapon();
function loadoutMenu(from){
 const quick=from==='quick',back=quick?closeAll:playerPage;
 const r=page('Loadout',gear.ammo+' · Magazine / spare',back);
 for(const k of gear.owned)button(r,(gear.equipped===k?'Equipped · ':'Equip · ')+gear.stock[k].name,()=>{gear.choose(k);if(quick){lastSightCheck=-1;combatFocus=null;closeAll()}else loadoutMenu()});
 if(quick){finishPage(r,back);return}
 const shop=gear.shop;
 if(shop)button(r,'Map nearest gun store · '+shop.name,()=>{
   closeAll();pinVenue(shop);routeAt=0;refresh();info('Waypoint · '+shop.name);
 });
 button(r,'Reload',()=>{closeAll();gear.reload()});finishPage(r,playerPage)}
function cityBag(){
 const r=game.city.record;const row=page('Bag & visits',r.visits.length+' of '+world.venues.length+' places visited · $'+Math.floor(game.cash),journal);
 button(row,'Food & pantry',()=>food().inventory(cityBag),'strong');
 for(const [id,label] of [['provisions','Eat a serving'],['drinks','Have a drink']]){
   const b=button(row,label+' · '+r[id],()=>{const result=game.city.consume(id);cityBag();setText('menuStatus',result)});b.disabled=!r[id];
 }
 const details=document.createElement('p');details.className='helpText';details.textContent='Keepsakes '+r.keepsakes+' · Books '+r.books+' · Shirts '+r.shirts+' · Traffic reports '+r.reports+' · Arcade best '+r.best+'/5';row.append(details);
 finishPage(row,journal);
}
function menu(){
 if(game.swimClub.active){swimUI().options();return}
 stopShort();leaveStove();
 overlay='menu';backPage=null;$('menu').dataset.page='pause';const row=$('menuItems');row.replaceChildren();
 setText('menuTitle',game.status==='failed'?'Checkpoint':'Paused');setText('menuStatus',game.status==='failed'?game.toast:game.district+' · '+displayName(game.protagonist));
 if(game.status==='failed'){button(row,'Retry checkpoint',()=>{game.act('retry');closeAll();if(game.interior)void resumeBuilding()},'strong');return}
 button(row,'Resume',closeAll,'strong');
 if(game.sports.active){
   setText('menuStatus',game.sports.current.site.name);
   button(row,game.sports.current.result?'Leave game':'End match',()=>{game.sports.leave();closeAll()});refresh();return;
 }
 if(game.airline.active){
   setText('menuStatus',game.airline.journey.id+' · '+game.airline.journey.to);
   button(row,'Skip flight',()=>{game.airline.skip();closeAll()});refresh();return;
 }
 if(game.transit.active){
   setText('menuStatus','To '+game.transit.journey.route.stop.name);
   button(row,'Skip ride',()=>{game.transit.skip();closeAll()});refresh();return;
 }
 button(row,'Map',openMap);button(row,'Journal',journal);
 if(game.hiking.near())button(row,'Trail guide',()=>hikes(game.hiking.near()?.trail));
 if(game.transit.table.stops.length)button(row,'Transit',()=>transitMenu());
 if(game.airline.terminals)button(row,'Flights',()=>flights('',menu));
 button(row,'Wardrobe',()=>wardrobe(menu));button(row,'Car rental',motorPool);button(row,'Settings',settings);
 button(row,freePlaySlot?'Return to campaign':'Free play',()=>{game.save();location.assign(freePlaySlot?'./?play=story':'./?mode=free')});refresh();
}
function guideFavor(kind){
 if(kind==='cook'){markKitchen();return}
 const nearest=(list,point)=>list.reduce((best,p)=>!best||dist(game.player,point(p))<dist(game.player,point(best))?p:best,null);
 const venues=world.venues||[];
 let place=null;
 if(kind==='groceries'){
   place=nearest(venues.filter(p=>p.type==='grocery'),p=>p.door);
   if(place)pinVenue(place);
 }else if(kind==='flight'){
   const {keys,international}=game.airline.terminals;
   if(dist(game.player,keys)<dist(game.player,international)){
     place=keys;choosePin(keys.road,{...keys,kind:'flight',name:'Mile Zero · Coast Air',walkUp:true});
   }else{
     place=venues.find(v=>v.id==='airport');if(place)pinVenue(place);
   }
 }else if(kind==='transit'){
   place=game.transit.nearest();if(place)pinTransit(place);
 }else if(kind==='hike'){
   const t=nearest(game.hiking.trails,p=>p.trailhead);
   place=t&&world.places.find(p=>p.id===t.id);if(place)choosePin(t.road,place);
 }else{
   place=nearest(game.sports.venues.filter(p=>p.kind===(kind==='basket'?'basketball':'bowling')),p=>p.point);
   if(place)choosePin(place.road,{...place.point,id:place.id,name:place.name,walkUp:true});
 }
 closeAll();indoorHUD?.walkOutside();routeAt=0;
 info(place?'Favor · '+place.name:'No nearby destination.');
}
function journal(){
 const activeJob=game.missionActive||game.sideActive?game.missionTitle:garage?'Just a Scratch':gear.active?'Gear Up':'';
 const row=page('Journal',activeJob?'Current job · '+activeJob:'',menu);
 button(row,'Jobs',showActivities);button(row,'Home & recreation',recreationMenu);
 if(openDirectory){button(row,'City directory',()=>{directoryFromPause=true;openDirectory()});button(row,'Bag & visits',cityBag)}
 if(watch&&!fallback)button(row,'Photo album',()=>{albumFromPause=true;watch.journal()});
 if(game.availableEpisodes.length)button(row,'Story',showLog);
 button(row,'Short films',()=>filmList({page,button,finishPage,back:journal,play:playShort}));
 if(game.encounters.current||game.encounters.available||Object.keys(game.encounters.records).length){
   button(row,'Street encounters',()=>cornerJournal(game,{page,button,finishPage,back:journal,
     route(d){choosePin(d.site.road,{...d.site,id:'corner-'+d.site.id,walkUp:true,name:d.spec.title});closeAll();info('Street encounter · '+d.spec.title)}
   }));
 }
 const f=game.neighbors.favor;
 button(row,f?.done?'Neighbors · Report back':'Neighbors',()=>neighborJournal(game,{page,button,finishPage,back:journal,close:closeAll,guide:guideFavor}));
 button(row,'Player',playerPage);finishPage(row,menu);
}
function motorPool(){
 const row=page('Car rental',game.freePlaySlot?'Free Play · No rental fee':'Balance · $'+Math.floor(game.cash),menu);
 $('menu').dataset.page='rental';
 showMotorPool(row,game,button,menu,()=>{cam=null;routeAt=0;closeAll()});
 refresh();
}
function wardrobe(back){
 const row=page('Wardrobe',displayName(game.protagonist),back);
 $('menu').dataset.page='wardrobe';
 showWardrobe(row,game,button,back);
 refresh();
}
function playerPage(){
 const row=page('Player',displayName(game.protagonist)+' · $'+Math.floor(game.cash).toLocaleString(),journal);
 const dest=game.switchDestination;
 const choice=button(row,'Switch to '+displayName(game.otherProtagonist)+(dest?.place?' · '+dest.place:''),switchCharacter);
 choice.disabled=!game.canSwitchCharacter;
 if(dest&&dist(dest,game.player)>3)button(row,'Find '+dest.name+' on the map',()=>{openMap();maps.focusPlayer(dest);mapPaint()});
 button(row,'Wardrobe',()=>wardrobe(playerPage));button(row,'Loadout',loadoutMenu);
 if(game.fuel!==null&&game.fuel<=1)button(row,'Call roadside assistance',()=>{if(game.emergencyFuel()){closeAll();info('Reserve tank filled to 12%.')}});
 finishPage(row,journal);
}
const roadViews=['Chase','Hood','High chase','Driver seat'];
function drivingViewName(){
 const water=game.vehicle?.style==='boat'||game.vehicle?.style==='seaplane';
 return water&&(camMode===1||camMode===3)?'Cockpit':roadViews[camMode];
}
function changeDrivingView(){
 const water=game.vehicle?.style==='boat'||game.vehicle?.style==='seaplane';
 camMode=water?((camMode===3?1:camMode)+1)%3:(camMode+1)%roadViews.length;
 cam=null;
 return drivingViewName();
}
function settings(){
 const row=page('Settings','',menu);
 if(!fallback)button(row,'Camera · '+drivingViewName(),()=>{changeDrivingView();settings()});
 button(row,'Horizontal look · '+(lookReversed()?'Reversed':'Standard'),()=>{setLookReversed(!lookReversed());settings()});
 button(row,'Radio · '+audio.station,()=>{audio.cycle();settings()});
 button(row,'Sound · '+(audio.muted?'Off':'On'),()=>{audio.toggle();settings()});
 button(row,'Controls',showHelp);
 if(!game.missionActive&&!game.sideActive&&!gear.active&&!garage)button(row,'Recover to road',()=>{closeAll();game.act('recover');cam=null;refresh()});
 button(row,'New game',()=>confirmRestart(settings));
 button(row,'Title screen',home);finishPage(row,menu);
}
function quickActions(){
 // These are the same offers and actions currently available on the HUD.
 const choices=['pumpFuel','dockFishing','hotelOffer','marinaOffer','fieldCamera','surrender','hudAutoDrive','ammo','venueRadarMode']
   .map($).filter(el=>el&&!el.hidden&&!el.disabled);
 pauseAction();
 const row=page('Quick actions','',closeAll);
 for(const el of choices){
   const label=el.id==='venueRadarMode'||el.id==='ammo'?el.getAttribute('aria-label'):el.textContent.trim()||el.getAttribute('aria-label');
   button(row,label,()=>{closeAll();el.click()});
 }
 finishPage(row,closeAll);
}
function showHelp(){
 const r=page('Controls','',settings);
 for(const [name,text] of [
   ['Controller · driving','Left stick steers. RT / R2 accelerates. LT / L2 brakes and reverses. B / Circle is the handbrake. Click the left stick for the horn or anchor. D-pad right toggles auto-drive. Move the right stick to look around or click it to recenter.'],
   ['Controller · on foot','Move with the left stick. Hold LB / L1 to sprint, or click the left stick while moving. A / Cross interacts, enters or exits a vehicle. Y / Triangle talks. RT / R2 fires, LT / L2 guards, RB / R1 performs melee combos, B / Circle opens the weapon wheel, D-pad selects and A / Cross equips, X / Square reloads. In a car, RB / R1 fires.'],
   ['Controller · navigation','Menu / Options pauses. View / Create opens the map. In the atlas, move the cursor with the left stick, pan with the right stick, pin with A / Cross, browse Places with X / Square and zoom with the bumpers. In menus, use the D-pad to select, A / Cross to confirm and B / Circle to go back.'],
   ['Controller · shortcuts','D-pad up opens available actions, including fuel and the field camera. D-pad down switches character. D-pad left cycles the car radio. During a cutscene, A / Cross advances the dialogue and Y / Triangle skips a directed scene.'],
   ['Driving','Steer with the arrows. Hold the tall pedal to accelerate or the wide pedal to brake and reverse. The lever is the handbrake.'],
   ['On foot','Stop and use the action button to get out. Move with the stick and hold Run to sprint. Drag the scenery to look around.'],
   ['On-foot actions','Tap a person to aim, or drag the sight onto them. Hold Shoot or F while moving to keep firing. Hold the stick with one thumb and Shoot with the other. Reload with R. Tap Melee (Q) repeatedly for a combo. The same button switches to Stomp at a grounded opponent. Weapon (Z) opens the weapon wheel; tap a weapon to equip it. Keys 1–8 select directly. Hold Guard (G) to block. Surrender (H) appears when an officer approaches on foot. Use Talk (T) beside a resident to hear what they’re doing.'],
   ['Navigation','Tap the minimap, then touch a road or choose Places to mark a destination. Auto-drive follows the route in a road vehicle. Any driving input takes over.'],
   ['Keyboard','WASD or arrows move. On foot, hold C to walk or Shift to sprint. Space sprints or applies the handbrake. E interacts, F shoots on foot or sounds the horn in a car, X fires the sidearm while driving, V switches characters, M opens the map, and Esc goes back.']
 ]){const el=document.createElement('p');el.className='log';const title=document.createElement('b'),sub=document.createElement('small');title.textContent=name;sub.textContent=text;el.append(title,sub);r.append(el)}
 finishPage(r,settings);
}
function sources(){overlay='sub';backPage=showLog;setText('menuTitle','About this build');setText('menuStatus','An unofficial mobile interpretation of GTA VI’s Leonida.');const r=$('menuItems');r.replaceChildren();const notes=document.createElement('p');notes.className='helpText';notes.textContent='Leonida’s regions and characters follow Rockstar’s descriptions. The story follows the charted coast, cities and island chain of Leonida. Elevation and individual buildings are reconstructed. The episode log labels the adapted sequences and original stories.';r.append(notes);
 for(const [label,url] of [['GTA Wiki · Grand Theft Auto VI','https://gta.wiki/w/Grand_Theft_Auto_VI'],['Rockstar Games · Leonida','https://www.rockstargames.com/VI'],['GTA Wiki · An Extended Look','https://gta.wiki/w/Grand_Theft_Auto_VI:_An_Extended_Look'],['PowerPyx · Spare Keys','https://www.powerpyx.com/gta-6-welcome-to-vice-city-walkthrough/'],['PowerPyx · Gone Fishing','https://www.powerpyx.com/gta-6-gone-fishing-walkthrough/'],['PowerPyx · Just a Scratch','https://www.powerpyx.com/gta-6-just-a-scratch-fix-your-car-walkthrough/'],['PowerPyx · Gear Up','https://www.powerpyx.com/gta-6-gear-up-pick-up-another-gun-walkthrough/']]){const a=document.createElement('a');a.textContent=label;a.href=url;a.rel='noopener';a.target='_blank';r.append(a)}
 button(r,'Back',showLog);refresh()}
function storyLead(){
 const lead=game.storyContact;if(!lead){showLog();return}
 const row=page(lead.title,lead.name+' · '+lead.placeName,showLog);
 const brief=document.createElement('p');brief.className='episodeEntry';brief.textContent=lead.brief;
 row.append(brief);
 button(row,'Mark meeting on map',()=>markContact('story'),'strong');
 finishPage(row,showLog);
}
function showLog(){
 const episodes=game.availableEpisodes;
 const row=page('Story',game.completed+' of '+episodes.length+' episodes complete',journal);
 if(game.storyContact&&!gear.active&&!garage)button(row,'Meet '+game.storyContact.name+' · '+game.storyContact.title,storyLead,'strong');
 const preview=title=>button(row,'Watch '+title,()=>playShort(shorts.find(f=>f.title===title),showLog));
 preview('Spare Keys');
 if(game.filmUnlocked)button(row,'Replay Supper Service',()=>openCuttingRoom('picture',true),'strong');
 if(game.storyFinished)button(row,'Closing credits',()=>openCuttingRoom('credits',true));
 const chapters=new Map();
 for(const ep of episodes){
   const name=ep.chapter||'Episodes';
   if(!chapters.has(name))chapters.set(name,[]);
   chapters.get(name).push(ep);
 }
 for(const [chapter,entries] of chapters){
   const known=entries.filter(ep=>ep.completed||ep.title===game.missionTitle||ep.title===game.storyContact?.title);
   const h=document.createElement('h3');h.className='episodeChapter';h.textContent=chapter;row.append(h);
   for(const ep of known){
     const el=document.createElement('p'),state=document.createElement('small');el.className='episodeEntry';
     el.append(ep.title);
     state.textContent=ep.completed?'Completed':game.missionActive?'In progress':'Contact available';
     if(ep.completed&&game.lastStoryResult?.title===ep.title&&game.lastStoryResult.outcome)state.textContent+=' · '+game.lastStoryResult.outcome;
     el.append(state);row.append(el);
     if(ep.title==='Last Light')preview(ep.title);
     if(ep.id==='sugarglass'&&game.sunriseWindow)button(row,'Visit Rosa’s window in Ambrosia',()=>{
       const site=game.sunriseWindow;
       choosePin(site.road,{...site,id:'rosa-window',walkUp:true});
       closeAll();info('Rosa’s sunrise window · Ambrosia');
     });
   }
   const locked=entries.length-known.length;
   if(locked){
     const el=document.createElement('p');el.className='episodeEntry';el.textContent=locked+(locked===1?' undiscovered episode':' undiscovered episodes');row.append(el);
   }
 }
 button(row,'About this build',sources);finishPage(row,journal);
}
function confirmRestart(back){
 const row=page('Start a new game?','',back);
 const message=document.createElement('p');message.className='episodeEntry';
 message.textContent=freePlaySlot?'Start Free play again with a fresh loadout, vehicle and wallet?':'Start the campaign again at Ocean Beach? This erases your campaign missions, money and inventory.';
 row.append(message);
 const cancel=button(row,'Keep playing',back,'strong');cancel.focus();
 button(row,'Start over',restart);
 refresh();
}
function restart(){
 if(restarting)return;
 let storage;
 try{storage=window.localStorage;void storage.length}catch{setText('menuStatus','Saved games are unavailable in this browser.');return}
 try{clearWorldProgress(storage)}catch{setText('menuStatus','The browser could not reset this save.');return}
 restarting=true;active=false;cuttingRoom.stop();enteringRoom=null;doorApproach=null;
 clearInput();audio.stopVoice();detachIndoor(false);game.destroy(true);
 location.replace(freePlaySlot?'./?mode=free':'./?play=story');
}
function discardOldSession(){
 if(restarting||readResetStamp()===openedStamp)return;
 restarting=true;active=false;cuttingRoom.stop();enteringRoom=null;audio.stopVoice();detachIndoor(false);game?.destroy(true);
 location.replace('./');
}
window.addEventListener('storage',event=>{if(event.key===resetStampKey())discardOldSession()});
window.addEventListener('pageshow',event=>{if(event.persisted)discardOldSession()});

function titleScreen(){
 overlay='';backPage=null;visible('home',true);
 visible('newGame',game.canContinue);
 setText('storyText',game.canContinue?'Continue campaign':'Start campaign');refresh();
}
function home(){
 game.save?.();
 if(freePlaySlot){location.assign('./');return}
 clearInput();active=false;overlay='';journalMarker=null;clearWaypoint();visible('home',true);
 titleScreen();
}
function start(){
 if(!game)return;audio.unlock();active=true;overlay='';clearWaypoint();cam=null;orbit=orbitPitch=0;routeAt=0;clearInput();
 game.start(freePlaySlot?'free':'story');
 selectInventory();
 // Older saves could lock a forecast from the old menu. Natural fronts now resume in place.
 if(game.weather.mode!=='auto')game.setWeather('auto');
 yaw=game.player.a;visible('home',false);localNotice='';refresh();
}
async function resumeBuilding(){
 if(game.vehicle)return false;
 let record=game.interior;
 if(!record){
   try{const old=JSON.parse(progressStorage.getItem(progressKeys.publicRoom)||'null'),v=world.venues?.find(v=>v.id===old?.id);
     if(v&&dist(game.player,v.legacyDoor||v.door)<5)record=old;
   }catch{}
 }
 if(!record)return false;
 const kind=world.venues?.find(v=>v.id===record.id)||(['hotel','marina','club','apartment'].includes(record.id)?record.id:null);
 if(!kind){game.leaveInterior(game.player);return false}
 await goInside(kind,record.objective??storyMeeting(kind),record);return true;
}
$('newGame').onclick=()=>confirmRestart(titleScreen);
async function enterGame(){
 if(active)return;
 start();await resumeBuilding();applySharedDestination();
}
$('story').onclick=enterGame;
$('freePlay').onclick=()=>location.assign('./?mode=free');
$('hotelOffer').onclick=trackHotel;
$('marinaOffer').onclick=trackMarina;$('dockFishing').onclick=joinFishing;
function goBack(){
 if(overlay==='cutting'){cuttingRoom.back();return}
 if(overlay==='weapon'){closeWeaponWheel();return}
 if(overlay==='sub'&&backPage){backPage();return}
 if(!active){titleScreen();return}
 if(overlay==='floorplan'||overlay==='arcade'){indoorHUD?.closePanel();return}
 if(overlay==='atlas'){closeMap();return}
 if(overlay==='directory'){document.querySelector('.directoryClose').click();return}
 if(overlay==='journal'){$('watchBack').click();return}
 if(overlay==='photo'){$('photoClose').click();return}
 if(overlay){
   if(game.status==='failed')game.act('retry');
   closeAll();if(game.interior&&!indoorHUD)void resumeBuilding();
 }else if(game.storyRadio)useRadio('close');
 else if(game.status==='scene')skipScene();
 else openMenu();
}
window.addEventListener('keydown',e=>{if(!active&&overlay&&e.key==='Escape'){titleScreen();return}if(!active||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();keys.add(k);if(e.repeat)return;
 if(activityView){activityView.key(e,k);return}
 if(shortPlayer){if(k==='escape')goBack();else shortPlayer.key(k);return}
 if(overlay==='cutting'){cuttingRoom.key(e,k);return}
 if(overlay==='sub'&&k===' '&&$('menu').dataset.page==='stove'){$('menu').querySelector('[data-cook]')?.click();return}
 if(game.swimClub.active&&!overlay){
   if(k==='escape')goBack();
   if(k==='e')interact();
   return;
 }
 if(game.sports.active&&!overlay){
   if(k==='escape')goBack();else sportControls.key(k,true);
   return;
 }
 if((game.airline.active||game.transit.active)&&!overlay){
   if(k==='escape')goBack();
   if(k==='v')$('rideView').click();
   if(k===' '||k==='e')$('rideSkip').click();
   return;
 }
 if(game.storyRadio){
   if(k==='arrowleft'||k==='a')useRadio('down');
   if(k==='arrowright'||k==='d')useRadio('up');
   if(k==='escape')useRadio('close');
   if((k==='e'||k==='enter')&&e.target.tagName!=='BUTTON')useRadio('send');
   return;
 }
 if(k==='escape'){goBack();return}if(k==='m'){if(overlay==='floorplan')indoorHUD?.closePanel();else if(overlay==='atlas')closeMap();else if(!overlay||overlay==='menu')openMap();return}
 if(overlay==='weapon'){
   if(/^[1-8]$/.test(k)&&gear.owned[Number(k)-1])equipWeapon(gear.owned[Number(k)-1]);
   else if(k==='z'||k==='escape')closeWeaponWheel();
   return;
 }
 if(overlay)return;
 if(!fallback&&game.status==='play'&&game.vehicle&&k==='c'){info(changeDrivingView(),1.6);return}
 if(game.autoDriving&&['a','d','s','w','arrowleft','arrowright','arrowup','arrowdown',' '].includes(k)){game.stopAutoDrive('Manual driving');localNoticeUntil=0;routeAt=0;refresh()}
 if(game.status==='scene'){
   if(game.scene?.neighbor&&neighborUI.key(e,k))return;
   if(k===' '||k==='enter'||k==='e'){e.preventDefault();advance()}
   return;
 }
 if(game.status==='play'){if(k==='t')converse();if(k==='h')surrender();if(k==='e')interact();if(k==='f')auxiliary();if(k==='q')combatAction('melee');if(k==='z')changeWeapon();if(/^[1-8]$/.test(k)&&gear.owned[Number(k)-1])changeWeapon(gear.owned[Number(k)-1]);if(k==='g')game.guard(true);if(k==='v')switchCharacter();if(k==='x'&&game.vehicle)combatAction('fire');if(k==='r'){if(game.vehicle){audio.cycle();info(audio.station)}else combatAction('reload')}}});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(activityView){activityView.key(e,k,false);return}keys.delete(k);if(game?.sports.active&&!overlay)sportControls.key(k,false);if(k==='g')game?.guard(false)});
document.querySelector('#scene').addEventListener('click',e=>{if(e.target.id==='scene'&&!game.scene?.direction)advance()});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return;
 if(active){
   audio.pauseWeather?.();audio.stopVoice();
   if(overlay==='photo')watch.journal(watch.nearest?.id);
   shortPlayer?.hold();
   if(overlay==='cutting')cuttingRoom.hold();
   game.save?.();if(game.status==='play'&&overlay!=='cutting')openMenu();clearInput();
 }
 controller.reset();
});
window.addEventListener('pagehide',()=>{shortPlayer?.hold();if(active)game.save?.();controller.reset()});
window.addEventListener('blur',()=>{inputBlurred=true;clearInput();controller.reset()});
window.addEventListener('focus',()=>{inputBlurred=false});
hud.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
function sample(){
 const down=(id,...codes)=>held.has(id)||codes.some(k=>keys.has(k));const s=Number(down('right','d','arrowright'))-Number(down('left','a','arrowleft')),f=Number(down('gas','w','arrowup')),b=Number(down('brake','s','arrowdown')),run=down('run',' ','shift');
 const pad=controllerFrame,sprint=run||!!pad&&(controllerSprint||pad.held('lb'));
 return {steer:clamp(s+(pad?.moveX||0),-1,1),throttle:Math.max(f,pad?.throttle||0),brake:Math.max(b,pad?.brake||0),
   handbrake:down('hand',' ')||!!pad?.held('east'),moveX:clamp(s+joyX+(pad?.moveX||0),-1,1),moveY:clamp(f-b+joyY+(pad?.moveY||0),-1,1),
   viewAngle:yaw+orbit,pitch:orbitPitch,sprint,run:sprint,stroll:keys.has('c')};
}
function pollController(now,dt){
 controllerFrame=null;
 if(document.hidden||inputBlurred)return;
 const screen=overlay||(game.storyRadio?'radio':!active?'home':game.status==='scene'?'scene':'');
 if(controllerMode&&!screen&&controllerScreen)controller.blockHeld();
 controllerScreen=screen;
 const pad=controller.poll(now);
 if(!pad.connected||pad.lostActive){
   if(controllerMode){
     usePointerOrKeyboard();
     if(active&&!overlay&&game.status==='play'&&!game.storyRadio)openMenu();
   }
   return;
 }
 if(pad.active&&(!controllerMode||controllerType!==pad.type)){
   controllerMode=true;controllerType=pad.type;
   document.documentElement.classList.add('using-gamepad');
   const ps=pad.type==='playstation';
   for(const [id,key] of [['action',ps?'×':'A'],['talk',ps?'△':'Y'],['next',ps?'×':'A'],['skipScene',ps?'△':'Y']]){
     $(id).dataset.padKey=key;
   }
   if(overlay==='atlas')mapPaint();
   refresh();
 }
 if(!controllerMode)return;
 if(activityView){activityView.controller(pad,dt);return}
 if(screen==='weapon'){weaponWheel.controller(pad);return}
 if(controllerUI.update(pad,dt,screen)||screen||!active||game.status!=='play')return;
 if(pad.pressed('menu')){openMenu();return}
 if(game.sports.active){controllerFrame=pad;sportControls.controller(pad);return}
 if(game.swimClub.active){
   if(pad.pressed('south'))interact();
   else{
     if(Math.hypot(pad.moveX,pad.moveY)<.07)controllerSprint=false;
     else if(pad.pressed('ls'))controllerSprint=true;
     controllerFrame=pad;
   }
   return;
 }
 if(game.airline.active||game.transit.active){
   if(pad.pressed('south'))$('rideSkip').click();
   if(pad.pressed('north'))$('rideView').click();
   return;
 }
 if(pad.pressed('view')){openMap();return}
 if(pad.pressed('up')){quickActions();return}
 if(pad.pressed('down')){switchCharacter();return}
 if(pad.pressed('south')){if(!$('action').hidden)interact();return}
 if(pad.pressed('north')){if(!$('talk').hidden)converse();return}
 if(pad.pressed('right')&&!$('hudAutoDrive').hidden){toggleAutoDrive();return}
 const vehicle=!!game.vehicle;
 if(pad.pressed('left')&&vehicle){audio.cycle();info(audio.station)}
 if(pad.pressed('ls')&&vehicle)auxiliary();
 if(vehicle||Math.hypot(pad.moveX,pad.moveY)<.07)controllerSprint=false;
 else if(pad.pressed('ls'))controllerSprint=!controllerSprint;
 if(pad.pressed('rs')){yaw=game.player.a;orbit=orbitPitch=0;orbitGrace=2.6;cam=null}
 if(pad.lookX||pad.lookY){
   combatFocus=meleePartner=null;
   orbit+=horizontalLook(pad.lookX,dt*2.65);orbitPitch=clamp(orbitPitch+verticalLook(pad.lookY,dt*1.65),-lookLimit,lookLimit);orbitGrace=2.6;
 }
 const guarding=!vehicle&&pad.held('lt');
 if(guarding!==controllerGuard){controllerGuard=guarding;game.guard(guarding||held.has('guard')||keys.has('g'))}
 if(!vehicle&&pad.pressed('west'))combatAction('reload');
 if(!vehicle&&pad.pressed('east'))changeWeapon();
 if(pad.pressed('rb'))combatAction(vehicle?'fire':'melee');
 if(!vehicle&&pad.pressed('rt'))combatAction('fire');
 controllerFrame=pad;
}
function refresh(){
 if(!game)return;const scenic=active&&!overlay&&game.status==='scene',play=active&&!overlay&&game.status==='play';
 visible('scene',scenic);visible('hud',play);visible('menu',!!overlay&&!['atlas','floorplan','arcade','photo','journal','directory','weapon','cutting','keeper'].includes(overlay));visible('cityDirectory',overlay==='directory');visible('watchJournal',overlay==='journal');visible('viewfinder',overlay==='photo');visible('atlas',overlay==='atlas');
 drawMeet(game,yaw+orbit);
 visible('sportHud',play&&game.sports.active);
 if(play&&game.sports.active){
   visible('hud',false);visible('episodeResult',false);visible('rideHud',false);
   sportControls.draw();return;
 }
 const journey=game.airline.journey||game.transit.journey;
 visible('rideHud',play&&!!journey);
 if(play&&journey){
   visible('hud',false);visible('episodeResult',false);
   setText('rideAnnouncement',game.transit.active?announcement(journey)?.text||'':indoorHUD?.call?.cue.caption||game.airline.announcement?.cue.caption||'');
   if(game.airline.active){updateFlight(journey,flightView,setText,$('rideBar'));return}
   setText('rideSkip','Skip ride');
   const views=journey.unit.kind==='ferry'?ferryViews:rideViews;
   setText('rideView',views[(rideView+1)%views.length]);
   updateRide(journey,setText,$('rideBar'));return;
 }
 const radio=active&&!overlay&&game.status==='play'&&game.storyRadio;
 visible('fieldRadio',!!radio);
 if(radio){
   visible('hud',false);setText('radioTitle',radio.name||'Relay radio');setText('radioFrequency',Number(radio.frequency).toFixed(1));
   setText('radioInstruction','Tune to '+Number(radio.target).toFixed(1)+' MHz and transmit.');
   setText('radioFeedback',radio.message||(radio.locked?'Signal locked':'Searching for carrier'));
   $('radioCarrier').classList.toggle('locked',!!radio.locked);
   if(!radioVisible){radioVisible=true;clearInput();$('tuneUp').focus()}
   return;
 }
 if(radioVisible){radioVisible=false;clearInput()}
 if(!active||!gear)return;
 visible('episodeResult',play&&clock<resultUntil);
 neighborUI.refresh(scenic&&game.scene?.neighbor?game.scene:null);
 if(scenic){
   const sc=game.scene,directed=!!sc.direction;
   $('scene').classList.toggle('campaign-film',directed);
   visible('skipScene',directed||sc.neighbor);setText('skipScene',sc.neighbor?sc.call?'Hang up':'Leave':'Skip scene');
   setText('sceneTitle',directed||sc.neighbor?sc.title:sc.title+'  /  '+sc.index+' OF '+sc.count);
   setText('speaker',displayName(sc.speaker));setText('line',sc.text);setText('next',sc.neighbor||sc.index===sc.count?'Continue':'Next');return;
 }
 if(overlay==='photo')watch?.updateControls();
 if(overlay||!play)return;
 if(game.swimClub.active){
   hud.classList.add('onfoot');hud.classList.remove('boarding','street-event');
   visible('action',true);visible('footActions',false);visible('driveShoot',false);
   setText('action',game.swimClub.label);setText('run','Sprint');setText('toast','');
   setText('keyboard',controllerMode?'Left stick  Swim    LB / L1  Sprint    Menu  Pause':'WASD Swim   Shift Sprint   E Swim options');
   return;
 }
 const cue=game.storyCue;
 visible('cueBoard',!!cue);
 if(cue){
   setText('cueWanted','Cue '+cue.index+' / '+cue.count+' · Wait for '+cue.wanted);
   setText('cueCard',cue.card);$('cueBoard').classList.toggle('onCue',cue.card===cue.wanted);
 }
 const p=game.player,foot=!game.vehicle,water=game.swim;
 setText('run',water?'Sprint':'Run');
 if(hud.classList.contains('onfoot')!==foot)routeAt=0;
 hud.classList.toggle('onfoot',foot);
 const detail=game.remainingTime?' · '+Math.floor(game.remainingTime/60)+':'+String(game.remainingTime%60).padStart(2,'0'):game.cargo!==null?' · Cargo '+game.cargo+'%':'';
 setText('missionTitle',game.valetActive?'LATE CHECKOUT':game.marinaActive?'LOW TIDE':game.fishingActive?'GONE FISHING  '+game.progress:game.missionActive||game.fieldJobs.active?game.missionTitle.toUpperCase()+' '+game.progress+detail:gear.active?'GEAR UP':garage?'JUST A SCRATCH':game.missionTitle.toUpperCase()+' '+game.progress+detail);
 const custom=meetingGoal()||venueDoorGoal()||pin||hikeGoal()||photoGoal()||calMeeting()||gear.target||garage&&garagePlace;let message=game.objective;
 const free=inFreePlay(),following=free&&!hike&&!cityFocus&&watch?.tracked&&!pin;
 const nearOffice=world.keyLento&&dist(game.player,world.keyLento.office)<250;
 if(free&&nearOffice)message=game.marinaCompletions?'The marina launch is available at the pier.':'Nora is hiring at the Key Lento marina office.';
 const nearHotel=world.oceanHotel&&dist(game.player,world.oceanHotel.door)<128;
 if(free&&!pin&&game.keeper.local&&!game.vehicle&&!game.transit.active){
   const book=game.keeper;
   message=book.complete?'Choose either mainland stop for a free return.':book.count===3?'Take the bearings back to Pearl by the cottage.':
     book.met||book.count?'Climb to the telescope · '+book.count+'/3 bearings':'Follow the lamps and meet Pearl beside the cottage.';
 }
 if(free&&nearHotel&&!pin&&!fishingTracked)message=game.valetCompletions?'Palm Court Hotel · Visit the front desk for another fare.':'Inez is looking for a valet at Palm Court Hotel.';
 visible('hotelOffer',free&&!following&&nearHotel&&!fishingTracked&&!pin&&!game.valetAtHotel&&!game.valetCompletions);
 visible('marinaOffer',free&&!following&&nearOffice&&!fishingTracked&&!pin&&!game.marinaCompletions&&!game.marinaAtOffice);
 visible('dockFishing',free&&!following&&!!game.canStartFishing);
 if(garage)message=game.protagonist!=='Jason'?'Switch to Ellis under Journal → Player.':garageEligible()?'Stop at Joey’s garage and choose a finish.':'Drive a car to Coastal Auto Care in Key Lento.';
 if(gear.active)message=gear.objective;
 if(game.courier.active){setText('missionTitle',game.courier.title.toUpperCase());message=game.heat?'Lose the wanted level before meeting the contact.':game.courier.objective}
 if(pin&&!game.missionActive&&!game.sideActive&&!garage&&!gear.active)message=pin.name;
 if(calMeeting()){
   message=game.vehicle?'Park at Key Lento Boat Yard and meet Cal at the office or Slip 1.':'Meet Cal at the marina office or Slip 1. Choose Gone Fishing to cast off.';
   setText('missionTitle','GONE FISHING');
 }
 if(game.autoDriving)setText('missionTitle','AUTO-DRIVE');
 else if(pin&&!calMeeting()&&!game.missionActive&&!game.sideActive&&!garage&&!gear.active)setText('missionTitle','WAYPOINT');
 visible('hudAutoDrive',!!(roadDestination()||game.autoDriving)&&(game.canAutoDrive||game.autoDriving));
 if(pin?.place?.swim&&!game.vehicle&&path.length&&dist(path.at(-1),pin.place)<1){
   setText('missionTitle',pin.name.toUpperCase());
   message='Follow the beach path to the start flags.';
 }
 setText('hudAutoDrive',game.autoDriving?'Stop auto-drive':'Auto-drive');
 $('hudAutoDrive').classList.toggle('engaged',game.autoDriving);
 if(following){setText('missionTitle','STORM WATCH · '+watch.count+'/3');message=watch.tracked.hint}
 const venueHere=!game.interior&&localVenue();
 if(free&&venueHere&&!pin&&!following){
   const d=Math.round(dist(game.player,venueHere.door));
   message=(game.vehicle?'Park and exit to enter. ':d<4?'Entrance · ':'Walk to the entrance · '+d+' m. ')+venueHere.name;
   setText('missionTitle',venueNames[venueHere.type].toUpperCase());
 }
 if(hikeGoal()){
   setText('missionTitle',hike.name.toUpperCase());
   const pos=game.hiking.near();
   message=game.vehicle?'Park and continue on foot.':pos?.trail===hike?
     (game.hiking.guide?'Guide · ':'')+(descending?'To road':'To lookout')+' · '+Math.round(pos.y)+' m elevation · '+game.hiking.record(hike).notes+'/3 notes':
     'Follow the marked path to the '+(descending?'road.':'lookout.');
 }
 visible('fieldCamera',!!watch?.canShoot&&!fallback);
 if(watch?.canShoot){
   const name=watch.nearest.trail?'Lookout camera':'Storm Watch camera';
   if($('fieldCamera').title!==name){$('fieldCamera').title=name;$('fieldCamera').setAttribute('aria-label','Open '+name)}
 }
 if(journalMarker){
   setText('missionTitle',journalMarker.name.toUpperCase());
   message=nearJournalMarker()?journalMarker.label:game.vehicle?'Follow the route to '+journalMarker.road.name+'.':'Meet the contact at the marker.';
 }
 if(game.interior&&indoorHUD){setText('missionTitle',game.interior.name);message=indoorHUD.description}

 const event=game.encounters,localEvent=event.visible&&(event.live||event.nearby&&!custom);
 const playing=event.live&&event.visible&&!game.vehicle;
 hud.classList.toggle('street-event',playing);
 if(localEvent){
   visible('hotelOffer',false);visible('marinaOffer',false);visible('dockFishing',false);
   const d=event.current,hint=event.task();
   if(hint){
     setText('missionTitle',d.spec.title.toUpperCase());
     message=d.note&&d.noteTo>d.run?d.note:hint.text;
     if(game.vehicle)message='Park and walk over to '+d.spec.name+'.';
     if(!game.vehicle&&dist(hint.target,game.player)>2.5)message+='  ·  '+Math.round(dist(hint.target,game.player))+' m';
   }
 }
 setText('objective',cue?'Press the action button when the requested card appears.':message);setText('region',game.streetName||game.district);setText('cash','$'+Math.round(game.cash).toLocaleString());setText('leadName',displayName(game.protagonist));$('protag').disabled=!game.canSwitchCharacter;$('protag').setAttribute('aria-label','Switch to '+displayName(game.otherProtagonist));
 updateWanted(game);$('health').style.width=clamp(game.health,0,100)+'%';
 setText('speed',Math.round(game.speedKmh*.621371));setText('carname',game.vehicleLabel+(game.fuel!==null?' · '+game.fuel+'% fuel':''));
 const room=!game.interior&&visiting(),pump=!game.interior&&pumpSite();visible('pumpFuel',!!pump);if(pump)setText('pumpFuel',game.fuel<100?'Fill tank · $'+game.city.price('fuel',pump):'Tank full');$('pumpFuel').disabled=game.fuel===100;const action=game.interior?(indoorHUD?.action||''):fieldJobAction()||(game.courier.active&&game.actionLabel===game.courier.label?game.courier.label:'')||(nearJournalMarker()?journalMarker.label:'')||(game.canMeetStory&&!gear.active&&!garage?'Meet '+game.storyContact.name:'')||(garageEligible()?'Talk to Joey':room?(typeof room[0]==='object'?'Enter '+venueNames[room[0].type].toLowerCase():room[0]==='hotel'?'Enter hotel lobby':room[0]==='marina'?'Enter marina office':room[0]==='club'?'Enter club':apartmentLocked()?'Check apartment door':'Enter apartment'):game.actionLabel||(game.nearbyPerson()?'Talk':''));setText('action',action||'Interact');visible('action',!!action&&!game.boarding&&!game.surrendering&&!game.recoveringFromImpact);
 if(!nearJournalMarker()&&event.label&&event.label===game.actionLabel){
   setText('action',event.label);visible('action',true);
 }else if(playing&&action==='Talk')visible('action',false);
 const alternate=indoorHUD?.alternate,dispatcher=!game.interior&&atDispatch(),resident=!playing&&!game.interior&&game.nearbyPerson();visible('talk',!!alternate||!!dispatcher||!!resident&&!!action&&action!=='Talk'&&!game.surrendering);if(alternate)setText('talk',alternate);else if(dispatcher)setText('talk','Dispatch');else if(resident)setText('talk','Talk · '+resident.name.split(' ')[0]);
 const moor=['boat','seaplane'].includes(game.vehicle?.style),aux=moor?'anchor':'horn';
 visible('aux',!foot&&!game.boarding);
 if($('aux').dataset.name!==aux){icon('aux',aux);$('aux').dataset.name=aux;$('aux').setAttribute('aria-label',moor?'Anchor':'Sound horn')}
 visible('surrender',game.canSurrender&&!game.surrendering);
 visible('driveShoot',!!game.vehicle&&game.canShoot);visible('footActions',game.canFight&&!game.surrendering);visible('cycleWeapon',gear.owned.length>1);$('reload').disabled=!gear.canReload;
 hud.classList.toggle('boarding',game.boarding);
 setText('keyboard',water?controllerMode?'Left stick  Move    LB / L1  Sprint    Release stick  Float':
   'WASD '+(water.afloat>.53?'Swim':'Wade')+'   C Slow   Shift Sprint   '+(action?'E '+action+'   ':'')+'V Switch   M Map':controllerMode?(controllerType==='playstation'?'Create / Share  Map     Options  Pause     ↑  Quick actions':'View  Map     Menu  Pause     ↑  Quick actions'):
   playing?'WASD Move   E '+(event.label||'Interact')+'   Shift Run   Esc Pause':foot?'WASD Move   C Walk   E Interact   Q Melee   Z Weapon   G Guard   F Shoot   R Reload'+(game.canSurrender?'   H Surrender':''):'WASD Drive   E Interact   F Horn   X Shoot   V Switch   M Map');
 setText('airCaption',indoorHUD?.call?.cue.caption||game.airline.announcement?.cue.caption||'');
 setText('toast',performance.now()<localNoticeUntil?localNotice:game.toast||'');
 const target=playing?null:custom||game.target;if(routeAt<=clock){path=travelPath(target);routeAt=clock+(foot&&hike&&target===hikeGoal() ? .14 : .55)}
 setText('navStep',cue?'':game.interior?.legacy?indoorHUD?.guide||'':game.autoDriving&&game.autoDriveStatus?game.autoDriveStatus:target?navigation():'');
 $('ammo').disabled=!game.canFight||gear.owned.length<2;setText('ammo',water?'':foot||game.time-lastFire<2?gear.ammo:'');maps.drawMini(game,path,custom||null);
}
let atEyeLevel=false;
function camera(dt,scene){
 if(game.airline.active)return flightCamera(game.airline.journey,flightView,innerWidth/innerHeight);
 if(game.transit.active)return rideCamera(game.transit.journey,rideView,motionPreference.matches,innerWidth/innerHeight);
 const p=game.player,v=Math.abs(p.speed),isCar=!!game.vehicle;
 const plane=game.vehicle?.style==='seaplane',land=world.heightAt&&!plane&&game.vehicle?.style!=='boat';
 const floor=(x,z)=>land?world.heightAt(x,z):plane?Math.max(0,game.vehicle.y||0):0;
 const alt=floor(p.x,p.z);
 const water=!scene&&!isCar&&game.swim,wet=water&&swimView(water);
 if(scene&&game.marinaActive&&game.vehicle?.style==='boat'){
   const speaker=game.people.find(q=>q.lead===game.scene.speaker);
   if(speaker){
     const other=game.people.find(q=>q.lead&&q.lead!==speaker.lead);
     const x=speaker.x*.82+(other?.x??speaker.x)*.18,z=speaker.z*.82+(other?.z??speaker.z)*.18;
     const y=(speaker.seatFloor||0)+(speaker.y||0)+(['drive','ride'].includes(speaker.pose)?1.19:1.49);
     const a=p.a+(speaker.pose==='drive'?-1:1)*1.15;
     cam={x:x+Math.sin(a)*3.15,y:y+.65,z:z-Math.cos(a)*3.15,tx:x,ty:y,tz:z,fov:54};
     return cam;
   }
 }
 const damp=1-Math.exp(-dt*5);
 if(!cam&&!game.interior)yaw=p.a;
 // On foot the stick follows the view. Feeding the walking heading back into
 // the camera turns it again when the player lets go of the stick.
 const followSwim=game.swimClub.current?.assist;
 if(isCar||game.hiking.guide||followSwim)yaw+=dir(yaw,p.a)*damp;
 // Keep the inspection angle while parked. Ease back into chase view as the car pulls away.
 if(orbitGrace>0)orbitGrace-=dt;else if((isCar||game.hiking.guide||followSwim)&&!drag&&v>.6){
   const moving=clamp((v-.6)/2,0,1);
   orbit-=dir(0,orbit)*(1-Math.exp(-dt*2.6*moving));orbitPitch*=Math.exp(-dt*2*moving);
 }
 if(!scene&&(camMode===1||camMode===3)&&(plane||game.vehicle?.style==='boat')){
   cam=helmCamera(game.vehicle,{time:clock,reducedMotion:motionPreference.matches},orbit,innerWidth/innerHeight);
   return aimWithPitch(cam,orbitPitch);
 }
 if(!scene&&camMode===3&&isCar){
   cam=driverCamera(game.vehicle,world,{reducedMotion:motionPreference.matches},orbit,innerWidth/innerHeight);
   return aimWithPitch(cam,orbitPitch);
 }
 if(cam?.driverView||cam?.helm)cam=null;
 let a=yaw+orbit,back=isCar?(camMode===2?12:7.7)+Math.min(v*.07,2.7):5.1,height=isCar?(camMode===2?7.4:3.3):2.5,lead=isCar?4.2:1.1,ty=isCar?1.0:1.2;
 if(scene){const i=game.scene?.index||1;a=p.a+(i%2?-.97:2.32)+Math.sin(sceneClock*.25)*.15;back=(isCar?6.6:3.6)+Math.min(1.4,sceneClock*.08);height=i%2?2.2:1.65;lead=0;ty=isCar?.9:1.1}
 else if(camMode===1&&isCar){back=-1.26;lead=13;height=1.42;ty=1.15;a=p.a+orbit}
 if(!scene&&camMode!==1&&glassTruck(game.vehicle)){
   // Sightline over the 3.26 m rack, even when the short boom is used.
   height+=camMode===2?1.25:2.35;back+=1.1;lead+=2.4;ty+=.5;
 }
 if(plane&&!scene&&camMode!==1){back+=6;height+=3;lead+=5}
 if(wet){back=wet.back;lead=wet.lead}
 const forward={x:Math.sin(a),z:-Math.cos(a)},side={x:Math.cos(a),z:Math.sin(a)};
 // Frame both fighters when a strike starts. Looking around releases the view.
 const paired=!scene&&!isCar&&!drag&&meleePartner&&game.time<framePartnerUntil&&
   dist(p,meleePartner)<3.5&&!motionPreference.matches;
 meleeFraming+=((paired?1:0)-meleeFraming)*(1-Math.exp(-dt*(paired?6:4)));
 if(meleeFraming<.005&&!paired){meleeFraming=0;meleePartner=null}
 const shoulder=wet?wet.shoulder:!isCar&&!scene ? .75+meleeFraming*1.85 : 0;
 back-=meleeFraming*1.75;height-=meleeFraming*.30;
 let tx=p.x+forward.x*lead+side.x*shoulder*.45,tz=p.z+forward.z*lead+side.z*shoulder*.45;
 if(meleePartner&&meleeFraming){
   tx+=((meleePartner.x+p.x)*.5-tx)*meleeFraming;
   tz+=((meleePartner.z+p.z)*.5-tz)*meleeFraming;
   ty-=meleeFraming*(groundedActor(meleePartner) ? .35 : .12);
 }
 let bx=p.x-forward.x*back+side.x*shoulder,bz=p.z-forward.z*back+side.z*shoulder,cy=height;
 const fov=scene?53:(innerHeight>innerWidth?77:66)+Math.min(7,v*.16)-meleeFraming*5-(wet?.zoom||0);
 // A long camera boom can reach the shore while the player is
 // several storeys up. Keep the camera tied to the active stair plane.
 const key=world.lantern;
 const cameraFloor=wet?(x,z)=>world.ground(x,z)==='water'?water.sea:floor(x,z):
   land&&!isCar&&key&&Math.abs(p.x-key.x)<14&&Math.abs(p.z-key.z)<14?
   (x,z)=>key.cameraFloor(p,alt,x,z):floor;
 const wanted={x:bx,y:wet?wet.height:cy+cameraFloor(bx,bz),z:bz,tx,
   ty:wet?wet.focus:ty+cameraFloor(tx,tz),tz,fov};
 if(land&&!isCar&&!wet&&!scene&&!game.interior&&!meleeFraming)shoreFrame(world,p,alt,wanted);
 if(!cam||dist({x:cam.x,z:cam.z},p)>36)cam=wanted;else{const k=camMode===1&&!scene?1:1-Math.exp(-dt*(scene?4:12));for(const key of Object.keys(wanted))cam[key]+=(wanted[key]-cam[key])*k}
 if(land)cam.y=Math.max(cam.y,cameraFloor(cam.x,cam.z)+.35);
 if(back>0&&clipCamera){
   clipCamera(p,wet?wet.focus:ty+alt,cam);
   world.clipRoomCamera?.(p,wet?wet.focus:ty+(p.worldY??alt),cam);
 }
 const view=!scene&&!isCar?walkView(p,wet?wet.head-1.608:p.worldY??alt,cam,a,atEyeLevel):cam;
 atEyeLevel=!!view.walkEye;
 return aimWithPitch(view,scene?0:orbitPitch)
}
let lastSightCheck=-1,sighted=null;
function updateSight(camera){
 const reticle=$('sight'),readout=$('damageReadout');
 if(!game.canShoot||overlay||!camera){
   reticle.hidden=readout.hidden=true;sighted=combatFocus=combatView=null;lastSightCheck=-1;return;
 }
 const aspect=innerWidth/innerHeight,project=projectStreetView(camera,aspect,world.heightAt);
 combatView={project,aspect,camera, cameraPitch:Math.atan2(camera.ty-camera.y,Math.hypot(camera.tx-camera.x,camera.tz-camera.z))};
 if(game.vehicle&&!combatFocus&&game.time-lastFire>1.2){reticle.hidden=readout.hidden=true;sighted=null;return}
 if(clock-lastSightCheck>.085||lastSightCheck<0){
   const view=currentAim();
   sighted=gear.aim(view);
   if(!game.vehicle)setText('punch',gear.meleeLabel(view));
   lastSightCheck=clock;
 }
 if(!game.vehicle&&gear.equipped==='launcher'){
   reticle.hidden=false;reticle.style.left=reticle.style.top='50%';
   reticle.classList.remove('acquired','hit');readout.hidden=true;return;
 }
 const impact=game.lastImpact;
 const target=sighted||(impact?.actor);
 const pt=target&&project(target,bodyHeight(target,1.15,.33));
 const onScreen=pt&&pt.x>0&&pt.x<1&&pt.y>0&&pt.y<1;
 reticle.hidden=false;
 reticle.style.left=(onScreen?pt.x*100:50)+'%';reticle.style.top=(onScreen?pt.y*100:50)+'%';
 reticle.classList.toggle('acquired',!!onScreen);
 reticle.classList.toggle('hit',!!impact&&game.time-impact.time<.24);
 readout.hidden=true;
 if(!impact)return;
 const at=project(impact.actor,bodyHeight(impact.actor,1.84,.44));
 if(!at||at.x<0||at.x>1||at.y<0||at.y>1)return;
 readout.hidden=false;
 readout.style.left=clamp(at.x*innerWidth,60,innerWidth-60)+'px';
 readout.style.top=clamp(at.y*innerHeight-11,30,innerHeight-25)+'px';
 setText('impactLabel',impact.health===0?'Down':Math.ceil(impact.health)+' HP');
 $('targetHealth').style.width=clamp(impact.health,0,100)+'%';
}
function drawFrame(now){
 const frameSeconds=tLast?Math.max(0,(now-tLast)/1000):1/60;
 const dt=Math.min(.145,frameSeconds);tLast=now;clock+=dt;
 if(game&&!restarting)pollController(now,dt);
 if(game&&active&&!document.hidden&&(overlay==='cutting'||shortPlayer||overlay==='sub'&&$('menu').dataset.page==='stove')){
   if(overlay==='cutting')cuttingRoom.tick(frameSeconds);
   audio.update({status:'pause',player:{speed:0}},0);
   nextFrame(drawFrame);return;
 }
 if(game&&active&&!document.hidden){
  const input=game.storyRadio?{moveX:0,moveY:0,throttle:0}:sample();if((overlay==='photo'||activityView?.live)&&game.status==='play'){game.update(dt,{handbrake:true});if(game.status!=='play')closeAll()}
  if(!overlay&&game.status==='play'){
    const before={x:game.player.x,z:game.player.z};
    if(game.sports.active){
      game.update(dt,sportControls.input(keys,controllerFrame));sportControls.draw();
    }else if(game.swimClub.active){
      game.update(dt,input);drawMeet(game,yaw+orbit);
    }else if(game.airline.active||game.transit.active)game.update(dt,{});
    else if(indoorHUD){indoorHUD.update(dt,input);game.update(dt,{})}
    else if(!enteringRoom){game.update(dt,steerToDoor(input,dt));if(!game.boarding)crossedEntrance(before)}
    gear.tick(dt);
    const firing=held.has('shoot')||held.has('driveShoot')||keys.has(game.vehicle?'x':'f')||controllerFrame?.held(game.vehicle?'rb':'rt');
    if(firing&&!overlay&&game.canShoot&&gear.canRepeatFire&&game.time>=nextFireCheck){
      nextFireCheck=game.time+.04;combatAction('fire');
    }
    const door=pin?.place?.walkUp?pin.place:venueDoorGoal();
    if(pin&&!game.autoDriving&&(dist(game.player,door||pin)<(door?1.2:5)||onSelectedTrail())){
      const name=pin.name;clearWaypoint(!door);info(hike?'Trailhead · '+hike.name:'Arrived · '+name);
    }
    if(hikeGoal()&&!game.vehicle&&!game.hiking.guide&&dist(game.player,hikeGoal())<1.18){
      const name=hike.name,back=descending;clearWaypoint();
      if(!game.toast)info(name+(back?' · Road reached':' · Lookout reached'));
    }
  }
  if(indoorHUD&&!game.interior)detachIndoor(false);
  if(game.status==='failed'&&!overlay){detachIndoor(false);clearInput();overlay='menu';menu()}
  const sc=game.scene,tag=sc?[sc.direction?.episode,sc.direction?.beat,sc.title,sc.index,sc.text].join('|'):'';
  if(tag!==sceneTag){
    const previous=sceneTag;sceneTag=tag;sceneClock=0;cam=null;
    if(previous)audio.stopVoice();
    if(sc){const line=voicedLine(sc);sceneDuration=sc.direction?cinema.duration(sc,line?.take[1]||0):0;if(line){
      const startTag=tag;
      audio.speak(line.clip,line.take).then(started=>{
        if(started&&sceneTag===startTag)sceneDuration=Math.max(sceneDuration,sceneClock+line.take[1]+.25);
      });
    }}
    refresh();
  }else if(!overlay){sceneClock+=Math.min(frameSeconds,.75)}
  if(!overlay||overlay==='photo'||activityView||hudTime<=0){
   const people=game.streetActors().concat(gear.people);
   const staff=audio.flightMouth;
   if(staff&&!sc&&(game.interior?.id==='airport'||indoorHUD?.call)){
     const k=people.findIndex(p=>p.id===staff.id);
     if(k>=0)people[k]={...people[k],speaking:true,lips:staff.open,lipRound:staff.round,emphasis:staff.stress};
   }
   if(!sc&&!game.vehicle){
     const i=people.findIndex(p=>p.lead===game.protagonist);
     if(i>=0){
       const p=people[i],carry=gear.equipped!=='sidearm'&&!p.carryParcel&&!p.swimming&&(!p.pose||p.pose==='idle'||p.pose==='walk');
       // The renderer gets a copy. Preserve the simulation's planted
       // contacts, including surface slopes and direction of travel.
       people[i]={...p,footwork:p.footwork??strideSnapshot(p),weapon:gear.equipped,pose:carry?'carryArms':p.pose};
       indoorHUD?.shopper?.(people[i]);
     }
   }
   const goal=meetingGoal()||venueDoorGoal()||pin||hikeGoal()||photoGoal()||calMeeting()||gear.target||garage&&garagePlace||game.target,frame={cam:activityView?activityView.camera(dt):overlay==='photo'?watch.camera():camera(dt,!!sc),weather:game.weather,reducedMotion:motionPreference.matches,player:game.player,cars:game.cars,people,day:game.day,time:clock,simTime:game.time,target:goal,items:game.items,fx:game.fx};
   frame.sunriseWindow=game.sunriseWindow;
   frame.airUnits=game.policeAir;frame.sky=game.sky;
   frame.transit=game.transit.nearby(frame.cam);
   frame.ferries=world.islandLine?.nearby(frame.cam,game.transit.now);
   if(game.swimClub.active){
     frame.target=null;frame.items=[];
   }else if(game.sports.active){
     const sport=game.sports.current.view(innerWidth/innerHeight);
     frame.cam=sport.cam;frame.sport=sport;
     frame.people=frame.people.filter(p=>!p.lead).concat(sport.actors);
     frame.target=null;frame.items=[];
   }else if(game.airline.active){
     setFlightFrame(frame,game.airline.journey,game.protagonist,game.outfit(game.protagonist));
     frame.cars=[];frame.target=null;frame.items=[];frame.fx=[];frame.airUnits=[];
   }else if(game.transit.active){
     frame.people=frame.people.filter(p=>!p.lead);frame.target=null;frame.items=[];
   }else if(pin?.place?.walkUp&&!game.vehicle)frame.target=pin.place;
   else if(!frame.target&&!game.vehicle&&!game.interior){
     const stop=game.transit.nearest();
     if(stop&&dist(stop,game.player)<28&&!(stop.ferry&&game.transit.here()===stop))frame.target={...stop,color:'#8be9d2'};
   }
   if(!game.airline.active&&!game.sports.active){
     const passenger=game.transit.active?{lead:game.protagonist,outfit:game.outfit(game.protagonist)}:null;
     frame.departures=transitDisplays(game.transit,frame.cam,frame.transit);
     frame.people.push(...game.transit.riders(frame.cam,frame.transit,passenger));
   }
   frame.rooms=walkableWorld.visible(game,clock);
   if(game.interior){
     const here=frame.rooms.find(r=>(r.site.id||r.site)===game.interior.id&&(r.place.id||'entry')===game.interior.section);
     const call=indoorHUD?.call;
     if(call&&!sc&&!overlay)marketCamera(call,frame,world,{drag,aspect:innerWidth/innerHeight,lead:game.protagonist});
     const mark=here&&(game.interior.legacy?(indoorHUD?.marker||here.scene.nodes[0]):here.scene.marker);
     frame.target=mark&&Math.hypot(mark.x-game.interior.x,mark.z-game.interior.z)>1.8?{...here.place.toWorld({...mark,y:0}),indoor:true}:null;
   }
   if(fauna&&!game.airline.active)frame.wildlife={animals:fauna.update(!overlay||overlay==='photo'?dt:0,game.player,game.time,game.day),triangles:animalTriangles,time:game.time};
   if(!overlay&&frame.wildlife&&game.status==='play')audio.wilderness(frame.wildlife.animals,game);
   if(sc?.neighbor)stageNeighbor(frame,sc,game,world,sceneClock,clipCamera,innerWidth/innerHeight);
   else if(sc?.direction)cinema.stage(frame,sc,game,sceneClock);
   else if(sc){
     stageCrewConversation(frame,sc,game.vehicle,game.stageIndex,sceneClock,world.heightAt);
     if(game.valetActive)stageValetScene(frame,sc,game,world,sceneClock);
   }
   stageCorner(frame,game,world,sc,innerWidth/innerHeight);
   if(sc){
     const voice=audio.voiceShape,timing=audio.voiceClock;
     const duration=timing?.duration||sceneDuration||Math.max(3.3,(sc.text||'').length/14);
     frame.people=frame.people.map(p=>{
       const speaking=sc.neighbor?p.speaking:p.cinemaName===sc.speaker||p.lead===sc.speaker;
       if(!p.lead&&!speaking&&!p.eyeContact)return p;
       const actor={...p};
       if(p.lead)actor.outfit=game.outfit(p.lead);
       directPerformance(actor,sc,timing?.seconds??sceneClock,duration);
       if(speaking&&voice){
         actor.lips=voice.open;
         actor.lipRound=voice.round;
         actor.emphasis=voice.stress;
       }
       return actor;
     });
   }
   if(overlay==='photo'){
     if(game.vehicle)frame.cars=frame.cars.filter(c=>c!==game.vehicle);
     else frame.people=frame.people.filter(p=>p.lead!==game.protagonist);
     frame.target=null;frame.forceRender=watch.needsFrame;
   }
   if(activityView)activityView.dress(frame);
   if(frame.cam.walkEye)frame.people=frame.people.filter(p=>p.lead!==game.protagonist);
   updateSight(frame.cam);game.setTrafficView(frame.cam,innerWidth/innerHeight);
   const drawn=fallback?aerial(frame):renderer.draw(frame);
   if(overlay==='photo'&&drawn!==false)watch.capture($('world'));
  }
  if(sc?.direction&&!overlay&&sceneClock>=sceneDuration)advance();
  drawCornerMeter(game,$,!!overlay);
  radioUpdate();audio.update(game,input.throttle,coast,flightView,indoorHUD?.call);
  hudTime-=dt;if(hudTime<=0){refresh();hudTime=.12}
 }else if(game)audio.update({status:'ready',player:{speed:0}},0);
 nextFrame(drawFrame)
}
function applySharedDestination(){
 const url=new URL(location.href),query=url.searchParams;
 if(!query.size||game.airline.active||game.transit.active||game.sports.active||game.swimClub.active)return;
 const destination=query.get('place'),job=query.get('job'),photo=query.get('activity')==='stormwatch';
 const localOffer=game.fieldJobs.offers.find(offer=>offer.id===job);
 const trail=world.trails?.find(t=>t.id===query.get('trail'));
 const requested=world.places.find(p=>p.id===(trail?.id||destination));
 const busy=game.sideActive||game.missionActive;
 if(!busy){
   if(localOffer)markFieldJob(localOffer);
   else if((job==='onair'||job==='story')&&game.storyContact){selectStoryPin({...game.storyContact,kind:'story'});info('Meet '+game.storyContact.name+' on foot.')}
   else if(job==='latecheckout')trackHotel();
   else if(job==='lowtide')trackMarina();
   else if(job==='gonefishing')markStateFishing();
   else if(job==='lantern'&&world.lantern){
     if(game.keeper.local)keyPin(game.keeper.met&&game.keeper.count<3?'gallery':'cottage');
     else pinTransit(world.lantern.port);
   }
   else if(photo&&watch)watch.start();
   else if(requested){
     const venue=world.venues?.find(v=>v.id===requested.id);
     choosePin(venue?.road||requested.road||requested,requested);info('Waypoint · '+requested.name);
   }
 }else if(job||photo||requested)info('Resumed '+game.missionTitle);
 const atlas=query.get('atlas')==='1',directory=query.get('directory')==='1';
 if(job==='dispatch'&&!busy&&game.status==='play'&&!game.interior&&!gear.active&&!garage){pauseAction();dispatchMenu()}
 else if(directory&&openDirectory&&!game.interior&&game.status==='play'){directoryFromPause=false;openDirectory()}
 else if(atlas)openMap();
 const legacy=['map','play','directory','weather','activity','job','place','atlas','time','trail'];
 if(legacy.some(k=>query.has(k))){for(const k of legacy)query.delete(k);history.replaceState(null,'',url)}
}
async function initialize(){
 try{
  try{renderer=createRenderer(canvas,buildWorld);world=renderer.world}
  catch(err){console.info('Using the software 3D renderer');const c=document.createElement('canvas');c.id='world';canvas.replaceWith(c);try{renderer=createSoftwareRenderer(c,buildWorld);world=renderer.world}catch(e){console.warn('Using the overhead renderer',e);fallback=true;world=buildWorld({box(){},tri(){},quad(){},cyl(){},water(){},material(){}})}}
  clipCamera=createCameraClip(world);cinema=createCampaignCinema(world,clipCamera);
  walkableWorld=createWalkableWorld(world);
  const wildlife=await import('./wilderness-fauna.js');
  fauna=wildlife.createWildernessFauna(world);animalTriangles=wildlife.animalTriangles;

  game=createGame(world,{freePlay:freePlaySlot,event:gameEvent,storyAvailable:()=>!gear?.active&&!garage});maps=createMaps(world,$('mini'),$('bigmap'));
  if(fallback){const c=document.createElement('canvas');c.id='world';$('world').replaceWith(c);aerial=createAerial(c,world,maps)}
  if(!fallback){
    watch=createStormWatch(world,game,{
      open(view){
        clearInput();audio.stopVoice();
        if(view==='photo'){game.hiking.stop();if(game.autoDriving)game.stopAutoDrive();unpause()}else pauseAction();
        overlay=view;refresh();
      },leave:()=>{albumFromPause=false;closeAll()},back:()=>{if(albumFromPause){albumFromPause=false;journal()}else closeAll()},notice:info,
      trail(t){choosePin(t.road,world.places.find(p=>p.id===t.id));indoorHUD?.walkOutside();info('Trailhead · '+t.name)},
      clearRoute(){routeAt=0},route(){cityFocus=null;clearWaypoint();routeAt=0},sound(){audio.effect('collect')}
    });
    $('fieldCamera').onclick=()=>watch.openCamera(watch.nearest);
  }
  if(world.venues?.length)openDirectory=bindDirectory(world,game,{
    open(){pauseAction();overlay='directory';refresh()},close(){if(directoryFromPause){directoryFromPause=false;journal()}else closeAll()},
    pin(v){directoryFromPause=false;const place=world.places.find(p=>p.id===v.id);choosePin(v.road,place);closeAll();info('Waypoint · '+v.name)}
  });
  garagePlace=world.places.find(p=>p.id==='garage');
  listPlaces();setText('loadstatus','');titleScreen();$('story').disabled=false;
  bindVenueMapControls(world,maps,{open:openMap,select:marker=>{if(marker.kind==='story'||marker.kind==='storyChoice')selectStoryPin(marker);else pinVenue(marker)},refresh,redraw:mapPaint});
  if(freePlaySlot||new URLSearchParams(location.search).get('play')==='story')await enterGame();
  nextFrame(drawFrame)
 }catch(err){console.error(err);setText('loadstatus','The city could not start. Tap here to reload.');$('loadstatus').onclick=()=>location.reload()}
}
$('story').disabled=true;
window.addEventListener('resize',()=>{if(overlay==='atlas')nextFrame(mapPaint)});
requestAnimationFrame(()=>setTimeout(initialize,10));
