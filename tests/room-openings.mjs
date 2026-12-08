import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {createCollisionWorld} from '../physics.js';
import {move} from '../interior.js';
import {openFloor,routeToNode} from '../venue-routes.js';
import {legacyPlacement,storyRoomMarks} from '../legacy-sites.js';
import {attachRoomView,doorCorners,doorDepth,exteriorHalfSpace} from '../room-street.js';

const mesh={box(){},tri(){},cyl(){},water(){},quad(){},material(){}};
const campaign=buildWorld(mesh),state=buildStateWorld(mesh);
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,`${a} is outside tolerance of ${b}`);

test('each story entrance shares an unobstructed threshold and one rigid transform with its room',()=>{
 for(const [kind,world,approach] of [
  ['club',campaign,campaign.places.find(p=>p.id==='hearts')],['apartment',campaign,campaign.places.find(p=>p.id==='bayside')],
  ['club',state,state.places.find(p=>p.id==='hearts')],['apartment',state,state.places.find(p=>p.id==='bayside')],
  ['marina',state,state.keyLento.door],['hotel',state,state.oceanHotel.door]
 ]){
  const phys=createCollisionWorld(world),site=legacyPlacement(world,kind),door=site.threshold,mapped=site.toWorld(site.entryLocal);
  assert(distance(mapped,door)<1e-8);close(mapped.a,door.a);
  for(let i=0;i<=70;i++){
    const t=i/70,p={x:approach.x+t*(door.x-approach.x),z:approach.z+t*(door.z-approach.z)};
    assert.ok(!phys.hit(p,.36),`${kind} blocks a pedestrian between the curb and threshold at ${JSON.stringify(p)}`);
  }
  const p={x:site.entryLocal.x+.3,z:site.entryLocal.z-2,y:0,a:2.7},out=site.toWorld(p),back=site.toLocal(out),surface={};
  close(back.x,p.x);close(back.z,p.z);close(back.a,p.a);close(doorDepth(door,out),2);
  let cam;
  attachRoomView(surface,site.entryLocal,site.toWorld,door,{view(c){cam=c;return 'street'}});
  assert.equal(surface.streetView({...p,pitch:.24},{eye:1.61,fov:63,opening:surface.streetDoor}),'street');
  close(cam.x,out.x);close(cam.z,out.z);close(cam.y,out.y+1.61);close(cam.ty-cam.y,10*Math.tan(.24));
  close(Math.sin(out.a),(cam.tx-cam.x)/10);assert.equal(cam.fov,63);
 }
});

test('exterior walls and furniture leave the real lobby and office walkways clear',()=>{
 const checks=[
  [campaign,'club',[[-6,8.1],[6,8.1]]],
  [campaign,'apartment',[[-3.6,3.4],[3.6,3.4]]],
  [state,'club',[[-6,8.1],[6,8.1],[storyRoomMarks.club.x,storyRoomMarks.club.z]]],
  [state,'apartment',[[-3.6,3.4],[3.6,3.4],[storyRoomMarks.apartment.x,storyRoomMarks.apartment.z]]],
  [state,'hotel',[[-6.4,2.8],[6.2,.2]]],
  [state,'marina',[[3.4,-3.4],[-2.9,-3.4],[2.9,-.3]]]
 ];
 for(const [world,kind,points] of checks){
   const placement=legacyPlacement(world,kind),collision=createCollisionWorld(world);
   for(const [x,z] of points)assert(!collision.hit(placement.toWorld({x,z}),.24),kind+' wall intrudes on room at '+x+','+z);
 }
});

test('state transfer and tackle vehicles have drivable paths from their streets to their marked bays',()=>{
 const physics=createCollisionWorld(state);
 for(const [id,bay,style] of [['rialto',state.transferBay,'van'],['tackle',state.tackleBay,'suv']]){
  const curb=state.places.find(p=>p.id===id);
  assert.ok(distance(bay,curb)<22,id+' has a forecourt bay');
  for(let i=0;i<=30;i++){
   const t=i/30,body={style,a:bay.a,x:curb.x+(bay.x-curb.x)*t,z:curb.z+(bay.z-curb.z)*t};
   assert.ok(physics.canPlace(body,[],'land'),id+' driveway blocked at '+t);
  }
 }
 for(const id of ['motel','garage','hearts','bayside']){
  const place=state.places.find(p=>p.id===id);
  assert.ok(place.grid&&physics.canPlace({...place,style:'sedan'},[],'land'),'missing arrival at '+id);
 }
});

