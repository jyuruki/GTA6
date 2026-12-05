import {bindDirectory,venueNames} from './venue-directory.js';
import {photoWalkRoute} from './photo-route.js';
import {createStormWatch} from './storm-watch.js';
import {stageCrewConversation} from './crew-conversation.js';
import {buildWorld as buildCampaign} from './world.js';
import {createCameraClip} from './camera.js';
import {createRenderer} from './render.js';
import {createGame} from './sim.js';
import {createMaps,createAerial} from './maps.js';
import {bindVenueMapControls} from './venue-map-controls.js';
import {createSound} from './sound.js';
import {voicedLine} from './dialogue-audio.js';
import {stageValetScene,walkingDirection} from './hotel-presentation.js';
import {coastalRegion} from './coastal-audio.js';
import {hotelGuests} from './beach-frontage.js';
import {createSoftwareRenderer} from './software.js';
import {createLoadout} from './loadout.js';

const $=id=>document.getElementById(id);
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
const statewide=new URLSearchParams(location.search).get('map')==='leonida';
let fishingTracked=false,watch=null,openDirectory=null,cityFocus=null;
const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
let clipCamera,coast=null,nextCoast=0,radioDue=0,heardMarina=false,heardUpdate=false,heardCurb=false,heardPier=false;
const stationReports={
 beach:['beach-report','Vice Pulse · The patio tables are out on Ocean Beach.'],
 port:['port-report','Gulf Nights · A late freighter is unloading at Port Gellhorn.'],
 harbor:['keys-tide','Keys FM · The afternoon boats are coming home to Key Lento.']
};
const audio=createSound(),held=new Set(),keys=new Set();
let game,gear,world,renderer,maps,aerial,fallback=false,active=false,overlay='',returnTo='',cam=null,yaw=0,orbit=0,orbitPitch=0,orbitGrace=0,camMode=0;
let tLast=0,clock=0,hudTime=0,routeAt=0,pin=null,path=[],localNotice='',localNoticeUntil=0,sceneTag='',sceneClock=0,joyX=0,joyY=0;
let garage=false,garageDone=false,garagePlace;try{garageDone=localStorage.getItem('ld-garageDone')==='1';garage=localStorage.getItem('ld-garageActive')==='1'}catch{}
const canvas=$('world'),nextFrame=fn=>requestAnimationFrame(fn);
function info(msg){localNotice=msg;localNoticeUntil=performance.now()+3500;refresh()}
const controlPointers=new Map();
$('app').addEventListener('pointerdown',()=>{if(active)audio.unlock()},{capture:true,passive:true});
for(const event of ['selectstart','contextmenu','dragstart']){
  $('app').addEventListener(event,e=>e.preventDefault(),{capture:true});
}
function virtualHold(id){
 const el=$(id);
 el.addEventListener('pointerdown',e=>{
   if(controlPointers.has(el))return;
   e.preventDefault();
   if(id!=='run'&&game?.autoDriving){game.stopAutoDrive('Manual driving');localNoticeUntil=0;routeAt=0;refresh()}
   controlPointers.set(el,e.pointerId);el.setPointerCapture(e.pointerId);
   held.add(id);el.classList.add('pressed');
 });
 const release=e=>{
   if(controlPointers.get(el)!==e.pointerId)return;
   controlPointers.delete(el);held.delete(id);el.classList.remove('pressed');
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,release);
}
['left','right','gas','brake','hand','run'].forEach(virtualHold);
let stickPointer=null;const stick=$('stick');
function stickMove(e){if(e.pointerId!==stickPointer)return;const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.37),z=(b.top+b.height/2-e.clientY)/(b.height*.37),n=Math.max(1,Math.hypot(x,z));joyX=clamp(x/n,-1,1);joyY=clamp(z/n,-1,1);stick.firstElementChild.style.transform='translate('+joyX*25+'px,'+(-joyY*25)+'px)'}
stick.onpointerdown=e=>{if(stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)};stick.onpointermove=stickMove;stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId!==stickPointer)return;stickPointer=null;joyX=joyY=0;stick.firstElementChild.style.transform=''};
let drag=null;const hud=$('hud');hud.addEventListener('pointerdown',e=>{if(e.target!==hud)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};hud.setPointerCapture(e.pointerId)});
hud.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;orbit+=(e.clientX-drag.x)*.009;orbitPitch=clamp(orbitPitch+(e.clientY-drag.y)*.012,-1.8,3.4);orbitGrace=2.6;drag.x=e.clientX;drag.y=e.clientY};
hud.onpointerup=hud.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
function clearInput(){
 for(const [el,id] of [...controlPointers,[stick,stickPointer],[hud,drag?.id]]){
   if(id!=null && el.hasPointerCapture(id))el.releasePointerCapture(id);
 }
 controlPointers.clear();held.clear();keys.clear();joyX=joyY=0;stickPointer=null;drag=null;for(const b of document.querySelectorAll('.pressed'))b.classList.remove('pressed');stick.firstElementChild.style.transform=''}
