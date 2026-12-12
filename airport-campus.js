import {deskAttendant} from './desk-work.js';
import {installTerminal,carousel,bag,traveller} from './terminal-art.js';
import {panel,flightArt} from './terminal-signs.js';
import {dressHall} from './terminal-walls.js';
import {venueFittings} from './venue-fittings.js';
import {frontDoorWall} from './room-street.js';

const ink='#203d51',teal='#34767c',orange='#a95939',metal='#859598',lit={emit:true};
const rooms=[
  ['entry','Ticketing & baggage claim',38,22,6.4],
  ['checkpoint','Passenger screening',34,16,4.8],
  ['concourse-a','Concourse A',54,24,6],
  ['transfer','Inter-terminal tunnel',12,12,3.55],
  ['concourse-b','Concourse B',54,24,6],
  ['boarding','Gate B8 jet bridge',5.8,10,3.7]
];
const cities=['Port Gellhorn','San Fierro','Carcer City','North Yankton','Los Santos','Alderney City','Liberty City','Las Venturas'];
const flights=['LC 218','PA 731','LS 486','CW 149','PA 816','CW 504','LS 271','LC 347'];
function flightAt(wing,i){const j=(i+(wing==='B'?4:0))%8;return {gate:wing+(i+1),city:wing==='B'&&i===7?'Mile Zero':cities[j],flight:wing==='A'?flights[j]:['LC 414','PA 286','LS 721','CW 562','PA 314','CW 920','LS 602','LC 482'][i]};}

