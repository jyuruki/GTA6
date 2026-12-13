import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {outfitFor,outfits,glasses,clothesBySlot,changeItem,patternLibrary} from '../clothes.js';
import {shoreModels} from '../shore-team.js';
import {skinTag} from '../actor-skin.js';
import {studioMesh} from '../studio-mesh.js';
import {actorGeometry,actorKey,actorMovement,articulatePoint} from '../actor-model.js';
import {createGame} from '../sim.js';
import {buildWorld} from '../world.js';
import {seatedActors} from '../vehicle-cabin.js';

test('each combination has one stable save value, including all classic preset IDs',()=>{
  assert.equal(outfits.length,19);
  const ids=new Set();
  for(const {id:top} of clothesBySlot.top)
    for(const {id:bottom} of clothesBySlot.bottom)
      for(const {id:shoes} of clothesBySlot.shoes)
        for(const {id:eyes} of glasses){
          const result=outfitFor([top,bottom,shoes,eyes].join('~'));
          assert.deepEqual(result.parts,{top,bottom,shoes,eyes});
          assert.equal(outfitFor(result.id).id,result.id);
          ids.add(result.id);
        }
  assert.equal(ids.size,27436);
  for(const look of outfits){
    assert(ids.has(look.id));
    let pick='coast';
    for(const [slot,item] of Object.entries(look.parts))pick=changeItem(pick,slot,item).id;
    assert.equal(pick,look.id);
  }
  assert.equal([...ids].filter(id=>!id.includes('~')).length,19);
  for(const bad of ['coast~court~pilot','home~away~home~unknown','home~~~none','__proto__','','~'.repeat(1024),true,{},null])
    assert.equal(outfitFor(bad).id,'coast');
});

test('the optional collection is compact and has no repeated or collapsed triangles',()=>{
  assert.equal(Object.keys(patternLibrary).length,70);
  const file=readFileSync(new URL('../studio-patterns.js',import.meta.url));
  assert(file.length<500000&&gzipSync(file).length<165000);
  const water=readFileSync(new URL('../studio-swimwear.js',import.meta.url));
  assert(water.length<105000&&gzipSync(water).length<43000);
  assert.equal(Object.keys(shoreModels).length,18);
  const beach=readFileSync(new URL('../studio-shore-team.js',import.meta.url));
  assert(beach.length<285000&&gzipSync(beach).length<111000);
  for(const [key,model] of Object.entries({...patternLibrary,...shoreModels})){
    const seen=new Set();
    for(const {vertices,faces,weights} of studioMesh(model)){
      assert(vertices.length>0&&faces.length>0,key);
      assert(vertices.every(p=>p.every(n=>Number.isFinite(n)&&Math.abs(n)<2)),key);
      if(key.endsWith('Lo'))assert(!weights,key);
      if(weights)assert(weights.length===vertices.length&&weights.every(n=>Math.abs(n)<128),key);
      for(const {ids,slot} of faces){
        assert.match(model.palette[slot],/^#[0-9a-f]{6}$/i);
        for(let i=1;i+1<ids.length;i++){
          const [a,b,c]=[ids[0],ids[i],ids[i+1]].map(k=>vertices[k]);
          const u=b.map((n,j)=>n-a[j]),v=c.map((n,j)=>n-a[j]);
          assert(u.some((n,j)=>Math.abs(n*v[(j+1)%3]-v[j]*u[(j+1)%3])>1e-10),key);
          const face=[a,b,c].map(p=>p.join(',')).sort().join('|');
          assert(!seen.has(face),key);
          seen.add(face);
        }
      }
    }
  }
});

function region(f){
  if([0,10,11,14,15].includes(f.bone))return 'bottom';
  if(f.bone===34||f.bone===35)return 'shoes';
  if(f.bone===32)return 'eyes';
  return 'top';
}
function signature(model,slot){
  const faces=model.faces.filter(f=>region(f)===slot);
  return [faces.length,...new Set(faces.map(f=>f.color))].join('/');
}

test('each piece has its own palette and shape on both bodies and does not recolour other pieces',()=>{
  for(const lead of ['Lucia','Jason']){
    const mesh=outfit=>actorGeometry({lead,outfit},true,false);
    const start=mesh('coast');
    assert.equal(actorGeometry({lead}),actorGeometry({lead,outfit:'coast'}));
    const slots={...clothesBySlot,eyes:glasses};
    for(const [slot,items] of Object.entries(slots)){
      const variants=new Set();
      for(const piece of items){
        const model=mesh(changeItem('coast',slot,piece.id).id);
        variants.add(signature(model,slot));
        for(const k of Object.keys(slots))if(k!==slot)assert.equal(signature(model,k),signature(start,k),slot+' '+k+' '+piece.id);
      }
      assert.equal(variants.size,items.length,lead+' '+slot);
    }
  }
});

test('mixed clothing follows the seated, running, jumping and distant rigs',()=>{
  for(const lead of ['Lucia','Jason']){
    const keys=new Set();
    const samples=['relay','gala~relay~relay~Pilot','away~dock~gala~Round',
      'court~squall~linen~Pilot','gala~home~coast~Shades'];
    for(const outfit of samples){
      const motions=new Set();
      for(const pose of ['ride','walk','layup','sit']){
        const p={lead,outfit,pose,speed:pose==='walk'?6.3:0,walk:1.3,sitProgress:1,actionT:.62};
        for(const detail of [true,false]){
          const mesh=actorGeometry(p,detail,false);
          const motion=actorMovement(p,.76,mesh);
          if(detail)motions.add(motion.matrices.join(','));
          for(const v of mesh.vertices){
            const q=articulatePoint(v,motion);
            assert(q.every(n=>Number.isFinite(n)&&Math.abs(n)<4));
          }
          assert.equal(mesh.key,actorKey(p,detail));
          assert.equal(mesh.skinned,detail);
          keys.add(mesh.key);
        }
      }
      assert.equal(motions.size,4);
    }
    // The ride, walk and layup animate the same standing rest mesh.
    // The fitted chair gets its own geometry at each detail level.
    assert.equal(keys.size,samples.length*2*2);
  }
});

test('both custom outfits persist through a switch, car seating, reload and reset',t=>{
  const old=globalThis.localStorage,saved=new Map();
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>globalThis.localStorage=old);
  const world=buildWorld({box(){},quad(){},tri(){},cyl(){},water(){},material(){}});
  let game=createGame(world);
  t.after(()=>game.destroy());
  game.start('free');
  const a='night~squall~gala~Pilot',b='away~surf~dock~Shades';
  assert.equal(game.wear('night~squall~other~Pilot'),false);
  assert(game.wear(a));
  assert.equal(seatedActors(game.vehicle,[0,20,0],{height:0,bank:0,pitch:0})[0].outfit,a);
  game.act('switch');game.act('pause');
  assert(game.wear(b));game.resume();game.save();game.destroy();
  game=createGame(world);game.start('free');
  assert.equal(game.outfit(),b);game.act('switch');assert.equal(game.outfit(),a);
  game.reset();game.start('free');assert.equal(game.outfit(),'coast');
});

