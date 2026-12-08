import assert from 'node:assert/strict';
import test from 'node:test';
import {atlasScale,streetLabelRuns} from '../atlas-cartography.js';
import {createGame} from '../sim.js';

const road=(x1,z1,x2,z2,streetName,streetDistrict='Town')=>({x1,z1,x2,z2,w:9,rank:0,streetDistrict,streetName});

test('street lettering spans consecutive blocks and stops at gaps, junction branches and bends',()=>{
  const roads=[
    road(90,0,160,0,'Market Street'),road(90,0,0,0,'Market Street'),
    road(160,0,240,0,'Market Street'),road(240,0,300,60,'Market Street'),
    road(410,0,500,0,'Market Street'),road(500,0,590,0,'Market Street','Harbor'),
    road(160,-85,160,0,'First Avenue'),road(160,0,160,100,'First Avenue')
  ];
  const runs=streetLabelRuns(roads);
  assert.equal(runs.length,5);
  assert(runs.some(r=>r.name==='Market Street'&&Math.hypot(r.a.x-r.b.x,r.a.z-r.b.z)===240));
  assert(runs.some(r=>r.name==='First Avenue'&&Math.abs(r.a.z-r.b.z)===185));
});

test('the atlas keeps the scale in world metres when zooming and rotating a phone',()=>{
  for(const width of [320,812])for(const k of [.012,.125,.32,1,1.8,5]){
    const scale=atlasScale(k,width);
    const [value,unit]=scale.label.split(' ');
    assert.equal(Number(value)*(unit==='km'?1000:1)*k,scale.pixels);
    assert(scale.pixels<=Math.min(100,width*.24));
    assert(scale.pixels>Math.min(100,width*.24)/2.51);
  }
});

test('the HUD street and turn-by-turn road names come from the same connected streets',()=>{
  const game=createGame({kind:'state',spawn:{x:35,z:0,a:Math.PI/2},bounds:{minX:-200,minZ:-200,maxX:300,maxZ:300},
    places:[{id:'market',name:'Market Square',x:36,z:0}],blocks:[],solids:[],ground:()=>'land',
    roads:[road(0,0,120,0,'Market Street'),road(120,0,120,180,'First Avenue')]});
  try{
    game.start('free');
    assert.equal(game.streetName,'Market Street');
    const turns=game.roadRoute(game.player,{x:120,z:150}).map(p=>p.viaRoad?.streetName).filter(Boolean);
    assert.deepEqual([...new Set(turns)],['Market Street','First Avenue']);
  }finally{game.destroy()}
});
