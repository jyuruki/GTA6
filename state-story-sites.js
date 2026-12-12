// Surveyed road centres and inward headings. Each frontage faces the same
// carriageway used by GPS, traffic and the player's parked car.
import {lettering} from './guide-lettering.js';

const parcels=[
  ['hearts','Jack of Hearts',4945.056058,202.806588,Math.PI/2,4.05,19,29],
  ['bayside','Bayside Apartments',3164.748322,-642.384223,2.736911102,4.05,17,19],
  ['rialto','Rialto Transfer Lot',2072.101176,1509.628701,-.540163316,4.6,29,21],
  ['motel','Starlet Motel',-3036.702412,-2199.019411,-1.011935961,4.6,29,21],
  ['garage','Coastal Auto Care',979.114716,6989.281368,1.951503010,4.05,22,18]
];

export function buildStateStorySites(g,blocks,places,grid){
  const sites=[],doors={},lights=[];let transferBay;
  for(const [id,name,x,z,a,half,w,d] of parcels){
    const c=Math.cos(a),s=Math.sin(a);
    // v measures inward from the outer edge of the traffic lanes.
    const at=(u,v)=>({x:x+c*u+s*(v+half),z:z+s*u-c*(v+half)});
    const site={x,z,c,s,half,w,d};
    sites.push(site);
    function box(u,y,v,width,h,depth,color,solid=false,material=0){
      const p=at(u,v);g.box(p.x,y,p.z,width,h,depth,color,a,material);
      if(solid)blocks.push({...p,w:width,d:depth,h,a});
    }
    function letters(u,y,v,word,size,color,emissive=false){
      const n=Array.from(word).reduce((sum,k)=>sum+(k===' '?3.4:6),-1);
      lettering((l,b,r,t)=>{
        const left=at(l,v),right=at(r,v);
        g.quad([left.x,b,left.z],[right.x,b,right.z],[right.x,t,right.z],[left.x,t,left.z],color,emissive?4:0);
      },word,u-n*size/2,y+size*3.5,size,color);
    }
    function sign(u,y,v,word,width,h,color,ink,lit=false){
      box(u,y,v,width,h,.14,color);
      letters(u,y,v-.075,word,Math.min((width-.38)/(word.length*6),(h-.18)/7),ink,lit);
    }
    function floor(u,v,width,depth,color,y=.041){
      box(u,y-.024,v,width,.048,depth,color);
      const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>{
        const p=at(u+i*width/2,v+j*depth/2);
        return [p.x,y,p.z];
      });
      g.pave?.(...corners);
    }
    const mark={id,name,x,z,a:a+Math.PI/2,grid:grid(x,z)};
    const existing=places.find(q=>q.id===id);
    if(existing)Object.assign(existing,mark);else places.push(mark);
    floor(0,d/2,w,d,'#aba699');
    if(id==='hearts'||id==='bayside'){
      const club=id==='hearts',kind=club?'club':'apartment',entry=4.4;
      const door=doors[kind]={...at(0,entry),a,y:.043};
      mark.door=door;
      const width=club?16.65:14.36,depth=club?22.05:13.24,front=entry-.31;
      const top=club?5.65:3.40,facade=club?'#8f5a72':'#dec5a6',trim=club?'#d89b9b':'#abc3b2';
      const opening=club?2.84:1.73,panel=(width-opening)/2;
      for(const side of [-1,1]){
        box(side*(width-panel)/2,top/2,front,panel,top,.16,facade,true);
        box(side*width/2,top/2,front+depth/2,.15,top,depth,facade,true);
        box(side*(opening/2+.17),1.32,front-.13,.16,2.64,.20,trim);
      }
      const clearance=club?2.90:2.48;
      box(0,(top+clearance)/2,front,opening,top-clearance,.16,facade);
      if(club){
        box(0,top/2,front+depth,width,top,.16,facade,true);
        box(0,top+.19,front+depth/2,width+.48,.38,depth+.48,'#65505f');
        box(0,4.56,front-.38,width+.16,1.65,.69,'#4c3a4b');
        sign(0,4.58,front-.76,'JACK OF HEARTS',13.10,1.11,'#453341','#ffc2c8',true);
        for(const side of [-1,1])for(let j=0;j<3;j++)
          box(side*(4.65+j*.4),1.9,front-.16,.07,3.12,.08,j%2?'#efaf88':'#e58bab',false,4);
        box(0,3.25,front-.95,6.2,.28,2.0,'#d7b1a1');
      }else{
        // The ground-floor balcony looks through to the actual neighborhood.
        box(0,.50,front+depth,width,1.0,.15,'#cabfa7',true);
        box(0,top+4.8,front+depth/2,width,9.6,depth,facade);
        for(let story=0;story<3;story++){
          const y=top+1.65+story*3.1;
          for(const side of [-1,1]){
            box(side*3.5,y,front-.06,5.25,1.54,.13,'#698c8a');
            box(side*3.5,y-.94,front-.36,5.75,.20,.97,trim);
            box(side*3.5,y-.46,front-.78,5.45,.43,.08,'#abb9ae');
            box(side*3.5,y,front-.14,.10,1.54,.10,trim);
          }
        }
        sign(-4.02,2.13,front-.18,'BAYSIDE',4.92,.78,'#425c5d','#e9d7ad');
        box(0,2.86,front-.53,3.15,.18,1.3,trim);
      }
      lights.push({...at(0,front-1.1),y:club?3.1:2.70});
    }else if(id==='rialto'){
      floor(0,9,w-.18,17.9,'#737879',.078);
      for(let i=0;i<4;i++)box(-9.4+i*3.55,.089,4.45,.115,.025,6.2,'#ddd6ae');
      for(const pos of [-8,0,8]){
        box(pos,2.35,15.60,7.87,4.7,6.3,'#a9907c',true);
        box(pos,1.61,12.40,5.4,3.23,.09,'#738087');
        for(let j=0;j<6;j++)box(pos,.39+j*.46,12.33,5.34,.027,.04,'#596975');
      }
      sign(0,4.07,12.28,'RIALTO FREIGHT',9.6,.95,'#355762','#f1dcb3');
      transferBay={...at(-7.6,4.45),a};
    }else if(id==='motel'){
      box(0,3.14,12.33,w-1.4,6.28,7.65,'#e0bfb2',true);
      for(const y of [1.55,4.70])for(let i=-2;i<=2;i++){
        box(i*5, y,8.46,2.08,1.36,.11,'#578383');
        box(i*5+1.65,y-.25,8.42,.98,2.12,.11,'#9d655f');
      }
      box(0,3.12,7.87,w-.58,.20,1.72,'#b2c7b3');
      box(-10,2.6,1.34,.28,5.2,.28,'#706f6b',true);
      sign(-10,4.46,1.20,'STARLET',6.04,1.45,'#86565e','#ffd5b6',true);
      sign(-10,3.35,1.20,'MOTEL',4.1,.76,'#516f70','#fbf0cc',true);
    }else{
      floor(0,4.2,w-.22,8.2,'#797d7b',.078);
      box(0,2.35,11.98,17.4,4.70,7.1,'#cad0bc',true);
      for(const u of [-4.3,2.05]){
        box(u,1.57,8.38,5.0,3.14,.10,'#54807a');
        for(let i=0;i<4;i++)box(u,.6+i*.6,8.32,4.98,.048,.035,'#44625e');
      }
      sign(0,4.05,8.31,'COASTAL AUTO CARE',13.60,1.04,'#405d59','#f2d6aa');
    }
  }
  function reserved(x,z,r=0){
    return sites.some(q=>{
      const dx=x-q.x,dz=z-q.z,u=dx*q.c+dz*q.s,v=dx*q.s-dz*q.c-q.half;
      return Math.abs(u)<q.w/2+r&&v>-.2-r&&v<q.d+r;
    });
  }
  return {doors,transferBay,lights,reserved};
}
