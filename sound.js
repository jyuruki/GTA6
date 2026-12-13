import {createRecordPlayer} from './record-player.js';
import {closedMouth,voiceShape} from './voice-motion.js';
import {createFlightAudio} from './flight-audio.js';
import {createTransitAudio} from './transit-audio.js';
import {createFieldMonitor} from './field-audio.js';
import {createAudioClipCache} from './audio-clip-cache.js';
import {createDoorFoley} from './vehicle-foley.js';
import {venueAmbience} from './venue-ambience.js';
import {createWeatherAudio} from './weather-audio.js';
import {swimFoley} from './swim-sound.js';
import {stepFoley} from './step-sound.js';
import {playCoast} from './coastal-audio.js';
const stations=['Radio off','Keys FM','Vice Pulse','Gulf Nights'];
export function createSound(){
 let speechDecoder=null,field=null,transitAudio=null,flightAudio=null;
 function decode(name,bytes){
   // Decode 24 kHz voice banks at their native rate. Decoding the full
   // reel at 48 kHz would double memory and evict clips mid-conversation.
   if(/^(street-|neighbor-|reply-|corner-|company-|bayline-|coast-air-)/.test(name)&&ac.sampleRate>24000){
     try{
       const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
       if(Offline){
         speechDecoder??=new Offline(1,1,24000);
         return speechDecoder.decodeAudioData(bytes.slice(0)).catch(()=>ac.decodeAudioData(bytes));
       }
     }catch{}
   }
   return ac.decodeAudioData(bytes);
 }
 const voices=createAudioClipCache(name=>{
   const src=new URL('audio/'+name+'.mp3',import.meta.url);
   return fetch(src).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>decode(name,b));
 });
 let voice=null,voiceId=0,voiceLoading=false,voiceStart=0,voiceOffset=0,voiceEnd=0,voiced=false,nextAmbient=0,nextWild=0;
 function stopVoice(){
   voiceId++;voiceLoading=false;voiced=false;
   if(voice){try{voice.stop()}catch{}voice=null}
 }
 // Follow the decoded waveform on the AudioContext clock. The renderer can
 // distinguish absent audio (null) from silence between words (zero).
 function mouth(){
   if(voiceLoading)return closedMouth;
   if(!voiced)return null;
   if(!voice||ac.currentTime>=voiceEnd)return closedMouth;
   const buffer=voice.buffer;
   return voiceShape(buffer.getChannelData(0),buffer.sampleRate,
     ac.currentTime-voiceStart,voiceOffset,voiceEnd-voiceStart);
 }
 function voiceClock(){
   if(voiceLoading)return {seconds:0,duration:1};
   if(!voiced)return null;
   const duration=voiceEnd-voiceStart-voiceOffset;
   return {seconds:Math.max(0,Math.min(duration,ac.currentTime-voiceStart-voiceOffset)),duration};
 }
 async function speak(name,take){
   if(!ac||ac.state!=='running'||mute)return false;
   stopVoice();const id=voiceId;voiceLoading=true;
   try{
     const buffer=await voices.get(name);
     if(id!==voiceId||mute||document.hidden)return false;
     const source=ac.createBufferSource();source.buffer=buffer;source.connect(dialogueBus);voice=source;
     source.onended=()=>{if(voice===source)voice=null;source.disconnect()};
     const start=ac.currentTime;
     voiceOffset=take?.[0]||0;voiceStart=start-voiceOffset;voiceEnd=start+(take?.[1]||buffer.duration);
     if(take)source.start(start,take[0],take[1]);else source.start(start);
     voiced=true;return true;
   }catch{return false}finally{if(id===voiceId)voiceLoading=false}
 }
 let water,footsteps,doorFoley,ac,master,dialogueBus,blastBus,lastBlast=-10,blastCount=0,engine,bass,siren,sirenVolume,rotorRate,rotorGain,noiseBuffer,weatherAudio,radio=0,mute=false,next=0,step=0;
 try{mute=localStorage.getItem('ld-muted')==='1';radio=Number(localStorage.getItem('ld-radio'))||0}catch{}
 const records=createRecordPlayer({context:()=>ac,master:()=>master,clips:voices});
 function unlock(){
  // A restored game may open before the first trusted user input.
  if(globalThis.navigator?.userActivation?.hasBeenActive===false)return;
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  if(!ac){ac=new Audio();master=ac.createGain();master.gain.value=mute?0:.42;master.connect(ac.destination);
   dialogueBus=ac.createDynamicsCompressor();dialogueBus.threshold.value=-20;dialogueBus.knee.value=14;dialogueBus.ratio.value=2.4;dialogueBus.attack.value=.008;dialogueBus.release.value=.18;dialogueBus.connect(master);
   blastBus=ac.createDynamicsCompressor();blastBus.threshold.value=-12;blastBus.knee.value=8;blastBus.ratio.value=6;blastBus.attack.value=.003;blastBus.release.value=.25;blastBus.connect(master);
   field=createFieldMonitor(ac,dialogueBus,voices);
   transitAudio=createTransitAudio(ac,master,voices,tone,noise);
   weatherAudio=createWeatherAudio(ac,master);doorFoley=createDoorFoley(ac,master);
   water=swimFoley(ac,master);
   footsteps=stepFoley(ac,master);
   engine=ac.createOscillator();engine.type='sawtooth';const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=192;bass=ac.createGain();bass.gain.value=.0001;engine.connect(filter);filter.connect(bass);bass.connect(master);engine.start();
   siren=ac.createOscillator();siren.type='triangle';sirenVolume=ac.createGain();sirenVolume.gain.value=.0001;siren.connect(sirenVolume);sirenVolume.connect(master);siren.start();
   const turbine=ac.createOscillator(),chop=ac.createGain(),pulse=ac.createGain();
   turbine.type='triangle';turbine.frequency.value=86;chop.gain.value=.48;
   rotorRate=ac.createOscillator();rotorRate.type='sine';rotorRate.frequency.value=13;pulse.gain.value=.45;
   rotorGain=ac.createGain();rotorGain.gain.value=0;rotorRate.connect(pulse);pulse.connect(chop.gain);
   turbine.connect(chop);chop.connect(rotorGain);rotorGain.connect(master);rotorRate.start();turbine.start();
   noiseBuffer=ac.createBuffer(1,Math.round(ac.sampleRate*.32),ac.sampleRate);const samples=noiseBuffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   flightAudio=createFlightAudio(ac,master,dialogueBus,voices,tone,noise,noiseBuffer);
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{})
 }
 function tone(f,t,d,vol,type='sine'){if(!ac||!f)return;const osc=ac.createOscillator(),gain=ac.createGain();osc.type=type;osc.frequency.value=f;gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(vol,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+d);osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+d+.02)}
 function noise(t,d,vol,frequency,type='lowpass'){
  if(!ac||!noiseBuffer)return;const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();src.buffer=noiseBuffer;filter.type=type;filter.frequency.value=frequency;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);src.connect(filter);filter.connect(g);g.connect(master);src.start(t);src.stop(t+d)}
 function explosion(t){
  // Bound chain-reaction audio voices as well as visual particles.
  if(t-lastBlast>.18){lastBlast=t;blastCount=0}if(blastCount++>=3)return;
  const gain=1/Math.sqrt(blastCount);
  const osc=ac.createOscillator(),body=ac.createGain();osc.type='sine';
  osc.frequency.setValueAtTime(108,t);osc.frequency.exponentialRampToValueAtTime(34,t+.65);
  body.gain.setValueAtTime(.0001,t);body.gain.linearRampToValueAtTime(.95*gain,t+.012);body.gain.exponentialRampToValueAtTime(.0001,t+1.15);
  osc.connect(body);body.connect(blastBus);osc.start(t);osc.stop(t+1.2);osc.onended=()=>{osc.disconnect();body.disconnect()};
  for(const [delay,duration,level,hz,kind] of [[0,.12,.85,2600,'highpass'],[.025,1.7,.82,650,'lowpass'],[.12,2.3,.38,180,'lowpass'],[.21,.95,.17,1600,'bandpass']]){
    const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),volume=ac.createGain();src.buffer=noiseBuffer;src.loop=true;filter.type=kind;filter.frequency.setValueAtTime(hz,t+delay);filter.frequency.exponentialRampToValueAtTime(Math.max(60,hz*.3),t+delay+duration);
    volume.gain.setValueAtTime(level*gain,t+delay);volume.gain.exponentialRampToValueAtTime(.0001,t+delay+duration);
    src.connect(filter);filter.connect(volume);volume.connect(blastBus);src.start(t+delay);src.stop(t+delay+duration);src.onended=()=>{src.disconnect();filter.disconnect();volume.disconnect()};
  }
 }
 function effect(name){
  if(!ac||ac.state!=='running')return;const t=ac.currentTime;
  if(name.startsWith('swim-')){
    if(mute||document.hidden)return;
    const chime=(hz,delay=.0,volume=.047)=>{
      tone(hz,t+delay,.243,volume);
      tone(hz*2.009,t+delay,.114,volume*.226);
    };
    if(['swim-one','swim-two','swim-three'].includes(name))tone(523.25,t,.11,.047);
    if(name==='swim-go'){chime(1046.5);chime(1318.51,.086)}
    if(name==='swim-gate')chime(659.255,0,.039);
    if(name==='swim-turn'){chime(659.255);chime(880,.105)}
    if(name==='swim-return'){chime(493.88);chime(329.62,.128)}
    if(name==='swim-rest'){chime(246.94,0,.034);chime(196,.133,.034)}
    if(name==='swim-finish'){
      for(const [i,hz] of [523.25,659.25,783.99,1046.5].entries())chime(hz,.12*i);
    }
    return;
  }
  if(name.startsWith('cook-')){
    if(mute||document.hidden)return;
    // Short tails stop naturally on a cut. No looping stove or timer
    // survives the menu, a hidden tab or a suspended audio context.
    if(name==='cook-sizzle'){
      noise(t,.321,.048,4130,'highpass');
      for(let i=0;i<3;i++)noise(t+.08*i,.037,.029,2466+153*i,'bandpass');
    }else if(name==='cook-bubble'){
      noise(t,.298,.053,820);
      tone(314+68*Math.random(),t+.07,.055,.014);
    }else if(name==='cook-stir'){
      noise(t,.155,.091,1168);tone(923,t+.039,.093,.017);
    }else if(name==='cook-chop'){
      noise(t,.065,.238,1060);tone(224,t,.072,.065);
    }else if(name==='cook-pour'){
      noise(t,.298,.083,1820,'bandpass');noise(t+.098,.182,.057,706);
    }else if(name==='cook-flip'){
      noise(t,.147,.158,1972);tone(353,t,.101,.026);
    }else if(name==='cook-zest'||name==='cook-whisk'){
      noise(t,.213,.068,name==='cook-whisk'?2470:4690,'bandpass');
    }
    return;
  }
  if(name.startsWith('corner-')){
    if(name==='corner-deep'){tone(127,t,.19,.19);tone(225,t,.092,.071);noise(t,.038,.14,750)}
    else if(name==='corner-rim'){noise(t,.046,.11,2300);tone(422,t,.065,.077)}
    else if(name==='corner-click'){tone(781,t,.054,.107,'triangle');noise(t,.02,.071,2450)}
    else if(name==='corner-land'){tone(84,t,.112,.16);noise(t,.087,.12,520)}
    else if(name==='corner-miss'){noise(t,.122,.092,260)}
    else if(name==='corner-bark'){
      for(const d of [0,.18]){noise(t+d,.078,.066,810);tone(370,t+d,.08,.055,'triangle');tone(310,t+d+.038,.086,.051,'triangle')}
    }else if(name.startsWith('corner-note-')){
      const freq=[329.63,440,554.37][Number(name.at(-1))];
      tone(freq,t,.64,.116);tone(freq*2,t,.42,.04);tone(freq*3,t,.24,.033);
    }
    return;
  }
  if(name==='bounce'){tone(104,t,.096,.105,'sine');noise(t,.038,.063,460);return}
  if(name==='pins'){
    for(let n=0;n<4;n++){noise(t+n*.022,.094,.127,1400+n*412);tone(253+n*63,t+n*.024,.078,.037,'triangle')}
    return;
  }
  if(name==='setter'||name==='lift'){
    noise(t,.139,.069,562);tone(105,t,.285,.045,'triangle');
    tone(name==='lift'?240:168,t+.082,.143,.017);return;
  }
  if(name==='sweep'){
    noise(t,.542,.076,437,'bandpass');tone(83,t,.537,.046,'triangle');
    for(let i=0;i<5;i++)noise(t+.162+.071*i,.046,.047,806+137*i);
    return;
  }
  if(name==='return'||name==='spot'){
    const hard=name==='spot';
    noise(t,.078,hard?.075:.052,hard?1250:478);
    tone(hard?168:109,t,.118,.067);tone(hard?242:73,t+.067,.104,.041);return;
  }
  if(name==='roll'){noise(t,.75,.052,240);tone(65,t,.39,.052,'triangle');return}
  if(name==='gutter'){tone(145,t,.23,.061);noise(t,.34,.153,530);return}
  if(name==='swish-air'||name==='net'){noise(t,name==='net'?.23:.12,.059,2500,'bandpass');return}
  if(name==='glass'||name==='rim'){tone(name==='glass'?222:475,t,.21,.052,'triangle');noise(t,.09,.063,1350);return}
  if(name==='shoe'||name==='whistle'){tone(name==='shoe'?825:1390,t,.09,.039);return}
  if(name==='fire'){noise(t,.14,.42,1650);tone(91,t,.13,.23,'triangle')}
  else if(name==='bump'){noise(t,.18,.27,790);tone(49,t,.22,.19)}
  else if(name==='door-open'){if(!doorFoley?.()){noise(t,.065,.13,1300);tone(260,t+.04,.055,.065,'triangle')}}
  else if(name==='enter'||name==='exit'){noise(t,.08,.15,720);tone(72,t,.14,.13,'triangle')}
  else if(name==='swing'){noise(t,.10,.065,1350,'bandpass')}
  else if(name==='rocket-impact')explosion(t)
  else if(name==='stomp-impact'){
   noise(t,.10,.23,930);tone(68,t,.16,.18,'triangle');
   noise(t+.065,.11,.075,2140,'bandpass');
  }
  else if(name==='heavy-impact'){
   noise(t,.075,.19,1080);tone(88,t,.14,.15,'triangle');noise(t+.042,.09,.07,540);
  }
  else if(name==='strike'||name==='guard'){noise(t,.075,.16,660);tone(name==='guard'?122:84,t,.10,.08)}
  else if(name==='courier'){noise(t,.12,.08,1980,'bandpass');noise(t+.11,.08,.05,1130)}
  else if(name==='reload'){noise(t,.08,.08,1600);noise(t+.64,.095,.10,1020)}

  else if(name==='reward'||name==='collect'){for(let i=0;i<3;i++)tone([330,415,554][i],t+i*.07,.17,.075)}
  else if(name==='driver-horn'){tone(216,t,.16,.046,'triangle');tone(272,t,.16,.038,'sawtooth')}
  else if(name==='deck'){noise(t,.16,.19,900);tone(370,t+.02,.12,.032,'triangle')}
  else if(name==='marina-radio'){tone(760,t,.075,.06);tone(1010,t+.095,.095,.05)}
  else if(name==='harbor-bell'){
   // A second clapper strike overlaps the inharmonic partials of the first.
   for(const [delay,gain] of [[0,1],[.79,.67]]){
    noise(t+delay,.047,.15*gain,1360,'bandpass');
    for(const [hz,decay,level] of [[174,2.40,.19],[351,1.91,.14],[429,1.48,.10],[528,1.16,.061],[729,.74,.054],[1108,.37,.035]])
     tone(hz,t+delay,decay,level*gain);
   }
  }
  else if(name==='record-start'||name==='record-finish'){
   noise(t,.032,.10,1500,'bandpass');
   tone(name==='record-start'?920:690,t+.04,.095,.046);
  }
  else if(name==='radio-tune'||name==='radio-click'){noise(t,.045,.095,1900,'bandpass');tone(390,t,.045,.022,'triangle')}
  else if(name==='radio-transmit'){
   noise(t,.21,.11,1650,'bandpass');tone(990,t+.07,.085,.051);
   tone(740,t+.18,.12,.042);noise(t+.31,.074,.075,2380,'bandpass');
  }
  else if(name==='story-complete'){
   for(const [delay,hz] of [[0,220],[.18,329.63],[.34,392],[.66,440]])tone(hz,t+delay,.92,.073,'triangle');
  }
  else if(name==='checkpoint')tone(410,t,.12,.045)
 }
 function wilderness(animals,game){
   if(!ac||mute||ac.state!=='running'||document.hidden||!animals.length||ac.currentTime<nextWild)return;
   const t=ac.currentTime,day=game.day>.23&&game.day<.77;
   nextWild=t+3.1+Math.random()*4.2;
   const caller=animals.find(a=>Math.hypot(a.x-game.player.x,a.z-game.player.z)<72&&
      (day?/woodpecker|jay|warbler|cardinal|osprey|eagle|crane|heron|egret/i:/frog|owl|cricket/i).test(a.name));
   if(!caller)return;
   const distance=Math.hypot(caller.x-game.player.x,caller.z-game.player.z);
   const gain=.055*(1-distance/95)*(game.vehicle?.34:1)*(1-(game.weather?.rain||0)*.64);
   if(/woodpecker/i.test(caller.name)){for(let i=0;i<6;i++)noise(t+i*.055,.028,gain*1.5,1050);}
   else if(/owl/i.test(caller.name)){tone(345,t,.26,gain);tone(288,t+.36,.39,gain*.9);}
   else if(/frog/i.test(caller.name)){for(let i=0;i<3;i++)tone(410-i*38,t+i*.12,.085,gain,'triangle');}
   else if(/heron|crane|egret/i.test(caller.name)){noise(t,.18,gain,1080,'bandpass');tone(710,t,.16,gain*.5,'triangle');}
   else{const base=/eagle|osprey/i.test(caller.name)?1880:2380;tone(base,t,.085,gain);tone(base*1.24,t+.08,.07,gain*.82);tone(base*1.08,t+.23,.12,gain*.86);}
 }
 const notes=[[0,4,7,11,9,7,4,2,0,7,12,14,11,7,4,2],[0,0,7,3,0,10,7,5,0,3,7,12,10,7,3,5],[0,7,10,14,12,10,7,3,5,12,15,19,15,12,10,7]];
 return {unlock,effect,speak,stopVoice,records,get voiceClock(){return voiceClock()},get voiceShape(){return mouth()},get flightMouth(){return flightAudio?.mouth()},get voiceLevel(){return mouth()?.open??null},wilderness,venueSound(kind,beat){if(ac?.state==='running'&&!mute&&!document.hidden)venueAmbience(kind,beat,ac.currentTime+.012,tone,noise)},pauseWeather(){records.update(false,false);weatherAudio?.pause();field?.stop();transitAudio?.release();flightAudio?.release()},get ready(){return ac?.state==='running'&&!mute},get station(){return stations[radio]},get muted(){return mute},toggle(){unlock();mute=!mute;if(mute){records.update(false,false);stopVoice();weatherAudio?.pause();transitAudio?.release();flightAudio?.release()}if(master)master.gain.setTargetAtTime(mute?0:.42,ac.currentTime,.04);try{localStorage.setItem('ld-muted',+mute)}catch{}},
 cycle(){unlock();radio=(radio+1)%4;step=0;next=0;try{localStorage.setItem('ld-radio',radio)}catch{}},horn(){unlock();if(!ac)return;tone(255,ac.currentTime,.22,.13,'sawtooth');tone(321,ac.currentTime,.25,.085,'triangle')},
 update(game,throttle,region,flightView=0,localSpeech=null){
 if(records.side)records.update(!document.hidden&&(game.status==='play'||game.status==='scene'),
   !mute&&ac?.state==='running',!!(voice||voiceLoading));
 if(!ac||ac.state!=='running')return;const now=ac.currentTime,driving=!!game.vehicle&&game.status==='play'&&!document.hidden,flight=!!game.airline?.active&&game.status==='play'&&!document.hidden;
 const riding=game.transit?.active;
 const audible=!mute&&!document.hidden&&game.status==='play';
 flightAudio.update(audible&&!voice&&!voiceLoading?localSpeech||game.airline?.announcement:null,
   audible&&flight?game.airline.journey:null,flightView===1||flightView===2||flightView===4);
 transitAudio.update(!mute&&!document.hidden&&game.status==='play'&&riding?game.transit.journey:null);
 field.update(!mute&&!document.hidden&&game.status==='play'?game.recording:null);
 const s=Math.abs(game.player.speed)||0,air=game.vehicle?.style==='seaplane',boat=game.vehicle?.style==='boat';
 if(!mute&&!document.hidden&&(game.status==='play'||game.status==='scene')){
   weatherAudio.update(game.weather,flight||riding||!!game.vehicle&&!boat,driving&&!boat&&!air&&game.vehicle.style!=='plane'?s:0);
 }else weatherAudio.pause();
 engine.frequency.setTargetAtTime((air?58:boat?43:32)+s*(air?.69:1.2)+throttle*7,now,.09);bass.gain.setTargetAtTime(driving?.024+throttle*.024:.0001,now,.1);
 const sirensActive=!flight&&game.status==='play'&&!document.hidden;
 let nearest=Infinity;if(sirensActive){for(const c of game.cars||[])if(c.emergencyLights||game.heat>0&&c.driver==='police'&&c.policeDuty==='response')nearest=Math.min(nearest,Math.hypot(c.x-game.player.x,c.z-game.player.z))}
 let rotorLevel=0,rate=0;
 if(game.status==='play'&&!document.hidden&&!mute)for(const u of game.policeAir||[]){
   const d=Math.hypot(u.x-game.player.x,u.z-game.player.z,u.y-(game.player.worldY||0));
   const gain=u.rpm*Math.max(0,1-d/210);
   if(gain>rotorLevel){rotorLevel=gain;rate=u.rpm}
 }
 rotorGain.gain.setTargetAtTime(rotorLevel*.15,now,.14);if(rotorLevel)rotorRate.frequency.setTargetAtTime(5+9*rate,now,.16);
 const loud=Math.max(0,1-nearest/125);sirenVolume.gain.setTargetAtTime(loud*.044+.0001,now,.10);if(loud)siren.frequency.setTargetAtTime(520+300*(.5+.5*Math.sin(now*3.3)),now,.03);
 const walker=audible&&!flight&&!riding&&!game.vehicle;
 water(walker?game.swim:null);
 footsteps(game.footstep,walker&&!game.swim);
 if(!flight&&!riding&&game.status==='play'&&!document.hidden&&!mute&&now>nextAmbient){
   nextAmbient=now+1.25+Math.random()*1.1;playCoast(region,now,driving,tone,noise);
 }
 if(voice||voiceLoading||!driving||!radio||mute){next=0;return}if(!next||next<now-.1)next=now+.02;
 if(next<now+.09){const beat=[.26,.215,.32][radio-1],seq=notes[radio-1],root=[146.83,130.81,110][radio-1];const f=root*2**(seq[step%16]/12);
 tone(f*(radio===2?2:1),next,beat*1.45,.072,radio===3?'sine':'triangle');
 if(step%4===0){tone(root/2*2**([0,0,5,7][(step>>2)%4]/12),next,.44,.13,'sine');tone(54,next,.11,.2)}
 if(step%4===2)tone(135,next,.06,.075,'triangle');if(step%2===1)tone(2600,next,.032,.012,'square');step++;next+=beat}}
 }}
