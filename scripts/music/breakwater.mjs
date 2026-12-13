// The saved reel carries the same water samples and entry times as
// the game, set against two receding breakers and a low ocean swell.
import {stepSamples} from '../../step-sound.js';
import {waterSamples} from '../../swim-sound.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const rate=44100,tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const soft=x=>clamp(x)**2*(3-2*clamp(x));

export function breakers(seconds,events){
  const frames=Math.round(seconds*rate),data=new Float32Array(frames*2);
  const samples=new Map();
  for(const [t,kind,k,gain,pan,pitch] of events){
    const water=kind==='entry'||kind==='sweep'||kind==='wade';
    let pcm=samples.get(kind+k);
    if(!pcm){
      pcm=water?waterSamples(kind,k):stepSamples(kind,k);samples.set(kind+k,pcm);
    }
    const step=24000/rate*(pitch+(water?.026*(k-1):0));
    const a=(Math.min(1,Math.max(-1,pan))+1)*Math.PI/4;
    const l=Math.cos(a)*gain,r=Math.sin(a)*gain;
    for(let j=Math.round(t*rate),u=0;j<frames&&u<pcm.length-1;j++,u+=step){
      const q=Math.floor(u);
      const value=pcm[q]+(pcm[q+1]-pcm[q])*(u-q);
      if(j>=0){data[j*2]+=value*l;data[j*2+1]+=value*r}
    }
  }
  let seed=12171;
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  }
  const filter=()=>({air:0,surf:0,foam:0,rumble:0,sea:0});
  const field=[filter(),filter()];
  const wave=x=>Math.exp(-Math.pow(x*(x<0?1.7:.73),2));
  for(let j=0;j<frames;j++){
    const t=j/rate,low=noise();
    for(let k=0;k<2;k++){
      const at=t-.37*k;
      const crest=.94*wave(at-1.53)+.513*wave(at-4.8)+.85*wave(at-8.12)+.64*wave(at-11.92);
      const water=field[k],air=noise()*.72+.28*low;
      water.air+=.49*(air-water.air);
      water.foam+=.125*(air-water.foam);
      water.surf+=.029*(air-water.surf);
      water.rumble+=.014*(low+.4*air-water.rumble);
      water.sea+=.006*(water.rumble-water.sea);
      const white=(water.air-water.foam)*(.0021+.012*crest);
      const wind=(water.foam-water.surf)*(.014+.024*crest);
      const swell=(water.rumble-water.sea)*(.139+.062*Math.sin(t*.872)+.077*crest);
      const value=2.88*(data[2*j+k]+white+wind+swell);
      data[2*j+k]=.901*Math.tanh(value)*soft(t/.148)*soft((seconds-t)/.26);
    }
  }
  const wav=Buffer.alloc(44+4*frames);
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);
  wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(4*frames,40);
  for(let j=0;j<data.length;j++)wav.writeInt16LE(Math.round(data[j]*32767),44+2*j);
  return wav;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const {duration,events}=JSON.parse(readFileSync(0,'utf8'));
  writeFileSync(process.argv[2],breakers(duration,events));
}
