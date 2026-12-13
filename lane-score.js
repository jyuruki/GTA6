// Physical scoreboards and the ten lamps beside a lane number use the
// same pin mask and the same settled score as the accessible scorecard.
import {digits} from './court-score.js';
import {fullMask} from './lane-cycle.js';
import hall from './studio-lanes.js';

const idle={frame:1,total:0,standing:10};
const pair=n=>[Math.floor(n/10)%10,n%10];
export function boardDigits({frame,total,standing}){
  return [...pair(frame),Math.floor(total/100),...pair(total),...pair(standing)];
}

const boxes=[];
function add(x,y,z,w,h,color,digit,bit){
  const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2;
  boxes.push({digit,bit,color,pts:[[l,b,z],[r,b,z],[r,t,z],[l,t,z]]});
}
const {x,digit:[y,z,height]}=hall.HighScore.meta;
for(const [i,u] of x.entries()){
  const big=i>=2&&i<=4,color=i<2?'ice':big?'lemon':'pink';
  const w=big?.214:.156,h=big?height*1.19:height;
  const a=.5*w,b=.5*h;
  const bars=[[0,b,w-.017,.029],[a,b*.5,.031,b-.021],[a,-b*.5,.031,b-.021],
    [0,-b,w-.017,.029],[-a,-b*.5,.031,b-.021],[-a,b*.5,.031,b-.021],[0,0,w-.017,.031]];
  for(const [j,[dx,dy,width,tall]] of bars.entries()){
    add(u+dx,y+dy,z,width,tall,color,i,1<<j);
  }
}
for(let k=0;k<10;k++)add((k-4.5)*.245,-.428,.226,.193,.026,'ice',7,1<<k);
const heads=hall.Moonstone.meta.lights.map(([u,v,w],i)=>{
  const r=.032;
  return {bit:1<<i,digit:0,color:'sherbet',pts:[[u-r,v,w],[u,v-r,w],[u+r,v,w],[u,v+r,w]]};
});
export const lampLayout={HighScore:boxes,Moonstone:heads};
export function lampBits(model,row,match){
  if(model==='Moonstone')return [row?fullMask:match?.mask??fullMask];
  const board=match?.boards?.[row>0?1:0]||match?.boards?.[0]||idle;
  return [...boardDigits(board).map(v=>digits[v]),1<<(board.frame-1)];
}

const current=new WeakMap();
export function laneDisplay(part,match){
  const lamps=lampBits(part.model,part.row,match);
  const code=part.model+'|'+lamps.join('.');
  const last=current.get(part);
  if(last?.code===code)return last;
  const faces=[];
  for(const lamp of lampLayout[part.model]){
    if(!(lamps[lamp.digit]&lamp.bit))continue;
    const color=hall.HighScore.palette[lamp.color]||hall.Starlight.palette[lamp.color];
    const vertices=lamp.pts.map(([x,y,z])=>[part.x+part.c*x-part.s*z,part.y+y,part.z+part.s*x+part.c*z]);
    faces.push({pts:lamp.pts,vertices,color});
  }
  const state={code,faces};
  current.set(part,state);
  return state;
}
