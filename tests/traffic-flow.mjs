import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame} from '../sim.js';

const world={spawn:{x:0,z:0,a:0},bounds:{minX:-1000,maxX:1000,minZ:-500,maxZ:500},
  roads:[{x1:-900,z1:0,x2:900,z2:0,w:12}],places:[],blocks:[],ground:()=>'land'};
const create=()=>{const g=createGame(world);g.start('free');g.cars.splice(0,g.cars.length,g.vehicle);return g};
const from={x:100,z:0,neighbors:[]},to={x:895,z:0,neighbors:[]};
const edge={a:from,b:to,length:795,w:12};
function car(id,x,speed,cruise){
  return {id,style:'sedan',x,z:2.52,a:Math.PI/2,speed,cruise,driver:'traffic',
    nav:{from,to,edge,t:x-from.x,laneIndex:0,lateralOffset:2.52}};
}
test('an off-camera convoy keeps its spacing through repeated stops and restarts',()=>{
  const g=create();
  try{
    const convoy=Array.from({length:6},(_,i)=>car(800+i,390-i*15,10,10));
    g.cars.push(...convoy);let minGap=Infinity;
    for(let i=0;i<500;i++){
      convoy[0].cruise=Math.floor(i/85)%2?10:0;g.update(.12);
      for(let k=1;k<convoy.length;k++)minGap=Math.min(minGap,convoy[k-1].x-convoy[k].x);
    }
    assert(minGap>4.8,'centre separation '+minGap);
    assert(convoy.every(c=>c.x>430&&c.speed>4),'queue moved through the last release');
    assert(convoy.every(c=>g.cars.includes(c)));
  }finally{g.destroy()}
});
test('traffic can physically pass a parked obstruction and rejoin its lane',()=>{
  const g=create();try{
    // Start on a clear portion of the road, far outside close-up rendering.
    const lead=car(801,300,8,9),follower=car(802,280,8,9),parked={id:805,style:'van',x:328,z:2.52,speed:0,a:Math.PI/2};
    g.cars.push(parked,lead,follower);
    let maxOffset=0,minGap=Infinity;
    for(let i=0;i<320;i++){
      g.update(.12);maxOffset=Math.max(maxOffset,Math.abs(lead.z-2.52));
      minGap=Math.min(minGap,Math.hypot(lead.x-parked.x,lead.z-parked.z));
    }
    assert(maxOffset>2.2);assert(minGap>2.2);
    assert(follower.x>parked.x+30&&lead.x>follower.x+5);
    assert(Math.abs(lead.z-2.52)<.2);assert.equal(parked.x,328);
  }finally{g.destroy()}
});

test('a parked player in the campaign city does not cause persistent traffic overlap or a junction lock',async()=>{
  const {buildWorld}=await import('../world.js');
  const g=createGame(buildWorld({box(){},tri(){},cyl(){}}));g.start('free');
  try{
    const queues=new Map(),overlaps=new Set();let longest=0;
    for(let i=0;i<1800;i++){
      g.update(.1);if(i%10)continue;
      const fleet=g.cars.filter(v=>v.driver==='traffic');
      for(const v of fleet){
        const wait=v.speed<.8&&!v.signalWait?(queues.get(v.id)||0)+1:0;
        queues.set(v.id,wait);longest=Math.max(longest,wait);
        for(const o of fleet)if(v.id<o.id&&Math.hypot(v.x-o.x,v.z-o.z)<3.1)overlaps.add(v.id+'/'+o.id);
      }
    }
    assert(longest<65,'junction stuck for '+longest+' seconds');
    assert(overlaps.size<5,overlaps.size+' distinct overlapping pairs');
  }finally{g.destroy()}
});
