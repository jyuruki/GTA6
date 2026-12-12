import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBasketball} from '../basketball.js';
import {createSports} from '../sports.js';
import {sportBasis,visitSportItems} from '../sport-art.js';
import {studioMesh} from '../studio-mesh.js';
import library from '../studio-hardcourt.js';
import {hoop,ballStep,jumpShot,radius} from '../court-physics.js';
import {createNet,moveNet,netShape,cordPoint,hang,width} from '../court-net.js';
import {displaySegments,scoreLights,counterFace} from '../court-score.js';
import {panelGeometry,paintPanel,flatArtwork} from '../court-paint.js';
import {textureLevel} from '../room-filter.js';
import {mountCourt,courtMesh,projectCourt,netBones,visitCourts,finishes,parkLight,parkExposure} from '../court-models.js';

const close=(a,b,t=1e-7)=>assert(Math.abs(a-b)<t,a+' != '+b);
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const length=v=>Math.hypot(...v);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const lane={id:'beach-court',kind:'basketball',x:5551.023,z:248.85,a:-1.464,baseY:.125};
const actor=i=>i<2?{lead:i?'Jason':'Lucia',outfit:i?'away':'home',id:i?'rival':'home'}:
  {role:'athlete',id:'pickup-'+i,color:i===2?'#3f8d85':'#ad5354'};
const hooks={athlete:actor,sound(){},finish(){}};

