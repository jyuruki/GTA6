const tau=Math.PI*2;
const hz=24000;

// One contact is a broad displacement, a short spray and a cluster of
// bubbles. Keep the tail quieter and longer than the initial water hit.
// These nine short variations are made on demand, once per audio context.
export function waterSamples(kind,variant){
  const push=kind==='sweep',shallow=kind==='wade';
  const duration=push?.67:shallow?.512:.621;
  const data=new Float32Array(Math.round(hz*duration));
  let state=(9157+variant*33223+(push?1473:shallow?592:23))>>>0;
  function rand(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  let wash=0,spray=0,slow=0,mid=0,amp=.53,next=0,tail=.37;
  for(let i=0;i<data.length;i++){
    const t=i/hz,u=rand()*2-1;
    if(i>=next){tail=.192+.808*rand();next=i+Math.round(65+414*rand())}
    amp+=.018*(tail-amp);
    wash+=.136*(u-wash);
    mid+=.296*(u-mid);
    slow+=.025*(wash-slow);
    spray+=.84*(u-spray);
    const core=Math.exp(-t*(push?6.1:shallow?10.61:8.37));
    const burst=Math.exp(-t*(shallow?21:14));
    const pull=Math.exp(-Math.abs(t-(push?.24:.141))*9.3);
    const attack=Math.min(1,t/(push?.058:shallow?.006:.013));
    data[i]=attack*(.51+.984*amp)*((wash-slow)*(1.46*core+.853*pull)+
      (mid-wash)*(.792*pull+.673*core)+(spray-mid)*((push?.066:.241)*burst+.137*pull));
  }
  for(let i=0;i<(push?94:135);i++){
    const start=Math.floor((.011+rand()**1.62*duration*.849)*hz);
    // A bubble rings faster as it shrinks. Scatter the onset, pitch,
    // radius and lifetime in the thin sheet left by the palm.
    const scale=rand(),frequency=141+scale**2*(push?2530:4710);
    const volume=(.014+rand()*.129)*(1-.51*scale)*(1-start/data.length);
    const life=(.012+.082*rand())*(1-.65*scale),n=Math.ceil(hz*life);
    const step=tau*frequency/hz,rate=step*(.036+.43*rand())/n;
    for(let k=0;k<n&&start+k<data.length;k++){
      const env=Math.min(1,k/22)*(1-k/n)**3;
      data[start+k]+=volume*env*Math.sin(k*(step+rate*k));
    }
  }
  let peak=.001;
  for(const v of data)peak=Math.max(peak,Math.abs(v));
  for(let i=0;i<data.length;i++)data[i]*=.854/peak*Math.min(1,(data.length-1-i)/800);
  return data;
}

// Read actual animation clocks. A low frame rate can step over an entry
// phase, so compare the elapsed arc instead of testing a pose window.
function crossed(old,now,gate){
  const elapsed=(now-old+tau)%tau;
  return elapsed>0&&elapsed<Math.PI*.86&&(gate*tau-old+tau)%tau<elapsed;
}
export function waterRhythm(play){
  let last=null,stroke=0,step=0,scull=0,serial=0;
  return function follow(w){
    if(w&&w===last){
      const {afloat,drive,power}=w;
      for(let i=0;i<2;i++){
        const side=i?1:-1,offset=i*.5;
        if(afloat*drive>.19&&crossed(stroke,w.stroke,.441+offset))
          play('entry',++serial%3,(.209+.063*power)*afloat*drive,-side*.42,.97+.063*power);
        if(afloat*(1-drive)>.15&&crossed(scull,w.scull,.13+offset))
          play('sweep',++serial%3,.142*afloat*(1-drive),side*.37,.89+.037*i);
        if(afloat<.84&&w.depth>0&&step&&w.step&&crossed(step,w.step,.219+offset))
          play('wade',++serial%3,(1-afloat)*(.076+.128*Math.min(1,w.depth/.32)),side*.24,1.04-.132*Math.min(.9,w.depth));
      }
    }
    last=w;
    if(w){stroke=w.stroke;step=w.step;scull=w.scull}
  };
}

export function swimFoley(ac,master){
  const clips=new Map();
  return waterRhythm((kind,variant,volume,pan,pitch)=>{
    const key=kind+variant;
    let buffer=clips.get(key);
    if(!buffer){
      const samples=waterSamples(kind,variant);
      buffer=ac.createBuffer(1,samples.length,hz);
      buffer.getChannelData(0).set(samples);
      clips.set(key,buffer);
    }
    const source=ac.createBufferSource(),gain=ac.createGain();
    source.buffer=buffer;source.playbackRate.value=pitch+.026*(variant-1);gain.gain.value=volume;
    source.connect(gain);
    const stereo=ac.createStereoPanner?.();
    if(stereo){stereo.pan.value=pan;gain.connect(stereo);stereo.connect(master)}
    else gain.connect(master);
    source.onended=()=>{source.disconnect();gain.disconnect();stereo?.disconnect()};
    source.start(ac.currentTime);
  });
}
