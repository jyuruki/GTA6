import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bowlingAlley,laneY,foul,headPin,lanePosition,laneMesh,visitLanes,projectLane,rack,hallEnclosed} from '../bowling-alley.js';
import {covers,laneTags} from '../lane-finish.js';
import {resinBrush} from '../lane-resin.js';
import {alleyState} from '../lane-light.js';
import {pinMask,pinsetter,sweptPin,railY,onRail,returnBall,cycleTime} from '../lane-cycle.js';
import {lampBits,boardDigits,laneDisplay} from '../lane-score.js';
import {createBowling} from '../bowling.js';
import {sportBasis,equipment} from '../sport-art.js';
import {paintPanel,panelGeometry} from '../court-paint.js';
import {packMesh} from '../mesh-buffer.js';
import {studioMesh} from '../studio-mesh.js';
import hall from '../studio-lanes.js';

const near=(a,b,e=.00001)=>assert(Math.abs(a-b)<e,a+' != '+b);
function installation(a=1.1,id='beach-lanes'){
  const site={x:5534.117,z:-278.833,a,id,kind:'bowling',baseY:.17};
  const roads={lights:[],solids:[]},roofs=[],floors=[];
  const g={rainRoof(...p){roofs.push(p)},pave(...p){floors.push(p)}};
  site.point=bowlingAlley(g,site,roads);
  return {site,roofs,floors,...roads};
}
function play(site,mode='solo',checkpoint){
  const sounds=[],results=[];
  const game=createBowling(site,mode,{
    dye:1,checkpoint,sound:name=>sounds.push(name),finish:o=>results.push(o),
    athlete:i=>i?{id:'sam',role:'athlete',portrait:'Emil',color:'#157774'}:{lead:'Lucia',outfit:'coast',id:'home'}
  });
  return {game,sounds,results};
}
const point=p=>[p.x,p.y,p.z];

test('the Blender layout keeps its floor, roof, seating, collision and pitch on rotated sites',()=>{
  for(const [i,id] of ['beach-lanes','bayside-lanes','gellhorn-lanes'].entries()){
    const {site,roofs,floors,lights,solids}=installation(.879+i*2.761,id);
    const {world}=sportBasis(site);
    const {house}=site;
    assert.equal(house.dye,i);
    assert.equal(house.parts.length,hall.Mariner.meta.parts.length+11);
    assert.equal(house.seats.length,2);
    assert.equal(house.returns.length,2);
    assert.equal(house.heads.length,5);
    assert.equal(lights.length,5);
    assert(lights.every(x=>x.alley));
    assert.equal(roofs.length,2);
    assert.equal(floors.length,6);
    const entrance=lanePosition(site,[site.point.x,site.baseY,site.point.z]);
    near(entrance[0],0);near(entrance[2],hall.Mariner.meta.entry);
    assert.equal(solids.length,hall.Mariner.meta.parts.reduce((n,p)=>n+(hall[p.model].meta.solids?.length||0),0));
    for(const p of solids){
      const c=Math.cos(p.a),s=Math.sin(p.a);
      for(let k=0;k<=30;k++){
        const {x,z}=world(0,0,-16+k*.171);
        const dx=x-p.x,dz=z-p.z;
        assert(Math.abs(c*dx+s*dz)>p.w*.5+.48||Math.abs(c*dz-s*dx)>p.d*.5+.48);
      }
    }
    for(const [k,f] of floors.slice(0,5).entries()){
      const [a,b,c]=f.slice(0,3).map(p=>lanePosition(site,p));
      near(b[0]-a[0],1.067);near((a[0]+b[0])*.5,(k-2)*2.56);
      near(a[1],laneY);near(b[2],-10.24);near(c[2],13.94);
      near(headPin-foul,18.288);
    }
    for(const p of house.parts.filter(p=>p.extents)){
      const [x,y,z,r]=hall[p.model].meta.bounds;
      for(const b of studioMesh(hall[p.model]))for(const v of b.vertices){
        const delta=[v[0]-x,v[1]-y,v[2]-z];
        assert(delta.every((d,j)=>Math.abs(d)<p.extents[j]));
        assert(Math.hypot(...delta)<r);
      }
    }
  }
});

test('all four resin colours, enamel and both painted surfaces survive signed-short packing',()=>{
  const materials=new Set();
  function check(id){
    const p=packMesh([0,0,0,0,1,0,1,1,1,id]);
    const packed=new Int16Array(p)[9];
    assert.equal(packed,id);assert(id>171);
    materials.add(packed);
  }
  const g={tri(a,b,c,color,mat){if(mat>=40)check(mat)}};
  for(let i=0;i<covers.length;i++)equipment(g,'RackBall',p=>p,i);
  equipment(g,'Pin',p=>p);
  for(const model of ['SugarMaple','Mirage']){
    const art=hall[model],surface=panelGeometry(art,model);
    const planes=surface.flatMap(p=>p.faces.filter(f=>f.overlay));
    assert.equal(planes.length,1);assert.equal(planes[0].ids.length,4);
    for(const size of [512,1024,2048]){
      const {pixels,w,h}=paintPanel(model,art.palette,size);
      assert.equal(w*h,pixels.length);
      assert(!pixels.includes(0));
      assert(pixels.every(p=>(p>>>24)===255));
      assert(new Set(pixels).size>=12);
    }
    laneMesh(g,{model,dye:1},2);
  }
  assert.deepEqual([...materials].sort((a,b)=>a-b),[192,193,194,195,laneTags.pin,laneTags.maple,laneTags.mural]);
});

