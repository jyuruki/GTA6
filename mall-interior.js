import {lit,shell,wood,walnut,white,tau} from './venue-fittings.js';

function movieFrame(c,w,h,t){
  const phase=t%24;
  const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#273c54');sky.addColorStop(.61,'#c28577');sky.addColorStop(.62,'#53807f');sky.addColorStop(1,'#294a58');c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.fillStyle='#f5c796';c.beginPath();c.arc(w*.72,h*.35,h*.11,0,tau);c.fill();
  c.fillStyle='#3a5964';for(let i=0;i<18;i++){const y=h*(.51-(i*17%12)/100);c.fillRect(w*i/17,y,w/20,h*.62-y);}
  for(let i=0;i<11;i++){c.fillStyle=i%2?'#6c9290':'#b9a490';const x=(i*.173*w+t*(i%3+1)*3)%(w+55);c.fillRect(x-50,h*(.67+.026*i),20+i*3,1.4);}
  const x=(w+120)*(phase/24)-72,y=h*.65;
  c.fillStyle='#233947';c.beginPath();c.moveTo(x-42,y);c.lineTo(x+42,y);c.lineTo(x+31,y+8);c.lineTo(x-31,y+8);c.closePath();c.fill();
  c.fillStyle='#ebd7b1';c.fillRect(x-27,y-10,51,9);c.fillRect(x+4,y-17,15,7);c.fillStyle='#4a626c';for(let i=0;i<5;i++)c.fillRect(x-23+i*9,y-8,6,4);
  if(phase<4||phase>21){c.fillStyle='#f3e4c4';c.textAlign='center';c.font='italic 22px Georgia';c.fillText('Night Ferry',w*.5,h*.30);}
}

function fountain(k,x,z){
  const {g}=k,{box,tube}=g;
  tube(x,0,z,3.85,.47,'#8a968a',20);tube(x,.44,z,3.62,.066,'#83b9ad',20);
  tube(x,.49,z,.82,.65,'#bdb99a',12);tube(x,.96,z,1.62,.22,'#c4c7ad',16);
  tube(x,1.18,z,1.45,.04,'#80ab9e',15);tube(x,1.20,z,.21,.80,'#b5a57e',7);
  g.block(x,z,6.95,6.95);
  const stream=[];
  for(let i=0;i<8;i++){
    const a=i*tau/8,sn=Math.sin(a),cs=Math.cos(a);
    const segments=[];
    for(let j=0;j<6;j++){
      const u=j/6,v=(j+1)/6;
      const point=(t,w)=>[x+cs*(.43+2.42*t)-sn*w,1.33+.99*Math.sin(t*Math.PI)-.81*t,z+sn*(.43+2.42*t)+cs*w];
      const pts=[point(u,-.015),point(v,-.015),point(v,.015),point(u,.015)];g.face(pts,i%2?'#b2d4c7':'#d7e8d6',{emit:true});segments.push(g.faces.at(-1));
    }stream.push(segments);
  }
  k.anim.push(t=>{for(let i=0;i<8;i++)for(let j=0;j<6;j++)stream[i][j].col=Math.floor(t*11+i+j)%6===0?'#edf0d7':'#afd1c7'});
  for(const side of [-1,1])for(const zz of [-1.7,1.7])box(x+side*3.65,.53,z+zz,.25,.14,1.6,'#c9b896');
}

function mallPavilion(k,x,w,label,sub,tone){
  // Individual shops meet the common north promenade. Every shop has a wide doorway.
  const {g}=k,front=-10.9,depth=25.5,opening=8.6,left=w/2,side=(w-opening)/2;
  for(const s of [-1,1]){
    k.solid(x+s*(left-side/2),front,side,.42,3.15,tone);
    const xx=x+s*(left-.55);g.box(xx,1.38,front+.24,.41,2.36,.10,'#b4b6a1');
    g.box(xx,1.37,front+.301,.22,2.13,.045,'#eedac3',lit);
  }
  g.box(x,3.70,front,w,.97,.58,tone);k.sign(x,3.68,front+.33,Math.min(13,w-1.4),.94,label,sub,tone,'#f6e1bc');
  k.stripes(x,front+.6,w-.3,.34,tone);
  g.floor(x,front-depth/2,w-.4,depth,.015,'#baad97',{order:240});
}

