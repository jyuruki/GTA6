import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingTrail} from '../hike-navigation.js';
import {drawWildlife} from '../wildlife-draw.js';

test('joining a switchback midway routes to its next corner on foot',()=>{
 const points=[{x:0,z:0},{x:45,z:0},{x:45,z:11},{x:1,z:11}];
 const player={x:43,z:7};
 const route=remainingTrail(points,player);
 assert.deepEqual(route,[player,{x:45,z:7},points[2],points[3]]);
});
test('renderer budgets visible wildlife after frustum rejection and retains near detail',()=>{
 const seen=[];
 const animals=Array.from({length:58},(_,id)=>({id,x:id<15?-1:id-14,y:1,z:1}));
 const wildlife={animals,time:4,triangles(a,t,lod,emit){seen.push([a.id,t,lod]);emit()}};
 drawWildlife(wildlife,[0,1,0],x=>x>0,()=>{},true);
 assert.equal(seen.length,14);assert.equal(seen[0][0],15);
 assert.equal(seen.filter(x=>x[2]===0).length,3);
 assert.ok(seen.every(x=>x[1]===4));
});
