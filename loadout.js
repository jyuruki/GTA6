// The shop, ammunition and optional encounter all use the same loadout.

const stock={
 sidearm:{name:'Sidearm',capacity:12,price:0},
 moreland:{name:'Moreland 850',capacity:6,price:350},
 mediator:{name:'Mediator',capacity:18,price:450}
};
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const normAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function createLoadout(game,world,notice){
 const inventoryKey=world.kind==='state'?'leonida-drive.state-loadout.1':'leonida-drive.loadout.1';
 const counter=world.places.find(p=>p.id==='tackle');let loaded={};
 try{loaded=JSON.parse(localStorage.getItem(inventoryKey)||'{}')||{}}catch{}
 const unlocked=new Set(['sidearm',...(Array.isArray(loaded.owned)?loaded.owned.filter(k=>stock[k]):[])]);
 let equipped=unlocked.has(loaded.equipped)?loaded.equipped:'sidearm',rounds={},reserve={},reloading=0;
 for(const [k,w] of Object.entries(stock)){rounds[k]=Math.min(w.capacity,Math.max(0,Number.isInteger(loaded.rounds?.[k])?loaded.rounds[k]:w.capacity));reserve[k]=Math.max(0,Number.isInteger(loaded.reserve?.[k])?loaded.reserve[k]:w.capacity*3)}
 let stage=['shop','encounter'].includes(loaded.stage)?loaded.stage:'',complete=!!loaded.complete,enemies=[],truck=null,hitTimer=0;
 function save(){try{localStorage.setItem(inventoryKey,JSON.stringify({owned:[...unlocked],equipped,rounds,reserve,stage,complete,remaining:enemies.filter(e=>!e.down).length}))}catch{}}
 function spawn(n=3){const ox=counter.x,oz=counter.z;truck={x:ox+11,z:oz+2.2,a:-Math.PI/2,style:'suv',color:'#464350',speed:0};enemies=Array.from({length:n},(_,i)=>({x:ox+7+i*1.4,z:oz+(i%2?2:-2),a:-Math.PI/2,color:['#e5b584','#627b77','#9896ac'][i],walk:i,hp:2,down:false}));hitTimer=1}
 if(stage==='encounter')spawn(Math.max(1,Math.min(3,Number(loaded.remaining)||3)));
 const storeRange=()=>!!counter&&!game.vehicle&&d(game.player,counter)<10;
 const nearest=()=>enemies.filter(e=>!e.down).sort((a,b)=>d(a,game.player)-d(b,game.player))[0];
 function start(){stage='shop';if(game.protagonist!=='Jason')game.act('switch');save();notice('Meet Andrew at Chuck’s Tackle & Shot in Key Lento.')}
 function stop(){stage='';enemies=[];truck=null;save()}
 function purchase(kind){
  if(!storeRange())return false;const spec=stock[kind];if(!spec)return false;
  if(!unlocked.has(kind)){if(game.cash<spec.price){notice('You need $'+spec.price+' for the '+spec.name+'.');return false}game.cash-=spec.price;unlocked.add(kind)}
  equipped=kind;rounds[kind]=spec.capacity;reserve[kind]=Math.max(reserve[kind],spec.capacity*3);
  if(stage==='shop'&&kind!=='sidearm'){stage='encounter';spawn()}
  game.save();save();return true
 }
 function reload(){
  if(reloading||rounds[equipped]===stock[equipped].capacity)return false;
  if(reserve[equipped]<=0){notice('Out of spare ammo. Restock at Chuck’s in Key Lento.');return false}
  reloading=1.05;notice('Reloading…');return true
 }
 function fire(){
  if(reloading)return;if(rounds[equipped]===0){reload();return}
  if(!game.fireWeapon(equipped))return;rounds[equipped]--;save();
  if(stage!=='encounter')return;
  const p=game.player,range=equipped==='mediator'?32:equipped==='moreland'?18:23;
  const hits=enemies.filter(e=>!e.down&&d(e,p)<range&&Math.abs(normAngle(Math.atan2(e.x-p.x,p.z-e.z)-p.a))<(equipped==='moreland'?.72:.50)).sort((a,b)=>d(a,p)-d(b,p));
  if(hits.length){const hit=hits[0];hit.hp-=equipped==='sidearm'?1:2;hit.down=hit.hp<=0;save()}
  if(!nearest())finish('Donnie called. The crew has cleared out.');
 }
 function finish(msg){stage='';complete=true;enemies=[];truck=null;game.save();save();notice('Gear Up complete · '+msg)}
 function tick(dt){
  if(reloading){reloading=Math.max(0,reloading-dt);if(!reloading){const n=Math.min(stock[equipped].capacity-rounds[equipped],reserve[equipped]);rounds[equipped]+=n;reserve[equipped]-=n;save()}}
  if(stage!=='encounter')return;const p=game.player;
  if(game.status==='failed'){finish('Donnie called the crew off.');return}
  hitTimer-=dt;for(const e of enemies){if(e.down)continue;const gap=d(e,p);if(gap>48)continue;e.a=Math.atan2(p.x-e.x,e.z-p.z);if(gap>2.3){const t=Math.min(gap-2.3,dt*1.85),nx=e.x+Math.sin(e.a)*t,nz=e.z-Math.cos(e.a)*t;
    const clear=(x,z)=>world.ground(x,z)!=='water'&&!world.blocks.some(b=>Math.abs(x-b.x)<b.w/2+.3&&Math.abs(z-b.z)<b.d/2+.3);
    if(clear(nx,e.z))e.x=nx;if(clear(e.x,nz))e.z=nz;e.walk+=dt*6}
   if(gap<3&&!game.vehicle&&hitTimer<=0){hitTimer=1.1;game.health=Math.max(0,game.health-5);game.fx.push({type:'spark',x:p.x,z:p.z,life:.2})}}
 }
 function restock(){if(!storeRange())return false;if(game.cash<25){notice('A refill costs $25.');return false}game.cash-=25;reserve[equipped]+=stock[equipped].capacity*3;game.save();save();return true}
 return {start,stop,fire,reload,tick,purchase,restock,get active(){return !!stage},get complete(){return complete},get stage(){return stage},get owned(){return [...unlocked]},get equipped(){return equipped},
 get ammo(){return stock[equipped].name+'  '+rounds[equipped]+' / '+reserve[equipped]},get people(){return enemies.filter(e=>!e.down)},get truck(){return truck},get inRange(){return storeRange()},
 get action(){return storeRange()&&stage!=='encounter'?'Talk to Andrew':''},get target(){return stage==='shop'?counter:stage==='encounter'?nearest():null},
 get objective(){return stage==='shop'?'Go to Chuck’s in Key Lento. Get out and buy a longarm from Andrew.':'On foot, face the approaching Kingfishers and tap Fire. '+enemies.filter(e=>!e.down).length+' remaining.'},
 choose(k){if(unlocked.has(k)){equipped=k;reloading=0;save()}},stock}
}