test('the two physical scoreboards and each deck light report the live sheet and pin IDs',()=>{
  assert.deepEqual(boardDigits({frame:10,total:300,standing:0}),[1,0,3,0,0,0,0]);
  const {site}=installation();
  const {game}=play(site,'versus');
  game.press('primary');game.update(.752);game.release('primary');
  for(let n=0;n<133&&game.phase!=='review';n++)game.update(.05);
  assert.equal(game.phase,'review');
  const {lane,actors}=game.view(1.7);
  assert.equal(actors.length,5);assert.equal(actors[2].id,'sam');
  assert(actors.slice(1).every(p=>p.pose==='ride'&&Number.isFinite(p.seatFloor)));
  assert.equal(lane.boards[0].standing,4);
  assert.equal(lane.boards[1].standing,10);
  assert.equal(lane.mask,pinMask(game.snapshot().pins));
  const centre=site.house.heads.find(p=>p.row===0);
  assert.equal(laneDisplay(centre,lane).faces.length,4);
  assert.equal(laneDisplay(site.house.heads[0],lane).faces.length,10);
  assert.notDeepEqual(lampBits('HighScore',-1,lane),lampBits('HighScore',1,lane));
  for(const p of site.house.parts.filter(p=>p.model==='HighScore')){
    const display=laneDisplay(p,lane);
    assert.equal(display,laneDisplay(p,lane));
    assert(display.faces.every(f=>/^#[0-9a-f]{6}$/i.test(f.color)));
    let count=0;
    projectLane(p,2,(pts,color,mat,screen,f)=>{
      if(f.pts){count++;assert.equal(mat,4);assert.deepEqual(screen,pts)}
    },v=>v,display);
    assert.equal(count,display.faces.length);
  }
});

test('the pinsetter clears deadwood below the survivors, returns forward and lowers the same pins',()=>{
  const rake=hall.Mariner.meta.parts.find(p=>p.move==='sweep');
  const top=Math.max(...studioMesh(hall.Sweep).flatMap(g=>g.vertices.map(v=>v[1])));
  const upright={id:4,x:-.3048,z:headPin+.528,down:false,angle:0,tilt:0};
  const fallen={id:1,x:.03,z:headPin+.1,down:true,angle:.123,tilt:Math.PI/2};
  let high=0,furthest=fallen.z;
  for(let i=0;i<=504;i++){
    const state=pinsetter(i/240);
    const good=sweptPin(upright,state),bad=sweptPin(fallen,state);
    near(good.x,upright.x);near(good.z,upright.z);
    const line=-rake.z-state.sweep.z;
    high=Math.max(high,good.lift);
    if(line>headPin-.47&&line<headPin+1.054){
      assert(rake.y+state.sweep.y+top+.012<laneY+good.lift);
    }
    if(bad){
      assert(bad.z>=furthest);furthest=bad.z;
      assert(bad.z>=state.front);
    }
    if(i/240>=1.2)assert.equal(bad,null);
    if(i===504)near(good.lift,0);
  }
  assert(high>.387);assert(furthest>10.32);
  assert(!pinsetter(1.25,true).loaded);
  assert(pinsetter(1.334,true).height+laneY>1.08);
  const spare=pinsetter(1.552,true);
  assert(spare.loaded);
  near(spare.height,high);
  assert(!pinsetter(1.08,true).loaded);
  near(pinsetter(cycleTime,true).height,0);
});

test('a ball climbs out of the selected return, rolls on both rails and stops behind the other three',()=>{
  const {track,radius,offset}=hall.Backspin.meta;
  let prev=0;
  for(let slot=0;slot<=3;slot++){
    const [,h,z]=onRail(slot);
    if(slot>0)assert(prev-z>=.216);
    prev=z;near(h,railY(z));
    const [[za,ya],[zb,yb]]=track.slice(-2);
    const d=Math.abs((zb-za)*(ya-h)-(za-z)*(yb-ya))/Math.hypot(zb-za,yb-ya);
    near(Math.hypot(offset,d),.108+radius);
  }
  assert.equal(returnBall(.29),null);
  const start=returnBall(.418);
  let max=0;
  for(let i=419;i<2100;i++){
    const {z,y,spin}=returnBall(i/1000);
    assert(z<=prev&&y>=onRail(3)[1]);
    near(y,railY(z));near(z-.108*spin,start.z);
    max=Math.max(max,z);
  }
  near(max,prev);
  near(returnBall(cycleTime).z,prev);
});

test('a full-rack bonus delivery wins by five and drives the same lamps, table, ball and sound cues',()=>{
  const {site}=installation();
  const cp={index:0,pins:rack(),rolls:[
    [9,1,8,1,10,10,9,1,7,2,8,2,10,10,8,2],
    [8,1,10,9,1,10,10,7,2,8,2,10,10,9,1,2]
  ]};
  const {game,sounds,results}=play(site,'versus',cp);
  game.press('left');game.press('left');
  const phases=new Set();
  let returned=false,empty=false,moved=false;
  for(let tick=0;tick<1080;tick++){
    if(tick===122)game.press('primary');
    if(tick)game.update(1/120,{moveX:tick<=5?1:0});
    if(tick===216)game.release('primary');
    if(tick%12)continue;
    const sport=game.view(16/9),frame={sport},state=alleyState(site,frame);
    phases.add(game.phase);
    assert(sport.actors.every(p=>isFinite(p.x+p.y+p.z+p.a)));
    const pins=sport.items.filter(p=>p.name==='Pin');
    assert.equal(state.n,pins.length);
    for(const [i,p] of pins.entries()){
      const [x,,z]=lanePosition(site,point(p));
      near(x,state.pins[4*i]);near(z,state.pins[4*i+1]);
    }
    if(!pins.length)empty=true;
    const ball=sport.items.find(p=>p.name==='HouseBall');
    if(ball?.returned){
      returned=true;assert.equal(state.ball,null);
      near(lanePosition(site,point(ball))[0],1.707);
    }
    const draw=[];
    visitLanes([site],[site.x,1,site.z],frame,()=>true,false,(part,level,display)=>draw.push({part,level,display}));
    assert.equal(draw.filter(p=>p.part.model==='Rack').length,4);
    assert.equal(draw.filter(p=>p.part.model==='RackBall').length,6);
    assert.equal(draw.filter(p=>p.display).length,7);
    const sweep=draw.find(p=>!p.part.row&&p.part.move==='sweep').part;
    if(sweep.mobile){
      moved=true;
      const src=hall.Mariner.meta.parts.find(p=>p.row===0&&p.move==='sweep');
      near(lanePosition(site,point(sweep))[2],src.z+sport.lane.cycle.sweep.z);
      near(sweep.y,site.baseY+src.y+sport.lane.cycle.sweep.y);
    }
  }
  assert.equal(results.length,1);
  assert.equal(results[0].score,190);assert.equal(results[0].opponent,185);
  assert.deepEqual([...phases],['aim','charge','windup','roll','review','final']);
  for(const id of ['roll','collect','setter','sweep','lift','return','spot']){
    assert.equal(sounds.filter(k=>k===id).length,1,id);
  }
  assert(returned&&empty&&moved);
});

test('the hall can reject a street only when the full entrance is behind the lens or outside its field',()=>{
  const {site}=installation(.312);
  const {c,s}=site.house;
  const {world}=sportBasis(site);
  const into=[s,0,-c],across=[c,0,s],up=[0,1,0];
  const eye=point(world(0,1.6,-7));
  const opposite=into.map(v=>-v);
  assert(hallEnclosed(site,eye,into,across,up,1.3,.7));
  assert(!hallEnclosed(site,eye,opposite,across,up,.3,.58));
  assert(!hallEnclosed(site,point(world(6.74,1.6,-5)),into,across,up,1.6,.6));
  const outside=[];
  const rear=point(world(0,2,29));
  visitLanes([site],rear,{},()=>true,false,p=>outside.push(p.model));
  assert.deepEqual(outside,['Mariner','Starlight']);
  const through=[];
  visitLanes([site],point(world(0,2,-25)),{},()=>true,false,p=>through.push(p.model));
  assert(through.includes('SugarMaple'));
  assert(through.includes('HighScore'));
});

test('the fallback finish follows the ball in local space and ignores a distant ball',()=>{
  const brush=(item,eye=[0,0,1])=>resinBrush(item,eye,[0,0,-1],[1,0,0],[0,1,0],600,400,430);
  const sample=(spin,dye,offset=0)=>{
    const color=brush({x:offset,y:0,z:offset,dye,a:.35,spin},[offset,0,offset+1]);
    return color(315,192,1/.898);
  };
  assert.equal(brush({x:0,y:0,z:-20}),null);
  const shades=new Set();
  for(let dye=0;dye<4;dye++){
    const c=sample(.713,dye);
    assert.equal(c>>>24,255);shades.add(c);
    assert.equal(c,sample(.713,dye,5612));
    assert.equal(c,sample(.713+Math.PI*2,dye));
    assert.notEqual(c,sample(1.352,dye));
  }
  assert.equal(shades.size,4);
});
