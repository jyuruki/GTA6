// Audit the same native terrain cells read by collision and the atlas. Distances
// are metres. The overhead chart contains open sea as well as the state.
import {pathToFileURL} from 'node:url';
import {buildStateWorld,stateTerrainCell} from '../state-world.js';
import {createGame} from '../sim.js';

export function surveyState(world){
  const {minX,maxX,minZ,maxZ}=world.bounds,{width,depth}=stateTerrainCell;
  const cols=Math.round((maxX-minX)/width),rows=Math.round((maxZ-minZ)/depth);
  const area=width*depth/1e6;
  // Positive labels identify distinct four-neighbour dry-land components.
  const labels=new Int32Array(cols*rows),queue=new Int32Array(cols*rows);
  let land=0,city=0;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const cover=world.terrain(minX+(col+.5)*width,minZ+(row+.5)*depth);
    if(cover==='water')continue;
    labels[row*cols+col]=-1;
    land++;
    if(cover==='city')city++;
  }
  const components=[0];
  for(let cell=0;cell<labels.length;cell++){
    if(labels[cell]!==-1)continue;
    const id=components.length;
    let tail=0;
    const visit=next=>{
      if(labels[next]!==-1)return;
      labels[next]=id;
      queue[tail++]=next;
    };
    visit(cell);
    for(let head=0;head<tail;head++){
      const current=queue[head],col=current%cols;
      if(col>0)visit(current-1);
      if(col+1<cols)visit(current+1);
      if(current>=cols)visit(current-cols);
      if(current+cols<labels.length)visit(current+cols);
    }
    components.push(tail);
  }

  // An island qualifies if a road centreline touches its dry terrain and the
  // in-game GPS can drive there continuously from Ocean Beach, across bridges.
  const game=createGame(world),reached=new Set();
  for(const road of world.roads){
    const steps=Math.max(1,Math.ceil(road.lengthMetres/(Math.min(width,depth)*.4)));
    const checked=new Set();
    for(let i=0;i<=steps;i++){
      const t=i/steps,x=road.x1+(road.x2-road.x1)*t,z=road.z1+(road.z2-road.z1)*t;
      const label=labels[Math.floor((z-minZ)/depth)*cols+Math.floor((x-minX)/width)];
      if(!label||reached.has(label)||checked.has(label))continue;
      checked.add(label);
      if(game.roadRoute(world.spawn,{x,z},true).length)reached.add(label);
    }
  }
  game.destroy();
  return {
    terrainColumns:cols,terrainRows:rows,widthKm:(maxX-minX)/1000,heightKm:(maxZ-minZ)/1000,
    chartKm2:cols*rows*area,dryLandKm2:land*area,cityKm2:city*area,
    largestLandmassKm2:Math.max(...components)*area,
    roadConnectedLandKm2:[...reached].reduce((total,id)=>total+components[id],0)*area,
    roadKm:world.roads.reduce((total,r)=>total+r.lengthMetres,0)/1000,
    destinations:world.places.length
  };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const mesh={quad(){},tri(){},box(){},cyl(){},water(){}};
  console.log(JSON.stringify(surveyState(buildStateWorld(mesh)),null,2));
}