function terrazzo(k,w,d){
  const tile=k.atlas(128,128,(c,W,H)=>{
    c.fillStyle='#d1d4cc';c.fillRect(0,0,W,H);
    let seed=1429;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<390;i++){
      const x=random()*W,y=random()*H,v=random();
      c.fillStyle=['#bbc3bd','#e4e3d9','#c4cbc6','#bac5bf'][i%4];
      c.fillRect(x,y,1.3+v*2,1+v);
    }
    c.fillStyle='#adb9b3';c.fillRect(0,0,W,1);c.fillRect(0,0,1,H);
  });
  const cols=Math.ceil(w/2.8),rows=Math.ceil(d/2.8);
  const flags={tex:tile,uv:[[0,0],[0,1],[1,1],[1,0]],emit:true};
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    k.g.floor(-w/2+(i+.5)*w/cols,-d/2+(j+.5)*d/rows,w/cols,d/rows,.006,'#ffffff',flags);
  }
}
function hall(k,id,w,d,h,last){
  const g=k.g,glass=id.startsWith('concourse')||id==='boarding',shell={shell:true};
  g.floor(0,0,w,d,0,id==='transfer'?'#80949c':'#d6d7cc',shell);
  g.floor(0,0,w,d,h,'#d4dcd8',shell);
  if(id!=='transfer'&&id!=='boarding')terrazzo(k,w-.20,d-.20);
  for(const sign of [-1,1]){
    const z=sign*d/2,door=sign===1||!last;
    if(door)frontDoorWall(g.wall,z,w,h,.14,0,3.2,2.85,'#dce0d9');
    else g.wall(0,h/2,z,w,h,.14,'#c1cdca');
    const x=sign*w/2;
    if(glass){
      g.wall(x,.42,0,.18,.84,d,'#6c8388');g.wall(x,h-.31,0,.2,.62,d,'#82999c');
      for(let z=-d/2+.07;z<=d/2;z+=3)g.box(x, h*.48,z,.19,h-.65,.115,'#69878b');
      g.face([[x,.86,-d/2],[x,.86,d/2],[x,h-.59,d/2],[x,h-.59,-d/2]],'rgba(124,194,199,0.11)',{back:true});
    }else g.wall(x,h/2,0,.17,h,d,'#cbd5cf');
  }
  for(let z=-d/2+2.1;z<d/2;z+=4.4){
    g.box(0,h-.13,z,w-.25,.20,.19,'#a0aeaa');
    if(id==='entry'||id.startsWith('concourse'))g.box(0,h-.26,z-.04,w-.40,.13,.105,'#b08a6c');
    for(const x of w>18?[-w*.26,w*.26]:[0])k.ceilingStrip(x,z,Math.min(5,w*.49),.23,h-.16);
  }
  dressHall(k,id,w,d,h);
  for(const x of [-1.64,1.64])g.floor(x,0,.07,d-.18,.014,teal);
  return [-w/2+.3,w/2-.3,-d/2+.3,d/2-.3];
}
function flightBoard(k,x,y,z,wing){
  const tex=flightArt(k,576,274,wing==='B',(c,w,h,next)=>{
    c.fillStyle='#172f3f';c.fillRect(0,0,w,h);c.fillStyle='#efc358';c.font='bold 28px sans-serif';
    c.fillText('DEPARTURES   /   '+wing,15,34);
    for(let i=0;i<8;i++){
      const f=flightAt(wing,i),yy=65+i*26;
      if(i%2){c.fillStyle='#243e4c';c.fillRect(0,yy-19,w,23)}
      c.font='17px monospace';c.fillStyle='#e7e3d5';c.fillText(f.flight,15,yy);c.fillText(f.city,111,yy);
      c.fillStyle='#f5c75c';c.fillText(f.gate,335,yy);c.fillStyle=i===7?'#88d5ab':'#ced6cf';const actual=f.flight==='LC 482';
      if(actual&&next){
        c.textAlign='right';c.font='bold 16px monospace';
        c.fillText(next.time+(next.boarding?'  BOARDING':'  ON TIME'),562,yy);
        c.textAlign='left';
      }else c.fillText(actual?'HOURLY :15':i===7?'BOARDING':'ON TIME',405,yy);
    }
  });
  k.g.box(x,y,z,5.7,2.76,.18,ink);k.g.plaque(x,y,z+.097,5.58,2.64,tex);
}
function arrivalsBoard(k,x,y,z){
  const tex=k.atlas(420,235,(c,w,h)=>{
    c.fillStyle=ink;c.fillRect(0,0,w,h);c.font='bold 28px sans-serif';c.fillStyle='#f4ca73';c.fillText('ARRIVALS',13,38);
    c.font='15px monospace';c.fillStyle='#cddcda';c.fillText('FROM                  FLIGHT    BELT',13,72);
    for(const [i,city] of ['Port Gellhorn','Alderney City','Liberty City','San Fierro'].entries()){
      const y=105+i*36;if(i%2){c.fillStyle='#2a4653';c.fillRect(0,y-20,w,30)}
      c.fillStyle='#f2eee1';c.fillText(city,13,y);c.fillText(['LC 295','PA 934','LC 618','CW 514'][i],219,y);
      c.fillStyle='#a5e1c5';c.fillText('01',350,y);
    }
  });
  k.g.box(x,y,z,4.6,2.64,.18,ink);k.g.plaque(x,y,z+.097,4.47,2.51,tex);
}
function ticketHall(k){
  const g=k.g;
  flightBoard(k,-10.2,4.04,-10.55,'A');flightBoard(k,9.6,4.04,-10.55,'B');
  for(const [i,x] of [-14.8,-10.5,-6.2].entries()){
    k.desk(x,-6.35,3.6,teal);k.scale(x+1.27,-5.42);
    bag(g,x+1.27,.388,-5.34,['#b97243','#62858a','#d3a755'][i],(i-1)*.18,i===1);
    panel(k,x,2.55,-7.44,2.85,.67,'0'+(i+1),i===1?'BAG DROP':'LEONIDA COAST AIR',ink,6.17);
    deskAttendant(k,x,-6.35,3.6,'#457379');
  }
  for(const x of [-16.8,-8.15]){
    for(const z of [.25,2.5])k.fit('Post',x,0,z);
    g.box(x,.86,1.37,.025,.104,2.19,'#365766');g.block(x,1.37,.15,2.47);
  }
  k.actor(-12.7,-1.68,'#8e9a71','readPass',.2);bag(g,-12.17,0,-1.56,'#aa704d');
  k.actor(-6.14,-3.29,'#87778c','luggage',.05);
  k.planter(-17.01,-8.91);k.planter(16.9,-8.86);
  k.node(-14.8,-4.86,'Check in for LC 482','', 'airport-checkin','Ticket counter');
  k.node(-10.5,-4.86,'Tag a checked bag','','airport-bag','Bag drop');
  for(let i=0;i<3;i++){
    const x=-14.5+i*2.4;
    k.kiosk(x,4.8);
  }
  panel(k,-11.9,2.46,4.54,4,.69,'Self check-in','PRINT A BOARDING PASS');
  k.node(-12.1,6.1,'Print a boarding pass','','airport-checkin','Self check-in');
  arrivalsBoard(k,15.96,4.0,-10.52);
  carousel(k,10.6,2.3);panel(k,10.6,2.735,2.30,4.15,.74,'Baggage claim 01','ARRIVALS',teal,6.16);
  k.node(10.6,5.54,'Read baggage tags on belt 01','','airport-findbag','Baggage reclaim',{x:10.6,z:2.3,y:.74});
  k.desk(13.45,-6.43,4,orange);deskAttendant(k,13.45,-6.43,4,'#aa7d5a');
  k.node(13.45,-4.9,'Talk to lost property','','airport-lost','Baggage service');
  panel(k,13.48,2.26,-7.76,4,.7,'Baggage service','LOST PROPERTY');
  k.seat(-6.0,6.1,3);k.actor(-6,6.08,'#ac765e','sit',Math.PI);
  k.actor(3.65,3.5,'#8886a0','luggage',0,traveller(3.72,3.5,.93,3.46,1.09,.25));
  panel(k,0,3.73,-10.68,3.5,.72,'All gates ↑','TSA CHECKPOINT');
}
function screening(k){
  const g=k.g;
  // Abstract passenger amenity. Both the central aisle and approach remain public walkways.
  for(const x of [-4.3,0]){
    for(const side of [-1,1])k.solid(x+side*1.15,-1.02,.24,.88,2.68,teal);
    g.box(x,2.68,-1.02,2.52,.19,.88,teal);g.box(x,2.55,-.52,.78,.085,.06,'#bde7cc',lit);
    k.solid(x+1.95,.68,1.03,3.11,.73,'#778b8e');g.box(x+1.95,1.12,.12,1.08,.71,1.05,'#c0cdcc');
  }
  k.desk(-7.5,3.3,2.8,ink);deskAttendant(k,-7.5,3.3,2.8,'#527f99');
  panel(k,-4.69,3.81,-3.25,5.8,.9,'TSA checkpoint','PASSENGER SCREENING');
  k.node(-7.45,4.63,'Present boarding pass at TSA','','airport-screen','Passenger screening');
  for(const x of [-14.5,-12.3,-10.1]){
    k.solid(x,-5.39,.12,3.15,2.04,'#79a2a0');g.tube(x+.91,.12,-6.22,.39,.44,'#ecece0',9);g.box(x+.91,.84,-6.69,.65,.80,.26,'#e6e8e0');
  }
  k.solid(-12.1,-7.48,6.4,.25,2.2,'#a9bbb8');k.solid(-13.28,-1.86,4.35,.19,2.44,'#9fb5ae');
  panel(k,-13.2,2.05,-1.74,3.64,.64,'Restrooms','ACCESSIBLE • FAMILY');
  // Basin at family height, fitted changing bench, mirror and hand dryer.
  k.solid(-15.87,-5.15,.60,1.66,.72,'#879e99');
  g.tube(-15.87,.72,-5.16,.26,.08,'#edf0e4',10);g.box(-16.02,.92,-5.16,.08,.27,.08,metal);
  g.box(-16.43,1.56,-5.10,.06,.80,.88,'#91b9bc');g.box(-15.68,.79,-3.48,1.25,.09,.59,'#bda279');
  g.box(-14.64,1.09,-2.0,.36,.43,.22,'#dce2d5');
  k.node(-10.3,-2.32,'Use the terminal restrooms','The family restroom has a changing table and a lowered basin.',null,'Family restrooms');
  for(const x of [9,11.3,13.6]){k.solid(x,2.5,1.4,.94,.84,'#879b96');g.tube(x,.84,2.5,.39,.10,'#edf0e2',9);}
  k.seat(11.3,-3.9,4,'#ab8c74');k.actor(12.46,-3.86,'#789ba3','sit',Math.PI);
  panel(k,11.25,2.83,-6.03,4.40,.8,'Passenger assistance','QUIET SEATING • WATER',teal);
  k.node(11.2,.98,'Refill a water bottle','A fresh water tap sits beside the quieter seating area.',null,'Hydration station');
  panel(k,0,3.48,-7.68,3.65,.64,'Concourse A ↑','B GATES VIA TUNNEL');
}
function concourse(k,wing){
  const g=k.g,color=wing==='A'?teal:orange;
  for(let i=0;i<8;i++){
    const x=[-20.0,-8.6,8.6,20.0][i%4],side=i<4?1:-1,z=side*9.05,f=flightAt(wing,i);
    k.desk(x,z,2.32,color);
    panel(k,x,2.66,z-.45,3.70,.84,f.gate+'   '+f.city,f.flight,color,5.7);
    k.node(x,z+1.26,'Scan pass at '+f.gate,'','airport-gate-'+f.gate,'Gate '+f.gate,{x,z,y:1.5});
    const seatX=x+(x>0?-3.1:3.1);
    g.floor(seatX,z-1.4,3.15,2.15,.022,wing==='A'?'#73969a':'#aa947e');
    k.seat(seatX,z-1.48,3,'#407082');
    if(i%2===0)k.actor(seatX,z-1.45,'#aa745f','sit',Math.PI);
    if(i%3===0||i===7)deskAttendant(k,x,z,2.32,'#57747a');
  }
  for(const side of [-1,1]){
    const sx=side*24.1;
    k.seat(sx,4.94,3,'#72969a');k.actor(sx-.78,4.96,'#a7a06a','sit',Math.PI);
    k.planter(sx,-4.78);
  }
  if(wing==='A'){
    k.desk(-16.4,.3,4.4,'#a27a57');deskAttendant(k,-16.4,.3,4.4,'#b1704d','cashier');k.shelf(-16.4,-2.0,4.25,1.47,'bakery');
    panel(k,-16.4,2.62,-2.26,4.55,.75,'Guava Bakery','PASTRIES • COFFEE',orange);
    k.node(-17.2,1.66,'Buy a pastry','','snack','Guava Bakery');k.node(-15.35,1.68,'Order a coffee','','coffee','Guava Coffee');
    k.desk(16.6,.33,4.6,teal);deskAttendant(k,16.6,.33,4.6,'#457375','cashier');k.shelf(16.6,-2.04,4.1,1.66,'books');
    k.node(16.6,1.69,'Buy a travel paperback','','book','Newsstand');
    panel(k,16.6,2.67,-2.29,4,.72,'Suncoast News','BOOKS • GIFTS');
  }else{
    k.desk(-16,.45,4.9,'#9c7957');k.shelf(-16,-2.07,4.11,1.42,'market');deskAttendant(k,-16,.45,4.9,'#947a55','cook');
    panel(k,-16,2.81,-2.3,4.5,.71,'Marina Kitchen','HOT FOOD • TAKEAWAY',orange);
    k.node(-15.95,1.84,'Order a terminal meal','','meal','Marina Kitchen');
    k.seat(16.7,.35,5,'#8e9b85');k.actor(16.69,.35,'#648679','sit',Math.PI);
    k.solid(13.1,.45,.72,.72,.97,metal);k.node(13.1,2,'Charge a phone in the lounge','Charging sockets are built into each end of the seating bank.',null,'Passenger lounge');
  }
  k.actor(-4.0,1.82,'#ae9365','luggage',0,traveller(-3.98,1.16,1.14,5.92,1.18,.37));
  k.actor(4.0,-.88,'#68818b','readPass',0,traveller(4.02,-.14,.97,5.36,1.06,.82));
  panel(k,0,3.9,-11.68,4.9,.83,wing==='A'?'B gates ↑':'Boarding bridge ↑',wing==='A'?'INTER-TERMINAL WALK':'LC 482    •    GATE B8',color);
}
const beltSpeed=.88,beltHalf=4.55;
function beltMotion(x,z){
  return Math.abs(Math.abs(x)-2.39)<.99 && Math.abs(z)<beltHalf ? {x:0,z:x<0?beltSpeed:-beltSpeed} : null;
}
function tunnel(k){
  const g=k.g;
  for(const x of [-2.39,2.39]){
    k.stripes(x,0,1.9,9.4,'#465c65');
    for(const edge of [-1,1]){const rail=x+edge*1.03;k.solid(rail,0,.12,8.64,.75,'#778f94');g.box(rail,.82,0,.19,.12,8.72,ink);}
    const treads=[],span=beltHalf*2,count=19;
    for(let j=0;j<count;j++){
      const z=-beltHalf+j*span/count;
      g.floor(x,z,1.82,.037,.024,'#b3c1bd');
      g.faces.at(-1).moving=true;
      treads.push({face:g.faces.at(-1),z});
    }
    const direction=x<0?1:-1;
    k.anim.push(time=>{
      const shift=direction* (time*beltSpeed%span);
      for(const {face,z} of treads){
        const next=(z+beltHalf+shift+span)%span-beltHalf;
        for(let i=0;i<4;i++)face.pts[i][2]=next+(i===1||i===2?.0185:-.0185);
        face.ctr[2]=next;
      }
    });
    panel(k,x,2.29,direction<0?4.1:-4.1,1.82,.40,direction<0?'B gates ↑':'A gates ↑','',teal,3.19,{flow:direction});
  }
  for(const z of [-4,-1.2,1.6,4.4]){
    g.box(0,3.25,z,11.7,.16,.19,teal);
    for(const x of [-5.7,5.7])g.box(x,1.65,z,.12,3.08,.22,'#61989a');
  }
  panel(k,0,2.83,-5.67,3.18,.52,'Concourse B ↑','GATES B1–B8');
  panel(k,0,2.83,5.67,3.18,.52,'Concourse A ↑','GATES A1–A8',ink,0,{backOnly:true});
  // Route panels stay lit through the transfer passage.
  for(const side of [-1,1]){
    for(let z=-4.70;z<5;z+=2.1)g.box(side*5.749,1.04,z,.05,.08,1.78,'#bee1ca',lit);
    const tex=k.atlas(384,165,(c,w,h)=>{
      c.fillStyle='#254655';c.fillRect(0,0,w,h);c.fillStyle='#f1e7c8';c.font='bold 25px sans-serif';c.fillText('Terminal connections',15,38);
      c.strokeStyle='#d8a65f';c.lineWidth=5;c.beginPath();c.moveTo(42,86);c.lineTo(340,86);c.stroke();
      for(const [i,label] of ['A1–A8','Tunnel','B1–B8'].entries()){
        const x=46+i*142;c.fillStyle=i===1?'#edb46a':'#e5e6d8';c.beginPath();c.arc(x,86,8,0,Math.PI*2);c.fill();
        c.font='17px sans-serif';c.textAlign='center';c.fillText(label,x,129);
      }
    });
    g.plaque(side*5.737,1.98,-.20,3.2,1.36,tex,{side:side<0?'left':'right'});
  }
  k.node(0,1.43,'Read the transfer map','Concourse A is behind you. Follow the illuminated corridor to gates B1 through B8.',null,'Transfer tunnel');
  k.actor(4.65,-.16,'#b18c72','luggage',0,traveller(4.624,-.14,.463,3.19,.79,.12));
}
function jetBridge(k){
  const g=k.g;
  for(const x of [-1.42,1.42])g.box(x,1.00,0,.065,.075,8.85,metal);
  for(const z of [-3.3,-1.1,1.1,3.3]){g.box(0,3.28,z,5.65,.12,.18,'#7e9597');g.floor(0,z,5.52,.089,.022,'#829594');}
  k.fit('Threshold',0,0,-4.73);
  panel(k,0,3.102,-4.447,2.34,.50,'LC 482','AIRCRAFT ENTRANCE');
  k.actor(-1.67,-2.85,'#447987','wave',Math.PI,null,'gateAgent');
  k.node(0,-3.62,'Board LC 482 at the aircraft door','','airport-board','Aircraft door');
}
export function airportCampus(){
  const sections=rooms.map(([id,name,w,d,h],i)=>({id,name,level:id==='transfer'?'Transfer passage':'Terminal level',
    build(g,atlas){
      const k=installTerminal(venueFittings(g,atlas,'airport')),last=i===rooms.length-1,bounds=hall(k,id,w,d,h,last);
      if(id==='entry')ticketHall(k);else if(id==='checkpoint')screening(k);else if(id==='transfer')tunnel(k);
      else if(id==='boarding')jetBridge(k);else concourse(k,id==='concourse-a'?'A':'B');
      const scene=k.finish(bounds,{x:0,z:d/2-1.45,a:0});
      if(id==='transfer')scene.floorMotion=beltMotion;
      const gates=[];
      if(i)gates.push({to:rooms[i-1][0],label:rooms[i-1][1],x:0,z:bounds[3]-.18,a:0});
      if(!last)gates.push({to:rooms[i+1][0],label:rooms[i+1][1],x:0,z:bounds[2]+.18,a:Math.PI});
      return {...scene,gates,batchStatic:!!g.liveActors,tour:scene.nodes.map(n=>({...n,name:n.zone}))};
    }}));
  return {sections,links:sections.slice(1).map((s,i)=>({a:sections[i].id,b:s.id}))};
}
