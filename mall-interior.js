import {lit,wood,tau} from './venue-fittings.js';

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
  tube(x,0,z,2.17,.47,'#8a968a',20);tube(x,.44,z,1.99,.066,'#83b9ad',20);
  tube(x,.49,z,.82,.65,'#bdb99a',12);tube(x,.96,z,1.04,.22,'#c4c7ad',16);
  tube(x,1.18,z,.93,.04,'#80ab9e',15);tube(x,1.20,z,.21,.80,'#b5a57e',7);
  g.block(x,z,4.12,4.12);
  const stream=[];
  for(let i=0;i<8;i++){
    const a=i*tau/8,sn=Math.sin(a),cs=Math.cos(a);
    const segments=[];
    for(let j=0;j<6;j++){
      const u=j/6,v=(j+1)/6;
      const point=(t,w)=>[x+cs*(.33+1.39*t)-sn*w,1.33+.99*Math.sin(t*Math.PI)-.81*t,z+sn*(.33+1.39*t)+cs*w];
      const pts=[point(u,-.015),point(v,-.015),point(v,.015),point(u,.015)];g.face(pts,i%2?'#b2d4c7':'#d7e8d6',{emit:true});const jet=g.faces.at(-1);jet.changingColor=true;segments.push(jet);
    }stream.push(segments);
  }
  k.anim.push(t=>{for(let i=0;i<8;i++)for(let j=0;j<6;j++)stream[i][j].col=Math.floor(t*11+i+j)%6===0?'#edf0d7':'#afd1c7'});
  for(const side of [-1,1])for(const zz of [-.89,.89])box(x+side*1.97,.53,z+zz,.25,.14,.78,'#c9b896');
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
  const {g,sign,desk,node,actor}=k,{box,tube,plaque}=g;
  const bounds=k.enclosure(44,30,5.65,['#d7c6ac','#ddd1b5','#d6d5bd','#a39680'],{south:{x:8},north:{x:0}});
  // Two short shopfronts frame a fountain court. The passage through its centre stays open north to south.
  k.stripes(0,.4,43.5,7.8,'#c7b8a1');
  for(const z of [-3.62,4.43])k.stripes(0,z,43.5,.11,'#85958c');
  for(const x of [-3.55,3.55])k.stripes(x,-4.9,.11,19.54,'#85958c');
  for(const x of [-5.48,-2.73,0,2.73,5.48]){
    g.floor(x,.28,2.64,9.3,5.53,'#aac8bf',{shell:true,emit:true});
    box(x-1.35,5.43,.28,.08,.16,9.32,'#998f76');
  }
  for(const z of [-4.42,.30,4.98])box(0,5.35,z,13.7,.16,.12,'#a3957c');
  for(const x of [-16,-7,7,16])for(const z of [-9,8.8])k.ceilingStrip(x,z,3.42,.33,5.65);
  fountain(k,-3.1,.48);
  for(const x of [-9.8,9.8]){k.seat(x,2.64,3,'#77998c');g.plant(x+2,2.7,1.7);}
  const tenants=[
    [-16.78,'Tidal Pages','BOOKSELLERS','#516a60'],[-6.68,'Loom','COASTAL APPAREL','#92726d'],
    [6.68,'Pulse Arcade','VIDEO CABINETS','#514d69'],[16.78,'Beacon Cinema','SCREEN ONE','#695663']
  ];
  for(const [x,title,sub,tone] of tenants){
    box(x,3.45,-4.95,8.95,.83,.30,tone);sign(x,3.45,-4.78,7.9,.74,title,sub,tone);
    for(const side of [-1,1])k.solid(x+side*4.34,-5.07,.23,.55,3.09,tone);
    k.stripes(x,-5.15,8.36,.38,tone);
  }
  for(const x of [-11.66,-2.02,2.02,11.66])k.solid(x,-10.04,.20,9.65,3.8,'#bdad91');
  sign(0,3.29,-14.83,3.66,.62,'Market Crossing','','#51766c');
  k.shelf(-16.66,-14.08,7.32,2,'books');k.shelf(-20.58,-9.55,4.36,1.81,'books',true);
  desk(-15.83,-8.8,3.55,wood);actor(-15.83,-9.86,'#828d76');
  node(-15.83,-7.48,'Buy a paperback','The bookseller slips a tide-chart bookmark inside your book.','book','Tidal Pages');
  apparel(k,-6.62,-11.97);apparel(k,-8.62,-8.88);desk(-4.39,-7.64,2.75,'#b39286');
  actor(-4.31,-8.72,'#b78084','watch',Math.PI);
  node(-4.39,-6.34,'Buy a mall shirt','The assistant folds your new Leonida shirt.','apparel','Loom');
  for(let i=0;i<5;i++)arcadeCabinet(k,3.56+i*1.55,-10.93,i%2?'#5c586f':'#536f75',i);
  for(const x of [4.68,8.44])box(x,2.63,-11.42,2.7,.075,.14,x<6?'#94ded1':'#e2a2a1',lit);
  sign(6.65,2.92,-14.81,5.4,.94,'Pulse','CABINET FLOOR','#34344f','#f2c391');
  node(6.66,-9.42,'Play Tide Runner','Five waves. Tap as the buoy crosses the lit zone.','arcade','Pulse Arcade');
  actor(8.27,-10.02,'#caa76a','watch',0);
  const film=k.atlas(368,150,(c,w,h)=>movieFrame(c,w,h,0)),fc=film.getContext('2d');let last=-1,showStart=0;
  k.solid(16.74,-14.61,8.27,.23,3.57,'#574d54');plaque(16.74,2.32,-14.46,7.4,2.47,film);
  k.anim.push(t=>{if(fc&&t-last>=.14){last=t;movieFrame(fc,film.width,film.height,t-showStart);film.artVersion=t}});
  for(const z of [-10.42,-7.62])for(const x of [14.36,19.14])k.seat(x,z,3,'#9e686a',-1);
  actor(19.14,-10.42,'#8496a1','sit',0);
  node(16.74,-8.45,'Watch the short film','Now showing: Night Ferry, an original coastal short.',null,'Beacon Cinema',{x:16.74,z:-14.46,y:2.32});
  const kiosks=[
    [-16.58,'Sound Shelf','RECORDS','#856c59'],[-6.66,'Palmetto Living','HOME & GIFTS','#637d71'],
    [2.93,'Cay Kitchen','FOOD COURT','#9f755e'],[15.72,'Lantern Coffee','COFFEE BAR','#6c6f59']
  ];
  for(const [x,title,sub,tone] of kiosks){
    box(x,3.20,9.18,6.2,.71,.34,tone);sign(x,3.20,9.37,5.84,.64,title,sub,tone);
    sign(x,3.20,8.99,5.84,.64,title,sub,tone,'#f5e7c9','back');
    for(const side of [-1,1])box(x+side*2.9,4.52,9.18,.05,1.94,.05,'#99896e');
  }
  k.shelf(-19.35,9.77,4.65,1.19,'vinyl',true,true);desk(-15.45,10.2,3.35,'#896d55');
  tube(-16.28,1.12,10.28,.25,.025,'#404144',12);tube(-16.28,1.15,10.28,.075,.01,'#bc9667',8);
  node(-15.45,11.52,'Browse the record bins','A handwritten sleeve recommends After Hours, Night Ferry and Coastal FM.',null,'Sound Shelf',{x:-16.28,z:10.28,y:1.22});
  desk(-6.52,10.16,3.64,'#879783');actor(-6.36,9.12,'#ac8e70');
  k.solid(-9.40,10.85,1.29,2.5,.78,'#997d5d');
  for(const [i,z] of [10.01,10.8,11.53].entries())tube(-9.4,.79,z,.23,.38+i*.09,['#c49c77','#89a79b','#b8a988'][i],8);
  node(-6.54,11.48,'Buy a mall keepsake','The gift desk wraps a locally made souvenir.','shopping','Palmetto Living');
  desk(2.45,9.63,4.1,'#b88b66');actor(2.49,8.55,'#d2ba8e');
  for(const x of [-.63,4.2]){tube(x,0,12.94,.11,.84,'#887f67',7);tube(x,.84,12.94,.62,.09,'#c2a17c',9);g.block(x,12.94,1.22,1.22);k.seat(x,14.06,1,'#a68e70',-1);}
  node(2.45,10.94,'Order a food-court meal','The kitchen puts a hot meal on your tray.','meal','Cay Kitchen');
  desk(15.72,9.64,4.4,'#826a50');actor(15.52,8.55,'#89987c');
  for(const x of [14.20,14.76]){box(x,1.39,9.63,.40,.63,.44,'#656f67');box(x,1.55,9.87,.26,.15,.02,'#a9d0bd',lit);}
  k.seat(18.85,12.94,3,'#849b89');
  node(15.72,10.94,'Order a coffee','The barista hands over a fresh cup.','coffee','Lantern Coffee');
  k.solid(2.18,3.74,1.73,.41,1.75,'#847f67');sign(2.18,1.21,3.96,1.55,.98,'Directory','SHOPS    •    MARKET','#496b69');
  node(2.16,5.03,'Read the atrium directory','Across the fountain are Tidal Pages, Loom, Pulse Arcade and Beacon Cinema. The near counters are Sound Shelf, Palmetto Living, Cay Kitchen and Lantern Coffee. Market Crossing is between Loom and Pulse.',null,'Atrium directory',{x:2.18,z:3.96,y:1.25});
  actor(-12.63,-1.34,'#aa7e69','idle',0,{dx:5.56,dz:0,rate:.21,phase:.4});
  actor(11.44,.3,'#6c868d','idle',0,{dx:6.63,dz:0,rate:.18,phase:2.7});
  actor(6.87,4.05,'#ae9a65','idle',0,{dx:0,dz:3.26,rate:.26,phase:2.4});
  sign(8,3.44,14.83,5.84,.83,name,'SOUTH ENTRANCE','#496b69','#f5e7c9','back');
  k.glazing(-21.83,.38,6.1,2.45,'left');
  const scene=k.finish(bounds,{x:8,z:13.4,a:0},
    ['Lantern Coffee','Beacon Cinema','Pulse Arcade','Atrium directory','Cay Kitchen','Palmetto Living','Sound Shelf','Tidal Pages','Loom']);
  scene.present=(n,t)=>{if(n.zone==='Beacon Cinema'&&fc){showStart=t;last=-1;movieFrame(fc,film.width,film.height,0);film.artVersion=t}};
  return scene;
}