function apparel(k,x,z){
  const {g}=k;
  for(const side of [-1,1]){
    g.box(x+side*1.65,1.02,z,.10,1.9,.12,'#b7ac91');g.box(x+side*1.65,.11,z,.18,.14,.66,'#8c8674');
  }g.box(x,1.91,z,3.46,.075,.09,'#a89170');g.block(x,z,3.47,.85);
  for(let i=0;i<9;i++){
    const xx=x-1.42+i*.35,width=.18+(i%3)*.02;
    const collar=1.73-(i%2)*.04,low=1.03-(i%3)*.039,c=['#738e91','#b4776b','#d0b69a','#8588a1','#919977'][i%5];
    g.face([[xx-width*.31,collar,z-.11],[xx+width*.31,collar,z-.11],[xx+width,collar-.19,z+.16],[xx+width*.64,low,z+.18],[xx-width*.57,low,z+.21],[xx-width,collar-.19,z+.10]],c);
    g.box(xx,1.81,z,.022,.16,.025,'#756854');
  }
}

function arcadeCabinet(k,x,z,tone,seed){
  const g=k.g; k.solid(x,z,.94,.85,1.78,tone);g.box(x,.17,z+.43,.8,.17,.045,'#625a61');
  g.box(x,1.13,z+.48,.94,.12,.27,'#5b5762');g.box(x,1.44,z+.44,.74,.48,.04,'#242d46');
  for(let i=0;i<5;i++)g.box(x-.25+i*.125,1.39+Math.sin(i+seed)*.09,z+.471,.076,.055,.012,['#edc478','#81c7c0','#dd9daa'][i%3],lit);
  g.box(x,1.74,z+.48,.89,.17,.055,'#ecc481',lit);g.tube(x-.21,1.21,z+.51,.03,.095,'#b88c80',6);
  g.box(x+.22,1.22,z+.49,.085,.04,.09,'#e2b76b',lit);
}
export function buildMall(k,name){
  const {g,solid,sign,seat,desk,actor,node,stripes}=k,{box,wall,tube,plant,plaque}=g;
  const bounds=k.enclosure(102,76,8.6,['#d7c6ac','#ddd1b5','#d6d5bd','#a39680']);
  // The spine, east/west galleries and store aprons have separate terrazzo fields.
  for(let z=-30;z<38;z+=8)stripes(0,z,12,7.91,'#c7b8a1');
  for(let x=-45;x<51;x+=10)stripes(x,.8,9.93,13,'#c9bca5');
  for(const x of [-6.3,6.3])stripes(x,6,.12,62,'#85958c');
  for(const z of [-6.1,7.6])stripes(0,z,99,.11,'#85958c');
  for(let x=-45;x<=46;x+=15){
    k.ceilingStrip(x,1.2,9.2,.5,8.58);for(const z of [-25,24])k.ceilingStrip(x,z,5.7,.44,8.57);
  }
  // A high glass lantern and trusses cross the central rotunda.
  const skylight='#a8c7c1';
  for(let x=-13.5;x<14;x+=4.5){
    g.floor(x,-.6,4.22,22,8.35,skylight,{shell:true,emit:true});box(x-2.2,8.18,-.6,.13,.27,22.3,'#968e78');
  }
  for(const z of [-11.5,-5.7,0,5.7,10.4])box(0,8.1,z,31,.18,.13,'#a19378');
  for(const x of [-42,-25,-8,8,25,42])for(const z of [-8.5,11.8]){
    tube(x,0,z,.45,7.92,'#b4ab91',8);tube(x,0,z,.65,.51,'#af9274',8);tube(x,7.72,z,.73,.45,'#b9a78a',8);
    g.block(x,z,1,1);
  }
  fountain(k,0,0);
  for(const x of [-6.3,6.3]){seat(x,5,2,'#77998c');plant(x,-5.2,3.1);}
  sign(0,4.66,-10.45,9.25,1.08,name,'EAST GALLERY    •    WEST GALLERY','#496b69');
  box(0,5.47,-10.67,9.6,.12,.46,'#c2a373');
  for(const x of [-4.18,4.18])box(x,6.9,-10.67,.052,2.8,.054,'#8e8c79');
  // A backlit directory shows the arcade and cinema in the east wing and the bookshop to the west.
  solid(1.30,4.43,1.65,.48,.54,'#8a816b');
  box(1.30,1.26,4.43,1.64,1.20,.19,'#897d67');
  const guide=k.atlas(420,295,(c,w,h)=>{
    c.fillStyle='#eff0d6';c.fillRect(0,0,w,h);c.fillStyle='#48645e';c.fillRect(0,0,w,63);
    c.textAlign='center';c.fillStyle='#fff1ce';c.font='600 29px Georgia';c.fillText('Galleria directory',w/2,39);
    const shops=['BOOKS','LOOM','PULSE','CINEMA','RECORDS','GIFTS','KITCHEN','COFFEE'];
    for(let i=0;i<8;i++){
      const x=29+(i%4)*92,y=i<4?85:187;
      c.fillStyle=['#718a79','#b18b80','#827d94','#95838c'][i%4];c.fillRect(x,y,84,46);
      c.fillStyle='#fff5dd';c.font='bold 12px system-ui';c.fillText(shops[i],x+42,y+28);
    }
    c.fillStyle='#d2c5a7';c.fillRect(25,143,370,26);c.fillRect(198,85,23,150);
    c.fillStyle='#56897d';c.beginPath();c.arc(209,155,13,0,tau);c.fill();
    c.fillStyle='#a45e4a';c.beginPath();c.moveTo(209,186);c.lineTo(200,203);c.lineTo(217,203);c.fill();
    c.font='600 17px system-ui';c.fillStyle='#52695e';c.fillText('YOU ARE HERE   •   SOUTH ATRIUM',w/2,271);
  });
  plaque(1.3,1.26,4.548,1.49,1.07,guide);g.block(1.30,4.43,1.65,.50);
  // Tall indoor palms break up the long concourse views.
  for(const x of [-12.3,12.3]){
    const z=2.7;tube(x,0,z,.76,.71,'#aa9878',9);tube(x,.70,z,.63,.055,'#756b53',8);tube(x,.75,z,.17,3.30,'#9d8262',7);g.block(x,z,1.50,1.50);
    for(let i=0;i<10;i++){
      const a=i*2.40,dx=Math.sin(a),dz=Math.cos(a),span=1.64+(i%3)*.25;
      const mid=[x+dx*.99,4.30+(i%2)*.12,z+dz*.99],root=[x,4.0,z],tip=[x+dx*span,3.67+(i%3)*.12,z+dz*span];
      const l=[mid[0]-dz*.18,mid[1]-.07,mid[2]+dx*.18],r=[mid[0]+dz*.18,mid[1]-.07,mid[2]-dx*.18];
      g.face([root,l,tip,mid],'#6a8d6f');g.face([root,mid,tip,r],'#527b64');
    }
  }
  for(const s of [-1,1]){
    const x=s*5.8;box(x,4.38,7.98,.83,2.65,.055,s<0?'#917066':'#6e8983');
    sign(x,4.50,8.023,.74,1.18,s<0?'WEST':'EAST','','#506963','#f1d4a3');
    box(x,5.79,7.98,1.10,.07,.09,'#a69673');box(x,6.99,7.98,.036,2.35,.043,'#898373');
  }
  node(0,5.35,'Read the atrium directory','North promenade: Tidal Pages, Loom, Pulse Arcade and Beacon Cinema. South galleries: Sound Shelf, Palmetto Living, Cay Kitchen and Lantern Coffee.',null,'Atrium directory',{x:1.30,z:4.43,y:1.35});
  for(const x of [-27,0,26])solid(x,-23.9,.27,27.5,4.65,'#bcaf95');
  for(const [x,w,label,sub,c] of [[-38.8,23.5,'Tidal Pages','BOOKSELLERS','#516a60'],[-13.6,25.5,'Loom','COASTAL APPAREL','#92726d'],[13,25,'Pulse Arcade','VIDEO CABINETS','#514d69'],[38.4,24,'Beacon Cinema','SCREEN ONE','#695663']])mallPavilion(k,x,w,label,sub,c);
  // Bookshop aisles, new releases table and staffed till.
  for(const x of [-45,-38])for(const z of [-30,-22])k.shelf(x,z,4.8,1.95,'books');
  desk(-34.2,-16.65,4.3,wood);actor(-34.1,-17.62,'#828d76','talk');
  sign(-39.2,2.96,-37.80,7,.92,'Coastal shelves','LOCAL AUTHORS','#547269');
  node(-34.2,-15.33,'Buy a paperback','The bookseller slips a tide-chart bookmark inside your book.','book','Tidal Pages');
  // The north-center clothing shop is walkable between freestanding garments.
  for(const x of [-21,-14,-6.5])for(const z of [-29,-20.5])apparel(k,x,z);
  desk(-9.4,-15.7,4.4,'#b39286');actor(-9.33,-16.8,'#b78084','watch');
  node(-9.4,-14.35,'Buy a mall shirt','The shop assistant folds your new Leonida shirt.','apparel','Loom');
  // Eight distinct cabinets line a dark arcade. The cabinet at the entrance is playable.
  for(let i=0;i<9;i++)arcadeCabinet(k,4.65+i*2.12,-21.4,i%2?'#5c586f':'#536f75',i);
  sign(13,2.84,-37.76,6.2,1.16,'Pulse','CABINET FLOOR','#34344f','#f2c391');
  for(const x of [4.3,12.7,21.2])box(x,3.31,-22.1,4.5,.095,.19,x<10?'#94ded1':'#e2a2a1',lit);
  node(13.18,-19.86,'Play Tide Runner','Five waves. Tap as the buoy crosses the lit zone.','arcade','Pulse Arcade');
  actor(6.75,-20.33,'#caa76a','watch',0);
  // Cinema has a continuously animated original short projected over the seating rows.
  const film=k.atlas(368,150,(c,w,h)=>movieFrame(c,w,h,0)),fc=film.getContext('2d');let last=-1,showStart=0;
  solid(38.4,-37.2,14,.26,4.52,'#5b5258');plaque(38.4,2.72,-37.03,12.65,3.17,film);
  k.anim.push((t,p)=>{if(p&&Math.hypot(p.x-38.4,p.z+29)>45||t-last<.14)return;last=t;movieFrame(fc,film.width,film.height,t-showStart)});
  for(const z of [-28,-24.4,-20.8])for(const x of [34.4,42.5])seat(x,z,5,'#9e686a',-1);
  actor(43.32,-24.40,'#8496a1','sit',0);
  node(38.4,-24.3,'Watch the short film','Now showing: Night Ferry, an original coastal short. The next screening starts after the crossing.',null,'Beacon Cinema',{x:38.4,z:-37.0,y:2.62});
  // South wings retain open fronts to the major concourse.
  for(const x of [-27,27])solid(x,27.2,.27,21.5,4.36,'#c4b599');
  for(const x of [-8.8,8.8])solid(x,27.3,.29,21.45,4.38,'#bcaa8d');
  for(const [x,w,n,tag,tone] of [[-40,20,'Sound Shelf','RECORDS','#856c59'],[-17.9,15.1,'Palmetto Living','HOME & GIFTS','#637d71'],[17.9,15.1,'Cay Kitchen','FOOD COURT','#9f755e'],[39,21,'Lantern Coffee','COFFEE BAR','#6c6f59']]){
    // Two-sided suspended wayfinding can be read from the south entrance and inner loop.
    box(x,3.99,14.4,w,.96,.46,tone);sign(x,3.99,14.654,w*.74,.84,n,tag,tone);
    for(const s of [-1,1])box(x+s*w*.42,5.94,14.4,.05,3.2,.07,'#95866e');
    sign(x,2.84,36.9,w*.56,1.38,n,tag,tone);
  }
  // Vinyl bins and a turntable. Small homewares counter at the neighboring anchor.
  for(const x of [-46.1,-38.6])for(const z of [22,29])k.shelf(x,z,4.6,1.23,'vinyl');
  desk(-32.5,19.7,3.62,'#896d55');tube(-33.0,1.134,19.82,.24,.026,'#3e4142',12);tube(-33.0,1.162,19.82,.076,.009,'#b18a63',8);
  node(-32.5,21,'Browse the record bins','A handwritten sleeve recommends After Hours, Night Ferry and Coastal FM. The listening table is turning tonight’s staff pick.',null,'Sound Shelf',{x:-33.0,z:19.82,y:1.23});
  for(const x of [-22.1,-15.1])for(const z of [24.6,32]){
    solid(x,z,2.9,1.15,.79,'#9b805d');tube(x-.78,.79,z,.19,.39,'#c79971',7);tube(x-.1,.79,z,.27,.20,'#8ca59a',8);tube(x+.72,.79,z,.18,.54,'#baac87',8);
  }
  desk(-18.8,17.6,3.9,'#879783');node(-18.8,18.85,'Buy a mall keepsake','The gift desk wraps a locally made souvenir.','shopping','Palmetto Living');
  desk(18.1,25.1,6.45,'#b88b66');actor(18.5,24.05,'#d2ba8e','talk');
  for(const x of [14.2,18.1,22.0]){tube(x,.37,18.3,.09,.42,'#887f67',6);tube(x,.78,18.3,.76,.11,'#c2a17c',10);g.block(x,18.3,1.48,1.48);seat(x,16.91,1,'#a68e70');}
  node(18.1,26.5,'Order a food-court meal','The kitchen puts a hot meal on your tray.','meal','Cay Kitchen');
  desk(38.2,23.15,6.2,'#826a50');actor(37.8,22.0,'#89987c','talk');
  for(const x of [36.1,36.65,37.2]){box(x,1.39,23.05,.39,.65,.45,'#656f67');box(x,1.55,23.29,.26,.16,.029,'#a9d0bd',lit);}
  for(const x of [34,42])seat(x,31.6,3,'#849b89');node(38.2,24.43,'Order a coffee','The barista hands over a fresh cup.','coffee','Lantern Coffee');
  for(const x of [-42,-23,23,42]){seat(x,8.8,3,'#83988b');plant(x+3.1,8.3,2.15);}
  actor(-14,1.1,'#aa7e69','idle',0,{dx:7.2,dz:0,rate:.13,phase:.4});
  actor(21,5.3,'#6c868d','idle',0,{dx:8.2,dz:0,rate:.105,phase:2.7});
  actor(-2.7,21,'#ac975a','idle',0,{dx:0,dz:9.3,rate:.11,phase:2.4});
  for(const z of [-29,-13,4,21])k.glazing(-50.84,z,12.4,3.6,'left');
  // A south-door visitor starts in sight of the fountain and directory.
  const scene=k.finish(bounds,{x:0,z:13.2,a:0});
  scene.present=(n,t)=>{if(n.zone==='Beacon Cinema'){showStart=t;last=-1;movieFrame(fc,film.width,film.height,0)}};
  return scene;
}
