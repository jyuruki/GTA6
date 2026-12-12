import {lettering} from './guide-lettering.js';
import {equipment} from './sport-art.js';

export const foul=-9.3,headPin=foul+18.288,laneY=.149;
export function rack(){
  const pins=[];
  for(let row=0;row<4;row++)for(let j=0;j<=row;j++){
    pins.push({id:pins.length+1,x:(j-.5*row)*.3048,z:headPin+row*.3048*Math.sqrt(.75)});
  }
  return pins;
}

export function bowlingAlley(g,site,world){
  const c=Math.cos(site.a),s=Math.sin(site.a);
  const at=(u,y,v)=>[site.x+c*u-s*v,site.baseY+y,site.z+s*u+c*v];
  const box=(u,y,v,w,h,d,col,tag=0)=>g.box(...at(u,y,v),w,h,d,col,site.a,tag);
  function obstacle(u,v,w,d,h){
    const [x,,z]=at(u,0,v);
    world.solids.push({x,z,w,d,h,baseY:site.baseY,a:site.a});
  }
  const wall=(u,y,v,w,h,d,col)=>{box(u,y,v,w,h,d,col);obstacle(u,v,w,d,h+y)};
  function model(name,u,h,v,flip=1){
    equipment(g,name,([x,y,z])=>at(u+x*flip,h+y,v+z*flip));
  }
  const text=(value,u,y,v,size,col='#f7cc8b')=>{
    const start=-.5*(value.length*6-1)*size;
    lettering((l,b,r,t,color)=>{
      const pts=[at(u-l,t,v),at(u-r,t,v),at(u-r,b,v),at(u-l,b,v)];
      if(g.quad)g.quad(...pts,color,4);
      else{g.tri(pts[0],pts[1],pts[2],color,4);g.tri(pts[0],pts[2],pts[3],color,4)}
    },value,start,y+3.5*size,size,col);
  };
  const ink='#242639',wood='#a4674c',trim='#d79868',teal='#248686',sea='#76e9df',red='#f06d5b';
  // A sheltered, open entrance is wide enough for the normal walking camera.
  box(0,.034,-1.1,14,.136,29,ink);
  wall(0,2.52,12.7,14,5.04,.42,ink);
  for(const side of [-1,1]){
    wall(side*6.91,2.5,-1.15,.24,5,27.55,'#333248');
    wall(side*4.93,2.25,-14.88,4.09,4.5,.31,teal);
    box(side*4.95,2.33,-15.055,3.68,2.92,.04,'#2a4e65',2);
    for(let i=0;i<6;i++)box(side*(3.22+i*.68),2.33,-15.124,.108,3.23,.118,trim);
    box(side*6.72,2.1,-1.2,.074,.12,26.85,red,4);
    box(side*6.72,1.885,-1.2,.075,.051,26.86,sea,4);
    box(side*6.725,.375,-1.2,.084,.31,26.84,wood);
    for(let i=0;i<10;i++)box(side*6.74,3.57,-13.4+i*2.7,.09,2.31,.18,'#574258');
    for(const j of [-10,-4,2,8]){
      box(side*6.53,3.53,j,.26,.78,1.34,teal);
      box(side*6.367,3.53,j,.082,.124,1.15,sea,4);
    }
    model('Seats',side*4.72,.11,-12.31);
    obstacle(side*4.72,-12.31,2.03,.62,.97);
    model('BallReturn',side*1.61,.114,-10.44);
    obstacle(side*1.61,-10.44,.68,2.19,.93);
  }
  box(0,5.12,-1.08,14.49,.36,28.71,'#423950');
  box(0,4.98,-15.776,14.56,.32,2.22,ink);
  box(0,4.37,-15.77,11.67,1.76,.27,ink);
  box(0,3.463,-15.78,11.79,.09,.32,red,4);
  box(0,5.285,-15.78,11.79,.09,.32,sea,4);
  text('PALM LANES',0,4.379,-15.923,.163);
  for(let i=-2;i<=2;i++){
    const lane=2.56*i;
    // Adjacent boards share an edge. Lane markings sit above the timber.
    for(let j=0;j<7;j++)box(lane+(j-3)*.153,laneY-.022,-1.567,.153,.044,23.92,
      ['#c48759','#dba16d','#d49962','#e7b37e'][(j+Math.abs(i))%4]);
    for(const side of [-1,1]){
      box(lane+side*.638,.116,.72,.202,.027,20.34,'#493749');
      box(lane+side*.761,.22,.72,.061,.222,20.34,trim);
      box(lane+side*.789,.335,.72,.069,.031,20.34,teal,4);
    }
    box(lane,.164,foul,1.071,.025,.058,ink);
    for(let dot=-3;dot<=3;dot++){
      box(lane+dot*.129,.165,foul+4.53-Math.abs(dot)*.277,.032,.021,.15,ink);
      box(lane+dot*.129,.166,foul+1.54,.035,.023,.035,ink);
    }
    box(lane,1.376,10.638,2.304,2.3,.17,'#44384e');
    box(lane,2.13,10.496,2.302,.083,.123,sea,4);
    box(lane,1.03,10.477,2.302,.083,.123,red,4);
    box(lane,.31,10.29,1.82,.4,.2,'#1d2030');
    text(String(3-i),lane,1.582,10.535,.093);
    box(lane,4.86,-1.08,.11,.12,26.08,'#ffd4a3',4);
    if(i){
      for(const p of rack())model('LanePin',lane+p.x,laneY,p.z);
    }
  }
  text('BOWL',0,3.52,12.46,.206,sea);
  for(const v of [-12.5,-6,0,6,9.5]){
    const [x,,z]=at(0,0,v);
    world.lights?.push({x,z,y:3.91});
  }
  // The control point is in the actual entry hall, behind the foul line.
  const [x,,z]=at(0,0,-13.36);
  return {x,z};
}
