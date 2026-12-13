import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorMovement,articulatePoint,supportMesh} from '../actor-model.js';
import {createCastDetail} from '../cast-detail.js';
import {castKey} from '../crew-names.js';
import {skinPalette,jointFloats} from '../actor-skin.js';
import {shapeMouth} from '../expressions.js';
import {studioMesh} from '../studio-mesh.js';
import {earWidth} from '../handset.js';
import portraits from '../studio-portraits.js';
import cast from '../studio-actors.js';
import {lines,lastLight} from '../scripts/blender/last_light.mjs';
import {createCampaignCinema} from '../campaign-cinema.js';

const leads=['Lucia','Jason'];
const gap=(a,b)=>Math.hypot(...a.slice(0,3).map((n,i)=>n-b[i]));
const tri=mesh=>mesh.faces.reduce((n,f)=>n+f.ids.length-2,0);

test('two near portraits keep indexed Blender faces, a full hairline and the same clearances at both distances',()=>{
  assert.ok(JSON.stringify(portraits).length<185000);
  for(const lead of leads){
    const key=castKey(lead),model=portraits[key];
    const parts=studioMesh(model);
    assert.equal(parts.length,2);
    assert.equal(earWidth(model),earWidth(cast[key]));
    for(const part of parts){
      assert.equal(part.bone,32);
      assert.ok(part.occlusion?.length===part.vertices.length);
      for(const v of part.vertices){
        assert.ok(Math.abs(v[0])<.161&&v[1]>1.50&&v[1]<1.86&&Math.abs(v[2])<.18);
      }
      for(const {ids,slot} of part.faces){
        assert.ok(/^#[0-9a-f]{6}$/i.test(model.palette[slot]));
        assert.equal(new Set(ids).size,ids.length);
        assert.ok(ids.every(i=>i>=0&&i<part.vertices.length));
      }
    }
    const p={lead,pose:'idle'};
    const high=actorGeometry(p,true),street=actorGeometry(p,'mid'),far=actorGeometry(p,false);
    assert.ok(tri(high)<22000);
    assert.ok(tri(street)<(lead==='Lucia'?11300:13600));
    assert.ok(tri(street)<tri(high)*.65&&tri(far)<tri(street)*.16);
    assert.notEqual(high.key,street.key);
    assert.deepEqual(high.pivots,street.pivots);
    assert.deepEqual(high.pivots,far.pivots);
    const controls=m=>m.vertices.filter(v=>[37,38,47,48,49].includes(v[3]));
    assert.deepEqual(controls(high),controls(street));
    const call=actorGeometry({lead,pose:'phone'});
    assert.ok(call.ear>=earWidth(model)+.0057);
    const hidden=actorGeometry({lead,headDestroyed:true});
    assert.equal(hidden.vertices.some(v=>v[3]===32),false);
  }
});

test('a walker can plant both feet before either close portrait is requested',()=>{
  for(const lead of leads){
    const p={lead,walk:1.8,scale:1.0125,x:1,z:2,a:.7};
    const support=supportMesh(p,true),surface=(x,z)=>.07*x-.033*z;
    assert.equal(support,actorGeometry(p,'mid'));
    const portrait=actorGeometry(p,true);
    assert.equal(supportMesh(p,true),portrait);
    assert.equal(supportMesh(p,false),actorGeometry(p,false));
    assert.deepEqual(support.soles,portrait.soles);
    for(let i=0;i<40;i++){
      p.walk=i*.15+.05;
      const a=actorMovement({...p},i/24,support,surface);
      const b=actorMovement({...p},i/24,portrait,surface);
      assert.deepEqual(a.matrices,b.matrices);
    }
  }
});

test('a continuous camera move selects each portrait once even when the player id changes',()=>{
  for(const software of [false,true]){
    const select=createCastDetail(software),inner=software?2.5:3.8,outer=software?20:32;
    const at=(lead,d,i,cam={})=>select({lead,id:i%3},d*d,cam);
    for(const [lead,near] of [['Lucia',true],['Jason',false]]){
      const level=near?true:'mid';
      assert.equal(at(lead,inner*(near?.5:1.5),1),level);
    }
    for(let i=0;i<60;i++){
      const d=inner*(1+.082*Math.sin(2.61*i));
      assert.equal(at('Lucia',d,i),true);
      assert.equal(at('Jason',d,i),'mid');
    }
    for(const lead of leads){
      assert.equal(at(lead,outer*1.3,1),false);
      const itinerary=[];
      for(let i=0;i<620;i++){
        const step=Math.abs(i-310)/310*outer*1.3;
        const d=step*(1+Math.sin(i*3.13)*.04),detail=at(lead,d,i);
        if(itinerary.at(-1)!==detail)itinerary.push(detail);
      }
      assert.deepEqual(itinerary,[false,'mid',true,'mid',false]);
      assert.equal(at(lead,inner*1.4,4,{optics:true,fov:22}),true);
    }
  }
});

test('smiles and rounded vowels deform the cheeks and jaw, with the same rest frame after sitting or leaning',()=>{
  for(const lead of leads)for(const [pose,scale] of [['idle',1],['sit',.82],['fish',1.17]]){
    const p={lead,scale,pose,lips:.67,lipRound:.8,smile:.72},mesh=actorGeometry(p,true);
    const state=actorMovement(p,1.2,mesh);
    const original=state.matrices.slice(),out=new Float32Array(jointFloats);
    skinPalette(state.matrices,out,state.expression);
    assert.deepEqual(state.matrices,original);
    assert.equal(out[35],state.expression[0]);
    assert.equal(out[47],state.expression[3]);
    assert.equal(out[19],state.expression[4]);
    const [inv,y,z]=state.expression;
    const corner=[.027*scale,y+.05*scale,z-.121*scale,38];
    const smile=shapeMouth(corner,[inv,y,z,1,0]);
    const round=shapeMouth(corner,[inv,y,z,0,1]);
    assert.ok(smile[0]>corner[0]&&smile[1]-corner[1]>.005*scale);
    assert.ok(round[0]<corner[0]&&round[2]<corner[2]);
    let changed=0,cheek=0;
    for(const v of mesh.vertices){
      const d=gap(articulatePoint(v,state),articulatePoint(v,{matrices:original}));
      assert.ok(d<.009*scale);
      if(d>.00005){
        assert.ok(v[3]===32||v[3]===38);
        if(v[3]===38)changed++;else cheek++;
      }
    }
    assert.ok(changed>35&&cheek>50);
    p.smile=p.lipRound=0;
    const idle=actorMovement(p,1.2,mesh);
    assert.equal(idle.expression,null);
    skinPalette(idle.matrices,out,idle.expression);
    assert.equal(out[35],0);
    assert.equal(out[19],0);
    assert.equal(out[47],1);
  }
});

test('the Last Light conversation precedes the loan and the camera comes back at the overlook',()=>{
  const film=createCampaignCinema({heightAt:()=>0,ground:()=>'land',blocks:[],solids:[]});
  const game={player:{x:0,z:0,a:0},protagonist:'Lucia',cars:[]};
  for(const beat of ['intro','outro']){
    const frame={people:[],cars:[],time:1.9};
    const scene={...lines[0],direction:{...lines[0].direction,beat}};
    film.stage(frame,scene,game,1.9);
    const holders=frame.people.filter(p=>p.cinemaProp);
    assert.deepEqual(holders.map(p=>[p.lead,p.cinemaProp]),beat==='intro'?[]:[['Lucia','camera']]);
  }
});

test('both Last Light performances return to rest and the listener follows the raised hand',()=>{
  const {cast,fps,total}=lastLight(lines.map(()=>new Float32Array(1)));
  assert.equal(fps,24);assert.equal(total,264);
  for(const {lead,frames,expressions} of cast){
    const p=actorGeometry({lead}).pivots;
    const point=(i,bone)=>articulatePoint([...p[bone],bone],{matrices:frames[i]});
    assert.equal(frames.length,total);assert.equal(expressions.length,total);
    assert.ok(expressions.some(e=>e?.[3]>.5));
    for(let i=0;i<total;i++){
      assert.ok(frames[i].every(Number.isFinite));
      for(const bone of [39,40]){
        if(i)assert.ok(gap(point(i,bone),point(i-1,bone))<.056);
        if([0,152,262].includes(i))assert.ok(point(i,bone)[1]<1);
      }
    }
    if(lead==='Lucia')assert.ok(point(204,39)[1]>1.24);
    else assert.ok(point(112,40)[1]>1.29);
  }
});

test('Ellis reaches both footfall marks without sliding as he crosses the landing',()=>{
  const {cast,fps,total}=lastLight(lines.map(()=>new Float32Array(1)));
  for(const {lead,frames,positions} of cast){
    const mesh=actorGeometry({lead}),last=[null,null],falls=[[],[]];
    for(let i=0;i<total;i++){
      const state={matrices:frames[i]},[x,y,z,a]=positions[i],c=Math.cos(a),s=Math.sin(a);
      let grounded=0;
      for(const side of [0,1]){
        const joint=34+side;
        const sole=Math.min(...mesh.soles.filter(v=>v[3]===joint).map(v=>articulatePoint(v,state)[1]))+y;
        assert.ok(sole>.023999&&sole<.09601);
        const [u,h,w]=articulatePoint([...mesh.pivots[joint],joint],state);
        const point=[x+u*c-w*s,y+h,z+u*s+w*c],down=sole<.024001;
        if(down){
          grounded++;
          if(i&&!last[side])falls[side].push(i);
          if(last[side])assert.ok(gap(point,last[side])<.000002);
        }
        last[side]=down?point:null;
      }
      assert.ok(grounded);
    }
    assert.deepEqual(falls,lead==='Lucia'?[[],[]]:[[Math.ceil(fps*1.096)],[Math.ceil(fps*.474)]]);
  }
});
