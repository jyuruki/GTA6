import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceShape,closedMouth} from '../voice-motion.js';

const tone=(hz,rate)=>Float32Array.from({length:rate},(_,i)=>.14*Math.sin(i*hz*2*Math.PI/rate));

test('silence between takes closes the mouth even when loud dialogue borders the pause',()=>{
  const pcm=tone(287,24000);
  pcm.fill(0,12000,18000);
  for(const t of [.499,.5,.53,.67,.72,.745,.75,.751]){
    assert.equal(voiceShape(pcm,24000,t,.5,.75),closedMouth);
  }
  assert(voiceShape(pcm,24000,.45).open>.4);
  assert(voiceShape(pcm,24000,.81).open>.4);
});

test('mouth opening, rounding and emphasis follow the audio clock at native and browser sample rates',()=>{
  let reference;
  for(const rate of [22050,24000,44100,48000]){
    const low=tone(275,rate),high=tone(3510,rate);
    const vowel=voiceShape(low,rate,.318),hiss=voiceShape(high,rate,.318);
    assert(vowel.round>.55&&hiss.round<.03);
    reference??=vowel;
    for(const key of ['open','round','stress'])assert(Math.abs(vowel[key]-reference[key])<.005);
    assert(vowel.open>.50&&hiss.open<.27);
    const earlier=voiceShape(low,rate,.533);
    for(const clock of [.7,.43,.98,.218,.52])voiceShape(low,rate,clock);
    assert.deepEqual(voiceShape(low,rate,.533),earlier);
    low.fill(0,0,Math.floor(.6*rate));
    assert.equal(voiceShape(low,rate,.53),closedMouth);
    assert(voiceShape(low,rate,.596).stress>voiceShape(low,rate,.8).stress);
  }
});
