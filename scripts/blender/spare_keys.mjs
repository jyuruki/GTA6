// Generate the opening performance from the in-game voices and the same
// poses as the real-time camera. Only the lenses, set and edit are offline.
import {execFileSync} from 'node:child_process';
import {campaignForWorld} from '../../campaign-stories.js';
import {roadSpec} from '../../motor-catalog.js';
import {companyVoice} from '../../dialogue-audio.js';
import {createCampaignCinema} from '../../campaign-cinema.js';
import {directPerformance} from '../../dialogue-performance.js';
import {voiceShape} from '../../voice-motion.js';
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('../../',import.meta.url));
const fps=24,total=312;
const car={x:0,z:0,a:0,occupied:true,style:'sport'};
const game={player:{x:0,z:0,a:0},vehicle:car,cars:[car],protagonist:'Lucia'};
const world={heightAt:()=>0,ground:()=>'land',blocks:[],solids:[],places:[]};
export const lines=campaignForWorld(false)[0].intro.map(([speaker,text],i)=>{
  const {clip,take}=companyVoice(speaker,text);
  return {speaker,text,index:i+1,count:2,title:'Spare Keys',
    direction:{episode:'Spare Keys',beat:'intro',cast:['Lucia','Jason']},
    start:i?6.25:1.5,clip,offset:take[0],duration:take[1]};
});

function decode({clip,offset,duration}){
  const data=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-ss',String(offset),
    '-t',String(duration),'-i','audio/'+clip+'.mp3','-f','f32le','-ar','24000','-ac','1','-'],{cwd:root});
  return new Float32Array(data.buffer,data.byteOffset,data.length/4);
}

export function performance(pcm=lines.map(decode)){
  const stage=createCampaignCinema(world);
  const cast=[{name:'Mara',lead:'Lucia',frames:[],positions:[]},{name:'Ellis',lead:'Jason',frames:[],positions:[]}];
  for(let i=0;i<total;i++){
    const t=i/fps,clock=t+1.2;
    const lineIndex=t>=lines[1].start?1:0,scene=lines[lineIndex];
    const voiceTime=t-scene.start;
    const frame={time:clock,cars:[car],people:[]};
    stage.stage(frame,scene,game,lineIndex?voiceTime:t);
    for(const person of cast){
      const actor={...frame.people.find(a=>a.lead===person.lead)};
      directPerformance(actor,scene,voiceTime,scene.duration);
      if(actor.pose==='talk'){
        const mouth=voiceShape(pcm[lineIndex],24000,voiceTime);
        actor.lips=mouth.open;
        actor.lipRound=mouth.round;
        actor.emphasis=mouth.stress;
      }
      const mesh=actorGeometry(actor,true);
      if(mesh!==actorGeometry({lead:person.lead},true))throw Error('Changed bind pose');
      person.frames.push([...actorMovement(actor,clock,mesh).matrices]);
      person.positions.push([actor.x,actor.y,actor.z,actor.a]);
    }
  }
  return {fps,total,cast,lines,vehicle:{...roadSpec(car),color:'#b52a42'}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(performance()));
}
