// Positions and dimensions come from the dressed Blender apartment.
// Interactive anchors and walking clearances stay in interior and legacy-sites.
import daylight from './studio-daybreak.js';
import furnishings from './studio-bayside.js';
import groceries from './studio-market.js';
import {placeFitting,moveFitting} from './room-fittings.js';

export const apartmentLayout=furnishings.Satsuma.meta.placements;
export const apartmentModel=part=>(part.grocery?groceries:furnishings)[part.model];

export function furnishHome(g){
  const spinning=[];
  for(const part of apartmentLayout){
    const {x,y,z,a,width,height,depth,spin}=part;
    const item=placeFitting(g,apartmentModel(part),x,y,z,{angle:a,width,height,depth,moving:!!spin});
    if(item&&spin)spinning.push({item,part});
  }
  g.lamps=[
    [-6.56,2.04,-2.191,'#ffce90'],[-6.56,2.04,1.731,'#ffcd8f'],
    [-2.5,2.8,-.4,'#ffd6a8'],[2.56,1.13,4.57,'#feac71'],[5.53,1.13,4.57,'#ffac71'],
    [2.31,2.32,-1.94,'#f8b474'],[3.51,2.32,-1.94,'#edb777'],
    [5.96,1.83,-1.77,'#ffc888'],[5.96,1.83,-.46,'#fed395'],
    [5.93,1.97,.74,'#f3cfab'],[5.96,1.83,1.70,'#ffc997']
  ].map(([x,y,z,col])=>({ctr:[x,y,z],col,emit:true}));
  g.batchStatic=true;g.daylight=daylight;g.splitFittings=true;
  let record=0,player=null,side=null;
  return {
    spinRecord(source){side=source?.side||null;player=side?source:null},
    update(time){
      if(player){
        if(player.side===side)record=player.seconds;
        else{record=side.duration;player=side=null}
      }
      for(const {item,part:{x,z,a,spin,model}} of spinning)
        moveFitting(item,x,z,a+spin*(model==='LongPlay'?record:time));
    }
  };
}