function setText(id,txt){const v=String(txt??'');if($(id).textContent!==v)$(id).textContent=v}
function visible(id,on){$(id).hidden=!on}
function pauseAction(){audio.pauseWeather?.();if(game.status==='play')game.act('pause');clearInput()}
function unpause(){if(game.status==='pause')game.act('resume')}
function closeAll(){if(overlay==='photo')watch?.cancelView();overlay='';returnTo='';unpause();clearInput();refresh()}
function openMenu(){if(!active||game.status==='scene')return;audio.stopVoice();pauseAction();overlay='menu';menu();refresh()}
function openMap(){if(!active||game.status==='scene')return;returnTo=overlay==='menu'?'menu':'';pauseAction();overlay='atlas';refresh();mapPaint()}
function closeMap(){if(returnTo==='menu'){returnTo='';overlay='menu';menu();refresh()}else closeAll()}
function gameEvent(name){
 if(name==='reward'){localNoticeUntil=0;radioDue=Math.max(radioDue,clock+8)}
 if(name!=='auto-arrived'){audio.effect(name);return;}
 const destination=pin?.place?.name||(game.valetActive?game.targetName:game.marinaPhase===0?'Key Lento marina':'waypoint');
 clearWaypoint();info('Arrived at '+destination);
}
function clearWaypoint(){
 if(game?.autoDriving)game.stopAutoDrive();
 pin=null;path=[];routeAt=0;
}
function choosePin(p,place=null){
 fishingTracked=false;cityFocus=world.venues?.find(v=>v.id===place?.id)||null;clearWaypoint();
 const road=game.snapToRoad(p);
 pin={x:road.x,z:road.z,name:place?.name||'Map waypoint',place,snapDistance:dist(p,road),color:'#7aefd9'};
 mapPaint();
}
function pinVenue(v){
 const place=world.places.find(p=>p.id===v.id);maps.focusPlace(v.door);choosePin(v.road,place);
}
function listPlaces(){
 const list=$('placeList');list.replaceChildren();
 for(const place of world.places){
   const el=document.createElement('button');
   el.dataset.place=place.id;el.textContent=place.grid?place.grid+' · '+place.name:place.name;
   el.setAttribute('aria-pressed','false');
   el.onclick=()=>{maps.focusPlace(place);choosePin(place,place)};
   list.append(el);
 }
}
function photoGoal(){
 if(cityFocus||!watch?.tracked||game.sideActive||pin)return null;
 const shot=watch.tracked,road=world.places.find(p=>p.id===shot.place);
 return game.vehicle&&dist(game.player,road)>52?road:shot.vantage;
}
function photoRoadGoal(){
 const point=photoGoal();return point?.id?point:null;
}
function roadDestination(){
 if(pin)return pin;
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
 if(!fishingTracked||game.sideActive)return null;
 return game.vehicle?world.keyLento.parking:world.keyLento.office;
}
function leaveStateJob(){
 fishingTracked=false;closeAll();clearWaypoint();game.act('roam');refresh();
}
function radioUpdate(){
 if(!statewide||!world.keyLento||overlay||game.status!=='play')return;
 if(clock>=nextCoast){coast=coastalRegion(world,game.player);nextCoast=clock+.8}
 if(!audio.ready||game.heat>0||clock<radioDue)return;
 if(world.oceanHotel){
   if(!heardCurb&&game.valetPhase===0&&dist(game.player,world.oceanHotel.door)<95){
     heardCurb=true;radioDue=clock+18;audio.speak('hotel-call');info('Inez · The ferry guest is ready. Meet me at the front desk.');return;
   }
   if(!heardPier&&coast?.kind==='ferry'&&dist(game.player,world.oceanHotel.dropoff)<60){
     heardPier=true;radioDue=clock+28;audio.speak('pelican-boarding');info('Pelican Pier · Passengers for the crossing, have your tickets ready.');return;
   }
 }
 const near=dist(game.player,world.keyLento.office)<820;
 if(!fishingTracked&&!game.fishingActive&&!heardMarina&&near&&!game.marinaCompletions&&game.marinaPhase<1&&(audio.station==='Keys FM'||game.marinaPhase===0||!game.vehicle&&dist(game.player,world.keyLento.office)<75)){
   heardMarina=true;radioDue=clock+50;
   audio.speak('keys-broadcast');info('Keys FM · Mara needs two hands on the water. Ask at Key Lento marina.');return;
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
 if(target===venueDoorGoal())return [game.player,target];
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
 if(venueDoorGoal()&&!game.vehicle)return walkingDirection(p,path,yaw+orbit)+'  ·  '+range;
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
     return way+' in '+formatDistance(run)+'  ·  '+range;
   }
 }
 if(total<16)return 'Destination  ·  '+range;
 return 'Continue  ·  '+range}
function drawAtlas(){maps.drawBig(game,path,pin||venueDoorGoal()||photoGoal()||calMeeting()||gear.target||(garage?garagePlace:null))}
function mapPaint(){
 if(!maps||!game)return;
 path=travelPath(pin||venueDoorGoal()||photoGoal()||calMeeting()||gear.target||garage&&garagePlace||game.target);
 drawAtlas();
 for(const el of $('placeList').children){
   const selected=el.dataset.place===pin?.place?.id;
   el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected));
 }
 visible('clearPin',!!pin);visible('visitPlace',statewide&&!!pin?.place);
 visible('atlasHotel',pin?.place?.id==='oceanhotel'&&!game.sideActive);
 const auto=$('atlasAutoDrive');
 auto.disabled=!game.autoDriving&&(!roadDestination()||!game.canAutoDrive);
 auto.classList.toggle('engaged',game.autoDriving);
 setText('atlasAutoDrive',game.autoDriving?'Stop auto-drive':'Auto-drive');
 let detail='Tap to pin the nearest road, or choose a destination.';
 if(pin){
   detail=pin.name+' · '+formatDistance(routeDistance(path));
   if(!pin.place&&pin.snapDistance>15)detail+=' · Snapped '+formatDistance(pin.snapDistance)+' to road.';
   if(!game.canAutoDrive&&!game.autoDriving)detail+=' · Enter a road vehicle to auto-drive.';
 }
 if(!pin&&(game.marinaActive||game.valetActive))detail=game.objective;
 if(!pin&&calMeeting())detail='Meet Cal on foot at the marked marina office or at Slip 1.';
 setText('mapInstruction',detail);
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
$('visitPlace').onclick=()=>{
 if(!pin?.place||!statewide)return;
 const place=pin.place;
 if(world.venues?.some(v=>v.id===place.id)&&!game.sideActive){cityTravel(world.venues.find(v=>v.id===place.id));return}
 if(game.travelTo(place)===false){setText('mapInstruction','No clear road near '+place.name+'.');return}
 clearWaypoint();cam=null;closeAll();info(place.name);
};
$('clearPin').onclick=()=>{clearWaypoint();mapPaint()};
const atlasCanvas=$('bigmap');
// A phone can rotate with the atlas open. Keep the drawing and tap coordinates together.
new ResizeObserver(()=>{if(overlay==='atlas')drawAtlas()}).observe(atlasCanvas);
let atlasDrag=null;
atlasCanvas.onpointerdown=e=>{
 if(atlasDrag)return;
 atlasDrag={id:e.pointerId,x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY,dragged:false};
 atlasCanvas.setPointerCapture(e.pointerId);
};
atlasCanvas.onpointermove=e=>{
 if(atlasDrag?.id!==e.pointerId)return;
 const d=atlasDrag;
 d.dragged ||= Math.hypot(e.clientX-d.originX,e.clientY-d.originY)>6;
 if(d.dragged){maps.pan(e.clientX-d.x,e.clientY-d.y);drawAtlas();d.x=e.clientX;d.y=e.clientY}
};
atlasCanvas.onpointerup=e=>{
 if(atlasDrag?.id!==e.pointerId)return;
 const d=atlasDrag;atlasDrag=null;
 if(d.dragged)return;
 const rect=atlasCanvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 const venue=maps.venueAt(x,y);if(venue){pinVenue(venue);return}
 const q=maps.pick(x,y);
 if(q)choosePin(q);else setText('mapInstruction','Tap inside the map to place a road waypoint.');
};
atlasCanvas.onlostpointercapture=atlasCanvas.onpointercancel=e=>{if(atlasDrag?.id===e.pointerId)atlasDrag=null};
$('locate').onclick=()=>{maps.focusPlayer(game.player);mapPaint()};
$('zoomIn').onclick=()=>{maps.zoomBy(2);mapPaint()};
$('zoomOut').onclick=()=>{maps.zoomBy(.5);mapPaint()};
$('closeMap').onclick=closeMap;$('mapBtn').onclick=$('miniBtn').onclick=openMap;$('pauseBtn').onclick=openMenu;$('closeMenu').onclick=()=>{if(game.status==='failed'){game.act('retry')}closeAll()};
function garageEligible(){return garage&&game.protagonist==='Jason'&&game.vehicle&&!['boat','seaplane'].includes(game.vehicle.style)&&Math.abs(game.player.speed)<2.5&&dist(game.player,garagePlace)<13}
function setGarage(value){garage=value;try{localStorage.setItem('ld-garageActive',value?'1':'0')}catch{}}
function startGarage(){if(game.missionActive||game.sideActive)return;setGarage(true);clearWaypoint();closeAll();if(game.protagonist!=='Jason')game.act('switch');info('Joey is waiting at Coastal Auto Care in Key Lento.')}
function shop(){pauseAction();overlay='shop';setText('menuTitle','Coastal Auto Care');setText('menuStatus','Joey will restore the engine and repaint the car. Choose a finish.');const row=$('menuItems');row.replaceChildren();for(const [label,col] of [['Hot coral','#ed6265'],['Lagoon blue','#429dad'],['Citrus gold','#e7ae4f'],['Pearl white','#dce5df']]){button(row,label,()=>{if(!game.serviceVehicle?.(col)){closeAll();info('Pull up in a car to use the shop.');return}setGarage(false);garageDone=true;try{localStorage.setItem('ld-garageDone','1')}catch{}routeAt=0;closeAll();info('Just a Scratch complete · engine restored and car resprayed')})}button(row,'Back to driving',closeAll);refresh()}
function localVenue(){
 if(!statewide||!world.venues?.length)return null;
 return world.venues.find(v=>dist(game.player,v.door)<Math.min(92,Math.max(52,dist(v.parking,v.door)+28)))||null;
}
function venueDoorGoal(){
 if(!cityFocus||game.sideActive||pin||dist(game.player,cityFocus.door)>150)return null;
 return cityFocus.door;
}
function pumpSite(){
 if(!statewide||game.fuel===null||Math.abs(game.player.speed)>.7)return null;
 return world.venues?.find(v=>v.type==='gas'&&v.pumps?.some(p=>dist(game.player,p)<6))||null;
}
function cityTravel(venue){
 if(game.sideActive||!game.travelTo(venue.id))return false;
 clearWaypoint();cityFocus=venue;cam=null;yaw=game.player.a;closeAll();info(venue.name);return true;
}
function visiting(){
 if(game.vehicle)return null;
 if(statewide){
   const venue=localVenue();if(venue&&dist(game.player,venue.door)<3.5)return [venue,false];
   if(game.valetAtHotel&&(!game.valetActive||game.valetPhase===0||!game.actionLabel))return ['hotel',true];
   return !game.fishingActive&&!game.valetActive&&game.marinaAtOffice?['marina',true]:null;
 }
 if(game.actionLabel==='Meet Dre’Quan')return ['club',true];
 if(game.actionLabel==='Take keys')return ['apartment',true];
 if(game.missionActive||game.sideActive||gear.active||garage)return null;
 for(const [id,key] of [['hearts','club'],['bayside','apartment']]){const p=world.places.find(q=>q.id===id);if(p&&dist(game.player,p)<9.5&&(id!=='bayside'||game.completed>0))return [key,false]}return null}
