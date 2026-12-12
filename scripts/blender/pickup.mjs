// A real check-ball possession, sampled every other simulation step.
// The edit runs at half speed so the release and net can be scrubbed.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createBasketball} from '../../basketball.js';
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {residentStyle} from '../../resident-style.js';
import {outfitFor} from '../../clothes.js';
import {counterFace,displaySegments,scoreLights} from '../../court-score.js';
import {hang,width} from '../../court-net.js';

export function possession(){
  const site={x:0,z:0,baseY:0,a:Math.PI,id:'beach-court'};
  const home={lead:'Lucia',outfit:'home'},away={lead:'Jason',outfit:'away'};
  const cast=[home,away].map((person,i)=>({person,look:{...outfitFor(person.outfit),
    face:i?'Ellis':'Mara'},frames:[],positions:[]}));
  let tick=0;
  const sounds=[],frames=[];
  const game=createBasketball(site,'duel',{
    checkpoint:{seed:21,scores:[8,8],team:0},
    sound:name=>sounds.push({name,tick}),
    athlete:i=>({...cast[i].person,id:i?'rival':'home'}),finish(){}
  });
  for(;tick<540;tick++){
    if(tick===59)game.press('move');
    if(tick===125)game.press('primary');
    const h=game.hud();
    if(h.active&&h.power>=(h.band[0]+h.band[1])/2)game.release('primary');
    if(tick)game.update(1/120,{moveX:tick<50?.83:tick<89?-.55:0,moveY:tick<50?-.1:0});
    if(tick%2)continue;
    const shot=game.view(16/9);
    if(!tick)for(const actor of shot.actors.slice(2)){
      const {id,role,portrait,color}=actor;
      const person={id,role,portrait,color};
      cast.push({person,look:residentStyle(person),frames:[],positions:[]});
    }
    const {x,y,z,spin}=shot.items[0];
    frames.push({ball:[x,y,z,spin],lights:scoreLights(shot.court),net:shot.court.net});
    for(const [i,entry] of cast.entries()){
      const a=shot.actors[i],mesh=actorGeometry(a,true);
      const matrix=actorMovement(a,0,mesh).matrices;
      if(!matrix.every(Number.isFinite))throw Error('Invalid pose on tick '+tick);
      entry.frames.push([...matrix]);
      entry.positions.push([a.x,a.y+(a.seatFloor||0),a.z,a.a-2*Math.PI]);
    }
  }
  if(game.result?.score!==11||!frames.some(f=>f.net))throw Error('Missing final basket');
  return {fps:30,frames,cast,sounds,hang,width,counterFace,display:displaySegments()};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(possession()));
}