test('all 13 exported kits have finite bounds and no repeated or zero-area faces',()=>{
  assert.equal(Object.keys(library).length,13);
  for(const [name,source] of Object.entries(library)){
    const [x,y,z,r]=source.meta.bounds;
    const seen=new Set(),edges=new Map();
    const ball=name==='Basketball'||name==='ParkBall';
    let area=0;
    for(const {vertices,faces} of studioMesh(source)){
      for(const v of vertices){
        assert(length(diff(v,[x,y,z]))<=r,name);
        if(ball)close(length(v),radius,.006);
      }
      for(const {ids,slot} of faces){
        const points=ids.map(i=>vertices[i]);
        assert.match(source.palette[slot],/^#[0-9a-f]{6}$/i);
        const key=points.map(p=>p.join('/')).sort().join(' ');
        assert(!seen.has(key),name+' duplicate '+slot);seen.add(key);
        const floor=name==='Breakwater'&&ids.length===3;
        const a=points[0];
        for(let i=1;i+1<points.length;i++){
          const n=cross(diff(points[i],a),diff(points[i+1],a));
          assert(length(n)>1e-11,name+' flat '+slot);
          if(floor){assert(n[1]>0);area+=n[1]*.5}
          if(ball)assert(n.reduce((s,f,j)=>s+f*a[j],0)>0);
        }
        if(ball||floor)for(const [i,j] of ids.entries()){
          const k=[j,ids[(i+1)%ids.length]].sort().join('/');
          edges.set(k,(edges.get(k)||0)+1);
        }
      }
    }
    if(name==='Breakwater')close(area,608,.001);
    if(edges.size){
      assert.equal([...edges.values()].filter(n=>n===1).length,ball?0:4);
      assert([...edges.values()].every(n=>n<=2));
    }
  }
  const cost=compact=>{
    let n=0;visitSportItems([{name:'Basketball',x:2,y:1,z:2,spin:2}],()=>n++,compact);
    return n;
  };
  assert(cost(true)<cost(false)*.4);
});

test('the finished floor and both wall paintings have complete colour coverage at every mip level',()=>{
  for(const name of ['Breakwater','EveningTide']){
    const source=library[name],geometry=panelGeometry(source,name);
    assert.equal(geometry[0].faces.length,1);
    assert(geometry[0].faces[0].overlay);
    const whole=studioMesh(source).reduce((n,p)=>n+p.faces.length,0);
    assert(geometry.reduce((n,p)=>n+p.faces.length,0)<.22*whole);
    const base=paintPanel(name,source.palette);
    for(let i=0;;i++){
      const level=textureLevel(base,i);
      assert(level.pixels.every(p=>p>>>24===255),name+' gap on level '+i);
      if(level.w===1&&level.h===1)break;
    }
    const flat=flatArtwork(finishes);
    for(const dye of [0,1,2]){
      const p={model:name,x:4444,z:-3174,y:.175,s:1,c:0,dye};
      const {uv,texture}=flat(p,[[0,0,2]],{x:p.x-2,y:p.y,z:p.z},[0,0,1],[0,1,0],[1,0,0]);
      close(uv[0],.25);
      assert(texture.pixels.every(v=>v>>>24===255));
    }
  }
});

test('installed backboards, net, exercise bars, seat rows and lighting follow every site rotation',()=>{
  for(const a of [-1.46,0,1.3,Math.PI]){
    const site={...lane,a},solids=[],lights=[];
    const at=mountCourt({},site,solids,lights);
    const {world}=sportBasis(site),part=site.park.find(s=>s.goal);
    const rim=world(0,hoop.y,hoop.z);
    close(part.x,rim.x);close(part.y,rim.y);close(part.z,rim.z);
    const athlete=at(11.4,3);
    assert(solids.every(o=>Math.hypot(o.x-athlete.x,o.z-athlete.z)>.58));
    const posts=solids.filter(o=>o.h===2.54);
    assert.equal(posts.length,2);
    for(const p of posts)close(Math.hypot(p.x-athlete.x,p.z-athlete.z),Math.hypot(1.2,2));
    assert.equal(lights.length,4);
    assert(lights.every(s=>s.court&&s.y>site.baseY+6));
    const eye=[site.x,site.baseY+5,site.z],park=parkLight([site],eye,0,0);
    assert(parkExposure(park,eye)>.4);
    assert.equal(parkLight([site],eye,1,0),null);
    assert.equal(parkLight([site],[0,0,0],0,0),null);
    const frame=createBasketball(site,'duel',hooks).view(1.7);
    const stands=site.park.filter(p=>p.model==='Promenade');
    const seated=frame.actors.filter(p=>p.pose==='ride');
    assert.equal(seated.length,6);
    for(const p of seated){
      const bench=stands.find(v=>Math.hypot(v.x-p.x,v.z-p.z)<2.5);
      assert(bench);
      const z=(p.z-bench.z)*bench.c-(p.x-bench.x)*bench.s;
      assert(library.Promenade.meta.rows.some(([h,d])=>
        Math.abs(d-z)<.021&&Math.abs(p.seatFloor+.377-site.baseY-h)<.01));
    }
    const visits=(position,visible,cover)=>{
      const list=[];
      visitCourts([site],position,{sport:frame},visible,false,(...v)=>list.push(v),cover);
      return list;
    };
    assert.equal(visits(eye,()=>true).length,site.park.length);
    assert.equal(visits(eye,()=>false).length,0);
    assert.equal(visits(eye,()=>true,()=>true).length,0);
    assert.equal(visits([0,0,0],()=>true).length,0);
    const board=visits(eye,()=>true).find(([p])=>p.model==='Tally');
    assert(board[3].faces.length>25);
  }
});

test('each sampled row tugs down, clears the ball, returns to rest and matches the rigid joint transforms',()=>{
  const part={model:'Cotton12',dye:0,x:0,y:0,z:0,a:0};
  const sockets=new Map();
  courtMesh({tri(a,b,c,col,mat,n,s,light,bones){
    for(const [j,p] of [a,b,c].entries())sockets.set(p,-bones[j]-1);
  }},part,2);
  assert.equal(new Set(sockets.values()).size,19);
  for(const d of [1.23,3,6.75,8.1,10,13.4,15]){
    const net=createNet(),b=jumpShot({x:.098,y:2.3,z:hoop.z-d},{x:.021,z:0},.72+.071*d,0,3);
    let max=0,clear=1,matched=0,pull=0;
    for(let i=0;i<450;i++){
      ballStep(b,1/120,()=>{});moveNet(net,b,1/120);
      const rows=netShape(net);
      if(!rows)continue;
      assert.deepEqual(rows[0],[0,0,0,1]);
      let last=0;
      for(const [j,[x,y,z,r]] of rows.entries()){
        assert(hang[j]+y<last);last=hang[j]+y;
        const dy=b.y-hoop.y-hang[j]-y;
        max=Math.max(max,Math.hypot(x,z));pull=Math.max(pull,-y);
        if(net.age<.25&&Math.abs(dy)<radius)
          clear=Math.min(clear,.966*r*width[j]-Math.hypot(b.x-x,hoop.z-b.z-z)-Math.sqrt(radius**2-dy**2));
      }
      if(i%19)continue;
      const m=netBones(rows);
      for(const [v,j] of sockets){
        const [x,y,z]=v,k=j*16;
        const p=[m[k]*x+m[k+12],m[k+5]*y+m[k+13],m[k+10]*z+m[k+14]];
        assert(length(diff(p,cordPoint(v,rows)))<1e-6);
        matched++;
      }
      let visible=0;
      projectCourt(part,1,rows,null,points=>{visible++;assert(points.flat().every(Number.isFinite))});
      assert.equal(visible,480);
    }
    assert(b.scored&&max>.04&&max<.32&&clear>.004&&pull>.01&&matched>4000);
    assert.equal(netShape(net),null);
  }
});

test('the physical scoreboard changes with the swish on the final basket',()=>{
  const {bounds,...layout}=library.Tally.meta;
  assert.deepEqual(layout,counterFace);
  const lamps=displaySegments();
  assert.equal(lamps.length,42);
  assert.equal(new Set(lamps.map(l=>l.digit+'-'+l.bit)).size,42);
  assert.deepEqual(scoreLights({score:[8,8],shotClock:12.05}),[63,127,6,79,63,127]);
  const game=createBasketball(lane,'duel',{...hooks,checkpoint:{seed:21,scores:[8,8],team:0}});
  let when=-1;
  for(let k=0;k<540;k++){
    if(k===59)game.press('move');
    if(k===125)game.press('primary');
    const h=game.hud();
    if(h.active&&h.power>=(h.band[0]+h.band[1])/2)game.release('primary');
    if(k)game.update(1/120,{moveX:k<50?.83:k<89?-.55:0,moveY:k<50?-.1:0});
    const {court}=game.view(16/9);
    if(when<0&&court.net)when=k;
    assert.equal(court.score[0],when<0?8:11);
  }
  assert.equal(when,389);
  const frame=game.view(16/9);
  assert.deepEqual(scoreLights(frame.court),[6,6,6,79,63,127]);
  assert(frame.actors[0].ovation>.99&&frame.actors[1].ovation<-.99);
});

test('five-shot practice saves completed attempts and never charges a game or a win',()=>{
  const site={...lane,point:{x:0,z:0}},state={player:site.point,protagonist:'Lucia',
    otherProtagonist:'Jason',status:'play',outfit:()=>'coast'};
  const scores=[];
  const io={available:()=>true,sound(){},enter(){},exit(){},save(){},practice:n=>scores.push(n)};
  const game=createSports([site],state,io);
  assert(game.start('practice',null,'away'));
  const next=(made,interrupt)=>{
    const g=game.current;
    assert.equal(g.phase,'live');
    assert.equal(g.view(1.8).actors[0].outfit,'away');
    assert(g.hud().practice);
    g.press('primary');
    const band=g.hud().band;
    const n=made?Math.round(60*(band[0]+band[1])/1.108):2;
    for(let i=0;i<n;i++)g.update(1/120);
    g.release('primary');
    if(!interrupt)for(let k=0;k<70;k++)g.update(.08);
  };
  next(true);next(false);next(true,true);
  const saved=game.snapshot();
  assert.deepEqual(saved.match.data.scores,[1,1]);
  game.restore(saved);assert(game.resume());
  assert.equal(game.current.hud().detail,'Layup');
  next(true);next(true);next(true);
  assert.deepEqual(scores,[4]);assert(game.current.result);
  assert.equal(game.record.wins+game.record.games,0);
  assert(game.replay());assert.equal(game.current.hud().time,5);
  for(let i=0;i<5;i++)next(true);
  assert.deepEqual(scores,[4,5]);
  game.leave();
  assert(game.start('duel'));
  assert.deepEqual(game.current.view(1).actors.slice(0,2).map(p=>p.outfit),['coast','away']);
});

test('the moving lens keeps both wings, the ball, rim and scoreboard in view',()=>{
  const {world}=sportBasis(lane);
  const target=[world(0,hoop.y,hoop.z),world(0,5.18,16.54)];
  for(const ratio of [.42,.53,.72,1,1.333,1.64,1.78,2.34]){
    for(const x of [-7,0,7])for(const z of [.28,7.8,13.66]){
      const game=createBasketball(lane,'practice',hooks);
      const player=game.players[0];
      Object.assign(player,{x,z,a:Math.atan2(-x,hoop.z-z)});
      game.press('primary');
      const [early,late]=game.hud().band;
      player.charge=(early+late)*.5;
      game.release('primary');
      for(let n=0;n<22&&!game.ball?.scored;n++){
        const {cam,actors,items}=game.view(ratio);
        const dx=cam.tx-cam.x,dy=cam.ty-cam.y,dz=cam.tz-cam.z;
        const len=Math.hypot(dx,dy,dz),ground=Math.hypot(dx,dz);
        for(const p of [actors[0],items[0],...target]){
          const u=p.x-cam.x,v=p.y-cam.y,w=p.z-cam.z;
          const ahead=(u*dx+w*dz)/ground;
          const side=(w*dx-u*dz)/ground,up=(v*ground-dy*ahead)/len;
          const half=Math.tan(cam.fov*Math.PI/360)*(ground*ahead+dy*v)/len;
          assert(Math.abs(side)<.94*ratio*half&&Math.abs(up)<.95*half);
        }
        game.update(1/12);
      }
    }
  }
});