test('surf gauntlets cover each forearm and join the same ten wrist points as the moving palm',()=>{
  for(const lead of ['Lucia','Jason'])for(const detail of [true,'mid']){
    for(const outfit of ['tide','breaker','relay','relay~squall~gala~Shades','tide~away~pine~Pilot']){
      const mesh=actorGeometry({lead,outfit},detail,false);
      for(let j=0;j<2;j++){
        const fore=16+j,wrist=39+j,tag=skinTag(fore,wrist,64);
        const ring=new Set();
        for(const [id,v] of mesh.vertices.entries())if(v[4]===tag)ring.add(id);
        assert.equal(ring.size,10);
        const sides=new Map();
        for(const f of mesh.faces){
          if(f.bone===fore)assert.notEqual(f.finish,1);
          const on=f.ids.filter(v=>ring.has(v));
          if(on.length!==2)continue;
          const edge=on.sort((a,b)=>a-b).join('/');
          if(!sides.has(edge))sides.set(edge,[]);
          sides.get(edge).push(f.bone);
        }
        assert.equal(sides.size,10);
        for(const bones of sides.values())assert.deepEqual(bones.sort((a,b)=>a-b),[fore,wrist]);
      }
    }
  }
});

test('a saved suit requests just one bundle and can later mix in other patterns',async t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'document');
  t.after(()=>{if(before)Object.defineProperty(globalThis,'document',before);else delete globalThis.document});
  globalThis.document={};
  const wardrobe=await import('../clothes.js?fitting-room');
  assert.equal(wardrobe.patternLibrary,null);
  await wardrobe.fitPatterns('coast');
  assert.equal(wardrobe.patternLibrary,null);
  assert.equal(wardrobe.drawingOutfit('tide').id,'coast');
  assert(await wardrobe.fitPatterns('tide'));
  assert.equal(wardrobe.drawingOutfit('tide').id,'tide');
  assert.equal(Object.keys(wardrobe.patternLibrary).length,12);
  assert(!wardrobe.patternsReady());
  const look='tide~dock~breaker~Pilot';
  assert(await wardrobe.fitPatterns(look));
  assert(wardrobe.patternsReady());
  assert.equal(wardrobe.drawingOutfit(look).id,look);
  assert.equal(Object.keys(wardrobe.patternLibrary).length,70);
  assert(!wardrobe.patternsReady(outfitFor('relay')));
  assert(await wardrobe.fitPatterns('relay'));
  assert.equal(wardrobe.drawingOutfit('relay').id,'relay');
  assert.equal(Object.keys(wardrobe.patternLibrary).length,70);
});
