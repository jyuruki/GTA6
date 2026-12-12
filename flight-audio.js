import {voiceShape,closedMouth} from './voice-motion.js';

// Two nearly synchronous propellers beat against one another, with a
// separate vibration at the blade pass frequency and a filtered slipstream.
// Keep this graph alive only for the portion of the flight we can hear.
function propellers(ac,output,noiseBuffer){
  const volume=ac.createGain(),air=ac.createGain(),filter=ac.createBiquadFilter();
  volume.gain.value=air.gain.value=0;
  filter.type='lowpass';filter.Q.value=.38;
  volume.connect(filter);air.connect(filter);filter.connect(output);
  const wind=ac.createBufferSource();wind.buffer=noiseBuffer;wind.loop=true;
  wind.connect(air);wind.start();
  const pair=[-1,1].map(side=>{
    const drone=ac.createOscillator(),harmonic=ac.createOscillator(),trim=ac.createGain();
    drone.type='triangle';harmonic.type='sine';trim.gain.value=.19;
    const pan=ac.createStereoPanner?.();
    if(pan){pan.pan.value=side*.46;pan.connect(volume)}
    drone.connect(pan||volume);harmonic.connect(trim);trim.connect(pan||volume);
    drone.start();harmonic.start();
    return {side,drone,harmonic,trim,pan};
  });
  function update(p,inside,duck){
    const t=ac.currentTime,s=Math.max(0,Math.min(1,p.speed/70));
    const throttle=p.phase==='Takeoff'?1:p.phase==='Climb'?.93:p.phase==='Cruise'?.75:.44;
    const rpm=680+360*s+640*throttle;
    for(const {side,drone,harmonic} of pair){
      const f=(rpm+side*(6+2*Math.sin(t*1.21)))/60;
      drone.frequency.setTargetAtTime(3*f,t,.25);harmonic.frequency.setTargetAtTime(6*f,t,.25);
    }
    const level=(duck?.54:1)*(inside?.7:1);
    volume.gain.setTargetAtTime(level*(.012+.013*throttle),t,.2);
    air.gain.setTargetAtTime(level*(.022+.09*s*s),t,.14);
    filter.frequency.setTargetAtTime(inside?480:850+s*630,t,.14);
    wind.playbackRate.setTargetAtTime(.71+.38*s,t,.17);
  }
  function stop(){
    for(const {drone,harmonic,trim,pan} of pair){
      drone.stop();harmonic.stop();drone.disconnect();harmonic.disconnect();trim.disconnect();pan?.disconnect();
    }
    wind.stop();wind.disconnect();air.disconnect();volume.disconnect();filter.disconnect();
  }
  return {update,stop};
}

export function createFlightAudio(ac,output,dialogue,voices,tone,noise,noiseBuffer){
  let pa,high,voice,direct,run,props,lastPhase,lastGear,request,age=0,zero=0;
  function intercom(){
    if(!pa){
      high=ac.createBiquadFilter();high.type='highpass';high.frequency.value=240;high.Q.value=.6;
      pa=ac.createBiquadFilter();pa.type='lowpass';pa.frequency.value=4380;pa.Q.value=.8;
      high.connect(pa);pa.connect(dialogue);
    }
    return high;
  }
  function silence(){
    request=null;
    if(direct){direct.disconnect();direct=null}
    if(!voice)return;
    voice.onended=null;
    try{voice.stop()}catch{}
    voice.disconnect();voice=null;
  }
  function release(){
    silence();run=null;
    if(props){props.stop();props=null}
    if(pa){pa.disconnect();high.disconnect();high=pa=null}
  }
  async function speak(token){
    const {cue}=token;
    try{
      const buffer=await voices.get(cue.clip);
      // A late decode must not speak after changing halls or skipping the flight.
      if(request!==token||ac.state!=='running'||document.hidden)return;
      // There is enough tail room for half a second of scheduling
      // jitter. Keep the first word whole when a slow frame follows a menu.
      const [offset,length]=cue.take,seek=age-cue.lead<.5?0:age-cue.lead;
      if(seek>=length-.14)return;
      const source=ac.createBufferSource();
      source.buffer=buffer;
      if(cue.speaker){
        direct=ac.createGain();direct.gain.value=token.level;
        direct.connect(dialogue);source.connect(direct);
      }else source.connect(intercom());
      source.onended=()=>{source.disconnect();if(voice===source)voice=null};
      const start=ac.currentTime+Math.max(0,cue.lead-age);
      zero=start-offset-seek;
      source.start(start,offset+seek,length-seek);voice=source;
    }catch{/* The same caption is readable without audio. */}
  }
  function update(call,journey=null,inside=false){
    if(!call&&!journey){
      if(run||request||pa)release();
      return;
    }
    const now=ac.currentTime;
    if(journey!==run){
      release();run=journey;
      if(run){
        props=propellers(ac,output,noiseBuffer);
        lastPhase=run.unit.phase;lastGear=run.unit.gear;
      }
    }
    if(journey){
      const p=journey.unit;
      props.update(p,inside,!!call);
      if(lastPhase!=='Landing'&&p.phase==='Landing'){
        for(const dt of [0,.12]){
          tone(47,now+dt,.24,.091);noise(now+dt,.21,.115,740);
        }
      }
      if(lastGear<1&&p.gear===1||lastGear>0&&p.gear===0){
        tone(69,now,.14,.063);noise(now,.14,.078,410);
      }
      lastGear=p.gear;lastPhase=p.phase;
    }
    age=call?.age||0;
    const level=Math.min(1,Math.max(0,(14-(call?.distance||0))/9));
    if(call?.cue===request?.cue){
      if(request&&request.level!==level){
        request.level=level;direct?.gain.setTargetAtTime(level,now,.055);
      }
      return;
    }
    silence();
    if(!call)return;
    const {cue}=call;
    if(cue.lead&&age<.11){
      tone(554,now,.19,.039);tone(831,now+.142,.255,.032);
    }else if(cue.key==='gate'||cue.key==='dropped'){
      if(age<.11)tone(1175,now,.075,.035);
    }
    request={cue,level};speak(request);
  }
  function mouth(){
    const cue=request?.cue;
    if(!cue?.speaker)return null;
    const [start,length]=cue.take;
    const shape=voice?voiceShape(voice.buffer.getChannelData(0),voice.buffer.sampleRate,
      ac.currentTime-zero,start,start+length):closedMouth;
    return {id:cue.speaker,...shape};
  }
  return {update,mouth,release};
}
