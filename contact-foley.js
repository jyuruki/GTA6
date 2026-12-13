// Synthesize each variation once per AudioContext. A replay allocates
// only the source and its gain/pan nodes. Unlink all three on release.
export function contactPlayer(ac,master,synthesize,rate,variation=0){
  const clips=new Map();
  return (kind,k,level,pan,pitch)=>{
    const key=kind+k;
    let buffer=clips.get(key);
    if(!buffer){
      const audio=synthesize(kind,k);
      buffer=ac.createBuffer(1,audio.length,rate);
      buffer.getChannelData(0).set(audio);
      clips.set(key,buffer);
    }
    const source=ac.createBufferSource(),gain=ac.createGain(),stereo=ac.createStereoPanner?.();
    source.buffer=buffer;
    source.playbackRate.value=pitch+variation*(k-1);
    gain.gain.value=level;
    source.connect(gain);
    if(stereo){stereo.pan.value=pan;gain.connect(stereo);stereo.connect(master)}
    else gain.connect(master);
    source.onended=()=>{source.disconnect();gain.disconnect();stereo?.disconnect()};
    source.start(ac.currentTime);
  };
}
