import {buildingAt,drawBuildingMesh} from './building-models.js';
import stations from './studio-stations.js';

export function railModule(g,design,[x,y,z],a,band='#137a75',paint='#ded4bd',width,height,depth){
  const info=stations[design].meta;
  const site=buildingAt({x,z,baseY:y,a,band,paint,w:width??info.width,h:height??info.height,d:depth??info.depth},design);
  if(g.architecture)g.architecture(site);
  else drawBuildingMesh(g,site,2);
}

export function bearing(g,p,mid,offset,base,deck){
  const top=deck-1.427;
  railModule(g,'Branch',[p.x,base,p.z],p.a,undefined,undefined,1.76,top-base+.016);
  railModule(g,'Pillow',[mid.x,top,mid.z],p.a,undefined,undefined,6.416+Math.abs(offset));
  return top-base;
}

const livery=p=>({airport:'#457588',beach:'#147f78',cuba:'#b25946',downtown:'#356782',hearts:'#4d796d'}[p.id]||'#c8593c');
export function stationSigns(g,p,at,yaw){
  const color=livery(p);
  railModule(g,p.rail?'RailFlag':'BusFlag',at(2.49,.18,.04),yaw+Math.PI,color);
  if(!p.rail)railModule(g,'Stop-'+p.id,at(0,3.104,-.456),yaw+Math.PI,color,undefined,5.813,.993);
}
export function stationDeck(g,w,p,at,yaw,level){
  const beach=p.id==='beach',v=-p.radius,color=livery(p);
  // The gallery clears the road and runs underneath the track bed.
  // Its far end meets the lift on the opposite platform.
  const from=v-6.564,to=2.37;
  railModule(g,'Gallery',at(0,9.449,(from+to)/2),yaw,color,undefined,undefined,undefined,to-from);
  railModule(g,'Beacon',at(0,.18,3.36),yaw+Math.PI,color);
  railModule(g,'Stop-'+p.id,at(0,3.94,1.694),yaw+Math.PI,color);
  if(beach||p.id==='airport'){
    const end=beach?-1:1;
    railModule(g,beach?'TerminalSea':'TerminalAir',at(end*8.965,12.377,v),yaw-end*Math.PI/2,color);
  }
  for(const sign of [-1,1]){
    const u=4.65*sign;
    railModule(g,beach?'OceanArch':'ArcArch',at(u,0,v),yaw,color);
    for(const side of [-1,1]){
      const [x,,z]=at(u,0,v+side*(beach?10.45:6.05));
      w.solids.push({x,z,w:1.42,d:1.29,h:6.7,a:yaw,platformPier:p.id});
    }
    railModule(g,'Landing',at(0,9.41,v+sign*6.518),yaw+(sign>0?Math.PI:0),color);
    railModule(g,'Breeze',at(0,level,v+sign*4.4),yaw+(sign<0?Math.PI:0),color);
  }
}
