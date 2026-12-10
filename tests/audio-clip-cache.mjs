import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudioClipCache} from '../audio-clip-cache.js';
test('decoded dialogue uses LRU and byte budgets without invalidating buffers held by a playing source',async()=>{
  let calls=0;const cache=createAudioClipCache(async name=>{calls++;return {name,length:100,numberOfChannels:2}},{maxClips:3,maxBytes:1600});
  const a=await cache.get('a');await cache.get('b');assert.equal(cache.bytes,1600);
  assert.equal(await cache.get('a'),a);await cache.get('c');assert.equal(cache.size,2);assert.equal(calls,3);
  await cache.get('b');assert.equal(calls,4);assert.equal(a.name,'a');assert.equal(a.length,100);
});
test('oversized clips are playable but not cached, pending requests deduplicate, failed fetches can retry',async()=>{
  let calls=0;const cache=createAudioClipCache(async name=>{calls++;if(name==='bad')throw Error('network');return {length:1000,numberOfChannels:2}},{maxBytes:400});
  const first=cache.get('a');assert.equal(cache.get('a'),first);await first;assert.equal(cache.bytes,0);assert.equal(cache.size,0);
  await assert.rejects(cache.get('bad'));await assert.rejects(cache.get('bad'));assert.equal(calls,3);assert.equal(cache.size,0);
});
