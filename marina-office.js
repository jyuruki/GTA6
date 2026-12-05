import {frontDoorWall} from './room-street.js';
import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';
// First-person Key Lento harbor office. Furniture and interaction points share room coordinates.
export function buildMarinaOffice(g, chart, panorama, returning) {
  const {floor, wall, box, block, tube, plaque, node} = g;
  const shell = {shell:true};
  floor(0, 0, 9, 9, 0, '#aa8060', shell);
  floor(0, 0, 9, 9, 3.3, '#dbceb1', shell);
  frontDoorWall(wall,4.5,9.05,3.3,.13,0,1.18,2.40,'#91ada4');
  wall(-4.5, 1.65, 0, .13, 3.3, 9.05, '#879e91');
  wall(4.5, 1.65, 0, .13, 3.3, 9.05, '#d6c8a7');
  wall(0, .55, -4.5, 9, 1.1, .13, '#78938b');
  wall(0, 2.99, -4.5, 9, .62, .13, '#78938b');
  for (const x of [-4.45,-2.2,0,2.2,4.45]) box(x,1.88,-4.47,.095,1.63,.12,'#f1dfbd');
  box(0,1.10,-4.43,9,.10,.32,'#ecd2ae');
  for (let n=-7;n<=7;n++) floor(n*.56,0,.018,8.99,.005,'#826a56');
  for (const z of [-3,0,3]) box(0,3.15,z,9,.22,.17,'#806e57');
  // Service counter, stamped sample tags, ledger, and a VHF base station.
  box(.55,.49,-1.45,4.0,.98,.91,'#507a76');
  box(.55,1.02,-1.45,4.13,.11,1.04,'#d3b58c');
  block(.55,-1.45,4.15,1.06);
  for (const x of [-.9,-.2,.5,1.2,1.9]) box(x,.50,-.985,.054,.84,.04,'#71978b');
  box(-.49,1.10,-1.21,.58,.055,.39,'#6b7c76');
  box(-.49,1.135,-1.21,.51,.017,.35,'#ead9b8');
  for (let i=0;i<5;i++) box(-.49,1.146,-1.34+i*.052,.36,.007,.008,'#928c78');
  box(1.85,1.21,-1.48,.49,.24,.32,'#374d55');
  box(1.81,1.23,-1.309,.18,.075,.015,'#9dd3b0',{emit:true});
  tube(2.03,1.34,-1.55,.017,.43,'#4a5053',5);
  if(returning){box(.58,1.115,-1.13,.37,.06,.23,'#bb995e');box(.58,1.15,-1.14,.035,.014,.24,'#eadbb3');}
  const owner={role:'owner',color:'#eeb685',pose:'talk',walk:0,x:.46,z:-2.18};
  const model=actorGeometry(owner,true);
  const points=model.vertices.map(v=>[owner.x-v[0],v[1],owner.z-v[2]]);
  for(const f of model.faces)g.face(f.ids.map(i=>points[i]),f.color);
  function animate(time){
    const motion=actorMovement(owner,time);
    for(let i=0;i<points.length;i++){
      const [x,y,z]=articulatePoint(model.vertices[i],motion,model.headZ),p=points[i];
      p[0]=owner.x-x;p[1]=y;p[2]=owner.z-z;
    }
  }
  // Gear pegs, painted floats, sample jars, and a laminated local channel chart.
  plaque(-4.40,1.85,.18,2.60,1.46,chart,{side:'left'});
  for(const z of [-3.1,-1.68]){
    box(4.08,1.10,z,.71,.10,1.34,'#8c7760');
    box(4.08,1.88,z,.71,.10,1.34,'#8c7760');
    for(let i=0;i<4;i++){
      tube(4.01,1.16,z-.42+i*.255,.075,.19,'#91b4a6',7);
      tube(4.01,1.35,z-.42+i*.255,.078,.03,'#ddc58d',7);
    }
  }
  for(let i=0;i<5;i++){
    const z=1.15+i*.41;box(4.37,2.13,z,.15,.055,.04,'#806958');
    tube(4.24,1.40,z,.09,.38,i%2?'#b77d58':'#62999b',7);
    tube(4.24,1.60,z,.093,.075,'#f4dbac',7);box(4.24,1.96,z,.02,.38,.02,'#a19169');
  }
  node(.54,-.83,1.57,'goal',returning?'Set down the sample':'Talk to Mara');
  node(-3.56,.12,1.65,'chart','Read the channel chart');
  return {...g, club:false, spawn:{x:.05,z:2.8,a:.07}, bounds:[-4.29,4.29,-4.26,4.27], animate, panorama};
}