async function goInside(kind,objective,resume=null){
 pauseAction();overlay='interior';refresh();
 try{
   if(typeof kind==='object'){
     const {openVenue}=await import('./venue-visit.js');audio.stopVoice();
     await openVenue(kind,game,()=>{closeAll();info('Outside '+kind.name)},audio,resume);return;
   }
   const {enterInterior}=await import('./interior.js');audio.stopVoice();
   enterInterior(kind,done=>{
     audio.stopVoice();closeAll();
     if(done==='goneFishing'){joinFishing();return}
     if(kind==='hotel'){
       if(done){fishingTracked=false;clearWaypoint();game.valetDeskVisit();routeAt=0;refresh()}
       return;
     }
     if(done&&kind==='marina'){fishingTracked=false;clearWaypoint();game.marinaOfficeVisit();routeAt=0;refresh()}
     else if(done&&objective){game.act('interact');refresh()}
     else if(done&&kind==='apartment'){game.health=100;game.save();info('Rested at Bayside · progress saved')}
   },{day:game.day,phase:kind==='hotel'?game.valetPhase:game.marinaPhase,completed:game.valetCompletions,available:!game.sideActive||game.valetActive,canFish:!!game.canStartFishing&&!game.marinaActive,speak:clip=>audio.speak(clip)});
 }
 catch(err){console.error(err);closeAll();if(typeof kind==='object')info('The entrance could not open. Tap again to retry.');else if(kind==='hotel')info('The lobby could not open. Tap the entrance to try again.');else if(kind==='marina')info('The office could not open. Tap the door to try again.');else if(objective)game.act('interact');else info('The door is closed.');refresh()}
}
function interact(){const interior=visiting();if(gear.action)counterMenu();else if(garageEligible())shop();else if(interior)goInside(...interior);else game.act('interact');refresh()}
function auxiliary(){if(['boat','seaplane'].includes(game.vehicle?.style)){game.act('anchor')}else if(game.vehicle){audio.horn();game.act('horn')}else{gear.fire()}refresh()}
$('pumpFuel').onclick=()=>{const station=pumpSite();if(station){info(game.city.use('fuel',station));refresh()}};
$('action').onclick=interact;$('aux').onclick=auxiliary;
function advance(){game.act('scene');sceneClock=0;refresh()}
$('next').onclick=advance;
function button(row,text,fn,style){const b=document.createElement('button');b.textContent=text;if(style)b.className=style;b.onclick=fn;row.append(b);return b}
function counterMenu(){pauseAction();overlay='counter';setText('menuTitle','Chuck’s Tackle & Shot');setText('menuStatus','Andrew  ·  Your cash $'+Math.round(game.cash));const r=$('menuItems');r.replaceChildren();
 for(const k of ['moreland','mediator']){const w=gear.stock[k],owned=gear.owned.includes(k);const b=button(r,owned?'Equip '+w.name:w.name+' · $'+w.price,()=>{if(gear.purchase(k)){closeAll();info(gear.stage==='encounter'?'The Kingfishers have pulled up. Get ready.':w.name+' equipped.')}else setText('menuStatus','You need $'+w.price+'. Cab fares and story jobs pay cash.')});}
 button(r,'Refill ammo · $25',()=>{if(gear.restock()){closeAll();info('Ammunition restocked')}else setText('menuStatus','You need $25 for a refill.')});button(r,'Leave the counter',closeAll);refresh()}
