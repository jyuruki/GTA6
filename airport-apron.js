import {groundService} from './apron-models.js';
import {parkedTern as aircraft} from './flight-art.js';
import {shellWall} from './world-campus-exterior.js';

const steel='#637e88',ivory='#d7dfd8',ink='#294b5a',gold='#dbab62',apron='#a5a8a1';
export const apronParcel={l:-49,r:49,n:36,s:158};

function paintedStand(f,u,v,side){
  f.floor(u,v,18,19,apron,.078);
  f.floor(u,v,13,.13,gold,.105);f.floor(u-side*5.6,v, .15,4.1,gold,.11);
  for(const z of [-6.2,6.2])for(let i=0;i<4;i++)f.floor(u-5.2+i*2.7,v+z,1.19,.09,'#f2e4bc',.104);
}
function serviceOverpass(f,v){
  // The terminal passage runs beneath a transverse apron service road.
  const half=2.6,height=4.28,segments=[[-29,.12],[-7.5,height],[7.5,height],[29,.12]];
  for(let i=1;i<segments.length;i++){
    const [x0,y0]=segments[i-1],[x1,y1]=segments[i];
    const surface=(a,b,lift,color)=>f.face([[x0,y0+lift,v+a],[x0,y0+lift,v+b],[x1,y1+lift,v+b],[x1,y1+lift,v+a]],color);
    surface(-half,half,0,'#696f6e');
    for(const side of [-1,1]){
      const edge=v+side*half,base=i===2?height-.25:.11;
      f.face([[x0,base,edge],[x1,base,edge],[x1,y1+.22,edge],[x0,y0+.22,edge]],'#96a5a1');
      surface(side*(half-.31),side*(half-.22),.012,'#ece2bf');
    }
  }
  for(const x of [-29.5,29.5])f.floor(x,v,1.5,5.3,apron,.114);
}
export function airportFrontage(f,site){
  const {fore:v,w}=site;
  groundService(f,site);
  f.floor(0,v-3.47,w+.9,6.74,'#b9b6a9',.116);
  f.floor(0,4.55,33,7.2,'#8a8e8a',.091);
  for(let i=0;i<10;i++)f.floor(0,1.53+.872*i,2.714,.382,'#eee9cf',.136);
  for(const s of [-1,1]){
    f.floor(s*9.732,8.04,15.28,.129,'#e4b65b',.136);
    f.floor(s*9.518,8.331,15.61,.153,'#fcf3d7',.136);
    for(const x of [6.17,14.91])f.light(s*x,3.82,v-3.36);
  }
  const stalls=[];
  for(const u of [-14,-10.6,-7.2,7.2,10.6,14]){
    const kind=u===-7.2?'accessible':u>0?'taxi':'visitor',v=4.55;
    for(const side of [-1,1])f.floor(u+side*1.47,v,.09,4.85,'#f2e6c4',.113);
    f.floor(u,v+2.40,3,.10,'#f2e6c4',.113);
    if(kind==='accessible')for(let i=0;i<5;i++)f.floor(u+.65,v-1.45+i*.58,.48,.12,'#b8dde3',.119);
    stalls.push({id:site.id+'-curb-'+stalls.length,...f.at(u,v,site.a+Math.PI),kind,occupied:kind==='taxi'?u===10.6:kind==='visitor'});
  }
  site.parkingBays=stalls;
  const l=apronParcel;f.floor((l.r+l.l)/2,(l.n+l.s)/2,l.r-l.l,l.s-l.n,apron,.065);
  const wings=site.footprints.filter(p=>p.id.startsWith('concourse'));
  for(const [j,room] of wings.entries())for(const side of [-1,1]){
    const u=side*38.2,v=room.cv;
    paintedStand(f,u,v,side);aircraft(f,u,v,0,.85,(j+(side>0?1:0))%2?'#498586':'#b36945');
    for(const edge of [-1,1])for(let i=0;i<8;i++){
      f.floor(side*33.7+edge*1.18,v-1.81+i*1.181,.081,.614,'#fff3d3',.125);
    }
  }
  serviceOverpass(f,site.sectionsById.get('transfer').cv);
  const bridge=site.footprints.at(-1);
  aircraft(f,-6.2,bridge.cv+bridge.d/2+1.53,-Math.PI/2,1.11,'#ac6c46');
}

export function drawTerminalWing(f,lot){
  const section=lot.sections[0],{u,v,w,d}=lot;
  const glass=section.id.startsWith('concourse')||section.id==='boarding';
  const height=section.id==='transfer'?3.75:section.id==='boarding'?3.91:section.id==='checkpoint'?5.17:6.37;
  for(const [side,edge] of [['front',v-d/2],['back',v+d/2]])shellWall(f,side,u,edge,w,height,section.openings,ivory,steel);
  for(const side of [-1,1]){
    const x=u+side*w/2;
    if(!glass){shellWall(f,side<0?'left':'right',v,x,d,height,[],ivory,steel);continue}
    f.box(x,.39,v,.18,.78,d,steel);f.box(x,height-.22,v,.19,.45,d,steel);f.block(x,v,.23,d,height);
    for(let z=-d/2;z<=d/2;z+=3)f.box(x,height*.5,v+z,.21,height,.13,steel);
  }
  f.box(u,height+.12,v,w+.27,.22,d+.24,'#b7c1ba');
  if(section.id.startsWith('concourse'))f.sign(u,height-.7,v-d/2-.15,section.name.toUpperCase(),11.3,.91,ink,'#f0e2bd',true);
}
