// Read the active take directly from the decoded bank. Independent of the
// render rate, so a dropped frame or a camera cut cannot move the mouth
// away from the sound. Never read ahead into the next speaker's take.
export const closedMouth=Object.freeze({open:0,round:0,stress:0});
const clamp=x=>Math.max(0,Math.min(1,x));
export function voiceShape(pcm,rate,seconds,start=0,end=pcm.length/rate){
  if(seconds<start||seconds>=end||!(rate>0))return closedMouth;
  const center=Math.round(seconds*rate);
  const stride=Math.max(1,Math.floor(rate/12000));
  const begin=Math.max(0,Math.ceil(start*rate),center-Math.floor(.024*rate));
  const stop=Math.min(pcm.length,Math.ceil(end*rate),center+Math.ceil(.061*rate));
  if(stop<=begin)return closedMouth;
  // A short, tapered window anticipates a vowel by about 18 ms. Compare
  // low-frequency energy with the high-frequency edge of a consonant.
  const alpha=1-Math.exp(-2*Math.PI*565*stride/rate);
  const span=1/(.043*rate);
  let energy=0,air=0,bass=0,weight=0,lo=pcm[begin],last=lo;
  let first=0,second=0;
  for(let i=begin;i<stop;i+=stride){
    const t=(i-center-.018*rate)*span,w=Math.max(0,1-t*t);
    const x=pcm[i],y=x-last;
    lo+=alpha*(x-lo);
    const power=w*x*x;
    if(t<0)first+=power;else second+=power;
    energy+=power;weight+=w;
    air+=w*y*y;bass+=w*lo*lo;
    last=x;
  }
  if(energy<weight*.000026||!weight)return closedMouth;
  // Envelope and colour are continuous cues. They do not assume a timing
  // per word or require a language-specific phoneme track.
  const volume=clamp(Math.sqrt(energy/weight)*6.45-.034);
  const hiss=clamp((air/energy-.085)*1.58);
  const open=volume*(1-.61*hiss);
  const round=clamp((bass/energy-.47)*2.14)*Math.sqrt(open);
  const stress=clamp(.58*volume+.73*(second-first)/energy)*Math.sqrt(open);
  return {open,round,stress};
}
