// A playable tenth-frame bonus shot in the same hall used by the game.
// Record all of the visible props, scoreboard segments and five performances.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createBowling} from '../../bowling.js';
import {bowlingAlley,rack} from '../../bowling-alley.js';
import {lampLayout,lampBits} from '../../lane-score.js';
import {covers} from '../../lane-finish.js';
import {actorGeometry,actorMovement} from '../../actor-model.js';
import {residentStyle} from '../../resident-style.js';
import {outfitFor,fitPatterns} from '../../clothes.js';

const dress='breeze~breeze~home~none';
const team=[{lead:'Jason',outfit:dress,id:'home'},{id:'sam',role:'athlete',portrait:'Emil',color:'#157774'}];
const roles=['jet','ball','veil','swirl','pearl'];
const transform=({x,y,z,a=0,spin=0,lean=0})=>[x,y,z,spin,-lean,2*Math.PI-a];
const sheet=[9,1,8,1,10,10,9,1,7,2,8,2,10,10,8,2];
const other=[8,1,10,9,1,10,10,7,2,8,2,10,10,9,1,2];

export async function league(){
  if(!await fitPatterns())throw Error('The fitting set was not available');
  const site={x:0,z:0,baseY:0,a:Math.PI,id:'beach-lanes'};
  bowlingAlley({},site,{solids:[]});
  const sounds=[],cast=[],frames=[],parked=[];
  let tick=0;
  const game=createBowling(site,'versus',{
    dye:1,checkpoint:{index:0,rolls:[sheet,other],pins:rack()},
    athlete:i=>({...team[i]}),sound:name=>sounds.push({name,tick}),finish(){}
  });
  game.press('left');game.press('left');
  for(;tick<1080;tick++){
    if(tick===122)game.press('primary');
    if(tick)game.update(1/120,{moveX:tick<=5?1:0});
    if(tick===216)game.release('primary');
    if(tick%4)continue;
    const {actors,items,lane}=game.view(16/9);
    if(!tick){
      for(const a of actors){
        const {id,role,portrait,color,lead,outfit}=a;
        const person=lead?{lead,outfit,id}:{id,role,portrait,color};
        const look=lead?{...outfitFor(outfit),face:'Ellis'}:residentStyle(person);
        cast.push({look,person,positions:[],frames:[]});
      }
      for(const part of site.house.parts){
        if(part.model==='Rack')for(const p of rack()){
          if(part.row)parked.push({pin:true,pose:[part.x+p.x,part.y,-p.z,0,0,0]});
        }
        if(part.model==='RackBall'){
          const dye=(lane.dyes[part.row>0?0:1]+1+part.slot)%4;
          parked.push({dye,pose:transform(part)});
        }
      }
    }
    for(const [i,a] of actors.entries()){
      const entry=cast[i],mesh=actorGeometry(a,true);
      const matrix=actorMovement(a,0,mesh).matrices;
      if(!matrix.every(Number.isFinite))throw Error('Invalid pose on tick '+tick);
      entry.frames.push([...matrix]);
      entry.positions.push([a.x,a.y+(a.seatFloor||0),a.z,a.a-2*Math.PI]);
    }
    const balls=items.filter(p=>p.name==='HouseBall');
    const pins=items.filter(p=>p.name==='Pin');
    const screen={};
    for(const kind of Object.keys(lampLayout))for(const row of [-1,0,1]){
      screen[kind+row]=lampBits(kind,row,lane);
    }
    frames.push({
      ball:balls[0]?transform(balls[0]):null,
      pins:Object.fromEntries(pins.map(p=>[p.id,transform(p)])),
      machine:lane.cycle,screen,phase:game.phase,boards:lane.boards
    });
  }
  if(game.result?.score!==190||game.result.opponent!==185||game.phase!=='final'){
    throw Error('Expected a last-ball win, got '+JSON.stringify(game.result));
  }
  return {title:'League night',fps:30,frames,cast,sounds,parked,lampLayout,ballDye:1,
    covers:covers.map(p=>Object.fromEntries(roles.map((role,i)=>[role,p[i+1]])))};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(await league()));
}
