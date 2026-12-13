import {strict as assert} from 'node:assert';
import test from 'node:test';
import {buildWorld} from '../world.js';
import {createGame} from '../sim.js';
import {progressSaveKey} from '../save-slots.js';
import {getSoftwareVehicleGeometry} from '../render.js';
import {roadSpec} from '../motor-catalog.js';
import {studioMesh} from '../studio-mesh.js';
import {assembleMotor} from '../studio-motor.js';
import {finishVehicleTransition} from './helpers/vehicle-transition.js';
import {createCampaignCinema} from '../campaign-cinema.js';
import {RIGID_LOAD,carryGlass,glassKit,glassTruck,onRack,windowDetail,mountedGlass,projectWindow} from '../glazing.js';

const geometry={box(){},cyl(){},tri(){}};
const dry={x:0,y:.69,z:0,a:1.13};
function collect(draw){
  const triangles=[];
  draw({tri:(a,b,c,col,mat)=>triangles.push({points:[a,b,c],col,mat})});
  return triangles;
}
function extent(triangles){
  const p=triangles.flatMap(t=>t.points);
  return [0,1,2].map(i=>[Math.min(...p.map(q=>q[i])),Math.max(...p.map(q=>q[i]))]);
}
test('physical rack clears the cab, tucks the pane within the truck and drops both ties at the shop',()=>{
  for(const far of [false,true]){
    const shapes=far?glassKit.SunriseLo:glassKit.Sunrise;
    assert.equal(shapes.meta.pieces,far?109:193);
    const flat=studioMesh(shapes);
    const placed=onRack(shapes);
    assert.equal(placed,onRack(shapes));
    for(const [j,p] of placed.entries()){
      for(const [i,[x,y,z]] of p.vertices.entries()){
        const [u,v,w]=flat[j].vertices[i];
        const [ox,oy,oz]=p.vertices[0],q=flat[j].vertices[0];
        const before=Math.hypot(u-q[0],v-q[1],w-q[2]);
        assert.ok(Math.abs(Math.hypot(x-ox,y-oy,z-oz)-before)<1e-6);
      }
    }
    const truck=collect(g=>carryGlass(g,true,far)),rack=collect(g=>carryGlass(g,false,far));
    const [[l,r],[base,top],[front,back]]=extent(truck);
    assert.ok(l>=-1.035&&r<=1.035&&front>.357&&back<=2.514);
    assert.ok(base>1&&top>3.21&&top<3.26);
    assert.equal(truck.length,far?913:4529);
    assert.ok(truck.some(t=>t.col===glassKit.Carrier.palette.strap));
    assert.ok(!rack.some(t=>t.col===glassKit.Carrier.palette.strap));
    assert.ok(rack.length<truck.length*.35);
    for(const {col,points} of truck){
      assert.match(col,/^#[0-9a-f]{6}$/i);
      assert.ok(points.flat().every(Number.isFinite));
    }
    const rig={style:'van',livery:'sunrise'};
    const loaded=collect(g=>assembleMotor(g,roadSpec(rig),'#236668',far?'far':false));
    assert.ok(glassTruck(rig));
    rig.livery='glazier';
    const empty=collect(g=>assembleMotor(g,roadSpec(rig),'#236668',far?'far':false));
    assert.equal(loaded.length-empty.length,truck.length-rack.length);
  }
  assert.ok(!glassTruck(null));
  assert.ok(!glassTruck({style:'sport',livery:'sunrise'}));
});

test('stationary glass has two separate illuminated faces, identical in local and projected geometry',()=>{
  const site={...dry};
  assert.deepEqual([15,38,41,36,27,167].map(x=>windowDetail(site,[x,1,0])),[2,2,1,1,2,0]);
  for(const level of [1,2]){
    const raw=collect(g=>mountedGlass(g,level===1));
    const front=raw.filter(t=>t.mat===15&&t.points[0][2]<0);
    const back=raw.filter(t=>t.mat===15&&t.points[0][2]>0);
    assert.ok(front.length>96);
    assert.equal(front.length,back.length);
    assert.ok(extent(back)[2][0]>.033);
    assert.ok(extent(front)[2][1]<-.019);
    const cos=Math.cos(site.a),sin=Math.sin(site.a);
    let i=0;
    projectWindow(site,level,(points,col,mat)=>{
      const t=raw[i++];
      assert.equal(col,t.col);assert.equal(mat,t.mat);
      for(const [j,[x,y,z]] of points.entries()){
        const [u,v,w]=t.points[j];
        assert.ok(Math.hypot(cos*x+sin*z-u,y-site.y-v,cos*z-sin*x-w)<1e-6);
      }
    });
    assert.equal(i,raw.length);
  }
});

function setup(t){
  const world=buildWorld(geometry),old=globalThis.localStorage,store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  let game=createGame(world);
  game.start();game.save();
  t.after(()=>{game.destroy(true);globalThis.localStorage=old});
  const reload=patch=>{
    game.destroy();
    const data=JSON.parse(store.get(progressSaveKey));
    store.set(progressSaveKey,JSON.stringify({...data,...patch}));
    game=createGame(world);game.start();
    return game;
  };
  const drive=(p,speed=0)=>{
    const c=game.vehicle;
    Object.assign(c,{x:p.x,z:p.z,speed,lateral:0});
    Object.assign(game.player,{x:p.x,z:p.z,speed});game.update(.016);
  };
  const walk=p=>{
    Object.assign(game.player,{x:p.x,z:p.z,speed:0});
    game.update(.016);
  };
  const door=()=>{game.act('interact');finishVehicleTransition(game)};
  return {world,reload,drive,walk,door};
}

test('a pre-carrier save can still finish Sugar Glass with its old car, damage and three original stage numbers',t=>{
  const {reload,drive}=setup(t);
  let g=reload({storyScene:null,missionOn:true,story:4,stage:1,cargo:63,storyVan:null});
  assert.equal(g.cargo,63);
  assert.equal(g.stageIndex,1);
  assert.ok(!glassTruck(g.vehicle));
  drive(g.target);
  assert.equal(g.stageIndex,2);assert.equal(g.cargo,63);
  g=reload();
  assert.equal(g.cargo,63);
  const p=g.target;
  assert.match(p.name,/Ambrosia/);
  drive(p,9);
  assert.equal(g.stageIndex,2);
  drive(p);assert.equal(g.completed,5);assert.ok(g.sunriseWindow);
  assert.equal(g.status,'scene');
  assert.equal(g.scene.speaker,'Rosa');
});

test('boarding, returning to the truck and retrying an interrupted delivery preserve a single carrier',t=>{
  const {reload,walk,door,drive}=setup(t);
  let game=reload({storyScene:null,missionOn:true,story:4,stage:0,storyVan:null,style:null});
  walk(game.target);game.act('interact');
  assert.ok(game.boarding);game=reload();finishVehicleTransition(game);
  assert.equal(game.stageIndex,1);
  assert.equal(game.vehicleLabel,'Rosa’s glazing truck');
  assert.equal(game.cars.filter(glassTruck).length,1);
  drive(game.target);assert.equal(game.stageIndex,2);
  door();assert.ok(!game.vehicle);
  game=reload();
  assert.equal(game.target.livery,'sunrise');
  assert.equal(game.cars.filter(glassTruck).length,1);
  game=reload({cargo:0});
  game.update(.01);
  assert.equal(game.status,'failed');
  game.act('retry');
  assert.equal(game.cargo,100);
  assert.equal(game.vehicle.livery,'sunrise');
  assert.equal(game.cars.filter(glassTruck).length,1);
  drive(game.target);
  assert.equal(game.completed,5);
  assert.equal(game.vehicle.livery,'glazier');assert.ok(!game.vehicle.storyTruck);
  const pane=game.sunriseWindow;
  assert.ok(pane&&pane.z>-186.9);
  assert.equal(game.cars.filter(glassTruck).length,1);
  game=reload();
  assert.deepEqual(game.sunriseWindow,pane);
  assert.equal(game.vehicle.livery,'glazier');
});

test('a bodywork impact leaves the sheet rigid inside the rack through loading and unloading',()=>{
  for(const livery of ['sunrise','glazier']){
    const body=crush=>getSoftwareVehicleGeometry('van','#236668',crush,livery);
    const before=body(null),after=body([.42,.49,.21,.54]);
    let touched=0,bed=0;
    for(let i=0;i<before.length;i+=10){
      const moved=before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2];
      if(before[i+9]===RIGID_LOAD){
        assert.ok(!moved);bed++;
      }else if(moved)touched++;
    }
    assert.ok(touched>20&&bed>500);
  }
});

test('the final camera frames the actual window and Rosa and honours reduced motion',()=>{
  const pane={...dry,x:-217,z:14},scene={title:'Sugar Glass',speaker:'Rosa',direction:{episode:'Sugar Glass',beat:'outro'}};
  const saved={sunriseWindow:pane,player:{x:-121,z:17}};
  const director=createCampaignCinema({heightAt:()=>0});
  const shot=(time,reducedMotion)=>{
    const f={cars:[],people:[],reducedMotion,target:pane,items:[]};
    assert.ok(director.stage(f,scene,saved,time));
    assert.equal(f.people[0].cinemaName,'Rosa');
    assert.equal(f.sunriseWindow,pane);
    assert.equal(f.target,null);
    return f.cam;
  };
  assert.notDeepEqual(shot(0),shot(2));
  assert.deepEqual(shot(0,true),shot(2,true));
  assert.deepEqual(shot(3,true),shot(5,true));
  const close=shot(3);
  assert.ok(Math.hypot(close.tx-pane.x,close.tz-pane.z)<.08);
  assert.deepEqual(saved.player,{x:-121,z:17});
});
