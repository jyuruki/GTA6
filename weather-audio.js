// Three short, reusable recordings synthesized from noise and damped impacts.
function makeBuffers(ac){
  const rate=16000;
  let seed=78131;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  const spray=ac.createBuffer(2,4*rate,rate);
  const drops=ac.createBuffer(2,5*rate,rate);
  const thunder=ac.createBuffer(2,3*rate,rate);
  for(let channel=0;channel<2;channel++){
    const wash=spray.getChannelData(channel),patter=drops.getChannelData(channel),roll=thunder.getChannelData(channel);
    let previous=0,deep=0,body=0;
    for(let i=0;i<wash.length;i++){
      const n=random()*2-1;
      previous=.89*previous+.11*n;
      wash[i]=.53*n+.92*previous;
    }
    // Continue the noise past the end and blend that continuation into the head.
    const blend=Math.round(.09*rate);
    for(let i=0;i<roll.length+blend;i++){
      const n=random()*2-1;
      deep=.987*deep+.013*n;body=.91*body+.09*n;
      const v=Math.tanh(4.8*deep+1.63*body);
      if(i<roll.length){roll[i]=v;continue}
      const head=i-roll.length,t=head/blend;
      roll[head]=v*(1-t)+roll[head]*t;
    }
    for(let at=0;at<patter.length;){
      const life=.010+random()*.032, pitch=510+random()*random()*2580;
      const amplitude=.075+.31*random()**2;
      let phase=0,env=1;
      const decay=Math.exp(-4.3/(life*rate)),length=Math.ceil(life*rate);
      for(let i=0;i<length;i++){
        phase+=2*Math.PI*pitch*(1.24-.42*i/length)/rate;
        patter[(at+i)%patter.length]+=amplitude*env*(.7*Math.sin(phase)+.3*(random()*2-1));
        env*=decay;
      }
      at+=Math.round(rate*(.003+random()*.019));
    }
  }
  return {spray,drops,thunder};
}

const unit=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
function strikePosition(id){
  const n=Math.sin(id*12.9898+3.47)*43758.5453;
  return n-Math.floor(n);
}

export function createWeatherAudio(ac,destination){
  let buffers=null,mix=null,lastFlash=null,nextMix=0,lastCabin=null;

  function startBed(now){
    buffers??=makeBuffers(ac);
    const bus=ac.createGain();
    bus.gain.value=0;bus.connect(destination);
    bus.gain.setTargetAtTime(1,now,.10);
    const playing=new Set(),bolts=new Set();
    let closing=false;
    function track(source,chain,bolt=false){
      playing.add(source);
      if(bolt)bolts.add(source);
      source.onended=()=>{
        source.disconnect();
        for(const node of chain)node.disconnect();
        playing.delete(source);bolts.delete(source);
        if(closing&&!playing.size)bus.disconnect();
      };
    }
    function layer(buffer,startOffset,branches){
      const source=ac.createBufferSource(),nodes=[];
      source.buffer=buffer;source.loop=true;
      const controls=branches.map(([type,frequency,q])=>{
        const filter=ac.createBiquadFilter(),level=ac.createGain();
        filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
        level.gain.value=0;source.connect(filter);filter.connect(level);level.connect(bus);
        nodes.push(filter,level);
        return {filter:filter.frequency,level:level.gain};
      });
      track(source,nodes);source.start(now,startOffset);
      return controls;
    }
    const [wash,gust,tyres]=layer(buffers.spray,now%buffers.spray.duration,[['lowpass',6600,.6],['bandpass',360,.77],['bandpass',1050,.65]]);
    const [patter]=layer(buffers.drops,now%buffers.drops.duration,[['lowpass',5600,.65]]);
    function strike(id,t,cabin){
      const distance=strikePosition(id),time=t+.64+distance*3.75,span=2.9+distance*1.8;
      const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();
      source.buffer=buffers.thunder;source.loop=true;source.playbackRate.value=.81+strikePosition(id+7)*.33;
      filter.type='lowpass';filter.Q.value=.66;
      filter.frequency.setValueAtTime((cabin?900:1620)/(1+distance*1.9),time);
      filter.frequency.exponentialRampToValueAtTime(cabin?120:155,time+span);
      const peak=(cabin?.45:.60)/(1+distance*1.6);
      gain.gain.value=0;gain.gain.setValueAtTime(0,time);
      gain.gain.linearRampToValueAtTime(peak,time+.06+distance*.13);
      gain.gain.exponentialRampToValueAtTime(peak*.34,time+.51);
      gain.gain.linearRampToValueAtTime(peak*.67,time+.91+distance*.35);
      gain.gain.exponentialRampToValueAtTime(.0002,time+span);
      source.connect(filter);filter.connect(gain);
      const chain=[filter,gain];
      if(ac.createStereoPanner){
        const pan=ac.createStereoPanner();
        pan.pan.value=(strikePosition(id+3)*2-1)*.72;
        gain.connect(pan);pan.connect(bus);chain.push(pan);
      }else gain.connect(bus);
      track(source,chain,true);source.start(time,strikePosition(id+2)*1.5);source.stop(time+span+.04);
    }
    return {wash,gust,patter,tyres,strike,
      clearBolts(t){for(const source of bolts)source.stop(t);bolts.clear()},
      release(t){
        closing=true;bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t,.012);
        for(const source of playing)source.stop(t+.07);
      }
    };
  }
  function pause(){
    mix?.release(ac.currentTime);mix=null;lastFlash=null;lastCabin=null;nextMix=0;
  }
  return {pause,
    update(weather,cabin,wheelSpeed=0){
      const rain=unit(weather?.rain),wind=unit(weather?.wind),now=ac.currentTime;
      const gust=unit((wind-.36)/.64)*(.30+.70*rain);
      const moving=unit((wheelSpeed-1)/25),sheet=unit(weather?.wetness)*moving;
      if(!weather||rain<.008&&gust<.012&&sheet<.008){pause();return}
      if(!mix)mix=startBed(now);
      const id=weather.lightningId;
      if(weather.mode==='clear')mix.clearBolts(now);
      else if(Number.isFinite(id)&&lastFlash!==null&&id>lastFlash)mix.strike(id,now,cabin);
      lastFlash=Number.isFinite(id)?id:null;
      if(now<nextMix&&cabin===lastCabin)return;
      nextMix=now+.18;lastCabin=cabin;
      const level=(p,v)=>p.setTargetAtTime(v,now,.14);
      // Low glass and body transmission under the sharper resonance of drops on the roof.
      level(mix.wash.filter,cabin?1200:6800);level(mix.wash.level,Math.pow(rain,.82)*(cabin?.083:.163));
      level(mix.tyres.filter,660+moving*890);level(mix.tyres.level,.17*sheet);
      level(mix.patter.filter,cabin?2440:6000);level(mix.patter.level,Math.sqrt(rain)*(cabin?.68:.45));
      const sweep=.5+.5*Math.sin(now*.47+.7*Math.sin(now*.19));
      level(mix.gust.filter,(cabin?145:235)+sweep*(cabin?100:250));
      level(mix.gust.level,gust*(.28+.30*sweep)*(cabin?.52:1));
    }
  };
}
