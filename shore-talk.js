import {dialogueBox,sceneOverlay} from './scene-overlay.js';
import {directPerformance} from './dialogue-performance.js';
import {directShore} from './shore-direction.js';
import {eyeContact} from './facial-motion.js';
import {displayName} from './crew-names.js';
import {team} from './shore-team.js';
import {speechKey} from './neighborhood-script.js';
import {clubLines} from './shore-lines.js';
import takes from './shore-takes.js';

const subjects=[['Swim here','race'],['Course','course'],['Pacing','pace'],['Who started it?','memory'],['Club kit','kit']];
const marks={course:'teach',pace:'breath',kit:'card'};
const local=(s,x,z)=>({x:s.x+s.c*x-s.s*z,z:s.z+s.s*x+s.c*z});

export function coachExchange(game,station,coach,topic){
  const club=game.swimClub;
  const lead=displayName(game.protagonist).toLowerCase();
  const say=(id,speaker=coach)=>{
    const profile=clubLines[speaker],text=profile.lines[id],bank=takes['shore-'+speaker];
    return {speaker:profile.name,visitor:speaker===lead,id,text,clip:bank.clip,take:bank.takes[speechKey(text)]};
  };
  if(topic==='memory')return [say(topic,lead),say('story'),say('reply',lead),say('next')];
  if(topic==='kit'&&club.member)return [say('member',lead),say('done')];
  if(topic)return [say(topic,lead),say(marks[topic])];
  const opening=game.weather?.rain>.38?'rain':game.day<.25||game.day>.82?'night':
    club.member?'member':club.stats(station).swims?'again':game.day<.405?'open':'day';
  return [say(opening)];
}

export function coachStage(s,guard,game){
  const stage=local(s,2.163,0);
  const angle=Math.atan2(stage.x-guard.x,guard.z-stage.z);
  const pair=[{...guard,a:angle},{...stage,lead:game.protagonist,a:angle+Math.PI,outfit:game.outfit()}];
  for(const p of pair)Object.assign(p,{speed:0,walk:0,pose:'idle'});
  const sight=pair.map((p,i)=>eyeContact(p,pair[1-i],()=>s.y));
  function camera(visitor,narrow){
    const point=visitor?local(s,2.293,2.26):local(s,3.116,narrow?-.022:-.347);
    const target=visitor?local(s,2.163-(narrow?.027:.27),0):
      local(s,1.298-(narrow?.018:.21),1.354-(narrow?.047:.275));
    return {...point,y:s.y+1.546,tx:target.x,tz:target.z,
      ty:s.y+(narrow?1.202:1.344),fov:narrow?49:32.5};
  }
  function dress(frame,line,seconds,duration,mouth,time){
    frame.people=frame.people.filter(p=>p.id!==guard.id&&!p.lead);
    for(const [i,profile] of pair.entries()){
      const speaking=line.visitor===!!i;
      const p={...profile,speaking,sportClock:time,eyeContact:sight[i]};
      if(speaking&&mouth)Object.assign(p,{lips:mouth.open,lipRound:mouth.round,emphasis:mouth.stress});
      if(i){
        p.pose=speaking?'talk':'watch';
        directPerformance(p,line,seconds,duration);
      }else{
        const kind=line.id==='teach'?'turn':['breath','card','again'].includes(line.id)?'count':
          ['open','day','member','done'].includes(line.id)?'welcome':'watch';
        // An instructor points toward the water. While the player talks,
        // preserve eye contact rather than looping another wave.
        directShore(p,speaking?kind:null,seconds,kind==='turn'?1:0,sight[i]);
      }
      frame.people.push(p);
    }
  }
  return {camera,dress};
}

export function openCoach(game,world,audio,close){
  const s=game.swimClub.counter;
  if(!s||!team)return null;
  const guard=game.beachLife.coach(s),coach=guard.shoreKit;
  const stage=coachStage(s,guard,game);
  const begin=performance.now();
  let current;
  function talk(game,shell,ui){
    const box=dialogueBox(shell,ui,respond);
    shell.classList.add('beachTalk');
    let lines=[],start=0;
    function respond(id){
      if(id==='race'){close(id);return}
      if(id!=='more')lines=coachExchange(game,s,coach,id);
      current=lines.shift();
      start=performance.now();
      ui.play(current.speaker,current.text);
      box.update(current,s.name+' · '+game.swimClub.stamps+'/3',
        lines.length?[['Continue','more']]:subjects);
    }
    respond();
    return {...box,camera:()=>stage.camera(current.visitor,innerWidth<innerHeight),
      dress(frame){
        const tick=performance.now(),timing=audio.voiceClock;
        const duration=timing?.duration||current.take[1];
        stage.dress(frame,current,timing?.seconds??(tick-start)*.001,duration,audio.voiceShape,
          game.time+(tick-begin)*.001);
      }
    };
  }
  return sceneOverlay(game,world,audio,close,'Talk to '+clubLines[coach].name,false,talk,()=>current);
}
