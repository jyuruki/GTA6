// Record the real staging, eye targets and speech envelopes at fixed
// sample times. The Blender file can change the lighting and lens.
import {execFileSync} from 'node:child_process';
import {campaignForWorld} from '../../campaign-stories.js';
import {companyVoice} from '../../dialogue-audio.js';
import {createCampaignCinema} from '../../campaign-cinema.js';
import {directPerformance} from '../../dialogue-performance.js';
import {voiceShape} from '../../voice-motion.js';
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const world={heightAt:()=>0,ground:()=>'land',blocks:[],solids:[],places:[]};

export function openingLines(title,starts){
  const {intro}=campaignForWorld(false).find(ep=>ep.title===title);
  const cast=[...new Set(intro.map(([speaker])=>speaker))];
  if(cast.length!==2||intro.length!==starts.length)throw Error('Expected a two-lead scene');
  return intro.map(([speaker,text],i)=>{
    const {clip,take}=companyVoice(speaker,text);
    return {speaker,text,index:i+1,count:intro.length,title,
      direction:{episode:title,beat:'intro',cast},
      start:starts[i],clip,offset:take[0],duration:take[1]};
  });
}

function decode({clip,offset,duration}){
  const data=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-ss',String(offset),
    '-t',String(duration),'-i','audio/'+clip+'.mp3','-f','f32le','-ar','24000','-ac','1','-'],{cwd:root});
  return new Float32Array(data.buffer,data.byteOffset,data.length/4);
}

export function recordScene(lines,total,car,pcm=lines.map(decode)){
  const fps=24;
  const game={player:{x:0,z:0,a:0},vehicle:car,cars:car?[car]:[],protagonist:'Lucia'};
  const stage=createCampaignCinema(world);
  const cast=[{name:'Mara',lead:'Lucia',frames:[],positions:[],expressions:[]},{name:'Ellis',lead:'Jason',frames:[],positions:[],expressions:[]}];
  for(let i=0;i<total;i++){
    const t=i/fps,clock=t+1.2;
    const lineIndex=Math.max(0,lines.findLastIndex(line=>t>=line.start)),scene=lines[lineIndex];
    const voiceTime=t-scene.start;
    const frame={time:clock,cars:game.cars,people:[]};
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
      const pose=actorMovement(actor,clock,mesh);
      person.frames.push([...pose.matrices]);
      person.expressions.push(pose.expression?[...pose.expression]:null);
      person.positions.push([actor.x,actor.y,actor.z,actor.a]);
    }
  }
  return {fps,total,cast,lines};
}
