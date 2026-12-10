import assert from 'node:assert/strict';
import test from 'node:test';
import {installCityFrontages} from '../city-frontages.js';
import {frontagePoint} from '../frontage-interior.js';
import {createCollisionWorld} from '../physics.js';

function neighborhood(angle=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  return installCityFrontages({kind:'state',
    places:[{id:'downtown',x:0,z:0}],bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},
    roads:[{x1:-120*c,z1:-120*s,x2:120*c,z2:120*s,w:10,roadClass:'street'}],
    blocks:[],solids:[],terrain:()=> 'city',ground:()=> 'land',surface:()=> 'grass',
    landHeightAt:()=>.2,heightAt:()=>.2,sceneryTileSize:192});
}

test('street shops can be walked into and back out through their rendered doorway at any road bearing',()=>{
  for(const a of [0,.43,Math.PI/2,-2.1]){
    const world=neighborhood(a),collision=createCollisionWorld(world);
    assert(world.frontageInteriors.length>=12);
    for(const room of world.frontageInteriors){
      const start=room.d/2+2.5,end=-room.d/2+1.7;
      for(let v=start;v>=end;v-=.18){
        const p=frontagePoint(room,0,v);
        assert(!collision.hit(p,.34),`blocked entrance/central aisle ${room.id} at ${v}`);
        if(v<room.d/2){
          assert.equal(world.frontageInteriorAt(p.x,p.z),room);
          assert.equal(world.heightAt(p.x,p.z),room.baseY+.105);
          assert.equal(world.surface(p.x,p.z),'paved');
        }
      }
      for(const [u,v] of [[-room.w/2,0],[room.w/2,0],[0,-room.d/2],[-room.w*.30,room.d/2]]){
        assert(collision.hit(frontagePoint(room,u,v),.34),`missing wall ${room.id}`);
      }
      for(const item of room.interior.furniture){
        assert(collision.hit(frontagePoint(room,item.u,item.v),.2),'visible furniture must be solid');
      }
    }
  }
});

test('streamed rooms leave the doorway open in both detail levels and keep full masses above head height',()=>{
  const world=neighborhood(.62),room=world.frontageInteriors[0];
  for(const lod of [0,1]){
    const boxes=[];
    world.drawSceneryTile({box(...args){boxes.push(args)},quad(){},tri(){},cyl(){}},
      Math.floor(room.x/192),Math.floor(room.z/192),lod);
    // Look only at boxes sharing the shop's exact center and full footprint.
    // Upper floors and the thin floor/ceiling slabs may span it; no volume may
    // occupy the standing player's chest in the room center.
    const standing=room.baseY+1.2;
    assert(!boxes.some(([x,y,z,w,h,d])=>Math.hypot(x-room.x,z-room.z)<.01&&
      w>room.w-.4&&d>room.d-.4&&standing>y-h/2&&standing<y+h/2));
    assert(boxes.some(([x,y,z,w,h,d])=>Math.hypot(x-room.x,z-room.z)<.01&&
      w>=room.w&&d>=room.d&&y-h/2>=room.baseY+3.29),'upper building mass is retained');
  }
  let distantBoxes=0;
  world.drawSceneryTile({box(){distantBoxes++},quad(){},tri(){},cyl(){}},99,99,0);
  assert.equal(distantBoxes,0,'unoccupied distant tiles do not render room geometry');
});