function showActivities(){overlay='sub';setText('menuTitle','Side jobs');setText('menuStatus','Choose a job to mark its starting point.');const row=$('menuItems');row.replaceChildren();
 button(row,game.fishingDone?'Replay Gone Fishing':'Gone Fishing',()=>{clearWaypoint();closeAll();game.act('goneFishing');refresh()});
 button(row,garageDone?'Revisit Just a Scratch':'Just a Scratch',startGarage);
 button(row,gear.complete?'Revisit Gear Up':'Gear Up · $350 minimum',()=>{if(game.cash<350&&!gear.complete){setText('menuStatus','You need $350 for Andrew’s cheapest longarm. A cab fare or story job pays cash.');return}clearWaypoint();closeAll();gear.start();refresh()});
 button(row,'Coast Cab · take a fare',()=>{clearWaypoint();closeAll();game.act('job');refresh()});button(row,'Back',()=>{overlay='menu';menu()});refresh()}
function loadoutMenu(){overlay='sub';setText('menuTitle','Loadout');setText('menuStatus',gear.ammo+'  ·  magazine / spare');const r=$('menuItems');r.replaceChildren();
 for(const k of gear.owned)button(r,(gear.equipped===k?'Equipped · ':'Equip · ')+gear.stock[k].name,()=>{gear.choose(k);loadoutMenu()});
 button(r,'Reload',()=>{closeAll();gear.reload()});button(r,'Back',()=>{overlay='menu';menu()});refresh()}
const weatherNames={auto:'Live forecast',clear:'Clear',cloudy:'Cloudy',rain:'Rain',storm:'Thunderstorm'};
function forecast(photoId){
 pauseAction();overlay='sub';
 setText('menuTitle','Weather');const w=game.weather;
 const road=w.wetness>.65?'Wet pavement':w.wetness>.14?'Damp pavement':'Dry pavement';
 const next=w.forecast?.seconds;
 const outlook=w.mode==='auto'&&Number.isFinite(next)?' · '+weatherNames[w.forecast.kind]+' in '+Math.max(1,Math.ceil(next/60))+' min':'';
 setText('menuStatus',weatherNames[w.kind]+' now · '+road+outlook);
 const row=$('menuItems');row.replaceChildren();
 for(const mode of ['auto','clear','rain','storm']){
   const b=button(row,weatherNames[mode],()=>{
     game.setWeather(mode);closeAll();
     if(photoId&&watch?.canShoot){const stop=watch.nearest;if(stop?.id===photoId){watch.openCamera(stop);return}}
     info(mode==='auto'?'Live forecast resumed':'Forecast set to '+weatherNames[mode].toLowerCase());
   },mode===w.mode?'strong':undefined);
   b.setAttribute('aria-pressed',String(mode===w.mode));
 }
 button(row,'Back',()=>{if(photoId&&watch)watch.journal(photoId);else{overlay='menu';menu();refresh()}});refresh();
}
const driveTimes=new Map([['Daylight',.50],['Sunset',.735],['Night',.92]]);
function chooseDriveTime(){
 overlay='sub';setText('menuTitle','Time of day');setText('menuStatus','');
 const items=$('menuItems');items.replaceChildren();
 for(const [name,value] of driveTimes)button(items,name,()=>{game.day=value;game.save();closeAll()});
 button(items,'Back',()=>{overlay='menu';menu()});refresh();
}
function cityBag(){
 overlay='sub';const r=game.city.record;setText('menuTitle','Your bag & visits');setText('menuStatus',r.visits.length+' of '+world.venues.length+' places visited · '+r.stops.length+' stops · $'+Math.floor(game.cash));
 const row=$('menuItems');row.replaceChildren();
 for(const [id,label] of [['provisions','Eat a serving'],['drinks','Have a drink']]){
   const b=button(row,label+' · '+r[id],()=>{const result=game.city.consume(id);cityBag();setText('menuStatus',result)});b.disabled=!r[id];
 }
 const details=document.createElement('p');details.className='helpText';details.textContent='Keepsakes '+r.keepsakes+' · Books '+r.books+' · Shirts '+r.shirts+' · Traffic reports '+r.reports+' · Arcade best '+r.best+'/5';row.append(details);
 button(row,'Back',()=>{overlay='menu';menu()});refresh();
}
function menu(){const row=$('menuItems');row.replaceChildren();setText('menuTitle',game.status==='failed'?'Checkpoint':'Paused');
 setText('menuStatus',game.status==='failed'?game.toast:game.district+' · '+game.protagonist+' · $'+Math.round(game.cash).toLocaleString());
 if(game.status==='failed'){button(row,'Retry checkpoint',()=>{game.act('retry');closeAll()},'strong');return}
 button(row,'Resume',closeAll,'strong');button(row,'Road atlas',openMap);if(openDirectory){button(row,'City directory',openDirectory);button(row,'Your bag & visits',cityBag)}
 button(row,'Weather · '+weatherNames[game.weather.kind],()=>forecast());
 if(watch&&!fallback)button(row,'Storm Watch · photo album',()=>watch.journal());
 if(!statewide&&(game.missionActive||game.sideActive||garage||gear.active)){button(row,'Return to free roam',()=>{setGarage(false);gear.stop();closeAll();game.act('roam');refresh()})}
 else if(!statewide){if(game.nextMission)button(row,'Story · '+game.nextMission,()=>{clearWaypoint();closeAll();game.act('mission');refresh()});button(row,'Side jobs',showActivities)}
 if(!statewide)button(row,'State drive',openState);
 if(statewide){
   if(world.oceanHotel&&!game.sideActive)button(row,game.valetCompletions?'Replay Late Checkout · Palm Court':'Late Checkout · Palm Court Hotel',trackHotel);
   if(world.keyLento&&!game.sideActive){button(row,game.marinaCompletions?'Replay Low Tide · Key Lento':'Low Tide · Track the marina',trackMarina);
     button(row,game.canStartFishing?'Cast off with Cal · Gone Fishing':'Gone Fishing · Key Lento marina',joinFishing);
   }
   else if(game.marinaPhase===0&&game.canAutoDrive&&roadDestination())button(row,'Auto-drive to the marina',toggleAutoDrive);
   if(game.valetActive&&game.valetRoadGoal&&game.canAutoDrive&&!game.autoDriving)button(row,'Auto-drive to the approach',toggleAutoDrive);
   if(game.sideActive)button(row,'Leave '+(game.valetActive?'Late Checkout':game.fishingActive?'Gone Fishing':'Low Tide'),leaveStateJob);
 }
 if(statewide||(!game.missionActive&&!game.sideActive&&!garage&&!gear.active))button(row,'Time of day',chooseDriveTime);
 if(game.fuel!==null&&game.fuel<=1)button(row,'Call roadside fuel assistance',()=>{if(game.emergencyFuel()){closeAll();info('Roadside assistance · Reserve tank filled to 12%.')}});
 button(row,'Loadout',loadoutMenu);
 button(row,'Switch to '+(game.protagonist==='Lucia'?'Jason':'Lucia'),()=>{closeAll();game.act('switch');refresh()});
 if(['boat','seaplane'].includes(game.vehicle?.style))button(row,'Anchor at the waterline',()=>{closeAll();game.act('anchor');refresh()});
 button(row,'Camera · '+(fallback?'Aerial':['Chase','Hood','High chase'][camMode]),()=>{if(!fallback){camMode=(camMode+1)%3;cam=null}closeAll();info(fallback?'Aerial camera active':['Chase camera','Hood camera','High chase camera'][camMode])});
 button(row,audio.station,()=>{audio.cycle();menu()});button(row,audio.muted?'Sound · off':'Sound · on',()=>{audio.toggle();menu()});
 button(row,'Controls',showHelp);if(!statewide)button(row,'Episode log',showLog);button(row,'Recover to road',()=>{closeAll();game.act('recover');cam=null;refresh()});button(row,'Title screen',home);
}
function showHelp(){overlay='sub';setText('menuTitle','Controls');setText('menuStatus','Hold the tall pedal for gas. Hold the wide pedal to brake, then keep holding to reverse. Drag the scenery to look around. When parked, the camera holds that angle so you can inspect the car.');const r=$('menuItems');r.replaceChildren();const d=document.createElement('p');d.className='helpText';d.textContent='Use the left and right arrows to steer. The lever beside the pedals is the handbrake. When stopped, tap the action button to get out. On foot, use the left stick to move and hold Run to sprint. The gold marker is your objective. Tap the map or a named destination to set a waypoint. In a road vehicle, choose Auto-drive to follow it. Use the steering, gas, brake, handbrake or Stop auto-drive to take over. On a keyboard use WASD or arrows, Space for handbrake or sprint, E to interact, F for horn or fire, M for map and Esc to pause.';r.append(d);button(r,'Back',()=>{overlay='menu';menu()});refresh()}
function sources(){overlay='sub';setText('menuTitle','About this build');setText('menuStatus','An unofficial mobile interpretation of GTA VI’s Leonida.');const r=$('menuItems');r.replaceChildren();const notes=document.createElement('p');notes.className='helpText';notes.textContent='Leonida’s regions and characters follow Rockstar’s descriptions. The campaign has a condensed street layout. Explore Leonida follows the charted coast, cities and island chain. Elevation and individual buildings are reconstructed. The episode log labels the adapted sequences and original stories.';r.append(notes);
 for(const [label,url] of [['GTA Wiki · Grand Theft Auto VI','https://gta.wiki/w/Grand_Theft_Auto_VI'],['Rockstar Games · Leonida','https://www.rockstargames.com/VI'],['GTA Wiki · An Extended Look','https://gta.wiki/w/Grand_Theft_Auto_VI:_An_Extended_Look'],['PowerPyx · Welcome to Vice City','https://www.powerpyx.com/gta-6-welcome-to-vice-city-walkthrough/'],['PowerPyx · Gone Fishing','https://www.powerpyx.com/gta-6-gone-fishing-walkthrough/'],['PowerPyx · Just a Scratch','https://www.powerpyx.com/gta-6-just-a-scratch-fix-your-car-walkthrough/'],['PowerPyx · Gear Up','https://www.powerpyx.com/gta-6-gear-up-pick-up-another-gun-walkthrough/']]){const a=document.createElement('a');a.textContent=label;a.href=url;a.rel='noopener';a.target='_blank';r.append(a)}
 button(r,'Back',showLog);refresh()}