test('the street renderer cuts only the indoor side of the facade, including crossing triangles',()=>{
 const d={x:3,z:4,y:.2,a:.7,width:2.4,height:2.9},corners=doorCorners(d);
 for(const [x,,z] of corners)close(doorDepth(d,{x,z}),0);
 close(Math.hypot(corners[1][0]-corners[0][0],corners[1][2]-corners[0][2]),d.width);
 close(corners[2][1]-corners[0][1],d.height);
 const plane={x:0,z:0,nx:0,nz:-1},clipped=exteriorHalfSpace([[-1,1,-1],[1,1,1],[-1,1,1]],plane);
 assert.equal(clipped.length,4);assert(clipped.every(p=>p[2]>=0));assert.equal(clipped.filter(p=>p[2]===0).length,2);
 assert.deepEqual(exteriorHalfSpace([[0,0,-5],[1,0,-1],[0,1,-2]],plane),[]);
});

test('club meeting and apartment keys play in place, survive a mid-scene reload and advance exactly once',()=>{
 const prior=globalThis.localStorage,memory=new Map();
 globalThis.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 try{
  let g=createGame(campaign);g.start('story');g.act('skip');
  for(const [kind,label,index] of [['club','Meet Dre’Quan',1],['apartment','Take keys',3]]){
   if(!g.vehicle){
    const v=g.cars.filter(c=>c.driver===null).sort((a,b)=>distance(a,g.player)-distance(b,g.player))[0];
    Object.assign(g.player,{x:v.x,z:v.z});g.act('interact');finishVehicleTransition(g);assert(g.vehicle);
   }
   const curb=g.target;Object.assign(g.vehicle,{x:curb.x+5,z:curb.z,a:0,speed:0});
   Object.assign(g.player,{x:g.vehicle.x,z:g.vehicle.z});g.update(1/60);
   assert.equal(g.stageIndex,index);g.act('interact');finishVehicleTransition(g);assert.equal(g.vehicle,null);
   const site=legacyPlacement(campaign,kind),door=site.threshold;
   for(let i=0;i<360&&distance(g.player,door)>.17;i++){
    const a=Math.atan2(door.x-g.player.x,g.player.z-door.z);
    g.update(1/30,{moveY:.65,viewAngle:a});
   }
   assert(distance(g.player,door)<.2,'street walk to '+kind);assert.equal(g.actionLabel,label);
   const local={...site.entryLocal,z:site.entryLocal.z-2.5,a:.71,pitch:.19};
   const rec={id:kind,section:'entry',legacy:true,objective:true,...local};
   assert(g.syncInterior(site.toWorld(local),rec));g.save();g.destroy();g=createGame(campaign);g.resume();
   assert.equal(g.interior.id,kind);assert.equal(g.interior.objective,true);assert.equal(g.stageIndex,index);
   g.act('interact');assert.equal(g.status,'play','no handoff at the entrance');
   const mark={...storyRoomMarks[kind],a:.71},pose=site.toWorld(mark);
   assert(g.syncInterior(pose,{...rec,...mark}));g.act('interact');
   assert.equal(g.status,'scene');assert.equal(g.interior.id,kind);
   assert.equal(g.scene.beat,kind==='club'?'meeting':'outro');
   const money=g.cash;g.destroy();g=createGame(campaign);g.resume();
   assert.equal(g.interior.id,kind);assert.equal(g.status,'scene');assert(distance(g.player,pose)<.01);
   g.act('skip');
   if(kind==='club')assert.equal(g.stageIndex,2);
   else{assert.equal(g.scene.title,'Getaway Driver');g.act('skip');assert.equal(g.completed,1)}
   assert.equal(g.status,'play');assert.equal(g.cash,money);
   assert.equal(g.interior.id,kind);assert(distance(g.player,pose)<.01);
   g.leaveInterior(site.exteriorDoor);

  }
  // The same apartment is a free-roam home after the first episode. A saved
  // visit must keep its original intent so resting cannot advance another job.
  g.act('roam');
  const home=legacyPlacement(campaign,'apartment'),local={...home.entryLocal,z:4.9,a:1};
  assert(g.syncInterior(home.toWorld(local),{id:'apartment',section:'entry',legacy:true,objective:false,...local}));
  g.save();g.destroy();g=createGame(campaign);g.start('free');
  assert.equal(g.interior.objective,false);g.leaveInterior(home.threshold);
  assert.equal(g.missionActive,false);assert.equal(g.completed,1);g.destroy();
 }finally{globalThis.localStorage=prior}
});

test('a player pressed against the apartment console can still route back through the front door',()=>{
 const scene={bounds:[-6.57,6.57,-7.72,5.2],obstacles:[{l:-2.48,r:.52,n:3.52,s:4.32}]};
 const door={x:.09,z:5.2},p={...door};
 for(let i=0;i<75;i++)move(scene,p,0,-.013);
 assert(openFloor(scene,p.x,p.z));assert(p.z<4.58);
 assert.deepEqual(routeToNode(scene,p,door),[door]);
});
