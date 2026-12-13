import {announcement} from './transit-cues.js';
import {speechKey} from './neighborhood-script.js';
import recordings from './transit-takes.js';
import island from './island-takes.js';
import breeze from './breeze-takes.js';
import {breezeBank} from './breeze-cues.js';

// Keep the PA on its own bus. It must never animate a character’s mouth
// or interrupt a conversation if the player skips the ride during a fetch.
export function createTransitAudio(ac,output,voices,tone,noise){
  let bank=recordings['bayline-pa'];
  let run,phase,voice,cue,motor,volume,filter,position=0,railJoint=0,lastTime=0;
  function silence(){
    cue=null;
    if(voice){
      voice.onended=null;
      try{voice.stop()}catch{}
      voice.disconnect();voice=null;
    }
  }
  function release(){
    silence();run=phase=null;
    if(motor){
      motor.stop();motor.disconnect();volume.disconnect();filter.disconnect();
      motor=volume=filter=null;
    }
  }
  function start(rail,shuttle){
    volume=ac.createGain();volume.gain.value=0;volume.connect(output);
    motor=ac.createOscillator();motor.type=rail||shuttle?'sine':'triangle';motor.connect(volume);motor.start();
    filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=4170;
    filter.Q.value=.78;filter.connect(output);
    railJoint=0;lastTime=ac.currentTime;
  }
  async function announce(clip){
    const take=bank.takes[speechKey(clip.text)];
    if(!take)return;
    try{
      const buffer=await voices.get(bank.clip);
      if(cue!==clip||position-clip.at>2.19||ac.state!=='running'||document.hidden)return;
      const source=ac.createBufferSource();
      source.buffer=buffer;source.connect(filter);
      source.onended=()=>{source.disconnect();if(voice===source)voice=null};
      source.start(ac.currentTime+.08,take[0],take[1]);
      voice=source;
    }catch{/* Captions remain available without a decoded bank. */}
  }
  function update(j){
    if(!j){if(run)release();return}
    const v=j.unit,rail=v.kind==='rail',ferry=v.kind==='ferry',shuttle=v.shuttle,now=ac.currentTime;
    position=j.clock;
    if(run!==j.ride){
      release();run=j.ride;start(rail,shuttle);
      bank=ferry?island['island-line']:shuttle?breeze[breezeBank(run.to)]:recordings['bayline-pa'];
      // The whole line uses a small bank. Warm it once during boarding.
      voices.get(bank.clip).catch(()=>{});
    }
    const call=run.service.calls[v.stopIndex];
    const state=v.waiting?(call.leave+v.start-j.clock<(ferry?1.94:1.49)?'close':'open'):'move';
    if(phase!==state){
      phase=state;
      if(ferry){
        if(state==='move'){
          // Low horn with a second, slightly sharper bell.
          tone(173,now,1.13,.072);tone(222,now+.012,1.18,.043);
          tone(345,now+.025,.91,.029);noise(now,.973,.024,420,'lowpass');
        }else{
          const direction=state==='open'?1:-1;
          tone(548,now,.35,.053);tone(548+direction*132,now+.23,.45,.051);
          noise(now+.21,.746,.047,913,'bandpass');
        }
      }else if(shuttle){
        if(state==='open'){
          tone(523,now,.32,.05);tone(784,now+.141,.32,.037);
          noise(now+.084,.59,.024,926,'bandpass');
        }else if(state==='close'){
          tone(784,now,.24,.034);tone(523,now+.145,.25,.041);
          noise(now+.363,.631,.025,788,'bandpass');
        }else tone(126,now,.147,.025);
      }else if(state==='open'){
        noise(now,.284,rail?.038:.078,1740,'bandpass');
        tone(658,now,.22,.074);tone(987,now+.119,.28,.051);
      }else if(state==='close'){
        for(let k=0;k<2;k++)tone(912,now+k*.215,.133,.068);
        noise(now+.264,.293,.058,1279,'bandpass');
      }else{
        tone(81,now,.212,.065);noise(now,.128,.04,614);
      }
    }
    const speed=v.speed||0;
    motor.frequency.setTargetAtTime(ferry?37+speed*2.17:shuttle?158+8.24*speed:rail?115+speed*7.2:49+speed*2.91,now,.141);
    volume.gain.setTargetAtTime(ferry?.019+.0042*speed:shuttle?.003+.008*Math.min(1,speed/10):rail?.005+.017*Math.min(1,speed/13):.046+.014*Math.min(1,speed/7),now,.104);
    if(ferry&&speed>1){
      railJoint+=speed*Math.min(.26,now-lastTime);
      if(railJoint>4.73){
        railJoint%=4.73;
        noise(now,.87,.0039*speed,768+speed*77,'bandpass');
      }
    }else if(rail){
      railJoint+=speed*Math.min(.26,now-lastTime);
      if(railJoint>19.6){
        railJoint%=19.6;
        const gain=Math.min(.075,speed*.0031);
        tone(84,now,.115,gain);noise(now,.071,gain*.72,542);
        tone(62,now+.089,.093,gain*.72);
      }
    }
    lastTime=now;
    const next=announcement(j);
    if(next?.at!==cue?.at||next?.text!==cue?.text){
      silence();
      if(next){cue=next;announce(next)}
    }
  }
  return {update,release};
}