function showLog(){overlay='sub';setText('menuTitle','Episode log');setText('menuStatus',game.completed+' / '+game.availableEpisodes.length+' story episodes · '+game.filmsFound+' / 8 film rolls · '+game.sideCount+' cab fares');const r=$('menuItems');r.replaceChildren();for(const q of [...game.availableEpisodes,{title:'Just a Scratch',type:'Garage adaptation',completed:garageDone},{title:'Gone Fishing',type:'Water & air adaptation',completed:game.fishingDone},{title:'Gear Up',type:'Shop & encounter adaptation',completed:gear.complete}]){const el=document.createElement('p');el.className='log';const title=document.createElement('b'),sub=document.createElement('small');title.textContent=q.title;sub.textContent=(q.completed?'Completed · ':'')+q.type;el.append(title,sub);r.append(el)}button(r,'About this build',sources);button(r,'Back',()=>{overlay='menu';menu()});refresh()}
function home(){if(statewide){game.save();location.assign('./');return}game.save?.();clearInput();active=false;overlay='';clearWaypoint();visible('home',true);setText('storyText',game.canContinue?'Continue':'Play story');refresh()}
function start(mode){if(!game)return;if(!statewide)audio.unlock();active=true;overlay='';clearWaypoint();cam=null;orbit=orbitPitch=0;routeAt=0;clearInput();
 if(mode==='free'){if(!statewide)setGarage(false);if(gear.active)gear.stop();game.start('free')}
 else if(game.canContinue){
   game.resume();
   if(game.status==='failed')game.act('retry');
   else if(game.status==='play'&&!game.missionActive&&!game.sideActive&&!gear.active&&!garage&&game.nextMission)game.start('story');
 }
 else game.start('story');
 yaw=game.player.a;visible('home',false);localNotice='';refresh()}
