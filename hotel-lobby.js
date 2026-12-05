import {frontDoorWall} from './room-street.js';
import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';
import {suitcaseMesh} from './hotel-luggage.js';

const tau=Math.PI*2;
const pale='#f3dbc3',gold='#cfac73',green='#456f69',ink='#263f46';
const lit={emit:true},shell={shell:true};

function crest(c,w,h){
  const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#203b41');bg.addColorStop(.52,'#426b68');bg.addColorStop(1,'#29484c');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  const cx=w*.5,cy=h*.69;
  c.lineWidth=2;
  for(let i=0;i<=24;i++){
    const a=Math.PI+(i/24)*Math.PI;
    c.strokeStyle=i%2?'#6c8976':'#9b9e79';c.beginPath();c.moveTo(cx+78*Math.cos(a),cy+78*Math.sin(a));c.lineTo(cx+330*Math.cos(a),cy+330*Math.sin(a));c.stroke();
  }
  for(let i=0;i<3;i++){c.strokeStyle=i===1?'#b6ad82':'#dfca91';c.strokeRect(9+i*6,9+i*6,w-18-i*12,h-18-i*12);}
  c.textAlign='center';c.fillStyle='#f9ddb1';c.shadowColor='#193438';c.shadowBlur=7;
  c.font='italic 76px Georgia,serif';c.fillText('Palm Court',cx,h*.65);
  c.shadowBlur=0;c.font='600 18px system-ui';c.fillText('H  O  T  E  L',cx,h*.86);
}
function passage(c,w,h){
  c.fillStyle='#d8c99f';c.fillRect(0,0,w,h);c.textAlign='center';
  c.fillStyle='#779994';c.fillRect(10,10,w-20,h*.61);
  c.fillStyle='#dfbb81';c.beginPath();c.arc(w*.72,h*.24,w*.12,0,tau);c.fill();
  for(let k=0;k<4;k++){c.fillStyle=['#638184','#9fada0','#678986','#487371'][k];c.fillRect(10,h*(.42+.043*k),w-20,h*.038);}
  c.fillStyle='#315a61';c.beginPath();c.moveTo(w*.16,h*.38);c.lineTo(w*.62,h*.38);c.lineTo(w*.54,h*.463);c.lineTo(w*.25,h*.463);c.fill();
  c.fillStyle='#f3d9ad';c.fillRect(w*.25,h*.329,w*.28,h*.055);c.fillRect(w*.32,h*.302,w*.13,h*.029);
  c.fillStyle=ink;c.font='bold 39px Georgia,serif';c.fillText('Pelican Pier',w*.5,h*.76);
  c.font='bold 15px system-ui';c.fillText('F E R R Y   L A N D I N G',w*.5,h*.88);
}
function palmView(c,w,h,day){
  const night=day<.17||day>.82,dusk=!night&&(day<.31||day>.68),horizon=h*.47;
  const sky=c.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,night?'#253655':dusk?'#908396':'#79a8b6');
  sky.addColorStop(1,night?'#7d8292':dusk?'#f1b69c':'#e8cfb3');c.fillStyle=sky;c.fillRect(0,0,w,horizon);
  c.fillStyle=night?'#d6d6c2':'#ffe2b0';c.beginPath();c.arc(w*.46,h*.21,night?14:22,0,tau);c.fill();
  const water=c.createLinearGradient(0,horizon,0,h*.78);water.addColorStop(0,night?'#45566b':'#8eb4ac');water.addColorStop(1,night?'#314859':'#507f83');c.fillStyle=water;c.fillRect(0,horizon,w,h*.35);
  let seed=51;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.fillStyle=night?'#9aa6aa':'#e7ceaa';c.globalAlpha=.6;for(let i=0;i<270;i++){const x=rand()*w,y=horizon+rand()*h*.27;c.fillRect(x,y,2+rand()*20,1);}c.globalAlpha=1;
  c.fillStyle=night?'#80796b':'#d6b993';c.fillRect(0,h*.705,w,h*.30);
  for(let i=0;i<14;i++){
    const x=rand()*w,y=h*.727+rand()*20,height=34+rand()*65;const tilt=height*.085;
    c.strokeStyle=night?'#3e4d4c':'#7e7d60';c.lineWidth=4;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-4,y-height*.55,x+tilt,y-height);c.stroke();
    for(let j=0;j<6;j++){const width=(j%2?-1:1)*(9+rand()*26),cy=y-height;
      c.fillStyle=night?'#31474a':j%2?'#58775d':'#52715e';c.beginPath();c.moveTo(x+tilt,cy);c.quadraticCurveTo(x+tilt+width*.63,cy-13+rand()*10,x+tilt+width,cy+7+rand()*12);c.quadraticCurveTo(x+tilt+width*.43,cy-4,x+tilt,cy);c.fill();}
  }
}
function actor(g,role,x,z,y,yaw,color,pose){
  const person={role,x,z,walk:0,color,pose},mesh=actorGeometry(person,true);
  const si=Math.sin(yaw),co=Math.cos(yaw);
  const local=(v,pt)=>{pt[0]=x+co*v[0]-si*v[2];pt[1]=y+v[1];pt[2]=z+si*v[0]+co*v[2];return pt};
  const pts=mesh.vertices.map(v=>local(v,[0,0,0]));
  for(const f of mesh.faces)g.face(f.ids.map(i=>pts[i]),f.color);
  return time=>{
    const motion=actorMovement(person,time);
    for(let i=0;i<pts.length;i++)local(articulatePoint(mesh.vertices[i],motion,mesh.headZ),pts[i]);
  };
}
export function buildHotelLobby(g,texture,day=.5){
  const {floor,wall,box,block,plaque,tube,face,node,plant}=g;
  const height=4.1;
  floor(0,0,16,12,0,'#e0c5aa',shell);floor(-2,0,12,12,height,'#eacfb1',shell);
  wall(-8,height*.5,0,.14,height,12,'#dfa99a');
  frontDoorWall(wall,6,16,height,.14,-.91,2.85,2.75,'#d5ad96');
  wall(-1.85,height*.5,-6,12.3,height,.14,'#e1bca7');
  // An open arcade connects the check-in hall directly to the covered beach terrace.
  for(const z of [-5.75,-.37,5.70]){
    box(4.14,1.91,z,.41,3.82,.47,'#adbea8');block(4.14,z,.44,.51);
    box(4.14,.22,z,.54,.44,.62,'#688278');box(4.14,3.62,z,.62,.17,.71,gold);
  }
  box(6.0,3.60,0,3.7,.14,12,'#d6c7ad');for(let z=-5.4;z<6;z+=.84)box(6.0,3.43,z,3.90,.15,.125,'#aeb7a0');
  for(const [x,z,w,d] of [[7.92,0,.16,12],[5.97,-5.91,4,.13]]){
    box(x,.31,z,w,.62,d,'#caad99');box(x,1.0,z,w+.06,.08,d+.06,green);
  }
  for(let z=-5.7;z<6;z+=.8)box(7.92,.75,z,.042,.59,.058,green);
  // Terrazzo borders and a centered brass compass mark a clear route to the reception desk.
  // These coplanar layers precede furnishings in the painter's pass from every viewing angle.
  const grout={order:160},border={order:140};
  for(let i=-7;i<=7;i++)floor(i,.1,.013,11.75,.007,'#beab95',grout);
  for(let i=-5;i<=5;i++)floor(0,i,15.80,.014,.007,'#c4ad93',grout);
  for(const x of [-3.5,1.7]){floor(x,-.37,.15,10.38,.011,'#476d65',border);floor(x+.13,-.37,.045,10.38,.014,gold,border);}
  for(const x of [4.2,7.75])floor(x,0,.09,11.7,.011,green,border);
  const mx=-.91,mz=.97;
  function medallion(radius,height,color,order){
    const rim=Array.from({length:40},(_,i)=>{const a=i*tau/40;return [mx+Math.sin(a)*radius,height,mz+Math.cos(a)*radius]});
    face(rim,color,{order});
  }
  medallion(1.13,.018,green,120);medallion(1.04,.020,gold,100);medallion(.96,.022,'#d4bd9e',80);
  for(let i=0;i<8;i++){
    const a=i*tau/8,tip=[mx+Math.sin(a)*.89,.024,mz+Math.cos(a)*.89],center=[mx,.024,mz];
    for(const side of [-1,1])face([center,[mx+Math.sin(a+side*.35)*.30,.024,mz+Math.cos(a+side*.35)*.30],tip],side<0?green:gold,{order:60});
  }
  // Stepped pilasters, a gilt sunburst nameplate and porcelain sidelights frame the desk.
  box(-1.03,2.10,-5.76,6.45,3.98,.31,'#a19f89');
  box(-1.03,2.14,-5.53,5.77,3.72,.20,'#b9b89b');
  box(-1.03,2.19,-5.40,5.05,3.47,.17,'#4f7771');
  plaque(-1.03,2.65,-5.26,4.63,1.56,texture(768,280,crest));
  for(const side of [-1,1]){
    const x=-1.03+side*3.53;
    box(x,1.94,-5.53,.48,3.88,.58,'#d6b29c');box(x,1.92,-5.18,.115,3.77,.12,gold);
    box(x,2.02,-5.06,.32,.78,.19,'#e6c9a2');box(x,2.03,-4.93,.24,.57,.14,'#ffe2ae',lit);
    for(const y of [1.75,2.31])box(x,y,-4.90,.34,.055,.19,gold);
  }
  for(let i=0;i<3;i++)box(-1.0,height-i*.082,-.45,11.66-i*.45,.105,10.65-i*.48,i===1?gold:'#d9c0a3');
  box(-1.00,.50,-3.23,4.65,1,.99,'#3a635c');box(-1.00,1.026,-3.23,4.82,.12,1.135,'#e5d7be');
  block(-1.0,-3.23,4.88,1.14);box(-1.00,.14,-2.704,4.60,.11,.075,gold);
  for(let i=0;i<22;i++)box(-3.15+i*.205,.55,-2.713,.075,.65,.07,'#729287');
  tube(-.56,1.095,-2.94,.095,.049,gold,10);tube(-.56,1.144,-2.94,.057,.044,'#edce91',10);tube(-.56,1.187,-2.94,.014,.021,gold,6);
  box(-1.35,1.107,-2.96,.50,.041,.32,'#92705c');box(-1.35,1.135,-2.96,.455,.022,.267,'#eadabd');
  for(let i=0;i<5;i++)box(-1.35,1.149,-3.057+i*.043,.32,.005,.006,'#b29b82');
  // Brass key hooks and numbered fobs form a working key rack on the rear wall.
  box(-5.61,1.62,-5.82,1.42,1.13,.15,'#89725b');
  for(let r=0;r<3;r++)for(let k=0;k<5;k++){const x=-6.10+k*.24,y=1.26+r*.31;box(x,y,-5.70,.017,.11,.020,gold);if((r+k)%3)box(x,y-.085,-5.687,.068,.13,.032,k%2?'#bd7868':'#84a59a');}
  plant(2.60,-4.25,2.33);block(2.6,-4.25,.61,.61);
  const inez=actor(g,'concierge',-.92,-4.02,0,Math.PI,'#355c62','talk');
  // A bell cart holds the night arrivals' bags. The job's tagged cases are waiting outdoors.
  for(const x of [-6.49,-5.12]){
    tube(x,.15,-.69,.043,1.5,gold,7);box(x,.075,-.69,.16,.15,.15,'#464b49');
  }
  box(-5.81,1.67,-.69,1.40,.073,.075,gold);box(-5.81,.27,-.69,1.57,.10,.76,'#a47f65');block(-5.81,-.69,1.56,.83);
  for(const [x,c] of [[-6.12,'#b07854'],[-5.50,'#728d89']])for(const f of suitcaseMesh(c))face(f.points.map(([u,v,t])=>[x+u,.32+v,-.69+t]),f.color);
  plaque(-7.88,2.14,.06,1.65,2.10,texture(320,400,passage),{side:'left'});
  node(-.90,-2.42,1.49,'goal','Talk to Inez');
  node(-6.81,.07,1.45,'ferry','Read the ferry poster');
  for(const [x,z] of [[5.70,-1.76],[6.09,3.60]]){
    tube(x,.38,z,.082,.36,green,8);tube(x,.73,z,.48,.095,'#c8aa83',12);block(x,z,.90,.90);
    tube(x+.12,.835,z,.064,.105,pale,7);
    for(const offset of [-.76,.76]){
      box(x,.46,z+offset,.57,.085,.48,'#8eab98');box(x,.25,z+offset,.11,.42,.12,green);
      box(x,.65,z+offset+Math.sign(offset)*.22,.55,.40,.064,green);
      block(x,z+offset,.58,.56);
    }
  }
  const guest=actor(g,'guest',5.70,-2.50,0,Math.PI,'#be836c','sit');
  node(5.08,-2.53,1.2,'terrace','Speak to the terrace guest');
  return {...g,club:false,panorama:texture(1400,450,(c,w,h)=>palmView(c,w,h,day)),bounds:[-7.74,7.66,-5.72,5.72],spawn:{x:-.91,z:3.64,a:0},animate(t){inez(t);guest(t)}};
}
