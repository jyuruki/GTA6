import {weapons as stock} from './armory.js';
import {progressKeys,openProgressStorage} from './save-slots.js';
// The shop, ammunition and optional encounter all use the same loadout.

export const salesCounter={x:0,z:-.98},clerkPosition={x:0,z:-3.46};

const weaponIds=Object.keys(stock);
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createLoadout(game,world,notice){
 const owner=game.protagonist,storage=openProgressStorage(),inventoryKey=progressKeys.loadout(owner);
 const counter=world.places.find(p=>p.id==='tackle');let loaded={};
 try{loaded=JSON.parse(storage.getItem(inventoryKey)||'{}')||{}}catch{}
 const unlocked=new Set(['sidearm',...(Array.isArray(loaded.owned)?loaded.owned.filter(k=>stock[k]):[])]);
 let equipped=unlocked.has(loaded.equipped)?loaded.equipped:'sidearm',rounds={},reserve={},reloading=0;
 for(const [k,w] of Object.entries(stock)){rounds[k]=Math.min(w.capacity,Math.max(0,Number.isInteger(loaded.rounds?.[k])?loaded.rounds[k]:w.capacity));reserve[k]=Math.max(0,Number.isInteger(loaded.reserve?.[k])?loaded.reserve[k]:w.capacity*3)}
 let stage=counter&&['shop','encounter'].includes(loaded.stage)?loaded.stage:'',complete=!!loaded.complete,enemies=[],hitTimer=1,progress='';
 function roster(){
  return enemies.map(e=>({id:e.id,x:e.x,z:e.z,a:e.a,hp:e.hp,health:e.health,
   color:e.color,blood:e.blood,down:e.down,downAge:e.down?Math.max(0,game.time-e.fellAt)||0:0}));
 }
 function save(){try{storage.setItem(inventoryKey,JSON.stringify({owned:[...unlocked],equipped,rounds,reserve,stage,complete,remaining:enemies.filter(e=>!e.down).length,rivals:roster()}))}catch{}}
 function spawn(n=3){
  if(!counter)return;
  enemies=Array.from({length:n},(_,i)=>({id:'kingfisher-'+i,rival:true,x:counter.x+7+i*1.4,z:counter.z+(i%2?2:-2),
   a:-Math.PI/2,color:['#e5b584','#627b77','#9896ac'][i],walk:i,hp:2,health:100,down:false}));
  hitTimer=1;progress=enemies.map(e=>e.hp).join('/');
 }
 if(counter&&Array.isArray(loaded.rivals)){
  enemies=loaded.rivals.slice(0,3).filter(e=>Number.isFinite(e?.x)&&Number.isFinite(e.z)&&Number.isFinite(e.hp)).map((e,i)=>{
   const hp=Math.max(0,Math.min(2,e.hp)),down=hp===0,age=Math.max(0,Number(e.downAge)||0);
   return {...e,id:'kingfisher-'+i,a:Number(e.a)||0,rival:true,hp,health:hp*50,down,incapacitated:down,
    walk:0,pose:down?(age>=.55?'down':'collapse'):undefined,actionT:Math.min(1,age/.55),fellAt:down?game.time-age:undefined};
  });
 }
 if(stage==='encounter'&&!enemies.length)spawn(Math.max(1,Math.min(3,Number(loaded.remaining)||3)));
 const shops=(world.venues||[]).filter(v=>v.type==='gunshop');
 function shop(){
  const inside=shops.find(s=>s.id===game.interior?.id);
  return inside||shops.reduce((nearest,s)=>!nearest||d(game.player,s.door)<d(game.player,nearest.door)?s:nearest,null);
 }
 function storeRange(){
  if(game.vehicle||game.boarding||!['play','pause'].includes(game.status)||game.interior?.section!=='entry')return false;
  const venue=shops.find(s=>s.id===game.interior.id);
  return !!venue&&d(game.player,venue.footprints[0].toWorld(salesCounter))<2.04;
 }
 function staffed(){
  if(!world.indoorPeopleAt)return true;
  const venue=shops.find(s=>s.id===game.interior?.id);
  if(!venue)return false;
  const clerk=game.streetActors().find(p=>p.indoorSite===venue.id&&p.role==='shopkeeper');
  return !!clerk&&!clerk.incapacitated&&!clerk.duel&&!clerk.returning&&
    d(clerk,venue.footprints[0].toWorld(clerkPosition))<1.8;
 }
 const nearest=()=>enemies.filter(e=>!e.down).sort((a,b)=>d(a,game.player)-d(b,game.player))[0];
 function start(){if(!counter)return;stage='shop';save();notice('Meet Andrew at Chuck’s Tackle & Shot in Key Lento.')}
 function stop(){stage='';enemies=[];save()}
 function purchase(kind){
  if(!storeRange()||!staffed())return false;const spec=stock[kind];if(!spec||(!unlocked.has(kind)&&spec.price===undefined))return false;
  if(!unlocked.has(kind)){if(game.cash<spec.price){notice('You need $'+spec.price+' for the '+spec.name+'.');return false}game.cash-=spec.price;unlocked.add(kind)}
  equipped=kind;reloading=0;
  if(stage==='shop'&&kind!=='sidearm'){stage='encounter';spawn()}
  game.save();save();return true
 }
 const weapon=()=>game.vehicle?'sidearm':equipped;
 // Unlocking the campaign kit does not turn its saved ammunition infinite.
 const unlimited=()=>!!game.freePlaySlot;
 let reloadWeapon=null,reloadTravel=null;
 function grantFreePlayKit(){
  if((!game.freePlaySlot&&!(game.completed>=2))||unlocked.size===weaponIds.length)return;
  for(const key of weaponIds)unlocked.add(key);
  save();
 }
 grantFreePlayKit();
 function reload(){
  const k=weapon();
  if(unlimited()||reloading||!game.canShoot||rounds[k]===stock[k].capacity)return false;
  if(reserve[k]<=0){notice('Out of spare ammo. Mark a gun store under Journal → Player → Loadout.');return false}
  if(!game.beginReload())return false;reloading=1.05;reloadWeapon=k;reloadTravel=!!game.vehicle;return true
 }
 function resolveEncounter(){
  if(stage!=='encounter')return;
  const state=enemies.map(e=>e.hp).join('/');
  if(!nearest()){finish('Donnie called. The crew has cleared out.');return}
  if(progress!==state){progress=state;save()}
 }
 function fire(view){
  const k=weapon();
  if(reloading||!game.canShoot)return false;
  if(!unlimited()&&!rounds[k]){reload();return false}
  if(!game.fireWeapon(k,view,enemies))return false;
  if(!unlimited())rounds[k]--;resolveEncounter();save();return true;
 }
 function melee(view,kind='melee'){
  if(reloading||!game.melee(view,enemies,kind))return false;
  resolveEncounter();return true;
 }
 function finish(msg){stage='';complete=true;enemies=enemies.filter(e=>e.down);game.save();save();notice('Gear Up complete · '+msg)}
 function tick(dt){
  grantFreePlayKit();
  if(reloading&&(game.boarding||!game.canShoot||reloadTravel!==!!game.vehicle))reloading=0;
  if(reloading){reloading=Math.max(0,reloading-dt);if(!reloading){const k=reloadWeapon,n=Math.min(stock[k].capacity-rounds[k],reserve[k]);rounds[k]+=n;reserve[k]-=n;save()}}
  let settled=false;
  for(const e of enemies)if(e.down){
   e.fellAt??=game.time;e.incapacitated=true;
   const phase=(game.time-e.fellAt)/.55;
   if(phase>=1&&e.pose!=='down')settled=true;
   e.pose=phase<1?'collapse':'down';e.actionT=Math.min(1,phase);e.speed=e.walk=0;
  }
  if(settled)save();
  if(stage!=='encounter')return;
  resolveEncounter();if(!stage)return;
  const p=game.player;
  if(game.status==='failed'){finish('Donnie called the crew off.');return}
  hitTimer-=dt;for(const e of enemies){if(e.down)continue;const gap=d(e,p);if(gap>48)continue;
   if(e.hitUntil>game.time){e.pose='hitBody';e.actionT=1-(e.hitUntil-game.time)/.32;continue}
   e.pose=gap<2.8?'punch':undefined;e.actionT=Math.max(0,Math.min(1,1-hitTimer/1.1));e.a=Math.atan2(p.x-e.x,e.z-p.z);if(gap>1.72){const t=Math.min(gap-1.72,dt*1.85),nx=e.x+Math.sin(e.a)*t,nz=e.z-Math.cos(e.a)*t;
    const clear=(x,z)=>world.ground(x,z)!=='water'&&!world.blocks.some(b=>Math.abs(x-b.x)<b.w/2+.3&&Math.abs(z-b.z)<b.d/2+.3);
    if(clear(nx,e.z))e.x=nx;if(clear(e.x,nz))e.z=nz;e.walk+=dt*6}
   if(gap<2.1&&game.canFight&&hitTimer<=0&&game.clearStreetLine(e,p)){hitTimer=1.1;game.takeMeleeHit(5);game.fx.push({type:'spark',x:p.x,z:p.z,life:.2})}}
 }
 function restock(k=equipped){
  if(!storeRange()||!staffed()||!unlocked.has(k))return false;
  const w=stock[k];
  if(game.cash<w.boxPrice)return false;
  game.cash-=w.boxPrice;reserve[k]+=w.box;game.save();save();return true;
 }
 return {start,stop,fire,melee,punch:view=>melee(view,'punch'),owner,save,get canRepeatFire(){return !reloading&&(unlimited()||rounds[weapon()]>0||reserve[weapon()]>0)},candidates:()=>game.aimCandidates(enemies),heavy:view=>melee(view,'heavy'),meleeLabel:view=>game.meleeLabel(view,enemies),meleeTarget:(view,heavy)=>game.aimTarget(heavy?'heavy':'melee',view,enemies),reload,tick,purchase,restock,aim:view=>game.aimTarget(weapon(),view,enemies),get reloading(){return reloading>0},get canReload(){const k=weapon();return !unlimited()&&!reloading&&rounds[k]<stock[k].capacity&&reserve[k]>0},get active(){return !!stage},get complete(){return complete},get stage(){return stage},get owned(){return weaponIds.filter(k=>unlocked.has(k))},get equipped(){return equipped},
 get infiniteAmmo(){return unlimited()},get ammo(){if(reloading)return 'Reloading…';const k=weapon();return stock[k].name+'  '+(unlimited()?'∞':rounds[k]+' / '+reserve[k])},get people(){return enemies},get inRange(){return storeRange()},get staffed(){return staffed()},get shop(){return shop()},
 spares(k){return reserve[k]??0},get target(){return stage==='shop'?(shop()?.door||counter):stage==='encounter'?nearest():null},
 get objective(){return stage==='shop'?'Go to Chuck’s in Key Lento. Get out and buy a longarm from Andrew.':'On foot, face the approaching Kingfishers and tap Shoot or press F. '+enemies.filter(e=>!e.down).length+' remaining.'},
 choose(k){if(unlocked.has(k)){equipped=k;reloading=0;save()}},stock}
}