export function drawChannelChart(ctx,w,h){
  ctx.fillStyle='#d4dfce';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#aac1b6';ctx.lineWidth=1;
  for(let x=0;x<w;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=0;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  ctx.fillStyle='#a4beaa';ctx.beginPath();ctx.moveTo(0,110);
  for(let i=0;i<21;i++)ctx.lineTo(i*w/20,145+42*Math.sin(i*.55)+15*Math.cos(i*1.1));
  ctx.lineTo(w,0);ctx.lineTo(0,0);ctx.fill();
  const route=[[w*.18,h*.48],[w*.32,h*.67],[w*.62,h*.72],[w*.79,h*.61]];
  ctx.strokeStyle='#537c81';ctx.lineWidth=3;ctx.setLineDash([9,5]);ctx.beginPath();
  route.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([]);
  for(const [x,y] of [route[0],route.at(-1)]){ctx.fillStyle='#ad6249';ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#29494a';ctx.font='bold 28px Georgia';ctx.fillText('KEY LENTO CHANNEL',22,40);
  ctx.font='16px sans-serif';ctx.fillText('Marina office',route[0][0]-44,route[0][1]-14);ctx.fillText('Sample buoy',route[3][0]-44,route[3][1]+26);
}

export function keysWindow(c,w,h,day=.5){
  const night=day<.18||day>.82,sunset=!night&&(day<.30||day>.67);
  const horizon=h*.48,sky=c.createLinearGradient(0,0,0,horizon);
  sky.addColorStop(0,night?'#1e3451':sunset?'#8e88a2':'#71acc3');
  sky.addColorStop(1,night?'#53687a':sunset?'#ffd2a1':'#d4e6dc');
  c.fillStyle=sky;c.fillRect(0,0,w,horizon);
  c.fillStyle=night?'#dbdfd8':'#ffe5ad';c.beginPath();c.arc(w*.69,h*(sunset?.36:.21),h*(night?.024:.040),0,7);c.fill();
  const water=c.createLinearGradient(0,horizon,0,h);water.addColorStop(0,night?'#446474':sunset?'#b1afa3':'#99c9c3');water.addColorStop(1,night?'#203f4b':'#538e91');c.fillStyle=water;c.fillRect(0,horizon,w,h-horizon);
  let seed=61;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<380;i++){const x=rand()*w,y=horizon+rand()*(h-horizon);c.fillStyle=night?'#66808a':i%3?'#b6d8c5':'#8ec3bd';c.globalAlpha=.48;c.fillRect(x,y,2+rand()*30,1+rand()*.7);}c.globalAlpha=1;
  for(const [left,width] of [[-.03,.29],[.35,.17],[.77,.30]]){
    c.fillStyle=night?'#314b4c':'#67877a';c.beginPath();c.moveTo(left*w,horizon+4);
    for(let i=0;i<=70;i++){const u=i/70;c.lineTo((left+width*u)*w,horizon+3-Math.sin(u*Math.PI)*(5+7*rand()));}
    c.lineTo((left+width)*w,horizon+4);c.fill();
  }
  const mastX=w*.25;c.fillStyle=night?'#84979b':'#dddcca';c.fillRect(mastX,horizon-29,4,29);
  c.fillStyle='#b16956';c.fillRect(mastX,horizon-19,4,7);c.fillRect(mastX-1,horizon-30,6,3);
  for(let i=0;i<8;i++){const x=(.11+i*.12)*w+rand()*22,y=horizon+10+rand()*33;c.fillStyle=night?'#566767':'#e0d8c3';c.beginPath();c.moveTo(x-12,y);c.lineTo(x+11,y);c.lineTo(x+6,y+4);c.lineTo(x-9,y+4);c.fill();c.fillStyle='#687b78';c.fillRect(x-1,y-23,1,24);}
}