$('story').onclick=()=>start('story');$('free').onclick=()=>start('free');
function openState(){if(active)game.save();location.assign('./?map=leonida')}
$('state').onclick=openState;
$('directoryStart').onclick=()=>location.assign('./?map=leonida&directory=1');
$('marinaStart').onclick=()=>{location.assign('./?map=leonida&place=keyquay&job=lowtide&time=daylight')};
$('watchStart').onclick=()=>{location.assign('./?map=leonida&place=oceanhotel&activity=stormwatch&weather=storm&time=sunset')};
$('hotelStart').onclick=()=>{location.assign('./?map=leonida&place=oceanhotel&job=latecheckout&time=daylight')};
$('hotelOffer').onclick=$('atlasHotel').onclick=trackHotel;
$('marinaOffer').onclick=trackMarina;$('dockFishing').onclick=joinFishing;
window.addEventListener('keydown',e=>{if(overlay==='interior'||!active||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();keys.add(k);if(e.repeat)return;
 if(k==='escape'){if(overlay==='atlas')closeMap();else if(overlay){if(game.status==='failed')game.act('retry');closeAll();}else openMenu();return}if(k==='m'){if(overlay==='atlas')closeMap();else openMap();return}
 if(overlay)return;
 if(game.autoDriving&&['a','d','s','w','arrowleft','arrowright','arrowup','arrowdown',' '].includes(k)){game.stopAutoDrive('Manual driving');localNoticeUntil=0;routeAt=0;refresh()}
 if(game.status==='scene'){if(k===' '||k==='enter'||k==='e')advance();return}if(game.status==='play'){if(k==='e')interact();if(k==='f')auxiliary();if(k==='v'){game.act('switch');refresh()}if(k==='r'){if(game.vehicle){audio.cycle();info(audio.station)}else gear.reload()}}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelector('#scene').addEventListener('click',e=>{if(e.target.id==='scene')advance()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){audio.pauseWeather?.();audio.stopVoice();if(overlay==='photo')watch.journal(watch.nearest?.id);game.save?.();if(game.status==='play')openMenu();clearInput()}});
window.addEventListener('pagehide',()=>{if(active)game.save?.()});window.onblur=()=>clearInput();
hud.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});
function sample(){const down=(id,...codes)=>held.has(id)||codes.some(k=>keys.has(k));const s=Number(down('right','d','arrowright'))-Number(down('left','a','arrowleft')),f=Number(down('gas','w','arrowup')),b=Number(down('brake','s','arrowdown')),run=down('run',' ','shift');
 return {steer:s,throttle:f,brake:b,handbrake:down('hand',' '),moveX:clamp(s+joyX,-1,1),moveY:clamp(f-b+joyY,-1,1),viewAngle:yaw+orbit,sprint:run,run}
}
function refresh(){
 if(!game||!gear)return;const scenic=active&&!overlay&&game.status==='scene',play=active&&!overlay&&game.status==='play';
 visible('scene',scenic);visible('hud',play);visible('menu',!!overlay&&!['atlas','interior','photo','journal','directory'].includes(overlay));visible('cityDirectory',overlay==='directory');visible('watchJournal',overlay==='journal');visible('viewfinder',overlay==='photo');visible('atlas',overlay==='atlas');
 if(!active)return;
 if(scenic){const sc=game.scene;setText('sceneTitle',sc.title+'  /  '+sc.index+' OF '+sc.count);setText('speaker',sc.speaker);setText('line',sc.text);setText('next',sc.index===sc.count?'Continue':'Next');return}
 if(overlay==='photo')watch?.updateControls();
 if(overlay||!play)return;
 const p=game.player,foot=!game.vehicle;hud.classList.toggle('onfoot',foot);
 const detail=game.remainingTime?' · '+Math.floor(game.remainingTime/60)+':'+String(game.remainingTime%60).padStart(2,'0'):game.cargo!==null?' · Cargo '+game.cargo+'%':'';
 setText('missionTitle',game.valetActive?'LATE CHECKOUT':game.marinaActive?'LOW TIDE':game.fishingActive?'GONE FISHING  '+game.progress:statewide?'STATE DRIVE':gear.active?'GEAR UP':garage?'JUST A SCRATCH':game.missionTitle.toUpperCase()+' '+game.progress+detail);
 const custom=pin||venueDoorGoal()||photoGoal()||calMeeting()||gear.target||garage&&garagePlace;let message=game.objective;
 const following=!cityFocus&&watch?.tracked&&!game.sideActive&&!pin;
 const nearOffice=statewide&&world.keyLento&&dist(game.player,world.keyLento.office)<250;
 if(statewide&&!game.sideActive)message=nearOffice?(game.marinaCompletions?'The marina launch is available at the pier.':'Mara is hiring at the Key Lento marina office.'):'Open the atlas to set a waypoint.';
 const nearHotel=world.oceanHotel&&dist(game.player,world.oceanHotel.door)<128;
 if(nearHotel&&!game.sideActive&&!pin&&!fishingTracked)message=game.valetCompletions?'Palm Court Hotel · Visit the front desk for another fare.':'Inez is looking for a valet at Palm Court Hotel.';
 visible('hotelOffer',!following&&nearHotel&&!fishingTracked&&!game.sideActive&&!pin&&!game.valetAtHotel&&!game.valetCompletions);
 visible('marinaOffer',!following&&nearOffice&&!fishingTracked&&!game.sideActive&&!pin&&!game.marinaCompletions&&!game.marinaAtOffice);
 visible('dockFishing',!following&&statewide&&!!game.canStartFishing&&!game.sideActive);
 if(garage)message=game.protagonist!=='Jason'?'Switch to Jason in the pause menu.':garageEligible()?'Stop at Joey’s garage and choose a finish.':'Drive a car to Coastal Auto Care in Key Lento.';
 if(gear.active)message=gear.objective;
 if(pin&&!game.missionActive&&!game.sideActive&&!garage&&!gear.active)message=pin.name;
 if(calMeeting()){
   message=game.vehicle?'Park at Key Lento Boat Yard and meet Cal at the office or Slip 1.':'Meet Cal at the marina office or Slip 1. Choose Gone Fishing to cast off.';
   setText('missionTitle','GONE FISHING');
 }
 if(game.autoDriving)setText('missionTitle','AUTO-DRIVE');
 else if(pin&&!calMeeting()&&!game.missionActive&&!game.sideActive&&!garage&&!gear.active)setText('missionTitle','WAYPOINT');
 visible('hudAutoDrive',!!(roadDestination()||game.autoDriving)&&(game.canAutoDrive||game.autoDriving));
 setText('hudAutoDrive',game.autoDriving?'Stop auto-drive':'Auto-drive');
 $('hudAutoDrive').classList.toggle('engaged',game.autoDriving);
 if(following){setText('missionTitle','STORM WATCH · '+watch.count+'/3');message=watch.tracked.hint}
 const venueHere=localVenue();
 if(venueHere&&!game.sideActive&&!pin&&!following){
   const d=Math.round(dist(game.player,venueHere.door));
   message=(game.vehicle?'Park and exit to enter. ':d<4?'Entrance · ':'Walk to the entrance · '+d+' m. ')+venueHere.name;
   setText('missionTitle',venueNames[venueHere.type].toUpperCase());
 }
 visible('fieldCamera',!!watch?.canShoot&&!fallback);
 setText('objective',message);setText('region',game.district);setText('cash','$'+Math.round(game.cash).toLocaleString());setText('protag',game.protagonist);
 setText('heat',game.heat?'★'.repeat(game.heat)+(game.wantedState==='SEARCH'?' · SEARCH':''):'');$('health').style.width=clamp(game.health,0,100)+'%';
 setText('speed',Math.round(game.speedKmh*.621371));setText('carname',game.vehicleLabel+(game.fuel!==null?' · '+game.fuel+'% fuel':''));
 const room=visiting(),pump=pumpSite();visible('pumpFuel',!!pump);if(pump)setText('pumpFuel',game.fuel<100?'Fill tank · $'+game.city.price('fuel',pump):'Tank full');$('pumpFuel').disabled=game.fuel===100;const action=gear.action||(garageEligible()?'Talk to Joey':room?(typeof room[0]==='object'?'Enter '+venueNames[room[0].type].toLowerCase():room[0]==='hotel'?'Enter hotel lobby':room[0]==='marina'?'Enter marina office':room[0]==='club'?'Enter club':'Enter apartment'):game.actionLabel);setText('action',action||'Interact');visible('action',!!action);
 const moor=['boat','seaplane'].includes(game.vehicle?.style),aux=foot?'fire':moor?'anchor':'horn';if($('aux').dataset.name!==aux){icon('aux',aux);$('aux').dataset.name=aux;$('aux').setAttribute('aria-label',foot?'Fire':moor?'Anchor':'Sound horn')}
 setText('keyboard',foot?'WASD  Move    SPACE  Sprint    E  Interact    F  Fire    M  Map':'WASD  Drive    SPACE  Handbrake    E  Interact    F  Horn    M  Map');
 setText('toast',performance.now()<localNoticeUntil?localNotice:game.toast||'');
 const target=custom||game.target;if(routeAt<=clock){path=travelPath(target);routeAt=clock+.55}
 setText('navStep',game.autoDriving&&game.autoDriveStatus?game.autoDriveStatus:target?navigation():'');
 setText('ammo',foot?gear.ammo:'');maps.drawMini(game,path,custom||null);
}
function camera(dt,scene){
 const p=game.player,v=Math.abs(p.speed),isCar=!!game.vehicle;
 const plane=game.vehicle?.style==='seaplane',land=world.heightAt&&!plane&&game.vehicle?.style!=='boat';
 const floor=(x,z)=>land?world.heightAt(x,z):plane?Math.max(0,game.vehicle.y||0):0;
 const alt=floor(p.x,p.z);
 if(scene&&game.marinaActive&&game.vehicle?.style==='boat'){
   const speaker=game.people.find(q=>q.lead===game.scene.speaker);
   if(speaker){
     const other=game.people.find(q=>q.lead&&q.lead!==speaker.lead);
     const x=speaker.x*.82+(other?.x??speaker.x)*.18,z=speaker.z*.82+(other?.z??speaker.z)*.18;
     const y=(speaker.y||0)+(speaker.pose==='helm'||speaker.pose==='sit'?1.05:1.41);
     const a=p.a+(speaker.pose==='helm'?-1:1)*1.15;
     cam={x:x+Math.sin(a)*3.15,y:y+.65,z:z-Math.cos(a)*3.15,tx:x,ty:y,tz:z,fov:54};
     return cam;
   }
 }
 const damp=1-Math.exp(-dt*5);
 if(!cam)yaw=p.a;
 if(isCar)yaw+=dir(yaw,p.a)*damp;else if(!drag&&Math.abs(joyX)<.01&&Math.abs(joyY)<.01&&!keys.size&&orbitGrace<0){yaw+=dir(yaw,p.a)*Math.min(1,dt*1.7)}
 // Keep the inspection angle while parked. Ease back into chase view as the car pulls away.
 if(orbitGrace>0)orbitGrace-=dt;else if(isCar&&!drag&&v>.6){
   const moving=clamp((v-.6)/2,0,1);
   orbit-=dir(0,orbit)*(1-Math.exp(-dt*2.6*moving));orbitPitch*=Math.exp(-dt*2*moving);
 }
 let a=yaw+orbit,back=isCar?(camMode===2?12:7.7)+Math.min(v*.07,2.7):5.1,height=isCar?(camMode===2?7.4:3.3):2.5,lead=isCar?4.2:1.1,ty=isCar?1.0:1.2;
 if(scene){const i=game.scene?.index||1;a=p.a+(i%2?-.97:2.32)+Math.sin(sceneClock*.25)*.15;back=(isCar?6.6:3.6)+Math.min(1.4,sceneClock*.08);height=i%2?2.2:1.65;lead=0;ty=isCar?.9:1.1}
 else if(camMode===1&&isCar){back=-1.26;lead=13;height=1.42;ty=1.15;a=p.a+orbit}
 if(plane&&!scene&&camMode!==1){back+=6;height+=3;lead+=5}
 const pitch=scene?0:orbitPitch,forward={x:Math.sin(a),z:-Math.cos(a)},tx=p.x+forward.x*lead,tz=p.z+forward.z*lead;
 let bx=p.x-forward.x*back,bz=p.z-forward.z*back,cy=height+pitch;
 const fov=scene?53:(innerHeight>innerWidth?77:66)+Math.min(7,v*.16);
 const wanted={x:bx,y:cy+floor(bx,bz),z:bz,tx,ty:ty+floor(tx,tz),tz,fov};
 if(!cam||dist({x:cam.x,z:cam.z},p)>36)cam=wanted;else{const k=camMode===1&&!scene?1:1-Math.exp(-dt*(scene?4:12));for(const key of Object.keys(wanted))cam[key]+=(wanted[key]-cam[key])*k}
 if(land)cam.y=Math.max(cam.y,world.heightAt(cam.x,cam.z)+.35);
 if(back>0&&clipCamera)clipCamera(p,ty+alt,cam);
 return cam
}
function drawFrame(now){
 const dt=tLast?Math.min(.145,Math.max(.001,(now-tLast)/1000)):1/60;tLast=now;clock+=dt;
 if(game&&active&&!document.hidden){
  const input=sample();if(overlay==='photo'&&game.status==='play'){game.update(dt,{handbrake:true});if(game.status!=='play')closeAll()}
  if(!overlay&&game.status==='play'){game.update(dt,input);gear.tick(dt);if(pin&&!game.autoDriving&&dist(game.player,pin)<5){const name=pin.name;clearWaypoint();info('Arrived · '+name)}}
  if(game.status==='failed'&&!overlay){overlay='menu';menu()}
  const sc=game.scene,tag=sc?sc.title+'|'+sc.index:'';
  if(tag!==sceneTag){
    const previous=sceneTag;sceneTag=tag;sceneClock=0;cam=null;
    if(previous)audio.stopVoice();
    if(sc){const line=voicedLine(sc);if(line)audio.speak(line.clip,line.take)}
    refresh();
  }sceneClock+=dt;
  if(overlay!=='interior'&&(!overlay||overlay==='photo'||hudTime<=0)){
   let people=game.people;
   if(world.venuePeopleAt)people=people.concat(world.venuePeopleAt(game.time,game.player));
   if(gear.people.length)people=people.concat(gear.people);
   const harbor=world.keyLento;
   if(harbor&&dist(game.player,harbor.office)<210)people=people.concat(harbor.peopleAt(game.time,game.marinaBusyHarbor));
   if(world.oceanHotel)people=people.concat(world.oceanHotel.peopleAt(game.time,game.valetPhase,game.player));
   if(world.hotelFrontages?.length&&Math.abs(game.player.z-world.spawn.z)<680&&Math.abs(game.player.x-world.spawn.x)<270)
     people=people.concat(hotelGuests(world.hotelFrontages,game.player,game.time));
   const goal=pin||venueDoorGoal()||photoGoal()||calMeeting()||gear.target||garage&&garagePlace||game.target,frame={cam:overlay==='photo'?watch.camera():camera(dt,!!sc),weather:game.weather,reducedMotion:motionPreference.matches,player:game.player,cars:gear.truck?[...game.cars,gear.truck]:game.cars,people,day:game.day,time:clock,simTime:game.time,target:goal,items:game.items,fx:game.fx};
   if(sc){
     stageCrewConversation(frame,sc,game.vehicle,game.stageIndex,sceneClock,world.heightAt);
     if(game.valetActive)stageValetScene(frame,sc,game,world,sceneClock);
   }
   if(overlay==='photo'){
     if(game.vehicle)frame.cars=frame.cars.filter(c=>c!==game.vehicle);
     else frame.people=frame.people.filter(p=>p.lead!==game.protagonist);
     frame.target=null;frame.forceRender=watch.needsFrame;
   }
   const drawn=fallback?aerial(frame):renderer.draw(frame);
   if(overlay==='photo'&&drawn!==false)watch.capture($('world'));
  }
  radioUpdate();audio.update(game,input.throttle,coast);
  hudTime-=dt;if(hudTime<=0){refresh();hudTime=.12}
 }else if(game)audio.update({status:'ready',player:{speed:0}},0);
 nextFrame(drawFrame)
}
async function initialize(){
 try{
  if(statewide){$('home').classList.add('loadingState');setText('loadstatus','Loading the state map…');garage=false}
  const buildWorld=statewide?(await import('./state-world.js')).buildStateWorld:buildCampaign;
  try{renderer=createRenderer(canvas,buildWorld);world=renderer.world}
  catch(err){console.info('Using the software 3D renderer');const c=document.createElement('canvas');c.id='world';canvas.replaceWith(c);try{renderer=createSoftwareRenderer(c,buildWorld);world=renderer.world}catch(e){console.warn('Using the overhead renderer',e);fallback=true;world=buildWorld({box(){},tri(){},quad(){},cyl(){},water(){},material(){}})}}
  clipCamera=createCameraClip(world);

  game=createGame(world,{event:gameEvent});maps=createMaps(world,$('mini'),$('bigmap'));gear=createLoadout(game,world,info);
  if(fallback){const c=document.createElement('canvas');c.id='world';$('world').replaceWith(c);aerial=createAerial(c,world,maps)}
  if(statewide&&!fallback){
    watch=createStormWatch(world,game,{
      open(view){
        clearInput();audio.stopVoice();
        if(view==='photo'){if(game.autoDriving)game.stopAutoDrive();unpause()}else pauseAction();
        overlay=view;refresh();
      },leave:closeAll,notice:info,forecast,resetCamera(){cam=null;yaw=game.player.a},
      clearRoute(){routeAt=0},route(){cityFocus=null;clearWaypoint();routeAt=0},sound(){audio.effect('collect')}
    });
    $('fieldCamera').onclick=()=>watch.openCamera(watch.nearest);
  }
  if(world.venues?.length)openDirectory=bindDirectory(world,game,{
    open(){pauseAction();overlay='directory';refresh()},close:closeAll,travel:cityTravel,
    pin(v){const place=world.places.find(p=>p.id===v.id);choosePin(v.road,place);closeAll();info('Waypoint · '+v.name)}
  });
  garagePlace=world.places.find(p=>p.id==='garage')||world.places.find(p=>p.id==='marina');
  listPlaces();setText('loadstatus','');setText('storyText',game.canContinue?'Continue':'Play story');$('story').disabled=$('free').disabled=false;
  if(statewide){
    bindVenueMapControls(world,maps,{open:openMap,select:pinVenue,refresh,redraw:mapPaint});
    start('free');
    const url=new URL(location.href),destination=url.searchParams.get('place');
    const place=destination&&world.places.find(p=>p.id===destination);
    const trip=url.searchParams.get('activity')==='stormwatch',weather=url.searchParams.get('weather');
    const job=url.searchParams.get('job'),jobLink=['latecheckout','lowtide','gonefishing'].includes(job),resuming=(jobLink||trip||world.venues?.some(v=>v.id===destination))&&game.sideActive;
    const continuingAlbum=trip&&(watch?.tracked||watch?.count);
    if(place&&!resuming&&!continuingAlbum&&game.travelTo(place)){cityFocus=world.venues?.find(v=>v.id===place.id)||null;cam=null;yaw=game.player.a;refresh();info(place.name)}
    const time=url.searchParams.get('time');
    const driveTime=[...driveTimes].find(([name])=>name.toLowerCase()===time);
    if(driveTime&&!resuming&&!continuingAlbum){game.day=driveTime[1];game.save()}
    if(weather&&!resuming&&!continuingAlbum)game.setWeather(weather,true);
    if(trip&&!resuming&&watch)watch.start();
    if(jobLink&&!resuming){
      if(job==='gonefishing')joinFishing();else if(job==='latecheckout')trackHotel();else trackMarina();
    }
    if(resuming)info('Resumed '+game.missionTitle);
    const atlas=url.searchParams.get('atlas')==='1';
    if(atlas)openMap();
    const directory=url.searchParams.get('directory')==='1';if(directory&&openDirectory)openDirectory();
    if(!destination&&!atlas&&!time&&!jobLink&&!trip&&!weather&&!directory&&!game.vehicle){
      let savedRoom=null;try{savedRoom=JSON.parse(localStorage.getItem('ld-public-room')||'null')}catch{}
      const venue=world.venues?.find(v=>v.id===savedRoom?.id);
      if(venue&&dist(game.player,venue.door)<4.5)await goInside(venue,false,savedRoom);
    }
    if(destination||atlas||time||jobLink||trip||weather||directory){url.searchParams.delete('directory');url.searchParams.delete('weather');url.searchParams.delete('activity');url.searchParams.delete('job');url.searchParams.delete('place');url.searchParams.delete('atlas');url.searchParams.delete('time');history.replaceState(null,'',url)}
  }
  nextFrame(drawFrame)
 }catch(err){console.error(err);setText('loadstatus','The city could not start. Tap here to reload.');$('loadstatus').onclick=()=>location.reload()}
}
$('story').disabled=$('free').disabled=true;
window.addEventListener('resize',()=>{if(overlay==='atlas')nextFrame(mapPaint)});
requestAnimationFrame(()=>setTimeout(initialize,10));
